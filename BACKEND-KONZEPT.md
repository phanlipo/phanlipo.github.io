# Konzept: Konten, Profile und Teilen über Supabase

Stand 2026-12 · Status: **erste App angebunden, Verwaltung in der App** (Datenbank, Rechte, Tests in `supabase/`; lokale Profile in `common.js`; Anmeldung und Abgleich in `assets/shared/cloud.js`; `split-costs`). Wird nicht veröffentlicht (`.md`).

## Ziel

In Apps mehrere **Profile** nutzen – z. B. *Privat*, *Familie*, *Fußball* – und **einzelne Themen** einer App mit den Mitgliedern eines Profils teilen (Mannschaftskasse in `split-costs`, Einkaufsliste in `todo-notes`). Alles andere bleibt wie bisher in `localStorage`. Man kann in mehreren Profilen sein. Neue Konten legt **nur der Betreiber** an; es gibt keine offene Registrierung.

## Verhältnis zu den Grundsätzen (AGENTS.md)

Die Tools senden keine Daten an fremde Server. Supabase ist deshalb eine **bewusste, eng begrenzte Ausnahme**:

- **Freiwillig:** ohne Anmeldung bleibt jede App lokal und offline wie heute. Anmelden ist eine Einstellung, die der Nutzer selbst wählt (nach Bestätigung mit „Code senden“ im Anmeldedialog, in der Hilfe erklärt), nie per KI-Agent.
- **Nur freigegebene Themen** verlassen das Gerät – Themen, die eine App ausdrücklich anbietet (`tool:cloud`) und die ein Profil-Admin für das Profil freigegeben hat. Alles andere ist technisch gesperrt (CSP nur für Apps mit `tool:cloud`, RLS in der Datenbank).
- **Lokal zuerst:** `localStorage` bleibt die Hauptquelle, der Server ist Abgleich. Offline wird weitergearbeitet, Änderungen warten in einer Warteschlange.
- **Geschlossener Kreis**, Region EU (Irland), Auftragsverarbeitungsvertrag mit Supabase.
- **Ende-zu-Ende-Verschlüsselung:** zunächst nicht (einfacher, Server kann filtern). `payload` ist ein Datenblock und lässt sich später verschlüsselt ablegen.

## Profile

| Art | Daten | Beispiel |
|---|---|---|
| **Lokales Profil** | nur `localStorage` | *Privat* (= die heutigen Daten) |
| **Geteiltes Profil** | Supabase + lokale Kopie für offline | *Familie*, *Fußball* |

- Geteilte Profile gibt es **einmal für alle Apps**; Mitglieder werden einmal gepflegt.
- **Pro Profil und App** wird festgelegt, welche Themen geteilt sind (`topics`).
- **In der App:** Profil-Umschalter in der Kopfleiste (nur Apps mit `tool:profiles`), Wolke/lokal-Symbol am Thema, für Viewer „Nur ansehen“.
- **Im Menü** (`common.js`): „Konto & Profile“ – anmelden (Code per E-Mail), Profile ansehen, Mitglieder und Freigaben verwalten (Admins).

### Speicher

- Profil *Privat* nutzt die **heutigen Schlüssel unverändert** (keine Umbenennung, keine Datenverluste).
- Weitere Profile im Präfix der App: `<app>.p.<profil-id>.<was>.v1`.
- Sitzung und Profil-Liste unter reservierten Schlüsseln `tools.account.v1` / `tools.profiles.v1` (für alle Apps derselbe Origin).
- „Daten sichern“ enthält alle lokalen Profile; geteilte Themen werden beim Laden einer Sicherung **nicht** auf den Server zurückgeschrieben.

### Kennzeichnung einer App

```html
<meta name="tool:profiles" content="true">
<meta name="tool:cloud" content="expenses: Ausgaben | Expenses (own); lists: Listen | Lists (all)">
```

`build.mjs` erlaubt nur bei `tool:cloud` die Verbindung zu Supabase (`connect-src https://tysoyarvdaqlgpxkiixs.supabase.co wss://tysoyarvdaqlgpxkiixs.supabase.co`). `(own)`/`(all)` ist die Voreinstellung für `edit_scope` beim Freigeben.

## Rollen

**Betreiber** (global, `app_metadata.role = 'owner'`, nur im Dashboard setzbar): legt Konten an (Einladung), legt Profile an und löscht sie, darf überall, was ein Admin darf.

**Im Profil** (`members.role`, je Person und Profil):

| Darf … | admin | editor | viewer |
|---|:-:|:-:|:-:|
| geteilte Daten sehen | ✓ | ✓ | ✓ |
| Einträge anlegen, ändern, löschen | ✓ | ✓ (siehe `edit_scope`) | – |
| Mitglieder ansehen | ✓ | ✓ | ✓ |
| bestehende Konten aufnehmen, entfernen; Rollen ändern | ✓ | – | – |
| Themen freigeben, Rollen im Thema setzen, Profil umbenennen | ✓ | – | – |
| Profil verlassen | ✓ (nicht als letzter Admin) | ✓ | ✓ |
| neue Konten anlegen, Profile anlegen/löschen | nur Betreiber | | |

**Im Thema** – die genaueste Angabe gewinnt:

1. Betreiber und Profil-Admins sind in jedem Thema `admin` (niemand sperrt sich aus).
2. `topic_roles`: Rolle einer Person in diesem Thema (z. B. Viewer im Profil, aber Editor der Material-Liste).
3. `topics.default_role`: Standard für alle Nicht-Admins im Thema (z. B. „Kasse: alle nur Viewer“); nie `admin`.
4. sonst `members.role`.

**`edit_scope` je Thema:** `all` – Editoren ändern alle Einträge (Einkaufsliste); `own` – Editoren nur eigene, Admins alle (Ausgaben).

Geprüft wird **in der Datenbank** (RLS, `topic_role()`/`can_write()`); die App blendet nur passend aus. Rollenänderungen wirken sofort. Lehnt der Server eine offline gemachte Änderung ab (Rolle inzwischen geringer), verwirft die App sie mit Meldung.

## Anmeldung, nur auf Einladung

- Registrierung aus (`enable_signup: false`); unbekannte Adressen bekommen keinen Code.
- Konten legt der Betreiber auf „Profile & Konto“ an („Person einladen“): Edge Function `invite` (prüft die Betreiber-Rolle bei Auth, geheimer Schlüssel nur in Supabase, bestätigt das Konto sofort).
- Anmelden mit **6-stelligem Code per E-Mail** (`signInWithOtp` mit `shouldCreateUser: false`). Kein Magic Link: Auf dem iPhone öffnet er Safari, nicht die installierte App (getrennter Speicher).
- **Eigener SMTP-Dienst ist Pflicht** für die Anmeldung per Code: Die Standard-Mail von Supabase enthält nur einen Link, und eigene Vorlagen erlaubt der kostenlose Tarif nur mit eigenem Mailversand (eingerichtet im Dashboard, Zugangsdaten bleiben dort). Weiterer Auftragsverarbeiter → AVV.

## Abgleich

- Ein Eintrag (`records`) je Schlüssel eines Themas (eine Ausgabe, ein To-do), Inhalt als JSON (≤ 100 kB).
- Server setzt Verfasser, Zeit und `version`. Konfliktprüfung: `update … where version = <bekannt>`; bei 0 Treffern neu laden und zusammenführen (pro Eintrag gewinnt die neuere Änderung; Löschen als `deleted = true`, damit andere Geräte es mitbekommen).
- Abgleich beim Öffnen, bei Fokus und nach Netzrückkehr; Realtime (WebSocket) meldet Änderungen anderer sofort.
- Umgesetzt (Phase 3): Statt einer Warteschlange merkt sich `cloud.js` je Eintrag den zuletzt abgeglichenen Stand (`<präfix>cloud.<thema>.v1` im Profil); was lokal davon abweicht, wird geschickt. Ein Gerät, das einen Eintrag noch nie abgeglichen hat, übernimmt den Stand des Servers. Abgleich beim Öffnen, bei Sichtbarkeit, nach Netzrückkehr, nach Änderungen und jede Minute (Realtime seit Phase 5). Profile, Umschalter und Speicher-Schema stecken in `common.js` (kein eigenes `profiles.js`).
- Umgesetzt (Phase 5): Haben ein Gerät und der Server denselben Eintrag seit dem letzten Abgleich geändert, kann die App beide Fassungen zusammenführen (`Cloud.topic(…, { merge(base, server, local) })`); `todo-notes` führt Listen je Eintrag zusammen (zwei Haken an verschiedenen Einträgen bleiben beide). Ohne `merge` gewinnt weiter die Änderung des Geräts.
- Umgesetzt (Phase 5): **Realtime** – solange eine Seite eines geteilten Profils mit freigegebenem Thema sichtbar ist, hält `cloud.js` eine WebSocket-Verbindung (Phoenix-Protokoll, ohne Bibliothek) und abonniert `postgres_changes` von `records` für das aktive Profil; Realtime filtert je Empfänger mit den RLS-Regeln. Eine Meldung startet nur den Abgleich des Themas (die Daten kommen weiter über REST, Rechte und Zusammenführen bleiben an einer Stelle); Meldungen zu eigenen Schreibzugriffen werden an der Version erkannt und übergangen. Im Hintergrund, abgemeldet oder im lokalen Profil keine Verbindung; abgelehnt oder getrennt: neuer Versuch nach 2 … 60 s, dazwischen der Abgleich jede Minute (mit Realtime alle fünf Minuten als Absicherung). Migration: `records` in der Veröffentlichung `supabase_realtime`.
- Umgesetzt (Phase 6): **Räume** für Apps, deren Geräte live miteinander reden (`Cloud.room(name, { key, meta, onPresence, onMessage })`; erste App `intercom`). Privater Realtime-Kanal `room:<app>:<thema>:<profil>` mit Presence (wer ist da) und Broadcast (Nachrichten an Geräte); Rechte über Regeln auf `realtime.messages` (`public.room_role`: nur wer das Thema sehen darf). Dazu `public.devices` (öffentlicher Schlüssel je Gerät, höchstens 10 je Person) und `public.mailbox` (Nachrichten an abwesende Geräte, 30 Tage). **Alles, was durch Raum und Briefkasten geht, ist Ende-zu-Ende verschlüsselt** (`assets/shared/e2e.js`: ECDH P-256 je Gerät, HKDF, AES-GCM mit Zusatzdaten; Sicherheitscode zum Vergleichen; die App hält Schlüssel bekannter Geräte fest). Die Datenbank prüft nur Form und Rechte (`body` muss `E1.…` sein); sie sieht wer, wann, an wen, nie Inhalte. Private Schlüssel liegen unter `.local.`-Schlüsseln, die keine Sicherung enthält. Kein Push (bräuchte einen Dienst mit geheimem Schlüssel, der Nachrichten anstößt; widerspricht „Benachrichtigungen nur lokal“).
- Räume auch für **Spiele mit mehreren Handys** (`assets/shared/p2p-cloud.js`, Thema `play` in `card-games`, `quartet`, `board-games`, `sea-battle`, `rock-paper-scissors`): nur um eine abgebrochene Direktverbindung neu auszuhandeln. Die erste Verbindung entsteht über QR-Codes, darüber tauschen die Geräte ihre Schlüssel direkt aus (die Tabelle `devices` wird nicht gebraucht); durch den Raum gehen nur versiegelte Codes. Keine neue Migration nötig.
- Bekannte Grenze: Bezieht sich ein Eintrag auf etwas, das ein anderes Gerät gleichzeitig entfernt hat (z. B. eine Person in `split-costs`), verwirft die App ihn beim Prüfen – und der Abgleich löscht ihn dann auch auf dem Server.

## Infrastruktur als Code

Alles in `supabase/` (Details: `supabase/README.md`): `config.jsonc` (Auth/API), `migrations/` (Tabellen, RLS, Rechte), `tests/database/` (pgTAP), `templates/` (E-Mails), `functions/` (Edge Function `invite`), `seed.sql` (nur lokal). Von Hand bleiben: Projekt anlegen, AVV, Secrets, erstes Konto zum Betreiber machen.

Workflow `.github/workflows/supabase.yml`: bei PRs lokale Instanz + `supabase test db` (ohne Secrets); nach Merge auf `main` Vorschau (`--dry-run`, `config diff`), dann `db push`, `functions deploy` und `config push` in der GitHub-Environment `supabase` (Secrets nur dort, nur `main`, optional Freigabe per Tippen). Später: wöchentlich Abweichungen prüfen.

## Risiken

| Risiko | Umgang |
|---|---|
| Kostenloser Tarif pausiert nach ~1 Woche ohne Nutzung | bei regelmäßiger Nutzung selten; sonst Pro-Tarif |
| DSGVO (E-Mail-Adressen, Inhalte) | EU-Region, AVV, kurzer Datenschutzhinweis in der Hilfe, Konto löschen in der App |
| Fehler in RLS = Daten sichtbar | jede Regel mit pgTAP-Test; Tabellen nur mit ausdrücklichem `GRANT`; nie an `anon` |
| Geheimer Schlüssel gelangt ins Repo | nur GitHub-Secrets; Seite kennt nur den publishable key |
| Tests blockieren fremde Domains | Fake-Server für Seiten-Tests (wie `tests/fake-youtube.mjs`), RLS über `supabase test db` |
| Anbieterbindung | Supabase ist Open Source und selbst hostbar; Zugriff nur über `cloud.js` |

## Plan

| Phase | Inhalt | Stand |
|---|---|---|
| 0 | Konzept, Projekt (EU), Registrierung aus | ✓ Projekt angelegt |
| 1 | `supabase/`: Migration (Tabellen, Rollen, RLS), pgTAP-Tests, `config.jsonc`, Vorlagen | ✓ eingespielt |
| 1b | Workflow `supabase.yml` ✓, Regeln in `AGENTS.md` ✓; Environment `supabase` mit Secrets, AVV, erstes Konto als Betreiber | teils offen |
| 2 | Lokale Profile (auch ohne Konto) in `common.js`: `tool:profiles`, Menü „Profile“, Schlüssel `<präfix>p.<id>.…`, Liste `tools.profiles.v1`; erste App `split-costs` | ✓ lokal; Profil-ID wird später die Cloud-Profil-ID |
| 3 | `assets/shared/cloud.js` (nur `fetch`, kein `supabase-js`) + Konto im Menü „Profile“; erste App mit geteiltem Thema: `split-costs` (`expenses`) | ✓ Profile, Mitglieder und Freigaben noch per SQL/Dashboard |
| 4 | Verwaltung in der App (`cloud.js`, Menü „Profile“ → geteiltes Profil → Verwalten): Profile anlegen/umbenennen/löschen, Mitglieder per E-Mail (`find_account`), Rollen, Freigaben und `edit_scope`, Verlassen | ✓ ohne Rollen im Thema; Einladen per Edge Function `invite`; Verwaltung und Konto inzwischen auf der Seite „Profile & Konto“ (`profiles/`), das Menü „Profile“ der Apps wählt nur noch |
| 5 | weitere Apps (`todo-notes` ✓; weitere erst bei Bedarf), Realtime ✓; Fotos (Storage) in Phase 7 | ✓ `todo-notes` (`notes`, ein Eintrag je Notiz, Bilder und Dateien seit Phase 7 im Bucket `files`), Zusammenführen gleichzeitiger Änderungen (`merge`), Realtime |
| 6 | Räume (Presence, Broadcast), Geräteschlüssel, Briefkasten, Ende-zu-Ende-Verschlüsselung; erste App `intercom` (`radio`): Geräte verbinden sich ohne QR-Code, Gespräche je Person, Nachrichten an Abwesende | ✓ im Code; Push bewusst nicht |
| 7 | Dateien zu Einträgen: Supabase Storage, Bucket `files` (privat, ≤ 10 MB je Datei), Pfad `<profil>/<app>/<thema>/<id>`, Rechte wie bei `records` (`file_role`, `can_write_file`); `Cloud.files(thema)` in `cloud.js`; erste App `todo-notes` (Bilder und angehängte Dateien) | ✓ im Code; Löschen beim Entfernen eines Themas/Profils und Kontingent je Profil offen |

## Offene Fragen

- Lokale Profile in allen Apps oder nur in Apps mit geteiltem Thema? (Phase 2: je App per `tool:profiles` einschalten.)
- Dürfen Profil-Admins (z. B. Trainer) bestehende Konten aufnehmen – oder nur der Betreiber? (Grundgerüst: Profil-Admins dürfen.)
- ~~`supabase-js` einbinden oder schlanker eigener Zugriff?~~ Eigener Zugriff mit `fetch` (`cloud.js`, rund 400 Zeilen; keine Bibliothek zu pflegen).
