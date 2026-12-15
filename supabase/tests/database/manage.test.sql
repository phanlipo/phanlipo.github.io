-- Verwaltung in der App (Migration 20261216000000_find_account.sql): Konten über die Adresse finden,
-- Mitglieder aufnehmen, Rollen ändern, umbenennen, verlassen, löschen – mit den Rechten aus roles.test.sql.
-- Eigene IDs (b0000000-…, 30000000-…), damit die Tests neben seed.sql und roles.test.sql laufen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

-- Eva (Betreiberin), Finn (Admin), Gina (Editor), Hugo (noch in keinem Profil)
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('b0000000-0000-0000-0000-00000000000e', 'eva@example.org', '{"role":"owner"}', '{"display_name":"Eva"}'),
  ('b0000000-0000-0000-0000-00000000000f', 'finn@example.org', '{}', '{"display_name":"Finn"}'),
  ('b0000000-0000-0000-0000-000000000001', 'gina@example.org', '{}', '{"display_name":"Gina"}'),
  ('b0000000-0000-0000-0000-000000000002', 'Hugo@Example.org', '{}', '{"display_name":"Hugo"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-00000000000e","app_metadata":{"role":"owner"}}';
select lives_ok($$ insert into profiles (id, name) values ('30000000-0000-0000-0000-000000000001', 'Verein') $$,
  'Betreiberin legt ein Profil an');
select results_eq($$ select display_name from find_account(' hugo@example.ORG ') $$, $$ values ('Hugo') $$,
  'Betreiberin findet ein Konto über die Adresse (Groß/klein und Leerzeichen egal)');
select is_empty($$ select 1 from find_account('niemand@example.org') $$, 'unbekannte Adresse: nichts');
select lives_ok($$ insert into members (profile_id, user_id, role) values
    ('30000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-00000000000f', 'admin'),
    ('30000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'editor') $$,
  'Betreiberin nimmt Finn als Admin und Gina als Editor auf');

-- Admin
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-00000000000f","app_metadata":{}}';
select results_eq($$ select display_name from find_account('hugo@example.org') $$, $$ values ('Hugo') $$,
  'Admin eines Profils findet Konten');
select lives_ok($$ insert into members (profile_id, user_id, role) values
    ('30000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'viewer') $$,
  'Admin nimmt Hugo auf');
select lives_ok($$ update members set role = 'editor' where user_id = 'b0000000-0000-0000-0000-000000000002' $$,
  'Admin ändert eine Rolle');
select results_eq($$ select a.display_name, m.role::text from members m join accounts a on a.id = m.user_id
    where m.profile_id = '30000000-0000-0000-0000-000000000001' order by a.display_name $$,
  $$ values ('Eva', 'admin'), ('Finn', 'admin'), ('Gina', 'editor'), ('Hugo', 'editor') $$,
  'Mitglieder mit Namen und Rollen');
select lives_ok($$ update profiles set name = 'Fußballverein' where id = '30000000-0000-0000-0000-000000000001' $$,
  'Admin benennt das Profil um');
delete from profiles where id = '30000000-0000-0000-0000-000000000001';
select results_eq($$ select count(*)::int from profiles where id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values (1) $$, 'Admin löscht kein Profil (Zeile bleibt, RLS lässt sie aus)');

-- Editor
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-000000000001","app_metadata":{}}';
select is_empty($$ select 1 from find_account('eva@example.org') $$, 'Editor findet keine Konten');
update profiles set name = 'Gina-Club' where id = '30000000-0000-0000-0000-000000000001';
select results_eq($$ select name from profiles where id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('Fußballverein') $$, 'Editor benennt nicht um');
select lives_ok($$ delete from members where user_id = 'b0000000-0000-0000-0000-000000000001' $$, 'Editor verlässt das Profil');
select is_empty($$ select 1 from profiles where id = '30000000-0000-0000-0000-000000000001' $$, '… und sieht es danach nicht mehr');

-- Nicht angemeldet: die Funktion gibt es gar nicht
set local role anon;
select throws_ok($$ select * from find_account('eva@example.org') $$, '42501', null, 'ohne Anmeldung kein Zugriff');

-- Betreiberin löscht das Profil
set local role authenticated;
set local request.jwt.claims = '{"sub":"b0000000-0000-0000-0000-00000000000e","app_metadata":{"role":"owner"}}';
delete from profiles where id = '30000000-0000-0000-0000-000000000001';
select is_empty($$ select 1 from members where profile_id = '30000000-0000-0000-0000-000000000001' $$,
  'Profil gelöscht, Mitgliedschaften mit');

select * from finish();
rollback;
