# To-dos & Notizen (`todo-notes/`)

Listen zum Abhaken, freie Notizen, Bilder und angehängte Dateien (Logs, Skripte …) mit Text. Eine Seite, alles in `index.html`.

## Daten

- `todo-notes.notes.v1`: Array von Notizen `{ id, kind: 'list' | 'text', title, text, items: [{ id, text, done }], imgs: [Namen], files: [{ id, name, type, size }], pinned, created, updated }`. Beim Laden über `clean()` geprüft und gekürzt.
- `todo-notes.files.v1` (nur in geteilten Profilen): `{ sent: [IDs, die im gemeinsamen Speicher liegen], gc: Zeit des letzten Aufräumens }`.
- `todo-notes.settings.v1`: `{ filter }` (Ansicht der Übersicht).
- **Bilder** liegen über `Tools.keep` (Cache Storage `file:todo-notes`) unter `img-<uid>`, verkleinert auf 1600 px (JPEG 0,85, PNG/WebP/GIF als PNG). Nicht in `localStorage`, weil sich alle Apps der Seite dort rund 5 MB teilen – deshalb auch nicht in der Sicherungsdatei (steht in der Hilfe). Beim Start werden nicht mehr benutzte Bilder und Dateien entfernt (gelöschte bleiben bis dahin für „Rückgängig“) – „benutzt“ heißt: von einer Notiz **irgendeines Profils** genannt, denn `Tools.keep` gilt für alle Profile (vorher räumte ein Profil die Bilder der anderen weg). Im lokalen Profil werden Verweise auf fehlende Bilder/Dateien (Sicherung von einem anderen Gerät) gestrichen, im geteilten nicht (sie kommen aus dem gemeinsamen Speicher).
- **Dateien** (`f-<uid>`) liegen unverändert in `Tools.keep`, höchstens 20 je Notiz und 10 MB je Datei (= Grenze des Buckets). Vorschau für Text (keine NUL-Bytes, wenige Steuerzeichen oder bekannte Endung), die ersten 512 kB. Hineinziehen/Einfügen: Bilder als Bilder, alles andere als Datei; „Neu → Datei“ hängt alles unverändert an.

## Geteilte Profile

- `tool:profiles` und `tool:cloud` (Thema `notes`, `assets/shared/cloud.js`): ein Eintrag `n.<id>` je Notiz mit allen Feldern (bei `imgs`/`files` nur Namen bzw. Name, Typ, Größe). Einträge einer älteren App-Fassung ohne `imgs`/`files`: die Notiz behält ihre hiesigen.
- **Inhalte von Bildern und Dateien** gehen über `Cloud.files('notes')` in den Bucket `files` (`supabase/migrations/…_files.sql`, Pfad `<profil>/todo-notes/notes/<id>`). `syncFiles` läuft nach jedem Abgleich der Notizen: hochladen, was hier liegt und nicht in `sent` steht (nur Admin/Editor), herunterladen, was fehlt (noch nicht da: wieder nach 5, 15, 45 … s – der Eintrag kann vor dem Inhalt ankommen), einmal am Tag im Speicher löschen, was keine Notiz mehr nennt und älter als eine Woche ist (Rückgängig, Geräte, die offline waren). Vom Speicher kommt kein Typ: Dateien nehmen ihn aus `files`, Bilder werden an den ersten Bytes erkannt (PNG, sonst JPEG).
- Leere Notizen werden nicht geschickt – „Neu“ legt sofort an, und wer gerade tippt, soll keinen leeren Eintrag bei den anderen auftauchen lassen. Lokale leere Notizen überstehen Änderungen vom Server.
- Gleichzeitige Änderungen an einer Notiz führt `mergeNote` zusammen (Drei-Wege mit dem letzten gemeinsamen Stand): je Feld die Seite, die es geändert hat; Einträge nach `id` – neu auf einer Seite bleibt, gelöscht auf einer Seite ist weg, Text und Haken einzeln. Reihenfolge: die eigene, wenn sie hier geändert wurde, sonst die des Servers. Bilder und Dateien ebenso nach ID (`joinById`).
- Änderungen vom Server ersetzen den Inhalt der vorhandenen Notiz-Objekte (`Object.assign`), damit Editor und „Rückgängig“ weiter auf dieselbe Notiz zeigen; das gerade fokussierte Feld bleibt beim Tippen unangetastet. Wird die offene Notiz anderswo gelöscht, schließt der Editor mit Meldung.
- KI-Agenten schreiben in geteilten Profilen nicht (`notShared()`), lesen ja.

## Entscheidungen

- Eine Notiz ist entweder Liste oder Text; Umwandeln macht aus Zeilen Einträge und zurück (erledigte als `[x] …`), damit nichts verloren geht.
- Umsortieren: Griff mit Pointer-Events (Maus und Touch gleich, `touch-action:none` am Griff, damit das Ziehen nicht scrollt); die Zeile wandert live im DOM, gespeichert wird beim Loslassen. Tastatur: ↑/↓ auf dem Griff, Alt+↑/↓ im Textfeld. Nur offene Einträge – erledigte bleiben in ihrer Reihenfolge dahinter.
- Abhaken in der Übersicht ändert `updated` nicht, sonst springt die Karte unter dem Finger nach oben.
- Leere Notizen werden beim Schließen des Editors verworfen – „Neu“ legt sofort an, damit alles beim Tippen gespeichert wird.
- Teilen an die App nimmt Bilder an (`tool:share-target`). Text/Links teilen (`tool:share-text`) geht zusätzlich noch nicht: `build.mjs` unterstützt beides zusammen nicht.

## Offen

- Eigene Sicherung mit Bildern und Dateien (z. B. ZIP) für den Umzug auf ein anderes Gerät (in geteilten Profilen kommen sie aus dem gemeinsamen Speicher).
