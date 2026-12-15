# To-dos & Notizen (`todo-notes/`)

Listen zum Abhaken, freie Notizen und Bilder mit Text. Eine Seite, alles in `index.html`.

## Daten

- `todo-notes.notes.v1`: Array von Notizen `{ id, kind: 'list' | 'text', title, text, items: [{ id, text, done }], imgs: [Namen], pinned, created, updated }`. Beim Laden über `clean()` geprüft und gekürzt.
- `todo-notes.settings.v1`: `{ filter }` (Ansicht der Übersicht).
- **Bilder** liegen über `Tools.keep` (Cache Storage `file:todo-notes`) unter `img-<uid>`, verkleinert auf 1600 px (JPEG 0,85, PNG/WebP/GIF als PNG). Nicht in `localStorage`, weil sich alle Apps der Seite dort rund 5 MB teilen – deshalb auch nicht in der Sicherungsdatei (steht in der Hilfe). Beim Start werden nicht mehr benutzte Bilder entfernt (gelöschte Notizen/Bilder bleiben bis dahin für „Rückgängig“) und Verweise auf fehlende Bilder (Sicherung von einem anderen Gerät) gestrichen.

## Geteilte Profile

- `tool:profiles` und `tool:cloud` (Thema `notes`, `assets/shared/cloud.js`): ein Eintrag `n.<id>` je Notiz mit allen Feldern außer `imgs`. **Bilder bleiben auf dem Gerät** (Supabase Storage ist noch nicht angebunden); beim Übernehmen vom Server behält eine Notiz die Bilder, die sie hier schon hatte.
- Leere Notizen werden nicht geschickt – „Neu“ legt sofort an, und wer gerade tippt, soll keinen leeren Eintrag bei den anderen auftauchen lassen. Lokale leere Notizen überstehen Änderungen vom Server.
- Gleichzeitige Änderungen an einer Notiz führt `mergeNote` zusammen (Drei-Wege mit dem letzten gemeinsamen Stand): je Feld die Seite, die es geändert hat; Einträge nach `id` – neu auf einer Seite bleibt, gelöscht auf einer Seite ist weg, Text und Haken einzeln. Reihenfolge: die eigene, wenn sie hier geändert wurde, sonst die des Servers.
- Änderungen vom Server ersetzen den Inhalt der vorhandenen Notiz-Objekte (`Object.assign`), damit Editor und „Rückgängig“ weiter auf dieselbe Notiz zeigen; das gerade fokussierte Feld bleibt beim Tippen unangetastet. Wird die offene Notiz anderswo gelöscht, schließt der Editor mit Meldung.
- KI-Agenten schreiben in geteilten Profilen nicht (`notShared()`), lesen ja.

## Entscheidungen

- Eine Notiz ist entweder Liste oder Text; Umwandeln macht aus Zeilen Einträge und zurück (erledigte als `[x] …`), damit nichts verloren geht.
- Umsortieren: Griff mit Pointer-Events (Maus und Touch gleich, `touch-action:none` am Griff, damit das Ziehen nicht scrollt); die Zeile wandert live im DOM, gespeichert wird beim Loslassen. Tastatur: ↑/↓ auf dem Griff, Alt+↑/↓ im Textfeld. Nur offene Einträge – erledigte bleiben in ihrer Reihenfolge dahinter.
- Abhaken in der Übersicht ändert `updated` nicht, sonst springt die Karte unter dem Finger nach oben.
- Leere Notizen werden beim Schließen des Editors verworfen – „Neu“ legt sofort an, damit alles beim Tippen gespeichert wird.
- Teilen an die App nimmt Bilder an (`tool:share-target`). Text/Links teilen (`tool:share-text`) geht zusätzlich noch nicht: `build.mjs` unterstützt beides zusammen nicht.

## Offen

- Eigene Sicherung mit Bildern (z. B. ZIP) für den Umzug auf ein anderes Gerät.
