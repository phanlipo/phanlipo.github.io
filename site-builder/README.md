# Website-Baukasten (`site-builder/`)

Einseitige Website (z. B. Arztpraxis, Verein, kleines Geschäft) aus einer YAML-Datei: Vorschau beim Tippen, Export als eine HTML-Datei.

## Aufbau

| Datei | Inhalt |
|---|---|
| `site-render.js` | Renderer ohne DOM (`window.SiteRender`): Daten → HTML + CSS, Warnungen als Codes, Design-Vorlagen, `withDesign` (ersetzt den `design:`-Block im YAML-Text, Kommentare bleiben) |
| `app.js` | Seite: YAML lesen (js-yaml, `json: true`), Vorschau im Shadow Root, Gerätebreiten, Export, WebMCP |
| `heic-worker.js` | HEIC-Fotos lesen (Code in `assets/shared/heic-decode.js`) |
| `example.js` | Eingebautes Beispiel: anonymisierte Hausarztpraxis (Aufbau und Inhalte einer echten Praxis-Website, Namen/Orte/Nummern ersetzt) (`SiteExample.yaml(heute)`, Urlaub immer 20–30 Tage voraus) – absichtlich keine echten Praxisdaten im Repo |

## Entscheidungen

- **Vorschau im Shadow Root statt iframe:** gleiche CSP wie die App (Inline-Styles sind erlaubt), kein `frame-src`. Die Website-CSS ist unter `.site` gekapselt; das Layout richtet sich über **Container Queries** nach der Breite der Vorschau (Handy 390 / Tablet 820 / Computer 1280 px, bei Bedarf per `transform: scale` verkleinert), nicht nach dem Fenster der App. Dieselbe CSS funktioniert im Export.
- **In der Vorschau keine Landmarken** (`header`/`main`/`footer` als `div`), im Export schon – die App hat eigene.
- **Export ohne Skript:** eine HTML-Datei mit eingebetteter CSS und Symbolen als Inline-SVG (aus `assets/icons.svg`; erlaubt sind nur die Namen aus `ICON_LIST`, wörtlich als `icon:`-Einträge, damit sie im Sprite landen). Keine fremden Schriften, Karten oder Tracker; die Adresse verlinkt nur auf OpenStreetMap.
- **Farben:** `primary`/`accent` frei; Textfarben werden abgedunkelt, bis sie ≥ 4,5 : 1 erreichen, Text auf Farbflächen ist weiß oder dunkel – je nachdem, was besser lesbar ist (Test mit allen Vorlagen per axe).
- **Text:** eigenes Mini-Markdown (Absatz, Zeilenumbruch bleibt, Liste, fett, kursiv, Link). Alles wird maskiert; Links nur `https?:`, `mailto:`, `tel:`, `#`, relative Pfade.
- **Meldungen mit `until`** verschwinden nach dem Datum von selbst (beim Export: Stand des Exports) und erscheinen als Hinweis im Editor.
- **Design-Vorlage** gilt für Vorschau und Export, ohne die Datei zu ändern, bis man sie übernimmt.

- **Bilder hochladen:** verkleinert auf 1600 px (JPEG 0,85; PNG bleibt PNG, SVG/GIF unverändert, HEIC über `assets/shared/heic.js`), gespeichert mit `Tools.keep` unter `img/<name>` – nicht Teil der Sicherung. Im YAML per Name, im Export als Daten-URL (eine Datei bleibt eine Datei; nur benutzte Bilder).
- **Bilder aus dem Netz** (`tool:connect "https:"`): die Vorschau lädt sie nur nach Tippen auf „Bilder laden“, per `fetch` ohne Cookies und Referrer, als Blob – braucht CORS beim fremden Server (`img-src` bleibt `'self' data: blob:`). Nie per KI-Agent. Der Export behält die Adresse.

## Offene Erweiterungen

- Bild aus dem Netz mit einem Tippen in ein hochgeladenes übernehmen.
- Mehrere Seiten (Impressum/Datenschutz als eigene Datei) und ZIP-Export.
- Dunkle Variante der erzeugten Website.
