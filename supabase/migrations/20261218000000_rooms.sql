-- Räume für Geräte eines geteilten Profils (BACKEND-KONZEPT.md, Phase 6; erste App: intercom = Hausfunk):
--
--   devices  Geräte, die ein Thema eines Profils benutzen, mit ihrem öffentlichen Schlüssel (P-256) für die
--            Ende-zu-Ende-Verschlüsselung. Der private Schlüssel bleibt auf dem Gerät; der Server sieht nur,
--            welches Konto welche Geräte hat und wann sie zuletzt da waren.
--   mailbox  Nachrichten an ein Gerät, das gerade nicht direkt erreichbar ist – nur verschlüsselt (die Seite
--            verschlüsselt mit dem Schlüssel des Empfängergeräts, der Server kann den Inhalt nicht lesen).
--            Absender, Empfänger und Zeiten setzt der Server; nach 30 Tagen ist eine Nachricht weg.
--   Realtime-Räume  private Kanäle "room:<app>:<thema>:<profil-uuid>" (Broadcast und Presence), über die sich die
--            Geräte finden und ihre direkten Verbindungen aushandeln (verschlüsselt). Wer hineindarf, entscheidet
--            dieselbe Rolle im Thema wie bei den Einträgen (topic_role).
--
-- Nie nachträglich ändern, sobald eingespielt: Änderungen immer als neue Migration.

-- ---------- Geräte ----------

create table public.devices (
  profile_id uuid not null,
  app text not null,
  topic text not null,
  device_id text not null check (device_id ~ '^[a-z0-9]{16,40}$'),
  user_id uuid not null,
  -- P-256, unkomprimierter Punkt (65 Byte) als base64url
  public_key text not null check (public_key ~ '^[A-Za-z0-9_-]{80,100}$'),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (profile_id, app, topic, device_id),
  foreign key (profile_id, app, topic) references public.topics on delete cascade,
  -- Nur Mitglieder haben Geräte; wer das Profil verlässt, nimmt seine Geräte mit
  foreign key (profile_id, user_id) references public.members on delete cascade
);
create index devices_user_idx on public.devices (user_id);

-- Konto setzt der Server; Schlüssel und Zuordnung bleiben fest (ein neuer Schlüssel = ein neues Gerät),
-- nur "zuletzt da" ändert sich. Höchstens 10 Geräte je Konto und Thema: das am längsten nicht gesehene geht.
create function public.stamp_device() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
    new.seen_at := now();
    delete from public.devices d
    where d.profile_id = new.profile_id and d.app = new.app and d.topic = new.topic and d.user_id = new.user_id
      and d.device_id in (select x.device_id from public.devices x
                          where x.profile_id = new.profile_id and x.app = new.app and x.topic = new.topic
                            and x.user_id = new.user_id
                          order by x.seen_at desc, x.device_id desc offset 9);
  else
    if (new.profile_id, new.app, new.topic, new.device_id, new.user_id, new.public_key, new.created_at)
       is distinct from (old.profile_id, old.app, old.topic, old.device_id, old.user_id, old.public_key, old.created_at) then
      raise exception 'device_immutable' using errcode = 'P0001';
    end if;
    new.seen_at := now();
  end if;
  return new;
end $$;
create trigger stamp_device before insert or update on public.devices
  for each row execute function public.stamp_device();

-- ---------- Postfach ----------

create table public.mailbox (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null,
  app text not null,
  topic text not null,
  sender uuid not null,
  sender_device text not null,
  recipient uuid not null,
  recipient_device text not null,
  -- Kennung der Nachricht beim Absender (zeigt ihm, ob sie abgeholt ist)
  ref text not null check (ref ~ '^[A-Za-z0-9_-]{1,40}$'),
  -- Verschlüsselt (assets/shared/e2e.js); Klartext nimmt die Datenbank nicht an
  body text not null check (body ~ '^E1\.[A-Za-z0-9_.-]+$' and char_length(body) <= 16000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  foreign key (profile_id, app, topic) references public.topics on delete cascade,
  foreign key (profile_id, app, topic, recipient_device) references public.devices on delete cascade
);
create index mailbox_recipient_idx on public.mailbox (profile_id, app, topic, recipient_device);
create index mailbox_sender_idx on public.mailbox (sender, ref);
create index mailbox_expires_idx on public.mailbox (expires_at);

-- Absender = angemeldetes Konto mit einem eigenen Gerät; Empfänger = Konto des Empfängergeräts; Zeiten vom Server.
-- Räumt dabei Abgelaufenes weg und begrenzt, was ein Konto liegen haben kann.
create function public.stamp_mail() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.sender := auth.uid();
  new.created_at := now();
  new.expires_at := now() + interval '30 days';
  if not exists (select 1 from public.devices d
                 where d.profile_id = new.profile_id and d.app = new.app and d.topic = new.topic
                   and d.device_id = new.sender_device and d.user_id = auth.uid()) then
    raise exception 'unknown_sender_device' using errcode = 'P0001';
  end if;
  select d.user_id into new.recipient from public.devices d
  where d.profile_id = new.profile_id and d.app = new.app and d.topic = new.topic and d.device_id = new.recipient_device;
  if new.recipient is null then
    raise exception 'unknown_device' using errcode = 'P0001';
  end if;
  delete from public.mailbox m where m.expires_at < now();
  if (select count(*) from public.mailbox m where m.sender = new.sender) >= 2000 then
    raise exception 'mailbox_full' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger stamp_mail before insert on public.mailbox
  for each row execute function public.stamp_mail();

-- ---------- Realtime-Räume ----------

-- Rolle im Thema eines Raums "room:<app>:<thema>:<profil-uuid>"; null = kein Zutritt (auch bei fremden Namen)
create function public.room_role(p_topic text) returns public.member_role
language plpgsql stable set search_path = '' as $$
declare
  m text[];
begin
  m := regexp_match(coalesce(p_topic, ''),
    '^room:([a-z0-9]+(?:-[a-z0-9]+)*):([a-z0-9]+(?:-[a-z0-9]+)*):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$');
  if m is null then return null; end if;
  -- Nur Mitglieder (die Betreiberin ohne Mitgliedschaft hat kein Gerät im Profil)
  if public.profile_role(m[3]::uuid) is null then return null; end if;
  return public.topic_role(m[3]::uuid, m[1], m[2]);
end $$;

-- Realtime prüft beim Beitreten zu einem privaten Kanal diese Regeln (Broadcast und Presence: empfangen = select,
-- senden = insert). realtime.messages legt der Realtime-Dienst an; ohne ihn (nur Datenbank, z. B. `supabase db
-- start` im Workflow) gibt es die Tabelle nicht – dann prüfen die Tests nur room_role.
do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute $p$create policy tools_rooms_receive on realtime.messages for select to authenticated
      using (extension in ('broadcast', 'presence') and public.room_role(realtime.topic()) is not null)$p$;
    execute $p$create policy tools_rooms_send on realtime.messages for insert to authenticated
      with check (extension in ('broadcast', 'presence') and public.room_role(realtime.topic()) is not null)$p$;
  end if;
end $$;

-- ---------- Row Level Security ----------

alter table public.devices enable row level security;
alter table public.mailbox enable row level security;

-- Alle, die das Thema benutzen dürfen, sehen die Geräte darin (zum Verschlüsseln an sie)
create policy devices_select on public.devices for select to authenticated
  using (public.topic_role(profile_id, app, topic) is not null);
create policy devices_insert on public.devices for insert to authenticated
  with check (user_id = auth.uid() and public.profile_role(profile_id) is not null
              and public.topic_role(profile_id, app, topic) is not null);
create policy devices_update on public.devices for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Eigene Geräte abmelden; Admins entfernen verlorene Geräte
create policy devices_delete on public.devices for delete to authenticated
  using (user_id = auth.uid() or public.is_profile_admin(profile_id));

-- Lesen: Empfänger und Absender (sieht, was noch nicht abgeholt ist), solange sie das Thema benutzen dürfen
create policy mailbox_select on public.mailbox for select to authenticated
  using ((recipient = auth.uid() or sender = auth.uid()) and expires_at > now()
         and public.topic_role(profile_id, app, topic) is not null);
-- Schreiben: wer im Thema schreiben darf (nicht "nur ansehen")
create policy mailbox_insert on public.mailbox for insert to authenticated
  with check (sender = auth.uid() and public.can_write(profile_id, app, topic, auth.uid()));
-- Abgeholt (Empfänger) oder zurückgenommen (Absender)
create policy mailbox_delete on public.mailbox for delete to authenticated
  using (recipient = auth.uid() or sender = auth.uid());

-- ---------- Rechte der Rollen ----------

grant select, insert, delete on public.devices to authenticated;
grant update (seen_at) on public.devices to authenticated;
grant select, insert, delete on public.mailbox to authenticated;
revoke execute on function public.stamp_device(), public.stamp_mail() from public, anon, authenticated;
revoke execute on function public.room_role(text) from public, anon;
grant execute on function public.room_role(text) to authenticated;
