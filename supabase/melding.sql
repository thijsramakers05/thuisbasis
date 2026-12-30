-- Thuisbasis: meldingen op je telefoon
-- Uitvoeren in Supabase → SQL Editor. Opnieuw uitvoeren kan geen kwaad. Eerst moet thuisbasis.sql zijn uitgevoerd.
-- Raakt niets van Gymbie aan: alles hieronder heet tb_… en de planner heet thuisbasis-…
--
-- Werking:
--  - De app zet de meldingen voor de komende twee weken klaar met tb_meld_zet.
--  - Elke minuut kijkt de planner of er iets verstuurd moet worden. Alleen dan roept hij de functie thuisbasis-push aan.
--  - Wat uit de vriezer moet is gedeeld: verandert één van jullie het eten, dan verandert de melding voor het hele huis.
--    Iedereen krijgt hem op zijn eigen tijd. Alle andere meldingen zijn privé.
--  - De sleutels voor het versturen maakt de functie zelf. Niemand hoeft ze te zien of te kopiëren.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- 1. Tabellen. Niemand kan hier rechtstreeks bij, alleen de functies hieronder.
create table if not exists public.tb_push (
  id          int primary key default 1 check (id = 1),
  public_key  text,
  private_jwk jsonb,
  cron_key    text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.tb_push (id) values (1) on conflict (id) do nothing;

-- Eén rij per toestel dat meldingen wil (endpoint = adres bij Apple, Google of Microsoft)
create table if not exists public.tb_toestel (
  id       bigint generated always as identity primary key,
  user_id  uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh   text not null,
  auth     text not null,
  gemaakt  timestamptz not null default clock_timestamp(),
  mislukt  int not null default 0
);
create index if not exists tb_toestel_user on public.tb_toestel (user_id);

-- Hoe laat iemand de melding over ontdooien wil. Leeg = niet.
create table if not exists public.tb_meldwens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  vries   time
);

-- Wat er klaarstaat om te versturen
create table if not exists public.tb_melding (
  user_id uuid not null references auth.users (id) on delete cascade,
  huis_id uuid not null references public.tb_huis (id) on delete cascade,
  groep   text not null,
  id      text not null,
  om      timestamptz not null,
  titel   text not null,
  tekst   text not null,
  primary key (user_id, groep, id)
);
create index if not exists tb_melding_om on public.tb_melding (om);
create index if not exists tb_melding_huis on public.tb_melding (huis_id);

alter table public.tb_push enable row level security;
alter table public.tb_toestel enable row level security;
alter table public.tb_meldwens enable row level security;
alter table public.tb_melding enable row level security;
revoke all on public.tb_push, public.tb_toestel, public.tb_meldwens, public.tb_melding from public, anon, authenticated;

-- 2. Openbare sleutel, nodig om een toestel aan te melden. Leeg zolang de functie thuisbasis-push nog niet draait.
create or replace function public.tb_meld_sleutel() returns text
language sql stable security definer set search_path = '' as $$
  select c.public_key from public.tb_push c where c.id = 1;
$$;

-- 3. Toestel aanmelden en afmelden
create or replace function public.tb_toestel_zet(p_endpoint text, p_p256dh text, p_auth text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if public.tb_mijn_huis() is null then raise exception 'geen thuisbasis' using errcode = '42501'; end if;
  -- Alleen bekende diensten, zodat de server nooit naar een willekeurig adres stuurt
  if p_endpoint is null or char_length(p_endpoint) > 1000
     or p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)(:443)?/' then
    raise exception 'onbekende dienst' using errcode = '22023';
  end if;
  if coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{86,87}=?$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{21,22}(==)?$' then
    raise exception 'ongeldige sleutel' using errcode = '22023';
  end if;
  insert into public.tb_toestel (user_id, endpoint, p256dh, auth) values (me, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, gemaakt = clock_timestamp(), mislukt = 0;
  -- Hooguit 8 toestellen per persoon
  delete from public.tb_toestel t where t.user_id = me
    and t.id not in (select x.id from public.tb_toestel x where x.user_id = me order by x.gemaakt desc, x.id desc limit 8);
  return true;
end $$;

create or replace function public.tb_toestel_weg(p_endpoint text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then return; end if;
  delete from public.tb_toestel t where t.user_id = me and t.endpoint = p_endpoint;
  if not exists (select 1 from public.tb_toestel t where t.user_id = me) then
    delete from public.tb_melding m where m.user_id = me;
  end if;
end $$;

-- 4. Meldingen klaarzetten. Alles wat nog moet komen wordt vervangen, wat al op verzenden staat blijft staan.
-- p = {"vriestijd": "20:00" of null, "vries": [{"dag": "2026-12-30", "tekst": "…"}],
--      "groepen": {"dagplan": [{"id": "…", "om": "2026-12-30T15:30:00.000Z", "titel": "…", "tekst": "…"}], "gewoonte": […], "agenda.…": […]},
--      "alle": ["dagplan", "gewoonte", "agenda.…"]}
-- Een groep die wel in "alle" staat maar niet in "groepen" blijft zoals hij was (bijvoorbeeld een agenda die nu niet te bereiken is).
create or replace function public.tb_meld_zet(p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  h uuid := public.tb_mijn_huis();
  mijn int; samen int;
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if h is null then raise exception 'geen thuisbasis' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text) > 300000 or jsonb_typeof(p -> 'groepen') is distinct from 'object'
     or jsonb_typeof(p -> 'alle') is distinct from 'array' or jsonb_typeof(p -> 'vries') is distinct from 'array' then
    raise exception 'ongeldige invoer' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(h::text, 1));

  insert into public.tb_meldwens (user_id, vries)
    values (me, case when p ->> 'vriestijd' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then (p ->> 'vriestijd')::time end)
    on conflict (user_id) do update set vries = excluded.vries;
  select count(*) filter (where t.user_id = me), count(*) into mijn, samen
    from public.tb_toestel t join public.tb_lid l on l.user_id = t.user_id where l.huis_id = h;

  -- Alleen voor mij
  delete from public.tb_melding m where m.user_id = me and m.om > now() and m.groep not in ('vries', 'test')
    and (mijn = 0 or (p -> 'groepen') ? m.groep or not (p -> 'alle') ? m.groep);
  if mijn > 0 then
    insert into public.tb_melding (user_id, huis_id, groep, id, om, titel, tekst)
      select distinct on (x.groep, x.id) me, h, x.groep, x.id, x.om, x.titel, x.tekst from (
        select g.key as groep, r.v ->> 'id' as id,
          case when r.v ->> 'om' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$' then (r.v ->> 'om')::timestamptz end as om,
          left(coalesce(nullif(btrim(r.v ->> 'titel'), ''), 'Thuisbasis'), 100) as titel, left(coalesce(r.v ->> 'tekst', ''), 200) as tekst
        from jsonb_each(p -> 'groepen') as g(key, value)
        cross join lateral jsonb_array_elements(case when jsonb_typeof(g.value) = 'array' then g.value else '[]'::jsonb end) as r(v)
        where g.key ~ '^[A-Za-z0-9_.~:@+-]{1,120}$' and g.key not in ('vries', 'test')
      ) x
      where x.id ~ '^[A-Za-z0-9_.~:@+-]{1,160}$' and x.om > now() and x.om < now() + interval '16 days'
      order by x.groep, x.id, x.om
      limit 600
      on conflict (user_id, groep, id) do update set huis_id = excluded.huis_id, om = excluded.om, titel = excluded.titel, tekst = excluded.tekst;
  end if;

  -- Voor iedereen in huis die dit wil, op de eigen tijd
  delete from public.tb_melding m where m.huis_id = h and m.groep = 'vries' and m.om > now();
  insert into public.tb_melding (user_id, huis_id, groep, id, om, titel, tekst)
    select distinct on (x.user_id, x.dag) x.user_id, h, 'vries', x.dag::text, x.om, 'Uit de vriezer', x.tekst from (
      select l.user_id, d.dag, (d.dag + w.vries) at time zone 'Europe/Amsterdam' as om, d.tekst
      from (select case when r.v ->> 'dag' ~ '^\d{4}-\d\d-\d\d$' then (r.v ->> 'dag')::date end as dag, left(coalesce(r.v ->> 'tekst', ''), 200) as tekst
            from jsonb_array_elements(p -> 'vries') as r(v) limit 40) d
      cross join public.tb_lid l join public.tb_meldwens w on w.user_id = l.user_id
      where l.huis_id = h and w.vries is not null and d.dag is not null and d.tekst <> ''
        and exists (select 1 from public.tb_toestel t where t.user_id = l.user_id)
    ) x
    where x.om > now() and x.om < now() + interval '16 days'
    order by x.user_id, x.dag
    on conflict (user_id, groep, id) do update set huis_id = excluded.huis_id, om = excluded.om, titel = excluded.titel, tekst = excluded.tekst;

  return jsonb_build_object('mijn', mijn, 'huis', samen);
end $$;

-- 5. Testmelding naar je eigen toestellen
create or replace function public.tb_meld_test() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if public.tb_mijn_huis() is null or not exists (select 1 from public.tb_toestel t where t.user_id = me) then return false; end if;
  insert into public.tb_melding (user_id, huis_id, groep, id, om, titel, tekst)
    values (me, public.tb_mijn_huis(), 'test', 'test', now(), 'Meldingen werken', 'Zo ziet een melding van Thuisbasis eruit.')
    on conflict (user_id, groep, id) do update set om = excluded.om, huis_id = excluded.huis_id;
  return true;
end $$;

-- 6. Voor de functie thuisbasis-push: ophalen wat nu weg moet en het meteen weghalen, zodat niets dubbel gaat.
-- Wat door een storing meer dan 20 minuten te laat is, vervalt. Wie het huis heeft verlaten krijgt niets meer.
create or replace function public.tb_meld_pak(p_limit int default 200)
returns table (wie uuid, groep text, id text, titel text, tekst text)
language sql volatile security definer set search_path = '' as $$
  with nu as (
    select m.user_id, m.groep, m.id from public.tb_melding m where m.om <= now()
    order by m.om limit least(greatest(coalesce(p_limit, 200), 1), 1000) for update skip locked
  ), weg as (
    delete from public.tb_melding m using nu where m.user_id = nu.user_id and m.groep = nu.groep and m.id = nu.id
    returning m.*
  )
  select w.user_id, w.groep, w.id, w.titel, w.tekst from weg w
  where w.om > now() - interval '20 minutes' and exists (select 1 from public.tb_lid l where l.user_id = w.user_id and l.huis_id = w.huis_id);
$$;

-- 7. Rechten
revoke all on function public.tb_meld_sleutel() from public, anon, authenticated;
revoke all on function public.tb_toestel_zet(text, text, text) from public, anon, authenticated;
revoke all on function public.tb_toestel_weg(text) from public, anon, authenticated;
revoke all on function public.tb_meld_zet(jsonb) from public, anon, authenticated;
revoke all on function public.tb_meld_test() from public, anon, authenticated;
revoke all on function public.tb_meld_pak(int) from public, anon, authenticated;
grant execute on function public.tb_meld_sleutel() to authenticated;
grant execute on function public.tb_toestel_zet(text, text, text) to authenticated;
grant execute on function public.tb_toestel_weg(text) to authenticated;
grant execute on function public.tb_meld_zet(jsonb) to authenticated;
grant execute on function public.tb_meld_test() to authenticated;

-- 8. Planner: elke minuut kijken, elke nacht opruimen
select cron.unschedule(j.jobid) from cron.job j where j.jobname in ('thuisbasis-push', 'thuisbasis-opruimen');
select cron.schedule('thuisbasis-push', '* * * * *', $job$
  select net.http_post(
    url := 'https://fmnwgjmzfbdbnjvujciw.supabase.co/functions/v1/thuisbasis-push',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-tb-cron', c.cron_key),
    timeout_milliseconds := 15000
  )
  from public.tb_push c
  where c.id = 1 and (c.public_key is null or exists (select 1 from public.tb_melding m where m.om <= now()));
$job$);
select cron.schedule('thuisbasis-opruimen', '23 3 * * *', $job$
  delete from public.tb_melding m where m.om < now() - interval '1 day' or not exists (select 1 from public.tb_lid l where l.user_id = m.user_id and l.huis_id = m.huis_id);
  delete from cron.job_run_details d where d.end_time < now() - interval '1 day' and d.jobid in (select j.jobid from cron.job j where j.jobname like 'thuisbasis-%');
$job$);

-- 9. Zelftest met drie nepgebruikers. Alles binnen het binnenste blok wordt teruggedraaid.
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); u3 uuid := gen_random_uuid();
  h uuid; r jsonb; n int; k text := repeat('A', 87); a text := repeat('A', 22); basis jsonb;
  v date := (now() at time zone 'Europe/Amsterdam')::date;
  ok int := 0; totaal int := 0; fout text := '';
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email) values
      (u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb1@selftest.invalid'),
      (u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb2@selftest.invalid'),
      (u3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb3@selftest.invalid');
    basis := jsonb_build_object('vriestijd', '20:00', 'vries', jsonb_build_array(jsonb_build_object('dag', v + 1, 'tekst', 'Haal kip uit de vriezer')),
      'alle', '["dagplan", "gewoonte", "agenda.a"]'::jsonb, 'groepen', jsonb_build_object(
        'dagplan', jsonb_build_array(jsonb_build_object('id', 'b1', 'om', to_char((now() + interval '2 hours') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'titel', 'Tandarts', 'tekst', 'Begint om 16:00')),
        'agenda.a', jsonb_build_array(jsonb_build_object('id', 'w1', 'om', to_char((now() + interval '3 hours') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'titel', 'Wedstrijd', 'tekst', ''))));

    -- Zonder Thuisbasis kan er niets
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    totaal := totaal + 1;
    begin perform public.tb_toestel_zet('https://web.push.apple.com/zelftest-1', k, a); fout := fout || ' zonderhuis';
    exception when insufficient_privilege then ok := ok + 1; end;
    h := (public.tb_nieuw('Een') ->> 'huis')::uuid;
    insert into public.tb_lid (user_id, huis_id, naam) values (u2, h, 'Twee');

    -- Een onbekend adres wordt geweigerd
    totaal := totaal + 1;
    begin perform public.tb_toestel_zet('https://voorbeeld.nl/push.apple.com/x', k, a); fout := fout || ' adres';
    exception when invalid_parameter_value then ok := ok + 1; end;

    -- Zonder toestel wordt er niets klaargezet
    r := public.tb_meld_zet(basis);
    totaal := totaal + 1; if r = '{"mijn": 0, "huis": 0}'::jsonb and not exists (select 1 from public.tb_melding m where m.huis_id = h) then ok := ok + 1; else fout := fout || ' zondertoestel'; end if;

    -- Met toestel: drie meldingen, ontdooien om 20:00 Nederlandse tijd
    perform public.tb_toestel_zet('https://web.push.apple.com/zelftest-1', k, a); r := public.tb_meld_zet(basis);
    totaal := totaal + 1;
    if r = '{"mijn": 1, "huis": 1}'::jsonb and (select count(*) from public.tb_melding m where m.user_id = u1) = 3
       and (select m.om at time zone 'Europe/Amsterdam' from public.tb_melding m where m.user_id = u1 and m.groep = 'vries') = v + 1 + time '20:00' then ok := ok + 1; else fout := fout || ' klaarzetten'; end if;

    -- Een niet-bereikbare agenda blijft staan, een verwijderde agenda gaat weg
    perform public.tb_meld_zet(jsonb_set(basis, '{groepen}', '{"dagplan": []}'));
    select count(*) into n from public.tb_melding m where m.user_id = u1 and m.groep <> 'vries';
    perform public.tb_meld_zet(jsonb_set(jsonb_set(basis, '{groepen}', '{}'), '{alle}', '[]'));
    totaal := totaal + 1; if n = 1 and (select count(*) from public.tb_melding m where m.user_id = u1 and m.groep <> 'vries') = 0 then ok := ok + 1; else fout := fout || ' vervangen'; end if;
    perform public.tb_meld_zet(basis);

    -- Huisgenoot wijzigt het eten: verandert voor allebei, ieder op de eigen tijd. De privémeldingen van de ander blijven staan.
    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    perform public.tb_toestel_zet('https://web.push.apple.com/zelftest-2', k, a);
    perform public.tb_meld_zet(jsonb_build_object('vriestijd', '18:30', 'groepen', '{}'::jsonb, 'alle', '[]'::jsonb, 'vries', jsonb_build_array(jsonb_build_object('dag', v + 1, 'tekst', 'Haal zalm uit de vriezer'))));
    totaal := totaal + 1;
    if (select string_agg(to_char(m.om at time zone 'Europe/Amsterdam', 'HH24:MI') || ' ' || m.tekst, ', ' order by m.om) from public.tb_melding m where m.huis_id = h and m.groep = 'vries')
         = '18:30 Haal zalm uit de vriezer, 20:00 Haal zalm uit de vriezer' and (select count(*) from public.tb_melding m where m.user_id = u1) = 3 then ok := ok + 1; else fout := fout || ' samen'; end if;

    -- Uitgezet: dan niets voor mij, wel voor de ander
    perform public.tb_meld_zet(jsonb_build_object('vriestijd', null, 'groepen', '{}'::jsonb, 'alle', '[]'::jsonb, 'vries', basis -> 'vries'));
    totaal := totaal + 1; if (select array_agg(m.user_id) from public.tb_melding m where m.huis_id = h and m.groep = 'vries') = array[u1] then ok := ok + 1; else fout := fout || ' uitgezet'; end if;

    -- Versturen: precies één keer, te laat vervalt, na vertrek niets meer
    delete from public.tb_melding m where m.huis_id = h;
    totaal := totaal + 1;
    if public.tb_meld_test() then
      insert into public.tb_melding (user_id, huis_id, groep, id, om, titel, tekst) values
        (u1, h, 'dagplan', 'laat', now() - interval '2 hours', 'x', ''), (u1, h, 'dagplan', 'straks', now() + interval '1 minute', 'x', ''), (u3, h, 'dagplan', 'vreemd', now(), 'x', '');
      select count(*) into n from public.tb_meld_pak(1000) x where x.wie in (u1, u2, u3);
      if n = 1 and not exists (select 1 from public.tb_meld_pak(1000) x where x.wie in (u1, u2, u3)) and (select string_agg(m.id, ',') from public.tb_melding m where m.huis_id = h) = 'straks' then ok := ok + 1; else fout := fout || ' versturen'; end if;
    else fout := fout || ' test'; end if;

    -- Toestel afgemeld: alles weg
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    perform public.tb_toestel_weg('https://web.push.apple.com/zelftest-2'); perform public.tb_toestel_weg('https://web.push.apple.com/zelftest-1');
    totaal := totaal + 1;
    if (select count(*) from public.tb_toestel t where t.user_id in (u1, u2)) = 1 and not exists (select 1 from public.tb_melding m where m.user_id = u1) and not public.tb_meld_test() then ok := ok + 1; else fout := fout || ' afmelden'; end if;

    -- Rechten
    totaal := totaal + 1;
    if not has_table_privilege('authenticated', 'public.tb_push', 'select') and not has_table_privilege('authenticated', 'public.tb_toestel', 'select')
       and not has_table_privilege('authenticated', 'public.tb_melding', 'select') and not has_table_privilege('anon', 'public.tb_push', 'select')
       and not has_function_privilege('authenticated', 'public.tb_meld_pak(int)', 'execute') and not has_function_privilege('anon', 'public.tb_meld_zet(jsonb)', 'execute')
       and not has_function_privilege('anon', 'public.tb_toestel_zet(text, text, text)', 'execute') then ok := ok + 1; else fout := fout || ' rechten'; end if;

    raise exception using errcode = 'TBS01', message = 'terugdraaien';
  exception when sqlstate 'TBS01' then null;
  end;
  if ok <> totaal then
    raise exception 'Zelftest mislukt (% van % goed):%. Er is niets bewaard.', ok, totaal, fout;
  end if;
  perform set_config('thuisbasis.test', ok || ' van ' || totaal, false);
end $$;

notify pgrst, 'reload schema';

select 'Meldingen klaar. Zelftest: ' || current_setting('thuisbasis.test') || ' goed.' as resultaat;
