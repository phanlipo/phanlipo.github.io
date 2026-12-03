# Karte vermessen (`map-measure`)

Strecken und Flächen auf der OpenStreetMap-Karte messen – ohne Kartenbibliothek.

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche (Bühne): Messart, Ergebnis, Karte, Werkzeugleiste; Suche (Koordinaten selbst, Adressen über Nominatim), gemerkte Messungen, Punkteliste, GeoJSON, Einstellungen, WebMCP, Diagnose |
| `geo.js` | `Geo` ohne DOM: Länge (Vincenty auf WGS84), Fläche (flächentreu über die authalische Breite), sich kreuzende Kanten, Koordinaten lesen |
| `map.js` | `MeasureMap`: Web-Mercator-Karte auf einem Canvas, Kacheln über `assets/shared/map-tiles.js` (`MapTiles`, gemeinsam mit `treasure-hunt`: OSM mit Cache oder Esri-Satellitenbild nur im Speicher, Ladeschlange, Namensnennung), Gesten (Tippen, Ziehen, Kantenmitte, Pinch, Mausrad, Tastatur), Zeichnen von Linie/Fläche, Kantenlängen, Maßstab, eigener Standort |

## Entscheidungen

- **Rechnen auf dem Ellipsoid, nicht in der Karte:** Web Mercator verzerrt Flächen (in Deutschland Faktor ≈ 2,5). Längen per Vincenty (mm-genau; fast gegenüberliegende Punkte fallen auf den Großkreis zurück), Flächen in Lamberts flächentreuer Zylinderprojektion der authalischen Kugel: exakt für Kanten entlang Breiten- und Längenkreisen, für Grundstücks- und Feldkanten weit unter 1 m² Abweichung zur Geodäte. Geprüft gegen numerisch integrierte Werte in `tests/map-measure.spec.mjs`.
- **Karte nur nach Zustimmung:** Beim ersten Start steht nur die Frage „Karte laden?“ über der Karte; ohne Karte gibt es ein Raster mit Maßstab. Kacheln von `tile.openstreetmap.org` (eigene Ausnahme in `tool:connect`), höchstens 6 Downloads gleichzeitig, nur für sichtbare Kacheln, gespeichert im Cache `map-measure:tiles` (höchstens rund 4000, älteste fliegen raus) – kein Vorab-Download (OSM-Nutzungsregeln). Namensnennung unten rechts.
- **Satellitenbild:** Esri World Imagery (`server.arcgisonline.com`, ohne Schlüssel, eigene Ausnahme in `tool:connect`), umschaltbar über den Knopf auf der Karte, beim ersten Mal mit eigener Rückfrage (`settings.sat`), zurücknehmbar in den Einstellungen. Esri schließt den Offline-Export dieser Ebene aus, deshalb landen die Bilder nie im Cache Storage, nur im Speicher (höchstens 300 Kacheln). Namensnennung „Powered by Esri“ und Bildquellen unten rechts. Auf dem Bild zeichnet die App die Messung gelb mit dunklem Rand, weil Grün in Feldern und Gärten untergeht. Darüber liegen (abschaltbar, `settings.roads`) Esris transparente Ebenen *World Transportation* (Straßen und Straßennamen, teils aus OSM) und *World Boundaries and Places* (Ortsnamen) – OSM selbst bietet keine transparente Straßenebene. Amtliche Luftbilder (DOP 20 cm) wären schärfer, gibt es aber nur je Bundesland.
- **Suche:** Koordinaten (`Geo.parseLatLon`) ohne Netz; sonst eine Anfrage an `nominatim.openstreetmap.org` erst nach *Suchen* (kein Vorschlagen beim Tippen – Nominatim-Regeln), Ergebnisse nur als Text.
- **Bruchteil-Zoom:** Die Karte zoomt stufenlos; gezeichnet werden Kacheln der nächsten ganzen Stufe, skaliert. Fehlende Kacheln füllt eine gröbere aus dem Speicher.
- **Rückgängig:** Jede Änderung legt vorher einen Schnappschuss (Messart + Punkte) ab; Ziehen eines Punkts ist ein Schritt.
- **Agenten** hängen Punkte an und wechseln die Messart, bewegen aber nie die Karte (sonst lüden sie Kacheln).

## Speicher

`map-measure.current.v1` (Messart, Punkte), `map-measure.saved.v1` (gemerkte Messungen), `map-measure.view.v1` (Kartenausschnitt), `map-measure.settings.v1` (`map`: OSM-Karte, `null` = noch nicht gefragt, `true`/`false`; `sat`: Esri erlaubt; `layer`: `map`/`sat`; `roads`: Straßen/Namen über dem Satellitenbild; `labels`).

## Menü-Icons

Gemerkte Messungen `bookmarks`, Punkte der Messung `list-numbers`.
