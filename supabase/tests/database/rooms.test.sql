-- Räume (Migration 20261218000000_rooms.sql): Geräte mit Schlüsseln, verschlüsseltes Postfach, Zutritt zu den
-- Realtime-Räumen. Eigene IDs (c0000000-…, 40000000-…), damit die Tests neben den anderen laufen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(39);

-- Ida (Admin), Jan (Editor), Kim (Viewer), Lea (in keinem Profil), Mo (Betreiberin, kein Mitglied)
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('c0000000-0000-0000-0000-000000000001', 'ida@example.org', '{}', '{"display_name":"Ida"}'),
  ('c0000000-0000-0000-0000-000000000002', 'jan@example.org', '{}', '{"display_name":"Jan"}'),
  ('c0000000-0000-0000-0000-000000000003', 'kim@example.org', '{}', '{"display_name":"Kim"}'),
  ('c0000000-0000-0000-0000-000000000004', 'lea@example.org', '{}', '{"display_name":"Lea"}'),
  ('c0000000-0000-0000-0000-000000000005', 'mo@example.org', '{"role":"owner"}', '{"display_name":"Mo"}');
insert into profiles (id, name, created_by) values ('40000000-0000-0000-0000-000000000001', 'Haus', null);
insert into members (profile_id, user_id, role) values
  ('40000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'admin'),
  ('40000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'editor'),
  ('40000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'viewer');
insert into topics (profile_id, app, topic) values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio');

-- Ein gültiger öffentlicher Schlüssel (Form: base64url, 87 Zeichen)
create temp table k (n int, key text);
insert into k select n, 'B' || repeat(chr(64 + n), 86) from generate_series(1, 20) n;
grant select on k to authenticated;

-- ---------- Geräte ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select lives_ok($$ insert into devices (profile_id, app, topic, device_id, user_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'jan0000000000000a', 'c0000000-0000-0000-0000-000000000001', key from k where n = 1 $$,
  'Mitglied meldet ein Gerät an');
select results_eq($$ select user_id from devices where device_id = 'jan0000000000000a' $$,
  $$ values ('c0000000-0000-0000-0000-000000000002'::uuid) $$, 'das Konto des Geräts setzt der Server (nicht wählbar)');
select throws_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'jan0000000000000b', 'kein schlüssel') $$,
  '23514', null, 'nur ein Schlüssel in der erwarteten Form');
select throws_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'secret', 'jan0000000000000c', key from k where n = 2 $$,
  '42501', null, 'nicht freigegebenes Thema: kein Gerät');
select throws_ok($$ update devices set public_key = (select key from k where n = 3) where device_id = 'jan0000000000000a' $$,
  '42501', null, 'den Schlüssel eines Geräts kann niemand austauschen');
select lives_ok($$ update devices set seen_at = now() where device_id = 'jan0000000000000a' $$, '„zuletzt da“ setzt das Gerät selbst');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select lives_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'kim0000000000000a', key from k where n = 4 $$,
  'auch wer nur ansieht, meldet ein Gerät an (empfängt Nachrichten)');
select results_eq($$ select count(*)::int from devices $$, $$ values (2) $$, 'Mitglieder sehen die Geräte im Thema');
select is_empty($$ update devices set seen_at = now() where device_id = 'jan0000000000000a' returning 1 $$,
  'fremde Geräte bleiben unverändert');
select is_empty($$ delete from devices where device_id = 'jan0000000000000a' returning 1 $$,
  'fremde Geräte abmelden: nur Admins');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000004","app_metadata":{}}';
select is_empty($$ select 1 from devices $$, 'wer nicht im Profil ist, sieht keine Geräte');
select throws_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'lea0000000000000a', key from k where n = 5 $$,
  '42501', null, '… und meldet keins an');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000005","app_metadata":{"role":"owner"}}';
select throws_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'mo00000000000000a', key from k where n = 6 $$,
  '42501', null, 'Geräte nur für Mitglieder (auch nicht für die Betreiberin ohne Mitgliedschaft)');

-- Höchstens 10 Geräte je Konto: das am längsten nicht gesehene geht
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000001","app_metadata":{}}';
select lives_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'ida00000000000' || lpad(n::text, 3, '0'), key from k where n between 7 and 17 $$,
  'elf Geräte nacheinander');
select results_eq($$ select count(*)::int from devices where user_id = auth.uid() $$, $$ values (10) $$, 'es bleiben 10');

-- ---------- Postfach ----------
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select lives_ok($$ insert into mailbox (profile_id, app, topic, sender, sender_device, recipient, recipient_device, ref, body, expires_at)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'c0000000-0000-0000-0000-000000000003', 'jan0000000000000a',
            'c0000000-0000-0000-0000-000000000003', 'ida00000000000017', 'm1', 'E1.abc.def.ghi', now() - interval '1 day') $$,
  'Editor legt eine verschlüsselte Nachricht für ein Gerät ab');
select results_eq($$ select sender, recipient, expires_at > now() + interval '29 days' from mailbox where ref = 'm1' $$,
  $$ values ('c0000000-0000-0000-0000-000000000002'::uuid, 'c0000000-0000-0000-0000-000000000001'::uuid, true) $$,
  'Absender, Empfänger und Ablauf (30 Tage) setzt der Server');
select throws_ok($$ insert into mailbox (profile_id, app, topic, sender_device, recipient_device, ref, body)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'kim0000000000000a', 'ida00000000000017', 'm2', 'E1.abc') $$,
  'P0001', 'unknown_sender_device', 'nur mit einem eigenen Gerät als Absender');
select throws_ok($$ insert into mailbox (profile_id, app, topic, sender_device, recipient_device, ref, body)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'jan0000000000000a', 'ida00000000000017', 'm3', 'Hallo Ida') $$,
  '23514', null, 'Klartext nimmt die Datenbank nicht an');
select throws_ok($$ insert into mailbox (profile_id, app, topic, sender_device, recipient_device, ref, body)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'jan0000000000000a', 'unbekannt00000000', 'm4', 'E1.abc') $$,
  'P0001', 'unknown_device', 'nur an angemeldete Geräte');
select results_eq($$ select count(*)::int from mailbox $$, $$ values (1) $$, 'der Absender sieht, was noch nicht abgeholt ist');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select throws_ok($$ insert into mailbox (profile_id, app, topic, sender_device, recipient_device, ref, body)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'kim0000000000000a', 'ida00000000000017', 'm5', 'E1.abc') $$,
  '42501', null, 'wer nur ansieht, schreibt nichts');
select is_empty($$ select 1 from mailbox $$, 'fremde Nachrichten sieht niemand sonst');
select is_empty($$ delete from mailbox returning 1 $$, '… und löscht sie auch nicht');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000001","app_metadata":{}}';
select results_eq($$ select body from mailbox where recipient_device = 'ida00000000000017' $$, $$ values ('E1.abc.def.ghi') $$,
  'der Empfänger holt seine Nachricht ab');
select results_eq($$ with d as (delete from mailbox where ref = 'm1' returning 1) select count(*)::int from d $$, $$ values (1) $$,
  '… und löscht sie danach');

-- Profil verlassen: Geräte und Nachrichten an sie gehen mit
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select lives_ok($$ insert into devices (profile_id, app, topic, device_id, public_key)
    select '40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'kim0000000000000b', key from k where n = 18 $$, 'zweites Gerät');
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select lives_ok($$ insert into mailbox (profile_id, app, topic, sender_device, recipient_device, ref, body)
    values ('40000000-0000-0000-0000-000000000001', 'intercom', 'radio', 'jan0000000000000a', 'kim0000000000000b', 'm6', 'E1.x') $$,
  'Nachricht an Kim');
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000003","app_metadata":{}}';
select lives_ok($$ delete from members where user_id = auth.uid() $$, 'Kim verlässt das Profil');
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select results_eq($$ select (select count(*)::int from devices where device_id like 'kim%'), (select count(*)::int from mailbox) $$,
  $$ values (0, 0) $$, 'ihre Geräte und die Nachrichten an sie sind weg');

-- ---------- Realtime-Räume ----------
select is(room_role('room:intercom:radio:40000000-0000-0000-0000-000000000001'), 'editor'::member_role, 'Raum des Themas: Rolle im Thema');
select is(room_role('room:intercom:other:40000000-0000-0000-0000-000000000001'), null::member_role, 'nicht freigegebenes Thema: kein Zutritt');
select is(room_role('records-40000000000000000000000000000001'), null::member_role, 'andere Kanalnamen: kein Zutritt');
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000004","app_metadata":{}}';
select is(room_role('room:intercom:radio:40000000-0000-0000-0000-000000000001'), null::member_role, 'wer nicht im Profil ist, kommt nicht hinein');

-- Die Regeln an realtime.messages (nur wenn der Realtime-Dienst die Tabelle angelegt hat): Realtime setzt beim
-- Beitreten realtime.topic und prüft, ob die Person dort lesen (empfangen) und schreiben (senden) dürfte
set local realtime.topic = 'room:intercom:radio:40000000-0000-0000-0000-000000000001';
select * from (select case when to_regclass('realtime.messages') is null
  then collect_tap(skip('realtime.messages fehlt (nur Datenbank ohne Realtime)', 1))
  else collect_tap(throws_ok($$ insert into realtime.messages (topic, extension) values (realtime.topic(), 'broadcast') $$,
    '42501', null, 'wer nicht im Profil ist, sendet nicht in den Raum'))
  end) x;
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-000000000002","app_metadata":{}}';
select * from (select case when to_regclass('realtime.messages') is null
  then collect_tap(skip('realtime.messages fehlt (nur Datenbank ohne Realtime)', 3))
  else collect_tap(
    lives_ok($$ insert into realtime.messages (topic, extension) values (realtime.topic(), 'broadcast') $$, 'Mitglied sendet in den Raum (Broadcast)'),
    lives_ok($$ insert into realtime.messages (topic, extension) values (realtime.topic(), 'presence') $$, '… und meldet sich an (Presence)'),
    throws_ok($$ insert into realtime.messages (topic, extension) values (realtime.topic(), 'postgres_changes') $$,
      '42501', null, 'nur Broadcast und Presence'))
  end) x;
set local realtime.topic = 'room:intercom:other:40000000-0000-0000-0000-000000000001';
select * from (select case when to_regclass('realtime.messages') is null
  then collect_tap(skip('realtime.messages fehlt (nur Datenbank ohne Realtime)', 1))
  else collect_tap(is_empty($$ select 1 from realtime.messages $$, 'Raum eines nicht freigegebenen Themas: nichts zu empfangen'))
  end) x;

select * from finish();
rollback;
