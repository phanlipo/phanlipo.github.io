-- Testdaten nur für die lokale Instanz (`supabase start` / `supabase db reset`), nie im echten Projekt.
-- Anmelden lokal: E-Mail eingeben, Code aus dem Postfach-Ersatz http://localhost:54324 holen.

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'authenticated', 'authenticated',
   'owner@example.org', now(), '{"provider":"email","providers":["email"],"role":"owner"}', '{"display_name":"Betreiberin"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000b', 'authenticated', 'authenticated',
   'editor@example.org', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Editor"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000c', 'authenticated', 'authenticated',
   'viewer@example.org', now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Viewer"}', now(), now());

-- Profil „Familie“ (die Betreiberin wird per Trigger Admin) mit einer geteilten Liste und geteilten Ausgaben
insert into public.profiles (id, name, created_by)
values ('10000000-0000-0000-0000-000000000001', 'Familie', '00000000-0000-0000-0000-00000000000a');
insert into public.members (profile_id, user_id, role) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', 'editor'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000c', 'viewer');
insert into public.topics (profile_id, app, topic, edit_scope) values
  ('10000000-0000-0000-0000-000000000001', 'todo-notes', 'lists', 'all'),
  ('10000000-0000-0000-0000-000000000001', 'split-costs', 'expenses', 'own');
