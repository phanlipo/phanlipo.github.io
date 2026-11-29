# Ideen: zurückgestellt & verworfen

Ideen für **neue Seiten** und Ideen, die **nicht zur Architektur passen** (statisch, ohne Server, offline, strenge CSP) – mit Begründung, damit dieselbe Frage nicht neu geklärt werden muss. Wird nicht veröffentlicht (`.md`).

Status: **geplant** (soll kommen), **zurückgestellt** (passt gerade nicht, später neu prüfen), **verworfen** (passt grundsätzlich nicht).

Neue Einträge oben. Umgesetzte Ideen hier entfernen; Stand, Entscheidungen und offene Erweiterungen einer bestehenden App stehen in `<app>/README.md`.

## WebRTC im Haus: Babyphone, Haus-Telefon, Gruppen-Chat, Walkie-Talkie – geplant als eine App (2026-11)

Vier Ideen, eine Grundlage: **Hausfunk** (`intercom/`, Stand und nächste Schritte in `intercom/README.md`). Umgesetzt sind Chat (alle / eine Person, Fotos und Dateien), Anrufe mit Video, Sprechfunk und Babyphone – alles Modi derselben App.

**Warum eine App statt vier:** Eine WebRTC-Verbindung lebt nur in der geöffneten Seite – beim Wechsel zu einer anderen App bricht sie ab. Wiederverwenden lässt sie sich nur innerhalb einer Seite.

**Geklärt:**

- **Dauerhaft gekoppelt – nicht möglich:** Ohne Server vermittelt niemand die Verbindung neu. Jeder Code enthält einmalige ICE-Zugangsdaten und Adressen der Sitzung; ein gespeichertes DTLS-Zertifikat (bräuchte IndexedDB) änderte daran nichts. Nach jedem Start wird neu gekoppelt. Gelöst ist stattdessen „einmal scannen reicht“: Ein neues Gerät scannt ein verbundenes, die übrigen Verbindungen handeln die Geräte über die bestehenden Kanäle aus.
- **Web-Push – verworfen:** braucht einen Server, der Nachrichten an den Push-Dienst des Browsers schickt. Nachrichten erreichen nur verbundene Geräte mit offener App; iPhone hält die Verbindung im Hintergrund nicht. Ausweg für später: ein dauerhaft laufendes Gerät (Tablet am Ladekabel) speichert Nachrichten zwischen.
- **Video:** möglich, bei direkter Verbindung jedes mit jedem bis etwa 4 Geräte.
- **IndexedDB – nicht nötig:** Texte in `localStorage`, Dateien über `Tools.keep`. IndexedDB fehlte in Sicherung und „Alles löschen“ (`Tools.data`) und in der Präfix-Prüfung der Tests.

## Link-Kürzer – zurückgestellt (2026-11)

Kurze Links wie `phanlipo.github.io/go/abc`, die auf eine lange Adresse weiterleiten.

**Warum nicht jetzt:** GitHub Pages kann nichts speichern – ein Kurzlink lässt sich nicht im Browser anlegen, jeder neue Link braucht einen Commit. Für eine Handy-Seite zu umständlich.

**Geprüfte Wege:**

- **Feste Unterseiten (bester Weg):** `go/links.json`, `build.mjs` erzeugt je Code `go/<code>/index.html` mit Meta-Refresh, `noindex` und Link zum Antippen – ohne JavaScript, kein CSP-Problem. Haken: neuer Link = Commit/PR.
- **Issue + GitHub Action:** App öffnet `github.com/…/issues/new?…`, eine Action prüft (nur Repo-Besitzer, nur `https`), trägt ein, mergt per PR. Kein Token auf dem Gerät, aber eine Action mit Schreibrecht und 2–3 Minuten je Link.
- **URL-Parameter (`/go/?u=…`) – verworfen:** macht den Link länger und ist ein offener Redirect (Phishing hinter der eigenen Domain).
- **GitHub-API aus der Seite – verworfen:** Token mit Schreibrecht auf dem Gerät, `tool:connect`-Ausnahme, wegen geschütztem `main` trotzdem ein PR.

**Neu prüfen, wenn:** Kurzlinks oft gebraucht werden (dann feste Unterseiten, ggf. mit Issue + Action) oder die Seite einen Speicher/Server bekommt.
