-- Realtime (Migration 20261217000000_realtime.sql): nur "records" wird veröffentlicht. Was ein Empfänger
-- davon sieht, entscheiden dieselben Regeln wie bei REST (roles.test.sql).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(2);

select results_eq(
  $$ select tablename::text collate "C" from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by 1 $$,
  $$ values ('records' collate "C") $$,
  'Realtime veröffentlicht aus public nur records');
select is(
  (select relrowsecurity from pg_class where oid = 'public.records'::regclass), true,
  'records hat RLS – Realtime filtert Meldungen damit je Empfänger');

select * from finish();
rollback;
