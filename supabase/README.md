# Supabase: Konten, geteilte Profile, Rollen

Datenbank und Anmeldung für geteilte Profile (Familie, Fußball …) als Code. Warum und wie es in die Apps kommt: [`BACKEND-KONZEPT.md`](../BACKEND-KONZEPT.md). Noch nutzt keine App diesen Ordner; er wird nicht veröffentlicht (kein `index.html`, siehe `isPublished` in `scripts/lib.mjs`).

| Datei | Inhalt |
|---|---|
| `config.jsonc` | Einstellungen von Auth und API: **Registrierung aus**, Anmeldung per 6-stelligem Code, erlaubte Adressen, Tabellen nur mit ausdrücklichem `GRANT` |
| `migrations/*.sql` | Tabellen, Rechte-Funktionen, Trigger, RLS-Regeln, `GRANT`s |
| `tests/database/*.test.sql` | pgTAP-Tests: wer sieht und darf was (jede RLS-Regel hat einen Test) |
| `templates/*.html` | E-Mails (Anmelde-Code, Einladung), zweisprachig |
| `seed.sql` | Testkonten und ein Testprofil, **nur lokal** |

## Regeln

- **Das Projekt nur über diesen Ordner ändern**, nie im Dashboard (Ausnahmen unten). Sonst weicht es vom Repo ab.
- **Eingespielte Migrationen nie ändern**, immer eine neue anlegen: `supabase migration new <name>`.
- **Jede Tabelle** hat RLS, ausdrückliche `GRANT`s (nie an `anon`) und Tests für jede Regel. Funktionen in Regeln: `security definer` nur mit `set search_path = ''` und nur für `auth.uid()`.
- **Keine Geheimnisse im Repo**: in `config.jsonc` nur `"env(NAME)"`. Öffentlich sein dürfen nur Projekt-Adresse und der öffentliche Schlüssel (`sb_publishable_…`) – die braucht die Seite.
- Ein Test, der rot wird, wird nicht abgeschwächt; erwartete Rechte stehen in `BACKEND-KONZEPT.md` (Rollen-Tabelle).

## Lokal arbeiten

Braucht Docker und die [Supabase-CLI](https://supabase.com/docs/guides/local-development) (Version 3 oder neuer – liest `config.jsonc`).

```sh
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
3. Auftragsverarbeitungsvertrag (DPA) im Dashboard abschließen.
4. Erstes eigenes Konto: *Authentication → Users → Invite user*, dann im SQL-Editor zur Betreiberin machen:
   ```sql
   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"owner"}' where email = '<deine Adresse>';
   ```
   (Wirkt mit der nächsten Anmeldung. Nutzer können `app_metadata` nicht selbst ändern.)

**Einspielen** (bis der Workflow kommt, von Hand; danach nur über GitHub Actions nach dem Merge auf `main`):

```sh
supabase login
supabase link --project-ref tysoyarvdaqlgpxkiixs
supabase db push --dry-run   # erst ansehen, was sich ändert
supabase db push          # neue Migrationen
supabase config push      # Auth-/API-Einstellungen aus config.jsonc
```

**Weitere Konten:** nur die Betreiberin, über *Invite user* im Dashboard (später Funktion `invite`). Profile, Mitglieder und Rollen danach in der App bzw. per SQL als Betreiberin.

## Datenmodell

```
accounts     (id = auth.users.id, display_name)         ← entsteht per Trigger mit dem Konto
profiles     (id, name, created_by)                     ← Familie, Fußball …; Anlegen nur Betreiberin
members      (profile_id, user_id, role)                ← admin | editor | viewer
topics       (profile_id, app, topic, default_role, edit_scope)   ← was das Profil teilt
topic_roles  (profile_id, app, topic, user_id, role)    ← abweichende Rolle einer Person im Thema
records      (id, profile_id, app, topic, key, payload, version, deleted, created_by, updated_by, …)
```

Geltende Rolle in einem Thema (`topic_role()`): Betreiberin und Profil-Admins → `admin`; sonst `topic_roles` → `topics.default_role` → `members.role`; kein Mitglied oder Thema nicht freigegeben → kein Zugriff. Schreiben (`can_write()`): `admin` immer, `editor` bei `edit_scope = 'all'` alles, bei `'own'` nur eigene Einträge, `viewer` nie.

Server setzt bei Einträgen `created_by`, `updated_by`, Zeiten und `version` (+1 je Änderung, für Konfliktprüfung: `update … where version = <bekannt>`); Profil, App, Thema und Schlüssel eines Eintrags sind fest. Gelöscht wird zum Abgleich weich (`deleted = true`). Der letzte Admin eines Profils kann weder gehen noch herabgestuft werden – deshalb scheitert auch das Löschen seines Kontos, bis es einen anderen Admin gibt.

## Noch offen

- Workflow `supabase.yml`: bei PRs `supabase start` + `supabase test db`, nach Merge auf `main` `db push`/`config push` in der Environment `supabase-prod`; wöchentlich Abweichungen prüfen (`supabase db diff`). Actions auf Commit-SHA, zizmor grün.
- `records` in die Realtime-Veröffentlichung aufnehmen, sobald eine App Echtzeit braucht.
- Funktion `invite` (Phase 4), eigener SMTP-Versand, Kontingent je Profil.
