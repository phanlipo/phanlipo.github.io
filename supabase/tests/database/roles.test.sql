-- Rechte der geteilten Profile (Migration 20261215000000_profiles.sql): wer sieht und darf was.
-- Läuft mit `supabase test db` (pgTAP) in einer Transaktion, die am Ende zurückgerollt wird.
-- Eigene IDs (a0000000-…, 20000000-…), damit die Tests neben seed.sql laufen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(36);

-- Konten: Anna (Betreiberin), Ben, Cara, Dora (in keinem Profil)
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-00000000000a', 'anna@example.org', '{"role":"owner"}', '{"display_name":"Anna"}'),
  ('a0000000-0000-0000-0000-00000000000b', 'ben@example.org', '{}', '{}'),
  ('a0000000-0000-0000-0000-00000000000c', 'cara@example.org', '{}', '{}'),
  ('a0000000-0000-0000-0000-00000000000d', 'dora@example.org', '{}', '{}');

select results_eq($$ select display_name from accounts where id::text like 'a0000000-%' order by display_name $$,
  $$ values ('Anna'), ('ben'), ('cara'), ('dora') $$, 'neues Konto bekommt einen Namen (Metadaten, sonst vor dem @)');

-- ---------- Profile anlegen: nur die Betreiberin ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000b","app_metadata":{}}';
select throws_ok($$ insert into profiles (id, name) values ('20000000-0000-0000-0000-000000000001', 'Ben-Profil') $$,
  '42501', null, 'ohne Betreiber-Rolle kein neues Profil');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000a","app_metadata":{"role":"owner"}}';
select lives_ok($$ insert into profiles (id, name) values ('20000000-0000-0000-0000-000000000001', 'Familie') $$,
  'Betreiberin legt ein Profil an');
select results_eq($$ select role::text from members where profile_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values ('admin') $$, 'wer ein Profil anlegt, ist dort Admin');
select lives_ok($$ insert into members (profile_id, user_id, role) values
    ('20000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000b', 'editor'),
    ('20000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000c', 'viewer') $$,
  'Admin nimmt bestehende Konten auf');
select lives_ok($$ insert into topics (profile_id, app, topic, edit_scope) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'all'),
    ('20000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'own') $$,
  'Admin gibt Themen frei');

-- ---------- Sichtbarkeit ----------
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000d","app_metadata":{}}';
select is_empty($$ select 1 from profiles $$, 'wer in keinem Profil ist, sieht keine Profile');
select is_empty($$ select 1 from members $$, '… und keine Mitglieder');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000b","app_metadata":{}}';
select results_eq($$ select name from profiles $$, $$ values ('Familie') $$, 'Mitglied sieht sein Profil');
select results_eq($$ select count(*)::int from members $$, $$ values (3) $$, 'Mitglied sieht die anderen Mitglieder');

-- ---------- Einträge: Editor, Viewer, nicht freigegebene Themen ----------
select lives_ok($$ insert into records (profile_id, app, topic, key, payload) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'milk', '{"text":"x"}'),
    ('20000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'e1', '{"amount":1}') $$,
  'Editor legt Einträge an');
select results_eq($$ select created_by, version from records where key = 'milk' $$,
  $$ values ('a0000000-0000-0000-0000-00000000000b'::uuid, 1::bigint) $$, 'Verfasser und Version setzt der Server');
select throws_ok($$ insert into records (profile_id, app, topic, key) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'secret', 'x') $$,
  '42501', null, 'nicht freigegebenes Thema: kein Schreiben');
select throws_ok($$ update records set key = 'other' where key = 'milk' $$,
  'P0001', 'record_immutable', 'Schlüssel eines Eintrags bleibt fest');
select throws_ok($$ insert into records (profile_id, app, topic, key, payload) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'big', jsonb_build_object('t', repeat('x', 100001))) $$,
  '23514', null, 'Eintrag über 100 kB wird abgelehnt');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000c","app_metadata":{}}';
select results_eq($$ select count(*)::int from records $$, $$ values (2) $$, 'Viewer sieht die Einträge');
select throws_ok($$ insert into records (profile_id, app, topic, key) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'bread') $$,
  '42501', null, 'Viewer kann nichts anlegen');
select results_eq($$ with u as (update records set payload = '{}' where key = 'milk' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Viewer kann nichts ändern');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000d","app_metadata":{}}';
select is_empty($$ select 1 from records $$, 'Fremde sehen keine Einträge');

-- ---------- Rollen pro Thema ----------
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000a","app_metadata":{"role":"owner"}}';
select lives_ok($$ insert into topic_roles (profile_id, app, topic, user_id, role) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'a0000000-0000-0000-0000-00000000000c', 'editor'),
    ('20000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'a0000000-0000-0000-0000-00000000000c', 'editor') $$,
  'Admin gibt einer Person eine eigene Rolle im Thema');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000c","app_metadata":{}}';
select results_eq($$ with u as (update records set payload = '{"text":"y"}' where key = 'milk' returning version) select version from u $$,
  $$ values (2::bigint) $$, 'Rolle im Thema schlägt Profil-Rolle (Viewer → Editor), Version steigt');
select lives_ok($$ insert into records (profile_id, app, topic, key, payload) values
    ('20000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'e2', '{"amount":2}') $$,
  'Editor im Thema legt eigene Ausgabe an');
select results_eq($$ with u as (update records set payload = '{"amount":9}' where key = 'e1' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'edit_scope own: fremde Einträge bleiben gesperrt');
select results_eq($$ with u as (update records set payload = '{"amount":3}' where key = 'e2' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'edit_scope own: eigene Einträge änderbar');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000a","app_metadata":{"role":"owner"}}';
select lives_ok($$ update topics set default_role = 'viewer' where app = 'todo-notes' $$, 'Admin setzt Standardrolle im Thema');
select throws_ok($$ update topics set default_role = 'admin' where app = 'todo-notes' $$,
  '23514', null, 'Standardrolle im Thema kann nicht Admin sein');
select results_eq($$ with u as (update records set payload = '{"amount":0}' where key = 'e2' returning 1) select count(*)::int from u $$,
  $$ values (1) $$, 'Profil-Admin ändert auch fremde Einträge bei edit_scope own');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000b","app_metadata":{}}';
select throws_ok($$ insert into records (profile_id, app, topic, key) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'eggs') $$,
  '42501', null, 'Standardrolle im Thema schlägt Profil-Rolle (Editor → Viewer)');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000c","app_metadata":{}}';
select lives_ok($$ insert into records (profile_id, app, topic, key) values
    ('20000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'eggs') $$,
  'Rolle der Person schlägt Standardrolle im Thema');

-- ---------- Mitglieder verwalten ----------
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000b","app_metadata":{}}';
select throws_ok($$ insert into members (profile_id, user_id) values
    ('20000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'Editor kann niemanden aufnehmen');
select results_eq($$ with u as (update members set role = 'admin' where user_id = auth.uid() returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Editor kann sich nicht selbst zum Admin machen');
select results_eq($$ with d as (delete from profiles returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'Mitglied kann kein Profil löschen');
select results_eq($$ with d as (delete from members where user_id = auth.uid() returning 1) select count(*)::int from d $$,
  $$ values (1) $$, 'Mitglied kann ein Profil verlassen');

set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000a","app_metadata":{"role":"owner"}}';
select throws_ok($$ update members set role = 'editor' where user_id = auth.uid() $$,
  'P0001', 'last_admin', 'letzter Admin kann nicht herabgestuft werden');

-- ---------- Nicht angemeldet ----------
reset role;
set local role anon;
select throws_ok($$ select 1 from records $$, '42501', null, 'ohne Anmeldung kein Zugriff');

-- ---------- Profil löschen (auch der letzte Admin geht mit) ----------
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-00000000000a","app_metadata":{"role":"owner"}}';
select lives_ok($$ delete from profiles where id = '20000000-0000-0000-0000-000000000001' $$,
  'Betreiberin löscht ein Profil samt Mitgliedern, Themen und Einträgen');

select * from finish();
rollback;
