-- Thuisbasis: slaap, stappen en actieve minuten uit Garmin
-- Uitvoeren in Supabase → SQL Editor. Opnieuw uitvoeren kan geen kwaad. Eerst moet thuisbasis.sql zijn uitgevoerd.
-- Verandert niets aan Gymbie: alles hieronder heet tb_…
--
-- Werking: de iPhone-opdracht van Gymbie levert het dagoverzicht van Garmin af bij de functie garmin_drop van Gymbie.
-- Die kan het overzicht doorgeven aan tb_garmin hieronder. Zolang Gymbie dat niet doet, gebeurt er niets.
--  - Alleen voor wie in een Thuisbasis zit. Van andere Gymbie-gebruikers wordt niets bewaard.
--  - Bewaard worden per dag: uren slaap, stappen, stappendoel en actieve minuten. Privé: ook huisgenoten zien het niet.
--  - Niemand kan deze functie zelf aanroepen, ook niet met een login. Alleen andere functies in de database kunnen dat.

-- Een getal tussen 0 en p_max, of null
create or replace function public.tb_getal(p jsonb, p_max numeric) returns numeric
language sql immutable set search_path = '' as $$
  select case when p #>> '{}' ~ '^\d{1,12}(\.\d{1,9})?$' and (p #>> '{}')::numeric <= p_max then (p #>> '{}')::numeric end;
$$;

-- p_dagen: lijst met dagoverzichten zoals Garmin ze geeft. Geeft terug hoeveel dagen er nieuw of gewijzigd zijn.
create or replace function public.tb_garmin(p_user uuid, p_dagen jsonb) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  nu timestamp := now() at time zone 'Europe/Amsterdam';
  e jsonb; d date; ms numeric; meet jsonb; oud jsonb; uit jsonb; n int := 0;
begin
  if p_user is null or p_dagen is null or jsonb_typeof(p_dagen) <> 'array' then return 0; end if;
  if not exists (select 1 from public.tb_lid l where l.user_id = p_user) then return 0; end if;
  for e in select x.v from jsonb_array_elements(p_dagen) with ordinality as x(v, i) where x.i <= 40 and jsonb_typeof(x.v) = 'object' loop
    begin
      if coalesce(e ->> 'calendarDate', '') !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
      d := (e ->> 'calendarDate')::date;
    exception when others then continue;
    end;
    if d < nu::date - 40 or d > nu::date + 1 then continue; end if;
    -- De nacht staat bij de dag waarop je wakker werd, van inslapen tot opstaan
    select sum(public.tb_getal(a.v -> 'durationInMillis', 86400000)) into ms
      from jsonb_array_elements(case when jsonb_typeof(e #> '{bodyBattery,activityEvents}') = 'array' then e #> '{bodyBattery,activityEvents}' else '[]'::jsonb end) as a(v)
      where a.v ->> 'eventType' = 'SLEEP';
    meet := jsonb_strip_nulls(jsonb_build_object(
      'slaap', case when ms > 0 and ms <= 86400000 then round(ms / 3600000, 1) end,
      'stappen', public.tb_getal(e #> '{movement,steps,value}', 200000),
      'minuten', public.tb_getal(e #> '{intensityMinutes,moderate}', 1440) + public.tb_getal(e #> '{intensityMinutes,vigorous}', 1440)));
    if meet = '{}'::jsonb then continue; end if;
    meet := meet || jsonb_strip_nulls(jsonb_build_object('doel', nullif(public.tb_getal(e #> '{movement,steps,goal}', 200000), 0), 'om', case when d = nu::date then to_char(nu, 'HH24:MI') end, 'bron', 'garmin'));

    select i.data into oud from public.tb_items i where i.user_id = p_user and i.soort = 'dag' and i.id = d::text;
    if oud ? 'vb' then oud := null; end if; -- voorbeeldgegevens maken plaats voor echte
    uit := (coalesce(oud, '{}'::jsonb) - 'om') || meet;
    if uit is not distinct from oud then continue; end if;
    insert into public.tb_items (user_id, soort, id, data) values (p_user, 'dag', d::text, uit)
      on conflict (bak, soort, id) do update set data = excluded.data, weg = false;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.tb_getal(jsonb, numeric) from public, anon, authenticated;
revoke all on function public.tb_garmin(uuid, jsonb) from public, anon, authenticated;

-- Zelftest met twee nepgebruikers. Alles binnen het binnenste blok wordt teruggedraaid.
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); h uuid; n int; x jsonb;
  v date := (now() at time zone 'Europe/Amsterdam')::date;
  dag jsonb; ok int := 0; totaal int := 0; fout text := '';
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email) values
      (u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb1@selftest.invalid'),
      (u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb2@selftest.invalid');
    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    h := (public.tb_nieuw('Een') ->> 'huis')::uuid;
    dag := jsonb_build_object('calendarDate', v - 1, 'movement', '{"steps": {"goal": 12000, "value": 7658}}'::jsonb, 'intensityMinutes', '{"moderate": 10, "vigorous": 5}'::jsonb,
      'bodyBattery', '{"activityEvents": [{"eventType": "SLEEP", "durationInMillis": 26040000}, {"eventType": "NAP", "durationInMillis": 3600000}]}'::jsonb);

    n := public.tb_garmin(u1, jsonb_build_array(dag));
    select i.data into x from public.tb_items i where i.user_id = u1 and i.soort = 'dag' and i.id = (v - 1)::text;
    totaal := totaal + 1; if n = 1 and x = '{"slaap": 7.2, "stappen": 7658, "minuten": 15, "doel": 12000, "bron": "garmin"}'::jsonb then ok := ok + 1; else fout := fout || ' bewaren'; end if;
    totaal := totaal + 1; if public.tb_garmin(u1, jsonb_build_array(dag)) = 0 then ok := ok + 1; else fout := fout || ' dubbel'; end if;

    -- Later op de dag: nieuwe stappen erbij, slaap blijft staan als die nu ontbreekt
    perform public.tb_garmin(u1, jsonb_build_array(jsonb_build_object('calendarDate', v - 1, 'movement', '{"steps": {"value": 9000}}'::jsonb)));
    select i.data into x from public.tb_items i where i.user_id = u1 and i.soort = 'dag' and i.id = (v - 1)::text;
    totaal := totaal + 1; if x ->> 'stappen' = '9000' and x ->> 'slaap' = '7.2' and x ->> 'doel' = '12000' then ok := ok + 1; else fout := fout || ' bijwerken'; end if;

    -- Vandaag krijgt het tijdstip van afleveren mee
    perform public.tb_garmin(u1, jsonb_build_array(dag || jsonb_build_object('calendarDate', v)));
    totaal := totaal + 1; if exists (select 1 from public.tb_items i where i.user_id = u1 and i.id = v::text and i.data ->> 'om' ~ '^\d\d:\d\d$') then ok := ok + 1; else fout := fout || ' tijdstip'; end if;

    -- Rare gegevens doen niets en geven geen fout
    n := public.tb_garmin(u1, '[1, "x", null, {}, {"calendarDate": "2026-02-31"}, {"calendarDate": "gisteren"}, {"calendarDate": "1999-01-01", "movement": {"steps": {"value": 5}}}]'::jsonb)
       + public.tb_garmin(u1, jsonb_build_array(jsonb_build_object('calendarDate', v - 2, 'movement', '{"steps": {"value": "veel"}}'::jsonb, 'bodyBattery', '{"activityEvents": "geen"}'::jsonb)))
       + public.tb_garmin(u1, '{"fout": true}'::jsonb) + public.tb_garmin(u1, null) + public.tb_garmin(null, jsonb_build_array(dag));
    totaal := totaal + 1; if n = 0 then ok := ok + 1; else fout := fout || ' troep'; end if;

    -- Wie geen Thuisbasis heeft: niets bewaren
    totaal := totaal + 1; if public.tb_garmin(u2, jsonb_build_array(dag)) = 0 and not exists (select 1 from public.tb_items i where i.user_id = u2) then ok := ok + 1; else fout := fout || ' zonderhuis'; end if;

    -- Een huisgenoot ziet het niet
    insert into public.tb_lid (user_id, huis_id, naam) values (u2, h, 'Twee');
    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.tb_items;
    execute 'reset role';
    totaal := totaal + 1; if n = 0 then ok := ok + 1; else fout := fout || ' prive'; end if;

    totaal := totaal + 1;
    if not has_function_privilege('anon', 'public.tb_garmin(uuid, jsonb)', 'execute') and not has_function_privilege('authenticated', 'public.tb_garmin(uuid, jsonb)', 'execute')
      then ok := ok + 1; else fout := fout || ' rechten'; end if;

    raise exception using errcode = 'TBS01', message = 'terugdraaien';
  exception when sqlstate 'TBS01' then null;
  end;
  if ok <> totaal then
    raise exception 'Zelftest mislukt (% van % goed):%. Er is niets bewaard.', ok, totaal, fout;
  end if;
  perform set_config('thuisbasis.test', ok || ' van ' || totaal, false);
end $$;

select 'Slaap en beweging klaar. Zelftest: ' || current_setting('thuisbasis.test') || ' goed.' as resultaat;
