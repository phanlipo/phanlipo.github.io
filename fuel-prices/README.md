# Spritpreise (`fuel-prices`)

Aktuelle Preise für Super E5, E10 und Diesel rund um den Standort oder gespeicherte Orte – Daten der Markttransparenzstelle für Kraftstoffe (MTS-K) über die freie Tankerkönig-API (`creativecommons.tankerkoenig.de`, CC BY 4.0). Jeder Nutzer trägt seinen eigenen, kostenlosen API-Schlüssel ein.

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Einrichtung (Schlüssel + Ort), Orte als Chips (Verwaltung im Menü), Sorte/Sortierung/Umkreis, Übersicht (günstigste, Durchschnitt, geöffnet), Liste oder Karte, Tankstelle im Dialog (Öffnungszeiten per `detail.php`, Route), Laden, Offline-Kopie, Einstellungen, WebMCP, Diagnose |
| `station-map.js` | `StationMap`: Web-Mercator-Karte auf einem Canvas (nach dem Muster von `weather/radar-map.js`), OSM-Kacheln über `assets/shared/map-tiles.js` (Cache `fuel-prices:tiles`, dunkel invertiert), Umkreis, Suchpunkt, Preisschilder (günstigste im Akzent, teure zuerst gezeichnet, Tippen trifft das oberste); Gesten und Tastatur |
| `stations.js` | `Stations` ohne DOM: Antworten von `list.php`/`detail.php` in die gespeicherte Form, Sortieren, Kennzahlen, Preis in „1,74⁹“ zerlegen |

## Entscheidungen

- **Regeln von Tankerkönig** (https://creativecommons.tankerkoenig.de/?page=info): Abfragen nur auf Nutzeraktion, kein Dauertakt; höchstens eine Abfrage pro Minute; Umkreis höchstens 25 km; Ergebnisse nicht filtern, die der Nutzer nicht selbst ausblenden will; Namensnennung (Link auf tankerkoenig.de, CC BY 4.0). Umsetzung: geladen wird beim Öffnen (nur wenn die Daten älter als 5 Minuten sind, abschaltbar), beim Wechsel von Ort oder Umkreis und mit *Aktualisieren* (gesperrt, solange die Daten jünger als 1 Minute sind). Immer `type=all`, damit Sorte und Sortierung ohne neue Abfrage wechseln. Geschlossene Tankstellen und solche ohne Preis bleiben in der Liste (am Ende); „Nur geöffnete“ ist eine Einstellung des Nutzers, voreingestellt aus.
- **API-Schlüssel:** nur in `localStorage` (Einstellungen, also auch in der Datensicherung), geht nur als `apikey` an Tankerkönig. Nie in Diagnose, WebMCP-Ergebnissen oder Tests – die Tests nutzen einen erfundenen Schlüssel und die Attrappe `tests/fuel-mock.mjs`. Tankerkönig verbietet, Schlüssel (auch den Demo-Schlüssel) auf GitHub zu veröffentlichen.
- **Standort:** „Standort“ bestimmt die Position bei jedem Laden neu, gerundet auf 3 Stellen (≈ 100 m – genauer als beim Wetter, weil Entfernungen zur Tankstelle zählen), und speichert sie nicht. Beim Öffnen nur ohne Rückfrage (Berechtigung schon erteilt), sonst erst nach Tippen auf *Aktualisieren*.
- **Ortssuche:** wie `weather` über Nominatim (nur nach *Suchen*, `countrycodes=de`, die API kennt nur deutsche Tankstellen); Koordinaten gehen ohne Anfrage.
- **Karte:** Liste/Karte als Umschalter über der Übersicht (gespeichert). Das Kartenbild von OpenStreetMap erst nach Zustimmung (wie `weather`, Einstellung `map`: `null` = noch nicht gefragt); ohne stehen die Preisschilder auf leerem Grund. Die Liste bleibt die zugängliche Fassung (Canvas mit Beschreibung, Tastatur nur zum Verschieben/Zoomen). Beim Standort liegt der Suchpunkt nur im Speicher; nach Neuladen passt die Karte sich an die Tankstellen an.
- **API-Schlüssel im Formular** als Passwortfeld mit Auge (`eye`/`eye-off`, wie `keepass-viewer`); nach dem Speichern wieder verborgen.
- **Route:** Link auf Google Maps (`/maps/dir/?api=1&destination=…`) – öffnet auf Android und iPhone die Karten-App bzw. die Webseite; erst nach Tippen.
- **Öffnungszeiten** per `detail.php` erst beim Öffnen einer Tankstelle, je Sitzung zwischengespeichert (Tankerkönig: `detail.php` nicht für regelmäßige Preisabfragen).
- **Fehler:** Antwort `ok:false` zeigt den Text des Servers (bei Schlüsselfehlern mit Hinweis auf die Einstellungen); keine automatische Wiederholung.

## Speicher

`fuel-prices.settings.v1` (`key`, `current` = Orts-ID oder `here`, `fuel`, `sort`, `radius`, `openOnly`, `auto`, `view` = `list`/`map`, `map` = Kartenbild an/aus/`null`), `fuel-prices.places.v1` (`id`, `name`, `lat`, `lon`, höchstens 8), `fuel-prices.cache.v1` (je Ort: `at`, `radius`, `stations` – nur die angezeigten Felder).

## Ideen für später

- Favoriten-Tankstellen über `prices.php` (bis 10 IDs je Abfrage) unabhängig vom Ort.
- Preisverlauf aus den eigenen Abfragen.
