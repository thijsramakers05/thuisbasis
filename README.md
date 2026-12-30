# Thuisbasis

Persoonlijk dashboard voor dag, week, avondeten en boodschappen. De gegevens staan achter een login in Supabase, niet in deze map.

Eenmalig instellen in de SQL Editor van Supabase, in deze volgorde:

1. `supabase/thuisbasis.sql`: het dashboard zelf
2. `supabase/agenda.sql`: abonnementen op agenda's
3. `supabase/slaap.sql`: slaap en stappen uit Garmin
4. `supabase/melding.sql`: meldingen, samen met de Edge Function `thuisbasis-push` (`supabase/thuisbasis-push.ts`, met Verify JWT uit)
