-- Thuisbasis: eigen deel in Supabase
-- Uitvoeren in Supabase → SQL Editor. Opnieuw uitvoeren kan geen kwaad.
-- Raakt niets van Gymbie aan: alles hieronder heet tb_…
-- Onderaan staat een zelftest die zichzelf terugdraait. Gaat daar iets mis, dan wordt niets van dit bestand bewaard.
--
-- Werking:
--  - Een huis heeft één of meer leden. Wat gedeeld is (eten, boodschappen, gezamenlijke agenda) hoort bij het huis.
--  - Wat privé is (planning, taken, gewoontes, slaap, levenswiel, notities) hoort bij één persoon. Ook huisgenoten kunnen daar niet bij.
--  - Meedoen kan alleen met een code die 24 uur geldt en één keer werkt.

-- 1. Tabellen
create table if not exists public.tb_huis (
  id        uuid primary key default gen_random_uuid(),
  gemaakt   timestamptz not null default now(),
  code_hash text unique,
  code_tot  timestamptz
);

create table if not exists public.tb_lid (
  user_id uuid primary key references auth.users (id) on delete cascade,
  huis_id uuid not null references public.tb_huis (id) on delete cascade,
  naam    text not null default '' check (char_length(naam) <= 24),
  maker   boolean not null default false,
  sinds   timestamptz not null default clock_timestamp()
);
create index if not exists tb_lid_huis on public.tb_lid (huis_id);

-- Hoe vaak iemand een code probeerde (tegen gokken)
create table if not exists public.tb_poging (
  user_id uuid primary key references auth.users (id) on delete cascade,
  n       int not null default 0,
  van     timestamptz not null default now()
);

-- Alles wat je in Thuisbasis bewaart: één rij per ding. Hoort bij een huis óf bij een persoon.
create table if not exists public.tb_items (
  huis_id uuid references public.tb_huis (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  bak     uuid generated always as (coalesce(huis_id, user_id)) stored,
  soort   text not null check (soort ~ '^[a-z]{2,20}$'),
  id      text not null check (id ~ '^[A-Za-z0-9_.~:@+-]{1,120}$'),
  data    jsonb check (data is null or octet_length(data::text) <= 200000),
  weg     boolean not null default false,
  op      timestamptz not null default clock_timestamp(),
  check (num_nonnulls(huis_id, user_id) = 1),
  primary key (bak, soort, id)
);
create index if not exists tb_items_op on public.tb_items (bak, op);

-- 2. Tijdstip bijwerken bij elke wijziging, zodat andere apparaten weten wat nieuw is
create or replace function public.tb_items_voor() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.op := clock_timestamp();
  if new.weg then new.data := null; end if;
  return new;
end $$;
drop trigger if exists tb_items_voor on public.tb_items;
create trigger tb_items_voor before insert or update on public.tb_items
  for each row execute function public.tb_items_voor();

-- Laatste lid weg: huis en gedeelde gegevens weg. Maker weg: het lid dat er het langst bij is wordt maker.
create or replace function public.tb_lid_na() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tb_lid l where l.huis_id = old.huis_id) then
    delete from public.tb_huis h where h.id = old.huis_id;
  elsif not exists (select 1 from public.tb_lid l where l.huis_id = old.huis_id and l.maker) then
    update public.tb_lid l set maker = true
      where l.user_id = (select x.user_id from public.tb_lid x where x.huis_id = old.huis_id order by x.sinds limit 1);
  end if;
  return null;
end $$;
drop trigger if exists tb_lid_na on public.tb_lid;
create trigger tb_lid_na after delete on public.tb_lid
  for each row execute function public.tb_lid_na();

-- 3. Hulpfuncties
create or replace function public.tb_mijn_huis() returns uuid
language sql stable security definer set search_path = '' as $$
  select l.huis_id from public.tb_lid l where l.user_id = auth.uid();
$$;

create or replace function public.tb_is_prive(p_soort text) returns boolean
language sql immutable set search_path = '' as $$
  select p_soort in ('gewoonte', 'glog', 'dag', 'wiel', 'notitie', 'eigen');
$$;

-- 4. Beveiliging: huizen, leden en pogingen alleen via de functies; items alleen van jezelf of van je huis
alter table public.tb_huis enable row level security;
alter table public.tb_lid enable row level security;
alter table public.tb_poging enable row level security;
alter table public.tb_items enable row level security;
revoke all on public.tb_huis from public, anon, authenticated;
revoke all on public.tb_lid from public, anon, authenticated;
revoke all on public.tb_poging from public, anon, authenticated;
revoke all on public.tb_items from public, anon, authenticated;
grant select, insert, update on public.tb_items to authenticated;

drop policy if exists "tb_items: lezen" on public.tb_items;
drop policy if exists "tb_items: toevoegen" on public.tb_items;
drop policy if exists "tb_items: wijzigen" on public.tb_items;
create policy "tb_items: lezen" on public.tb_items for select to authenticated
  using (user_id = (select auth.uid()) or huis_id = (select public.tb_mijn_huis()));
create policy "tb_items: toevoegen" on public.tb_items for insert to authenticated
  with check (case when public.tb_is_prive(soort)
    then huis_id is null and user_id = (select auth.uid())
    else user_id is null and huis_id = (select public.tb_mijn_huis()) end);
create policy "tb_items: wijzigen" on public.tb_items for update to authenticated
  using (user_id = (select auth.uid()) or huis_id = (select public.tb_mijn_huis()))
  with check (case when public.tb_is_prive(soort)
    then huis_id is null and user_id = (select auth.uid())
    else user_id is null and huis_id = (select public.tb_mijn_huis()) end);

-- 5. Stand: in welk huis zit ik en met wie
create or replace function public.tb_stand() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  h uuid := public.tb_mijn_huis();
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  -- Verwijderde dingen na een half jaar echt opruimen
  delete from public.tb_items i where (i.huis_id = h or i.user_id = me) and i.weg and i.op < now() - interval '180 days';
  return jsonb_build_object('ik', me, 'huis', h, 'leden', coalesce((
    select jsonb_agg(jsonb_build_object('id', l.user_id, 'naam', l.naam, 'maker', l.maker) order by l.sinds)
    from public.tb_lid l where l.huis_id = h), '[]'::jsonb));
end $$;

-- 6. Nieuw huis
create or replace function public.tb_nieuw(p_naam text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  h uuid;
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if public.tb_mijn_huis() is null then
    insert into public.tb_huis default values returning id into h;
    insert into public.tb_lid (user_id, huis_id, naam, maker) values (me, h, left(btrim(coalesce(p_naam, '')), 24), true);
  end if;
  return public.tb_stand();
end $$;

-- 7. Code om iemand uit te nodigen (alleen de maker). Van de code wordt alleen een vingerafdruk bewaard.
create or replace function public.tb_code() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  h uuid := public.tb_mijn_huis();
  c text := upper(left(replace(gen_random_uuid()::text, '-', ''), 8));
begin
  if auth.uid() is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if not exists (select 1 from public.tb_lid l where l.user_id = auth.uid() and l.maker) then
    return jsonb_build_object('stand', 'mag_niet');
  end if;
  update public.tb_huis x set code_hash = encode(sha256(convert_to(c, 'UTF8')), 'hex'), code_tot = now() + interval '24 hours'
    where x.id = h;
  return jsonb_build_object('stand', 'ok', 'code', c);
end $$;

-- 8. Meedoen met een code. Hoogstens 10 pogingen per uur, hoogstens 6 leden.
create or replace function public.tb_meedoen(p_code text, p_naam text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  aantal int;
  h uuid;
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if public.tb_mijn_huis() is not null then return jsonb_build_object('stand', 'al_in_huis'); end if;
  insert into public.tb_poging as p (user_id, n) values (me, 1)
    on conflict (user_id) do update set
      n = case when p.van < now() - interval '1 hour' then 1 else p.n + 1 end,
      van = case when p.van < now() - interval '1 hour' then now() else p.van end
    returning p.n into aantal;
  if aantal > 10 then return jsonb_build_object('stand', 'te_vaak'); end if;
  select x.id into h from public.tb_huis x
    where x.code_hash = encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'UTF8')), 'hex')
      and x.code_tot > now()
    for update;
  if h is null then return jsonb_build_object('stand', 'onbekend'); end if;
  if (select count(*) from public.tb_lid l where l.huis_id = h) >= 6 then return jsonb_build_object('stand', 'vol'); end if;
  update public.tb_huis x set code_hash = null, code_tot = null where x.id = h;
  insert into public.tb_lid (user_id, huis_id, naam) values (me, h, left(btrim(coalesce(p_naam, '')), 24));
  delete from public.tb_poging p where p.user_id = me;
  return public.tb_stand() || jsonb_build_object('stand', 'ok');
end $$;

-- 9. Eigen naam, huis verlaten, iemand verwijderen (alleen de maker)
create or replace function public.tb_naam(p_naam text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  update public.tb_lid l set naam = left(btrim(coalesce(p_naam, '')), 24) where l.user_id = auth.uid();
  return public.tb_stand();
end $$;

create or replace function public.tb_verlaat() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  delete from public.tb_lid l where l.user_id = auth.uid();
  return public.tb_stand();
end $$;

create or replace function public.tb_lid_weg(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if exists (select 1 from public.tb_lid l where l.user_id = auth.uid() and l.maker) and p_user <> auth.uid() then
    delete from public.tb_lid l where l.user_id = p_user and l.huis_id = public.tb_mijn_huis();
  end if;
  return public.tb_stand();
end $$;

-- 10. Rechten op de functies: alleen voor wie is ingelogd
revoke all on function public.tb_items_voor() from public, anon, authenticated;
revoke all on function public.tb_lid_na() from public, anon, authenticated;
revoke all on function public.tb_mijn_huis() from public, anon, authenticated;
revoke all on function public.tb_is_prive(text) from public, anon, authenticated;
revoke all on function public.tb_stand() from public, anon, authenticated;
revoke all on function public.tb_nieuw(text) from public, anon, authenticated;
revoke all on function public.tb_code() from public, anon, authenticated;
revoke all on function public.tb_meedoen(text, text) from public, anon, authenticated;
revoke all on function public.tb_naam(text) from public, anon, authenticated;
revoke all on function public.tb_verlaat() from public, anon, authenticated;
revoke all on function public.tb_lid_weg(uuid) from public, anon, authenticated;
grant execute on function public.tb_mijn_huis() to authenticated;
grant execute on function public.tb_is_prive(text) to authenticated;
grant execute on function public.tb_stand() to authenticated;
grant execute on function public.tb_nieuw(text) to authenticated;
grant execute on function public.tb_code() to authenticated;
grant execute on function public.tb_meedoen(text, text) to authenticated;
grant execute on function public.tb_naam(text) to authenticated;
grant execute on function public.tb_verlaat() to authenticated;
grant execute on function public.tb_lid_weg(uuid) to authenticated;

-- 11. Zelftest met drie nepgebruikers. Alles binnen het binnenste blok wordt teruggedraaid.
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid();
  a jsonb; b jsonb; h uuid; n int; c text;
  ok int := 0; totaal int := 0; fout text := '';
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email) values
      (u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb1@selftest.invalid'),
      (u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb2@selftest.invalid'),
      (u3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb3@selftest.invalid');

    -- Zonder login niets
    perform set_config('request.jwt.claims', '', true);
    totaal := totaal + 1;
    begin perform public.tb_stand(); fout := fout || ' zonderlogin';
    exception when invalid_authorization_specification then ok := ok + 1; end;

    -- Nieuw huis, twee keer maken geeft hetzelfde huis
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    a := public.tb_nieuw('  Een  '); b := public.tb_nieuw('Ander'); h := (a ->> 'huis')::uuid;
    totaal := totaal + 1;
    if h is not null and a = b and a #>> '{leden,0,naam}' = 'Een' and (a #>> '{leden,0,maker}')::boolean then ok := ok + 1; else fout := fout || ' nieuw'; end if;

    -- Gedeeld en privé bewaren
    execute 'set local role authenticated';
    insert into public.tb_items (huis_id, soort, id, data) values (h, 'taak', 't1', '{"titel":"x"}');
    insert into public.tb_items (user_id, soort, id, data) values (u1, 'notitie', 'n1', '{"titel":"geheim"}');
    select count(*) into n from public.tb_items;
    execute 'reset role';
    totaal := totaal + 1; if n = 2 then ok := ok + 1; else fout := fout || ' bewaren'; end if;

    -- Privé kan niet per ongeluk bij het huis terechtkomen
    totaal := totaal + 1;
    begin
      execute 'set local role authenticated';
      insert into public.tb_items (huis_id, soort, id, data) values (h, 'notitie', 'n2', '{}');
      execute 'reset role'; fout := fout || ' privelek';
    exception when insufficient_privilege then ok := ok + 1; end;

    -- Een vreemde ziet niets en kan niets toevoegen of wijzigen
    perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.tb_items;
    update public.tb_items set data = '{"titel":"gekaapt"}';
    execute 'reset role';
    totaal := totaal + 1;
    if n = 0 and not exists (select 1 from public.tb_items i where i.data ->> 'titel' = 'gekaapt') then ok := ok + 1; else fout := fout || ' vreemde'; end if;
    totaal := totaal + 1;
    begin
      execute 'set local role authenticated';
      insert into public.tb_items (huis_id, soort, id, data) values (h, 'taak', 't2', '{}');
      execute 'reset role'; fout := fout || ' inbraak';
    exception when insufficient_privilege then ok := ok + 1; end;

    -- Verkeerde code, goede code (met streepje en kleine letters), code werkt maar één keer
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    c := public.tb_code() ->> 'code';
    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    a := public.tb_meedoen('00000000', 'Twee');
    b := public.tb_meedoen(lower(left(c, 4) || '-' || right(c, 4)), 'Twee');
    totaal := totaal + 1;
    if a ->> 'stand' = 'onbekend' and b ->> 'stand' = 'ok' and jsonb_array_length(b -> 'leden') = 2 and (b ->> 'huis')::uuid = h then ok := ok + 1; else fout := fout || ' meedoen'; end if;
    totaal := totaal + 1;
    if public.tb_code() ->> 'stand' = 'mag_niet' and public.tb_meedoen(c) ->> 'stand' = 'al_in_huis' then ok := ok + 1; else fout := fout || ' alleenmaker'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated')::text, true);
    totaal := totaal + 1; if public.tb_meedoen(c) ->> 'stand' = 'onbekend' then ok := ok + 1; else fout := fout || ' eenkeer'; end if;

    -- Huisgenoot ziet en wijzigt het gedeelde, maar niet het privé-deel
    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.tb_items;
    insert into public.tb_items (huis_id, soort, id, data) values (h, 'taak', 't1', '{"titel":"y"}')
      on conflict (bak, soort, id) do update set data = excluded.data;
    execute 'reset role';
    totaal := totaal + 1;
    if n = 1 and (select i.data ->> 'titel' from public.tb_items i where i.id = 't1') = 'y' then ok := ok + 1; else fout := fout || ' huisgenoot'; end if;

    -- Verwijderen wist de inhoud
    execute 'set local role authenticated';
    update public.tb_items set weg = true where id = 't1';
    execute 'reset role';
    totaal := totaal + 1; if (select i.data is null and i.weg from public.tb_items i where i.id = 't1') then ok := ok + 1; else fout := fout || ' wissen'; end if;

    -- Verlopen code en te vaak gokken
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    c := public.tb_code() ->> 'code';
    update public.tb_huis x set code_tot = now() - interval '1 second' where x.id = h;
    perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated')::text, true);
    totaal := totaal + 1; if public.tb_meedoen(c) ->> 'stand' = 'onbekend' then ok := ok + 1; else fout := fout || ' verlopen'; end if;
    for i in 1..10 loop a := public.tb_meedoen('abc'); end loop;
    totaal := totaal + 1; if a ->> 'stand' = 'te_vaak' then ok := ok + 1; else fout := fout || ' gokken'; end if;

    -- Maker vertrekt: de ander wordt maker en de gegevens blijven. Laatste vertrekt: huis weg, privé blijft.
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    a := public.tb_verlaat();
    totaal := totaal + 1;
    if a ->> 'huis' is null and (select l.maker from public.tb_lid l where l.user_id = u2) then ok := ok + 1; else fout := fout || ' vertrek'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    perform public.tb_verlaat();
    totaal := totaal + 1;
    if not exists (select 1 from public.tb_huis x where x.id = h) and not exists (select 1 from public.tb_items i where i.huis_id = h)
       and exists (select 1 from public.tb_items i where i.user_id = u1) then ok := ok + 1; else fout := fout || ' laatste'; end if;

    -- Rechten
    totaal := totaal + 1;
    if not has_table_privilege('anon', 'public.tb_items', 'select') and not has_table_privilege('authenticated', 'public.tb_items', 'delete')
       and not has_table_privilege('authenticated', 'public.tb_lid', 'select') and not has_table_privilege('authenticated', 'public.tb_huis', 'select')
       and not has_table_privilege('authenticated', 'public.tb_poging', 'select')
       and not has_function_privilege('anon', 'public.tb_stand()', 'execute') and not has_function_privilege('anon', 'public.tb_meedoen(text, text)', 'execute')
    then ok := ok + 1; else fout := fout || ' rechten'; end if;

    raise exception using errcode = 'TBS01', message = 'terugdraaien';
  exception when sqlstate 'TBS01' then null;
  end;
  if ok <> totaal then
    raise exception 'Zelftest mislukt (% van % goed):%. Er is niets bewaard.', ok, totaal, fout;
  end if;
  perform set_config('thuisbasis.test', ok || ' van ' || totaal, false);
end $$;

notify pgrst, 'reload schema';

select 'Thuisbasis klaar. Zelftest: ' || current_setting('thuisbasis.test') || ' goed.' as resultaat;
