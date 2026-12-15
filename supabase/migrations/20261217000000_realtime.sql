-- Realtime für geteilte Profile (BACKEND-KONZEPT.md, Phase 5): Änderungen an "records" gehen an verbundene
-- Seiten (assets/shared/cloud.js), damit andere Geräte sie in ein, zwei Sekunden statt nach bis zu einer
-- Minute sehen. Realtime prüft für jeden Empfänger die Regeln von "records" (RLS wie bei REST) – wer einen
-- Eintrag nicht lesen darf, bekommt auch keine Meldung. Die Seite nimmt die Meldung nur als Anstoß und holt
-- die Daten weiter über REST. Nur diese eine Tabelle: Konten, Profile und Mitglieder bleiben draußen.
do $$
begin
  -- In Supabase gibt es die Veröffentlichung immer; ohne sie (andere Postgres-Instanz) wird sie angelegt
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table public.records;
