# Supabase: Konten, geteilte Profile, Rollen

Datenbank und Anmeldung für geteilte Profile (Familie, Fußball …) als Code. Warum und wie es in die Apps kommt: [`BACKEND-KONZEPT.md`](../BACKEND-KONZEPT.md). Er wird nicht veröffentlicht (kein `index.html`, siehe `isPublished` in `scripts/lib.mjs`).

| Datei | Inhalt |
|---|---|
| `config.jsonc` | Einstellungen von Auth und API: **Registrierung aus**, Anmeldung per 6-stelligem Code, erlaubte Adressen, Tabellen nur mit ausdrücklichem `GRANT` |
| `migrations/*.sql` | Tabellen, Rechte-Funktionen, Trigger, RLS-Regeln, `GRANT`s |
| `functions/invite/` | Edge Function: Betreiber legt Konten per E-Mail-Adresse an (`handler.mjs` ohne Bibliothek, Test in Node: `tests/invite-function.spec.mjs`) |
| `tests/functions/invite.mjs` | Einladen und Anmelden gegen die lokale Instanz mit echtem Auth-Server und Postfach (läuft im Workflow) |
| `tests/database/*.test.sql` | pgTAP-Tests: wer sieht und darf was (jede RLS-Regel hat einen Test) |
| `templates/*.html` | E-Mails (Anmelde-Code, Einladung), zweisprachig – im kostenlosen Tarif nur mit eigenem SMTP-Versand erlaubt |
| `seed.sql` | Testkonten und ein Testprofil, **nur lokal** |
| `package.json`, `package-lock.json` | feste Version der Supabase-CLI (für den Workflow, Updates per Dependabot) |
| `../.github/workflows/supabase.yml` | testet bei PRs, spielt nach dem Merge auf `main` ein |

## Regeln

- **Das Projekt nur über diesen Ordner ändern**, nie im Dashboard (Ausnahmen unten). Sonst weicht es vom Repo ab.
- **Eingespielte Migrationen nie ändern**, immer eine neue anlegen: `supabase migration new <name>`.
- **Jede Tabelle** hat RLS, ausdrückliche `GRANT`s (nie an `anon`) und Tests für jede Regel. Funktionen in Regeln: `security definer` nur mit `set search_path = ''` und nur für `auth.uid()`.
- **Keine Geheimnisse im Repo**: in `config.jsonc` nur `"env(NAME)"`. Öffentlich sein dürfen nur Projekt-Adresse und der öffentliche Schlüssel (`sb_publishable_…`) – die braucht die Seite.
- Ein Test, der rot wird, wird nicht abgeschwächt; erwartete Rechte stehen in `BACKEND-KONZEPT.md` (Rollen-Tabelle).

## Lokal arbeiten

Braucht Docker und Node. Die CLI kommt aus `package.json` in diesem Ordner (Version 3 oder neuer – liest `config.jsonc`):

```sh
cd supabase && npm ci --ignore-scripts && cd ..
export PATH="$PWD/supabase/node_modules/.bin:$PATH"
supabase start            # lokale Instanz mit allen Migrationen und seed.sql
supabase test db          # pgTAP-Tests
supabase db reset         # alles neu aus Migrationen + seed.sql
supabase stop
```

Lokal anmelden: E-Mail aus `seed.sql` (z. B. `owner@example.org`), den Code im Postfach-Ersatz unter http://localhost:54324 nachsehen. Studio: http://localhost:54323.

Ohne Docker lassen sich Migration und Tests auch gegen ein einfaches Postgres 16/17 mit pgTAP prüfen, wenn man `auth.users`, `auth.uid()`, `auth.jwt()` und die Rollen `anon`/`authenticated` nachbildet – so wurde das Grundgerüst geprüft. Maßgeblich ist `supabase test db`.

## Echtes Projekt

| | |
|---|---|
| Projekt-Ref | `tysoyarvdaqlgpxkiixs` |
| Adresse (API) | `https://tysoyarvdaqlgpxkiixs.supabase.co` |
| Öffentlicher Schlüssel (publishable, darf in die Seite) | `sb_publishable_cHVTQLkaeLsIH4nvFROq_g_4tzYevRY` |
| Region | Irland (`eu-west-1`) – EU |
| Dashboard | https://supabase.com/dashboard/project/tysoyarvdaqlgpxkiixs |

Geheim und **nie im Repo**: geheimer Schlüssel (`sb_secret_…`, umgeht RLS) und Datenbank-Passwort – nur im Passwort-Manager und als GitHub-Secrets.

**Einmalig von Hand** (geht nicht als Code):

1. Projekt anlegen (erledigt): Postgres (nicht OrioleDB), *Enable Data API* an, *Grant API access to new tables automatically* **aus**, *Enable RLS on new tables automatically* an. Datenbank-Passwort im Passwort-Manager.
2. *Authentication → Sign In / Providers*: „Allow new users to sign up“ **aus** (setzt danach auch `config push`).
3. Auftragsverarbeitungsvertrag (DPA) im Dashboard abschließen – auch mit dem SMTP-Anbieter.
4. Eigener Mailversand: *Authentication → SMTP Settings* (erledigt). Bleibt im Dashboard, das Passwort nie ins Repo; `config.jsonc` nennt `smtp` deshalb nicht. Ohne ihn lehnt Supabase die eigenen Vorlagen und damit das ganze `config push` ab.
5. Erstes eigenes Konto: *Authentication → Users → Add user → Create new user* mit langem Zufallspasswort (wird nicht gebraucht) und **Auto Confirm User**, dann im SQL-Editor zur Betreiberin machen:
   ```sql
   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}' where email = '<deine Adresse>';
   ```
   (Wirkt mit der nächsten Anmeldung. Nutzer können `app_metadata` nicht selbst ändern.)

**Secrets für den Workflow** – GitHub → *Settings → Environments* → `supabase`:

- *Deployment branches*: nur `main`; optional *Required reviewers*: Betreiberin (jedes Einspielen wartet dann auf „Approve“).
- *Environment secrets*: `SUPABASE_DB_PASSWORD` (Datenbank-Passwort, neu setzbar unter *Project Settings → Database*) und `SUPABASE_ACCESS_TOKEN` (https://supabase.com/dashboard/account/tokens).
- Nicht als Repository-Secret (sonst lesbar für alle Workflows und Branches), nie in Chat, Repo oder `config.jsonc`.

**Einspielen** nur über den Workflow `supabase.yml`: nach dem Merge eines PRs, der `supabase/` ändert (oder per *Run workflow* auf `main`), laufen erst die Tests, dann in `supabase` die Vorschau (`db push --dry-run`, `config diff`, in der Job-Zusammenfassung), dann `db push`, `functions deploy` und `config push`. Ist `SUPABASE_ACCESS_TOKEN` auf einzelne Rechte beschränkt, braucht er dafür auch `edge_functions_write`. Deshalb **PRs mit Änderungen in `supabase/` nie ohne Rückfrage mergen** – der Merge ist das Einspielen.

Notfalls von Hand (eigener Rechner, Passwort aus dem Passwort-Manager):

```sh
supabase login
supabase db push --remote=tysoyarvdaqlgpxkiixs --dry-run   # erst ansehen, was sich ändert
supabase db push --remote=tysoyarvdaqlgpxkiixs
supabase functions deploy --use-api --remote=tysoyarvdaqlgpxkiixs
supabase config diff --remote=tysoyarvdaqlgpxkiixs && supabase config push --remote=tysoyarvdaqlgpxkiixs
```

**Weitere Konten:** nur die Betreiberin, auf der Seite „Profile & Konto“ mit „Person einladen“ (oder beim Aufnehmen einer unbekannten Adresse in ein Profil). Die Funktion `invite` fragt bei Auth nach, wer sie aufruft (`app_metadata.role = 'owner'`), legt das Konto an, verschickt `templates/invite.html` und bestätigt das Konto sofort: Ein unbestätigtes Konto behandelt Auth beim Anmelden per Code wie eine Neuregistrierung, und die ist aus. Den geheimen Schlüssel gibt Supabase der Funktion selbst, es ist nichts einzutragen. Notfalls im Dashboard: *Add user → Create new user* mit **Auto Confirm User** (ohne E-Mail) – nicht *Send invitation*, das lässt das Konto unbestätigt. Profile, Mitglieder und Rollen danach in der App bzw. per SQL als Betreiberin.

## Datenmodell

```
accounts     (id = auth.users.id, display_name)         ← entsteht per Trigger mit dem Konto
profiles     (id, name, created_by)                     ← Familie, Fußball …; Anlegen nur Betreiberin
members      (profile_id, user_id, role)                ← admin | editor | viewer
topics       (profile_id, app, topic, default_role, edit_scope)   ← was das Profil teilt
topic_roles  (profile_id, app, topic, user_id, role)    ← abweichende Rolle einer Person im Thema
records      (id, profile_id, app, topic, key, payload, version, deleted, created_by, updated_by, …)
devices      (profile_id, app, topic, device_id, user_id, public_key, seen_at)   ← Geräte eines Raums
mailbox      (id, profile_id, app, topic, sender, sender_device, recipient, recipient_device, ref, body, expires_at)
storage.objects im Bucket files: <profil>/<app>/<thema>/<datei-id>   ← Dateien zu Einträgen (Bilder, Anhänge)
```

Geltende Rolle in einem Thema (`topic_role()`): Betreiberin und Profil-Admins → `admin`; sonst `topic_roles` → `topics.default_role` → `members.role`; kein Mitglied oder Thema nicht freigegeben → kein Zugriff. Schreiben (`can_write()`): `admin` immer, `editor` bei `edit_scope = 'all'` alles, bei `'own'` nur eigene Einträge, `viewer` nie.

Server setzt bei Einträgen `created_by`, `updated_by`, Zeiten und `version` (+1 je Änderung, für Konfliktprüfung: `update … where version = <bekannt>`); Profil, App, Thema und Schlüssel eines Eintrags sind fest. Gelöscht wird zum Abgleich weich (`deleted = true`). `find_account(email)` gibt Betreiberin und Profil-Admins zu einer genau passenden Adresse Konto-ID und Namen (zum Aufnehmen in der App), allen anderen nichts. Der letzte Admin eines Profils kann weder gehen noch herabgestuft werden – deshalb scheitert auch das Löschen seines Kontos, bis es einen anderen Admin gibt.

**Räume** (`20261218000000_rooms.sql`, Seite: `Cloud.room` in `cloud.js`): private Realtime-Kanäle `room:<app>:<thema>:<profil>` für Presence und Broadcast. Die Regeln auf `realtime.messages` lassen nur zu, wer das Thema sehen darf (`room_role(realtime.topic())`); `postgres_changes` geht darüber nicht. `devices` hält den öffentlichen Schlüssel je Gerät (der Server setzt `user_id`; nur `seen_at` änderbar; höchstens 10 je Person, älteste fallen weg; wer das Profil verlässt, verliert seine Geräte). `mailbox` hält Nachrichten an Geräte, die gerade nicht da sind: nur Ende-zu-Ende-verschlüsselt (`body` muss `E1.…` sein, ≤ 16 000 Zeichen), Absender = eigenes Gerät, Empfänger = Gerät des Raums (der Server setzt `recipient`), schreiben wie `can_write()`, lesen und löschen nur Absender und Empfänger, 30 Tage, höchstens 2000 je Absender. Was die Datenbank sieht: wer, wann, an wen, wie viel – nie Inhalte.

**Dateien** (`20261219000000_files.sql`, Seite: `Cloud.files` in `cloud.js`): Bucket `files`, privat, höchstens 10 MB je Datei. Der Pfad bestimmt Profil, App und Thema (`file_topic`); lesen darf, wer das Thema sehen darf (`file_role`), hochladen und löschen, wer dort schreiben darf (`can_write_file` = `can_write` mit dem hochladenden Konto als Verfasser). Ändern gibt es nicht (neuer Inhalt = neue ID). Name und Typ einer Datei stehen im Eintrag, nicht im Speicher. Ohne Storage-Dienst (`supabase db start`) legt die Migration nur die Funktionen an; die Tests der Regeln werden dann übersprungen.

## Noch offen

- Wöchentlich Abweichungen zwischen Projekt und Repo prüfen (`supabase db diff`, `config diff --exit-code`).
- Kontingent je Profil, Rollen im Thema (`topic_roles`) in der App.
- Dateien im Bucket `files`, wenn ein Thema nicht mehr geteilt oder ein Profil gelöscht wird (Storage verbietet Löschen per SQL – bräuchte eine Funktion mit Service-Schlüssel); bis dahin bleiben sie liegen.
