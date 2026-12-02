# Website-Baukasten (`site-builder/`)

Einseitige Website (z. B. Arztpraxis, Verein, kleines Geschäft) aus einer YAML-Datei: Vorschau beim Tippen, Export als eine HTML-Datei.

## Aufbau

| Datei | Inhalt |
|---|---|
| `site-render.js` | Renderer ohne DOM (`window.SiteRender`): Daten → HTML + CSS, Warnungen als Codes, Design-Vorlagen, `withDesign` (ersetzt den `design:`-Block im YAML-Text, Kommentare bleiben) |
| `app.js` | Seite: YAML lesen (js-yaml, `json: true`), Vorschau im Shadow Root, Gerätebreiten, Export, WebMCP |
| `examples/hausarztpraxis.yaml` | Beispiel: überarbeitete Fassung von praxis-stoeckheim.de (Inhalte Stand 12/2026) – zeigt jede Bereichs-Art |

## Entscheidungen

- **Vorschau im Shadow Root statt iframe:** gleiche CSP wie die App (Inline-Styles sind erlaubt), kein `frame-src`. Die Website-CSS ist unter `.site` gekapselt; das Layout richtet sich über **Container Queries** nach der Breite der Vorschau (Handy 390 / Tablet 820 / Computer 1280 px, bei Bedarf per `transform: scale` verkleinert), nicht nach dem Fenster der App. Dieselbe CSS funktioniert im Export.
- **In der Vorschau keine Landmarken** (`header`/`main`/`footer` als `div`), im Export schon – die App hat eigene.
- **Export ohne Skript:** eine HTML-Datei mit eingebetteter CSS und Symbolen als Inline-SVG (aus `assets/icons.svg`; erlaubt sind nur die Namen aus `ICON_LIST`, wörtlich als `icon:`-Einträge, damit sie im Sprite landen). Keine fremden Schriften, Karten oder Tracker; die Adresse verlinkt nur auf OpenStreetMap.
- **Farben:** `primary`/`accent` frei; Textfarben werden abgedunkelt, bis sie ≥ 4,5 : 1 erreichen, Text auf Farbflächen ist weiß oder dunkel – je nachdem, was besser lesbar ist (Test mit allen Vorlagen per axe).
- **Text:** eigenes Mini-Markdown (Absatz, Zeilenumbruch bleibt, Liste, fett, kursiv, Link). Alles wird maskiert; Links nur `https?:`, `mailto:`, `tel:`, `#`, relative Pfade.
- **Meldungen mit `until`** verschwinden nach dem Datum von selbst (beim Export: Stand des Exports) und erscheinen als Hinweis im Editor.
- **Design-Vorlage** gilt für Vorschau und Export, ohne die Datei zu ändern, bis man sie übernimmt.

## Offene Erweiterungen

- Bilder (Logo, Team-Fotos) – bräuchten `Tools.keep` bzw. Einbettung als Daten-URL im Export.
- Mehrere Seiten (Impressum/Datenschutz als eigene Datei) und ZIP-Export.
- Dunkle Variante der erzeugten Website.
