-- Dateien (Migration 20261219000000_files.sql): Pfad → Thema, Rechte wie bei records, Regeln auf storage.objects.
-- Eigene IDs (e0000000-…, 50000000-…), damit die Tests neben den anderen laufen. Die Regeln auf storage.objects
-- nur, wenn es die Tabelle gibt (Supabase); sonst werden sie übersprungen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(26);

-- Uta (Admin), Vic (Editor), Wim (Viewer), Xia (in keinem Profil), Yul (Editor)
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('e0000000-0000-0000-0000-000000000001', 'uta@example.org', '{}', '{"display_name":"Uta"}'),
  ('e0000000-0000-0000-0000-000000000002', 'vic@example.org', '{}', '{"display_name":"Vic"}'),
  ('e0000000-0000-0000-0000-000000000003', 'wim@example.org', '{}', '{"display_name":"Wim"}'),
  ('e0000000-0000-0000-0000-000000000004', 'xia@example.org', '{}', '{"display_name":"Xia"}'),
  ('e0000000-0000-0000-0000-000000000005', 'yul@example.org', '{}', '{"display_name":"Yul"}');
insert into profiles (id, name, created_by) values ('50000000-0000-0000-0000-000000000001', 'Büro', null);
insert into members (profile_id, user_id, role) values
  ('50000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'admin'),
  ('50000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'editor'),
  ('50000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003', 'viewer'),
  ('50000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000005', 'editor');
insert into topics (profile_id, app, topic, edit_scope) values
  ('50000000-0000-0000-0000-000000000001', 'todo-notes', 'notes', 'all'),
  ('50000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'own');

-- ---------- Pfad → Thema ----------
select results_eq($$ select * from file_topic('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-abc123') $$,
  $$ values ('50000000-0000-0000-0000-000000000001'::uuid, 'todo-notes', 'notes') $$, 'Profil, App und Thema aus dem Pfad');
select results_eq($$ select profile_id from file_topic('avatars', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-abc123') $$,
  $$ values (null::uuid) $$, 'anderer Bucket: nichts');
select results_eq($$ select profile_id from file_topic('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/../x') $$,
  $$ values (null::uuid) $$, 'fremde Zeichen in der Datei-ID: nichts');
select results_eq($$ select profile_id from file_topic('files', '50000000-0000-0000-0000-000000000001/todo-notes/f-abc123') $$,
  $$ values (null::uuid) $$, 'ohne Thema: nichts');

-- Bucket (als Datenbank-Admin: storage.buckets hat RLS, Angemeldete sehen keine Buckets – der Storage-Dienst liest
-- sie selbst). public und file_size_limit legt erst der Storage-Dienst an (fehlen sie: privat, Grenze des Projekts)
select * from (select case when to_regclass('storage.buckets') is null
  then collect_tap(skip('storage.buckets fehlt (nur Datenbank ohne Storage)', 1))
  else collect_tap(results_eq($$ select (to_jsonb(b) ->> 'public') is distinct from 'true', coalesce((to_jsonb(b) ->> 'file_size_limit')::bigint, 10485760)
      from storage.buckets b where id = 'files' $$,
    $$ values (true, 10485760::bigint) $$, 'Bucket „files“: privat, höchstens 10 MB je Datei'))
  end) x;

-- ---------- Rechte ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select is(file_role('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-1'), 'editor'::member_role, 'Rolle im Thema der Datei');
select is(file_role('files', '50000000-0000-0000-0000-000000000001/todo-notes/other/f-1'), null::member_role, 'nicht freigegebenes Thema: kein Zugriff');
select ok(can_write_file('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-1', 'e0000000-0000-0000-0000-000000000005'),
  'edit_scope all: Editor schreibt auch Dateien anderer');
select ok(not can_write_file('files', '50000000-0000-0000-0000-000000000001/split-costs/expenses/f-1', 'e0000000-0000-0000-0000-000000000005'),
  'edit_scope own: Editor nicht die Dateien anderer …');
select ok(can_write_file('files', '50000000-0000-0000-0000-000000000001/split-costs/expenses/f-1', auth.uid()),
  '… aber eigene');
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select ok(not can_write_file('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-1', auth.uid()), 'wer nur ansieht, schreibt nicht');
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000004","app_metadata":{}}';
select is(file_role('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-1'), null::member_role, 'wer nicht im Profil ist: kein Zugriff');
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","app_metadata":{}}';
select ok(can_write_file('files', '50000000-0000-0000-0000-000000000001/split-costs/expenses/f-1', 'e0000000-0000-0000-0000-000000000005'),
  'Admin schreibt alle Dateien');

-- ---------- Regeln auf storage.objects ----------
-- Neuere Storage-Fassungen verbieten Löschen per SQL außerhalb des Dienstes; die Tests prüfen nur die Regeln
set local storage.allow_delete_query = 'true';
set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 4))
  else collect_tap(
    lives_ok($$ insert into storage.objects (bucket_id, name, owner)
        values ('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-vic1', auth.uid()) $$,
      'Editor lädt eine Datei ins freigegebene Thema'),
    throws_ok($$ insert into storage.objects (bucket_id, name, owner)
        values ('files', '50000000-0000-0000-0000-000000000001/todo-notes/other/f-vic2', auth.uid()) $$,
      '42501', null, 'nicht freigegebenes Thema: kein Hochladen'),
    throws_ok($$ insert into storage.objects (bucket_id, name, owner)
        values ('files', 'irgendwo/f-vic3', auth.uid()) $$,
      '42501', null, 'Pfad in fremder Form: kein Hochladen'),
    results_eq($$ select count(*)::int from storage.objects where bucket_id = 'files' $$, $$ values (1) $$,
      'Mitglieder sehen die Dateien im Thema'))
  end) x;

set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 4))
  else collect_tap(
    results_eq($$ select name from storage.objects where bucket_id = 'files' $$,
      $$ values ('50000000-0000-0000-0000-000000000001/todo-notes/notes/f-vic1') $$, 'wer nur ansieht, lädt Dateien herunter'),
    throws_ok($$ insert into storage.objects (bucket_id, name, owner)
        values ('files', '50000000-0000-0000-0000-000000000001/todo-notes/notes/f-wim1', auth.uid()) $$,
      '42501', null, '… aber nicht hoch'),
    is_empty($$ delete from storage.objects where bucket_id = 'files' returning 1 $$, '… und löscht nichts'),
    is_empty($$ update storage.objects set name = name where bucket_id = 'files' returning 1 $$, 'Dateien ändert niemand'))
  end) x;

set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000004","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 1))
  else collect_tap(is_empty($$ select 1 from storage.objects where bucket_id = 'files' $$, 'wer nicht im Profil ist, sieht keine Dateien'))
  end) x;

set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000005","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 2))
  else collect_tap(
    lives_ok($$ insert into storage.objects (bucket_id, name, owner)
        values ('files', '50000000-0000-0000-0000-000000000001/split-costs/expenses/f-yul1', auth.uid()) $$,
      'Editor lädt in ein Thema mit edit_scope own'),
    results_eq($$ with d as (delete from storage.objects where name like '%/todo-notes/notes/f-vic1' returning 1) select count(*)::int from d $$,
      $$ values (1) $$, 'edit_scope all: Editor löscht auch Dateien anderer'))
  end) x;

set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 1))
  else collect_tap(is_empty($$ delete from storage.objects where name like '%/split-costs/expenses/f-yul1' returning 1 $$,
    'edit_scope own: Editor löscht keine Dateien anderer'))
  end) x;

set local request.jwt.claims = '{"sub":"e0000000-0000-0000-0000-000000000001","app_metadata":{}}';
select * from (select case when to_regclass('storage.objects') is null
  then collect_tap(skip('storage.objects fehlt (nur Datenbank ohne Storage)', 1))
  else collect_tap(results_eq($$ with d as (delete from storage.objects where name like '%/split-costs/expenses/f-yul1' returning 1) select count(*)::int from d $$,
    $$ values (1) $$, 'Admin löscht alle Dateien'))
  end) x;

select * from finish();
rollback;
