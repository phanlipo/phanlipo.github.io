-- Geteilte Profile (Familie, Fußball …) mit Rollen – Konzept in BACKEND-KONZEPT.md.
--
-- Rechte (geprüft in der Datenbank, nicht nur in der App):
--   Betreiber   auth.jwt() → app_metadata.role = 'owner' (nur im Dashboard/per Service-Key setzbar):
--               legt Profile an und löscht sie, darf in jedem Profil alles, was ein Admin darf.
--   Profil      members.role: admin | editor | viewer – je Person und Profil.
--   Thema       topics (app, topic) = was ein Profil teilt; nicht freigegebene Themen sind für niemanden sichtbar.
--               Geltende Rolle: Profil-Admin bleibt Admin, sonst topic_roles (Person) → topics.default_role
--               → members.role. edit_scope 'own': Editoren ändern nur eigene Einträge.
--
-- Nie nachträglich ändern, sobald eingespielt: Änderungen immer als neue Migration.

-- ---------- Typen ----------

create type public.member_role as enum ('admin', 'editor', 'viewer');

-- ---------- Tabellen ----------

-- Personen, die der Betreiber eingeladen hat (Zeile entsteht per Trigger mit dem Konto)
create table public.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

-- Geteilte Profile
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_by uuid references public.accounts (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- Wer ist in welchem Profil mit welcher Rolle
create table public.members (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null references public.accounts (id) on delete cascade,
  role public.member_role not null default 'editor',
  added_at timestamptz not null default now(),
  primary key (profile_id, user_id)
);
create index members_user_idx on public.members (user_id);

-- Was ein Profil teilt: je App ein oder mehrere Themen (Namen wie in tool:cloud)
create table public.topics (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  app text not null check (app ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(app) <= 40),
  topic text not null check (topic ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(topic) <= 40),
  -- null: Rolle aus members; sonst Standard für alle Nicht-Admins in diesem Thema
  default_role public.member_role check (default_role is distinct from 'admin'),
  edit_scope text not null default 'all' check (edit_scope in ('all', 'own')),
  primary key (profile_id, app, topic)
);

-- Abweichende Rolle einer Person in einem Thema ('admin' = darf im Thema alle Einträge ändern)
create table public.topic_roles (
  profile_id uuid not null,
  app text not null,
  topic text not null,
  user_id uuid not null,
  role public.member_role not null,
  primary key (profile_id, app, topic, user_id),
  foreign key (profile_id, app, topic) references public.topics on delete cascade,
  foreign key (profile_id, user_id) references public.members on delete cascade
);

-- Die geteilten Daten: ein Eintrag je Schlüssel (Ausgabe, To-do …), Inhalt als JSON
create table public.records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  app text not null,
  topic text not null,
  key text not null check (char_length(key) between 1 and 200),
  payload jsonb not null default '{}'::jsonb check (octet_length(payload::text) <= 100000),
  version bigint not null default 1,
  deleted boolean not null default false,
  created_by uuid references public.accounts (id) on delete set null,
  updated_by uuid references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, app, topic, key),
  foreign key (profile_id, app, topic) references public.topics on delete cascade
);
create index records_sync_idx on public.records (profile_id, app, topic, updated_at);

-- ---------- Rechte-Funktionen ----------
-- security definer: lesen members/topics ohne RLS (sonst Endlosschleife in den Regeln), nur für auth.uid()

create function public.is_owner() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'owner', false);
$$;

create function public.profile_role(p_profile uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.profile_id = p_profile and m.user_id = auth.uid();
$$;

create function public.is_profile_admin(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_owner() or coalesce(public.profile_role(p_profile) = 'admin', false);
$$;

-- Geltende Rolle in einem Thema; null = kein Zugriff (kein Mitglied oder Thema nicht freigegeben)
create function public.topic_role(p_profile uuid, p_app text, p_topic text) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select case
    when public.is_owner() then 'admin'::public.member_role
    when m.role = 'admin' then 'admin'::public.member_role
    else coalesce(tr.role, t.default_role, m.role)
  end
  from public.topics t
  left join public.members m on m.profile_id = t.profile_id and m.user_id = auth.uid()
  left join public.topic_roles tr on tr.profile_id = t.profile_id and tr.app = t.app and tr.topic = t.topic
    and tr.user_id = auth.uid()
  where t.profile_id = p_profile and t.app = p_app and t.topic = p_topic
    and (m.user_id is not null or public.is_owner());
$$;

-- Darf die angemeldete Person einen Eintrag (von p_created_by) schreiben?
create function public.can_write(p_profile uuid, p_app text, p_topic text, p_created_by uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    case public.topic_role(p_profile, p_app, p_topic)
      when 'admin' then true
      when 'editor' then (select t.edit_scope = 'all' or p_created_by = auth.uid()
                          from public.topics t
                          where t.profile_id = p_profile and t.app = p_app and t.topic = p_topic)
      else false
    end, false);
$$;

-- ---------- Trigger ----------

-- Neues Konto → accounts-Zeile (Name aus user_metadata.display_name, sonst Teil vor dem @)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.accounts (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
                                nullif(split_part(coalesce(new.email, ''), '@', 1), ''), '?'), 60));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Wer ein Profil anlegt, ist dort Admin – so hat jedes Profil von Anfang an einen
create function public.handle_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null then
    insert into public.members (profile_id, user_id, role) values (new.id, new.created_by, 'admin');
  end if;
  return new;
end $$;
create trigger on_profile_created after insert on public.profiles
  for each row execute function public.handle_new_profile();

-- Der letzte Admin eines Profils kann weder gehen noch herabgestuft werden (außer das Profil wird gelöscht)
create function public.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin')
     and exists (select 1 from public.profiles p where p.id = old.profile_id)
     and not exists (select 1 from public.members m
                     where m.profile_id = old.profile_id and m.role = 'admin' and m.user_id <> old.user_id) then
    raise exception 'last_admin' using errcode = 'P0001', hint = 'A profile needs at least one admin.';
  end if;
  return coalesce(new, old);
end $$;
create trigger keep_one_admin before update or delete on public.members
  for each row execute function public.keep_one_admin();

-- Einträge: Verfasser, Zeit und Version setzt der Server; Zuordnung (Profil, App, Thema, Schlüssel) ist fest
create function public.stamp_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.version := 1;
  else
    if (new.profile_id, new.app, new.topic, new.key) is distinct from (old.profile_id, old.app, old.topic, old.key)
       or new.created_by is distinct from old.created_by then
      raise exception 'record_immutable' using errcode = 'P0001';
    end if;
    new.created_at := old.created_at;
    new.version := old.version + 1;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
create trigger stamp_record before insert or update on public.records
  for each row execute function public.stamp_record();

-- ---------- Row Level Security ----------

alter table public.accounts enable row level security;
alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.topics enable row level security;
alter table public.topic_roles enable row level security;
alter table public.records enable row level security;

-- Geschlossener Kreis: alle Angemeldeten sehen die Namen (Profil-Admins nehmen bestehende Konten auf)
create policy accounts_select on public.accounts for select to authenticated using (true);
create policy accounts_update on public.accounts for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy profiles_select on public.profiles for select to authenticated
  using (public.is_owner() or public.profile_role(id) is not null);
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.is_owner() and created_by = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_profile_admin(id)) with check (public.is_profile_admin(id));
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_owner());

create policy members_select on public.members for select to authenticated
  using (public.is_owner() or public.profile_role(profile_id) is not null);
create policy members_insert on public.members for insert to authenticated
  with check (public.is_profile_admin(profile_id));
create policy members_update on public.members for update to authenticated
  using (public.is_profile_admin(profile_id)) with check (public.is_profile_admin(profile_id));
create policy members_delete on public.members for delete to authenticated
  using (public.is_profile_admin(profile_id) or user_id = auth.uid());

create policy topics_select on public.topics for select to authenticated
  using (public.is_owner() or public.profile_role(profile_id) is not null);
create policy topics_write on public.topics for all to authenticated
  using (public.is_profile_admin(profile_id)) with check (public.is_profile_admin(profile_id));

create policy topic_roles_select on public.topic_roles for select to authenticated
  using (public.is_owner() or public.profile_role(profile_id) is not null);
create policy topic_roles_write on public.topic_roles for all to authenticated
  using (public.is_profile_admin(profile_id)) with check (public.is_profile_admin(profile_id));

create policy records_select on public.records for select to authenticated
  using (public.topic_role(profile_id, app, topic) is not null);
create policy records_insert on public.records for insert to authenticated
  with check (public.can_write(profile_id, app, topic, created_by));
create policy records_update on public.records for update to authenticated
  using (public.can_write(profile_id, app, topic, created_by))
  with check (public.can_write(profile_id, app, topic, created_by));
create policy records_delete on public.records for delete to authenticated
  using (public.can_write(profile_id, app, topic, created_by));

-- ---------- Rechte der Rollen ----------
-- Ausdrücklich statt per Voreinstellung (im Projekt ist „Grant API access to new tables automatically“ aus):
-- Angemeldete bekommen nur, was RLS dann weiter einschränkt; nicht angemeldet (anon) gibt es nichts.

revoke all on all tables in schema public from anon, authenticated;
grant select, update (display_name) on public.accounts to authenticated;
grant select, insert, update, delete on public.profiles, public.members, public.topics, public.topic_roles,
  public.records to authenticated;
grant usage on type public.member_role to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_owner(), public.profile_role(uuid), public.is_profile_admin(uuid),
  public.topic_role(uuid, text, text), public.can_write(uuid, text, text, uuid) to authenticated;
