# Wetter & Radar (`weather`)

Wetter des Deutschen Wetterdienstes (DWD) für eigene Orte: Messwerte, Vorhersage (48 Stunden, 10 Tage), amtliche Warnungen und Regenradar mit 2-Stunden-Vorhersage – ohne Bibliothek.

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche (Karten, ab 861 px Wetter links, Radar rechts): Orte (Chips, Verwaltung im Menü), Jetzt, Warnungen, Regenhinweis, Radar mit Zeitregler/Abspielen/Vollbild, Stunden, Tage; Laden, Offline-Kopie, Einstellungen, WebMCP, Diagnose |
| `radar.js` | `Radar` ohne DOM: RADOLAN-Projektion (DE1200, polarstereografisch auf WGS84) hin und zurück, Ausschnitt im Raster, Entpacken (`DecompressionStream`), Farbstufen, Bilder einer Antwort, Regen am Ort („Regen ab …“) |
| `forecast.js` | `Forecast` ohne DOM: Stunden, Tage (Min/Max, Summe, Symbol des Tages), Messwerte, Warnungen aus den Bright-Sky-Antworten |
| `outfit.js` | `Outfit` ohne DOM: Kindermodus – Wetter eines Zeitfensters (kältester Teil, gefühlte Temperatur nach Windchill, Regen/Schnee/Gewitter/Wind/Sonne) und daraus die Kleidung und Hinweise |
| `kid-figure.js` | `KidFigure`: die Kinderfigur als SVG, Kleidung in Schichten übereinander, Wetter im Hintergrund |
| `wx-icons.js` | `WxIcons`: eigene Wetter-Zeichnungen (Tabler hat kein „teils bewölkt“, Emoji sind tabu) |
| `radar-map.js` | `RadarMap`: Web-Mercator-Karte auf einem Canvas, OSM-Kacheln über `assets/shared/map-tiles.js` (Cache `weather:tiles`, dunkel invertiert), Radarbild darüber, Rand des Radargebiets, Ort, Ebenen Warnungen (Kreise) und Temperaturen (Beschriftungen ohne Überdeckung); Gesten, Tippen, Tastatur |
| `cities.js` | `WeatherCities` (von Hand gepflegt): Städte und Berggipfel der Ebene „Temperaturen“ mit kleinster Zoomstufe |
| `districts.js` | `WeatherDistricts` (generiert mit `node scripts/weather-districts.mjs <ordner>` aus BKG VG2500, nicht von Hand ändern): 400 Kreise mit AGS, Name, Art, Umrissen (Polyline-kodiert, ≈ 250 m vereinfacht, 95 KB) |

## Entscheidungen

- **Bright Sky statt opendata.dwd.de direkt:** Der DWD-Server sendet keine CORS-Header (geprüft 12/2026), ein Browser darf die Dateien von fremden Seiten nicht lesen. Bright Sky (`api.brightsky.dev`, quelloffen, ohne Schlüssel) liefert dieselben Daten (MOSMIX, SYNOP, Warnungen, RV-Radarkomposit) als JSON mit `access-control-allow-origin: *`. Ein CORS-Proxy wäre nur als Nutzer-Einstellung erlaubt und hier unnötig.
- **Radar:** `/radar?bbox=…` mit dem sichtbaren Ausschnitt (plus halbe Ansicht Rand, plus Ort) von jetzt − 65 min bis + 125 min: die letzten Messungen und die Vorhersage im 5-Minuten-Takt. Werte (0,01 mm je 5 min, uint16, zlib, base64) werden gleich zu Farbstufen (`Uint8Array`); ab 300 000 Zellen wird vergröbert (stärkste Zelle eines Blocks), damit ganz Deutschland × 39 Bilder im Speicher bleibt (≈ 12 MB). Verschieben/Zoomen lädt nach, wenn die Ansicht den Ausschnitt verlässt oder feiner geht. Gezeichnet wird je Bildschirmpixel (halbe Auflösung) die Rasterzelle darunter; die Zuordnung rechnet auf einem 8-px-Gitter und interpoliert, sie bleibt bis zur nächsten Ansichtsänderung, beim Abspielen wird nur nachgeschlagen.
- **„Regen in N Minuten“:** aus dem Radarwert genau an der Zelle des Orts ab der letzten Messung; Regen ab 0,1 mm/h (erste Farbstufe).
- **Datenschutz:** Erster Start nur mit Formular, keine Anfrage. Erst mit einem Ort fragt die App Bright Sky (Koordinaten auf 3 Stellen, Standort auf 2 Stellen ≈ 1 km gerundet); danach beim Öffnen und alle 5 Minuten, solange sichtbar (abschaltbar). Karte erst nach eigener Zustimmung (wie `map-measure`). Ortssuche nur nach *Suchen*. Agenten lesen nur Geladenes.
- **Kindermodus:** gleiche Daten, andere Ansicht (Karten per `body.kids` ausgeblendet, keine eigene Anfrage). Regeln in `outfit.js` als Faustregeln nach gefühlter Temperatur: unter 20 ° Pulli, unter 14 ° Jacke, unter 8 ° Mütze, unter 5 ° Winterjacke, unter 4 ° Schal und Handschuhe, Schnee bis 3 ° oder unter −5 ° Schneeanzug; Regen: Regenjacke (ab 5 °), Matschhose (unter 15 °), Gummistiefel. Sonnenschutz nach Sonnenstunden und Höchstwert (UV-Index liefert Bright Sky nicht). Vorlesen nur mit Gerätestimmen über `Speech`.
- **Ebenen der Karte:** *Temperaturen* = `/current_weather` je Ort (Bright Sky hat keine Abfrage für viele Orte), nur für Orte, deren Beschriftung in die Ansicht passt (gleiche Regel wie beim Zeichnen), höchstens 4 gleichzeitig, 10 Minuten im Speicher (nicht in `localStorage`). Schneeflocke bei `condition` bzw. `icon` `snow`/`sleet`. Farbklassen mit Grenze bei 0 und 3 °C (Schnee möglich). *Warnungen* = `/alerts` ohne Ort (ganz Deutschland, wenige 10 KB), alle 10 Minuten. Die Zellen sind Gemeinden (`8` + AGS, Berlin/Hamburg `7` + …); Stellen 2–6 sind der Kreis aus `districts.js` – ein Kreis bekommt die höchste Stufe seiner Gemeinden zum Zeitpunkt des Radarbilds. Polygone für Gemeinden wären zu groß (≈ 11 000), die WMS-Karten des DWD bräuchten einen weiteren Server.
- **Pollenflug:** Die App lädt die stündliche CAMS-Prognose über Open-Meteo für den gewählten Ort und nur bei aktiver Pollenebene auch für sichtbare Städte. Die Karte zeigt die aktuelle Stunde unabhängig vom Regenradar. Die Tabelle enthält zusätzlich das Maximum der verfügbaren Werte von der aktuellen bis zur 23. Folgestunde. Die App speichert die Ebenenauswahl lokal. Die Werte bleiben im Arbeitsspeicher.
- **Luftqualität:** Die gleiche Open-Meteo-Anfrage liefert PM2,5, PM10, Ozon, NO₂, Saharastaub, UV-Index und den europäischen Luftqualitätsindex. Die gemeinsame Übersicht zeigt die aktuelle Stunde und das Maximum der nächsten 24 Stunden. Für Feinstaub und Gase gilt der jeweilige Open-Meteo-Teilindex der angezeigten Stunde, auch beim Maximum. Pollen und Saharastaub haben eine reine Mengenskala in Zehnerstufen. Der UV-Index wird für die Einstufung auf ganze Zahlen gerundet. Auf der Karte teilen sich Temperatur, Pollen und Luftqualität die Ortsbeschriftung.
- **Offline:** Die zuletzt geladene Vorhersage, Messwerte und Warnungen je Ort (höchstens 6 Orte) in `localStorage` – gekürzt auf das Angezeigte. Radar nicht (zu groß, nach Minuten veraltet).

## Speicher

`weather.places.v1` (Orte: `id`, `name`, `lat`, `lon`), `weather.settings.v1` (`current`, `map`: `null` = noch nicht gefragt, `auto`, `kids`, `temps`, `warn`: Ebenen der Karte), `weather.view.v1` (Kartenausschnitt), `weather.cache.v1` (letzte Daten je Ort).

## Menü-Icons

Orte `map-pins`. Kopfleiste: Aktualisieren `cloud-download` (`refresh` ist dort das App-Update von `common.js`), Kindermodus `mood-kid` (Umschalter mit `aria-pressed`).

## Ideen für später

- Ort „Immer mein Standort“ (bei jedem Öffnen neu bestimmen).
- Benachrichtigung „Regen in 15 Minuten“ (bräuchte `periodicsync`, nur Android, ungenau).
