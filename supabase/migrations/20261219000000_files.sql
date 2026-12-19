-- Dateien zu geteilten Einträgen (BACKEND-KONZEPT.md, Phase 7; erste App: todo-notes = Bilder und angehängte
-- Dateien von Notizen):
--
--   Bucket "files" in Supabase Storage, privat (nur mit Anmeldung), höchstens 10 MB je Datei.
--   Pfad     <profil-uuid>/<app>/<thema>/<datei-id> – dieselbe Zuordnung wie ein Eintrag in records. Der Name der
--            Datei, ihr Typ und wozu sie gehört stehen im Eintrag (records.payload), nicht im Pfad: Der Speicher
--            sieht nur Profil, App, Thema, Größe und wer sie hochgeladen hat.
--   Rechte   wie bei records: lesen, wer das Thema sehen darf (topic_role); hochladen und löschen, wer im
--            Thema schreiben darf (can_write – bei edit_scope 'own' Editoren nur eigene Dateien). Ändern gibt es
--            nicht: Eine Datei mit neuem Inhalt bekommt eine neue ID.
--
-- storage.buckets und storage.objects legt Supabase an (Storage-Dienst bzw. das Postgres-Abbild). Ohne sie
-- (andere Postgres-Instanz) wird nur die Prüffunktion angelegt; die Tests prüfen dann nur sie.
--
-- Nie nachträglich ändern, sobald eingespielt: Änderungen immer als neue Migration.

-- ---------- Pfad → Thema ----------

-- Profil, App und Thema eines Pfads im Bucket "files"; null bei anderem Bucket oder fremder Form
create function public.file_topic(p_bucket text, p_name text, out profile_id uuid, out app text, out topic text)
language plpgsql immutable set search_path = '' as $$
declare
  m text[];
begin
  if p_bucket is distinct from 'files' then return; end if;
  m := regexp_match(coalesce(p_name, ''),
    '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/([a-z0-9]+(?:-[a-z0-9]+)*)/([a-z0-9]+(?:-[a-z0-9]+)*)/[A-Za-z0-9_-]{1,80}$');
  if m is null then return; end if;
  profile_id := m[1]::uuid;
  app := m[2];
  topic := m[3];
end $$;

-- Rolle im Thema einer Datei; null = kein Zugriff
create function public.file_role(p_bucket text, p_name text) returns public.member_role
language sql stable set search_path = '' as $$
  select public.topic_role(f.profile_id, f.app, f.topic)
  from public.file_topic(p_bucket, p_name) f
  where f.profile_id is not null;
$$;

-- Darf die angemeldete Person eine Datei (hochgeladen von p_owner) anlegen bzw. löschen?
create function public.can_write_file(p_bucket text, p_name text, p_owner uuid) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select public.can_write(f.profile_id, f.app, f.topic, p_owner)
                   from public.file_topic(p_bucket, p_name) f
                   where f.profile_id is not null), false);
$$;

revoke execute on function public.file_topic(text, text), public.file_role(text, text),
  public.can_write_file(text, text, uuid) from public, anon;
grant execute on function public.file_topic(text, text), public.file_role(text, text),
  public.can_write_file(text, text, uuid) to authenticated;

-- ---------- Bucket und Regeln ----------
-- storage.objects.owner (uuid) setzt der Storage-Dienst auf das hochladende Konto; Löschen bei edit_scope 'own'
-- prüft es (wie created_by bei records).

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets (id, name) values ('files', 'files') on conflict (id) do nothing;
  -- Spalten, die erst der Storage-Dienst anlegt (fehlen bei `supabase db start` ohne ihn)
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'public') then
    execute $q$update storage.buckets set public = false where id = 'files'$q$;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'storage' and table_name = 'buckets' and column_name = 'file_size_limit') then
    execute $q$update storage.buckets set file_size_limit = 10485760 where id = 'files'$q$;
  end if;

  execute $p$create policy tools_files_select on storage.objects for select to authenticated
    using (bucket_id = 'files' and public.file_role(bucket_id, name) is not null)$p$;
  execute $p$create policy tools_files_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'files' and public.can_write_file(bucket_id, name, auth.uid()))$p$;
  execute $p$create policy tools_files_delete on storage.objects for delete to authenticated
    using (bucket_id = 'files' and public.can_write_file(bucket_id, name, owner))$p$;
end $$;
