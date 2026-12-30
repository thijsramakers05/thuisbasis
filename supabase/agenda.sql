-- Thuisbasis: agenda-abonnementen lezen
-- Uitvoeren in Supabase → SQL Editor. Opnieuw uitvoeren kan geen kwaad. Eerst moet thuisbasis.sql zijn uitgevoerd.
-- Raakt niets van Gymbie aan: alles hieronder heet tb_…
--
-- Werking: een agenda-link (.ics) mag een website niet zelf openen. Daarom haalt Supabase hem op en geeft hem door.
--  - Alleen voor wie is ingelogd en in een Thuisbasis zit, hoogstens 60 keer per uur.
--  - Alleen https-links naar gewone internetadressen, en alleen als er echt een agenda achter zit.
--  - De link en de agenda worden hier niet bewaard.
-- Zet de standaard Supabase-uitbreiding "http" aan. Onderaan staat een zelftest die zichzelf terugdraait.

create extension if not exists http with schema extensions;

-- Hoe vaak iemand een agenda ophaalde
create table if not exists public.tb_ophaal (
  user_id uuid primary key references auth.users (id) on delete cascade,
  n       int not null default 0,
  van     timestamptz not null default now()
);
alter table public.tb_ophaal enable row level security;
revoke all on public.tb_ophaal from public, anon, authenticated;

create or replace function public.tb_agenda(p_url text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  aantal int;
  r record;
begin
  if me is null then raise exception 'niet ingelogd' using errcode = '28000'; end if;
  if public.tb_mijn_huis() is null then return jsonb_build_object('stand', 'mag_niet'); end if;
  -- Gewone naam met een punt erin en letters aan het eind: dus geen cijferadres, geen poort en geen inloggegevens in de link
  if p_url is null or length(p_url) > 2000 or p_url !~* '^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]([/?][^[:space:]]*)?$'
     or p_url ~* '^https://[^/?]*\.(local|localhost|internal|intranet|lan|home|corp|arpa)([/?]|$)' then
    return jsonb_build_object('stand', 'link');
  end if;
  insert into public.tb_ophaal as o (user_id, n) values (me, 1)
    on conflict (user_id) do update set
      n = case when o.van < now() - interval '1 hour' then 1 else o.n + 1 end,
      van = case when o.van < now() - interval '1 hour' then now() else o.van end
    returning o.n into aantal;
  if aantal > 60 then return jsonb_build_object('stand', 'te_vaak'); end if;
  begin
    perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '3000');
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6000');
    select h.status, h.content into r from extensions.http(('GET', p_url, array[('User-Agent', 'Mozilla/5.0 (compatible; Thuisbasis)')::extensions.http_header], null, null)::extensions.http_request) h;
  exception when others then return jsonb_build_object('stand', 'onbereikbaar');
  end;
  if r.status in (401, 403) then return jsonb_build_object('stand', 'dicht'); end if;
  if r.status in (404, 410) then return jsonb_build_object('stand', 'weg'); end if;
  if r.status <> 200 or r.content is null then return jsonb_build_object('stand', 'onbereikbaar'); end if;
  if position('BEGIN:VCALENDAR' in left(r.content, 200)) = 0 then return jsonb_build_object('stand', 'geen_agenda'); end if;
  if length(r.content) > 5000000 then return jsonb_build_object('stand', 'te_groot'); end if;
  return jsonb_build_object('stand', 'ok', 'tekst', r.content);
end $$;
revoke all on function public.tb_agenda(text) from public, anon, authenticated;
grant execute on function public.tb_agenda(text) to authenticated;

-- Zelftest met twee nepgebruikers. Alles binnen het binnenste blok wordt teruggedraaid.
do $$
declare
  u1 uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); x text; r record;
  ok int := 0; totaal int := 0; fout text := ''; net text := 'lukt nog niet. Probeer het in Thuisbasis, en geef deze tekst door als het daar ook niet lukt';
begin
  begin
    insert into auth.users (id, instance_id, aud, role, email) values
      (u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb1@selftest.invalid'),
      (u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'tb2@selftest.invalid');

    perform set_config('request.jwt.claims', '', true);
    totaal := totaal + 1;
    begin perform public.tb_agenda('https://voorbeeld.nl/a.ics'); fout := fout || ' zonderlogin';
    exception when invalid_authorization_specification then ok := ok + 1; end;

    perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated')::text, true);
    totaal := totaal + 1; if public.tb_agenda('https://voorbeeld.nl/a.ics') ->> 'stand' = 'mag_niet' then ok := ok + 1; else fout := fout || ' zonderhuis'; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    perform public.tb_nieuw('Een');
    foreach x in array array['http://voorbeeld.nl/a.ics', 'https://127.0.0.1/a', 'https://localhost/a', 'https://a.internal/a', 'https://voorbeeld.nl:5432/a', 'https://ik:geheim@voorbeeld.nl/a', 'file:///etc/passwd', 'https://voorbeeld.nl/a b', 'https://[::1]/a', 'https://2130706433/a', ''] loop
      totaal := totaal + 1; if public.tb_agenda(x) ->> 'stand' = 'link' then ok := ok + 1; else fout := fout || ' link(' || x || ')'; end if;
    end loop;

    insert into public.tb_ophaal (user_id, n) values (u1, 60);
    totaal := totaal + 1; if public.tb_agenda('https://voorbeeld.nl/a.ics') ->> 'stand' = 'te_vaak' then ok := ok + 1; else fout := fout || ' tevaak'; end if;

    totaal := totaal + 1;
    if not has_function_privilege('anon', 'public.tb_agenda(text)', 'execute') and has_function_privilege('authenticated', 'public.tb_agenda(text)', 'execute')
       and not has_table_privilege('authenticated', 'public.tb_ophaal', 'select') then ok := ok + 1; else fout := fout || ' rechten'; end if;

    -- Eén keer echt iets ophalen: het proefbestand van Thuisbasis zelf
    delete from public.tb_ophaal o where o.user_id = u1;
    if public.tb_agenda('https://thijsramakers05.github.io/thuisbasis/supabase/proef.ics') ->> 'stand' = 'ok' then net := 'werkt'; end if;

    raise exception using errcode = 'TBS01', message = 'terugdraaien';
  exception when sqlstate 'TBS01' then null;
  end;
  if ok <> totaal then
    raise exception 'Zelftest mislukt (% van % goed):%. Er is niets bewaard.', ok, totaal, fout;
  end if;
  perform set_config('thuisbasis.test', ok || ' van ' || totaal || ' goed. Ophalen van internet ' || net, false);
end $$;

notify pgrst, 'reload schema';

select 'Agenda-links klaar. Zelftest: ' || current_setting('thuisbasis.test') || '.' as resultaat;
