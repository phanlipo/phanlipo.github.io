# Lokale KI-Modelle

## Vor dem Einbau

- Prüfe die Rechte am konkreten Modell einschließlich Gewichten und Feinabstimmung. Ein öffentliches Repository, die Lizenz des Trainingscodes oder ein ONNX-Export belegen keine Nutzungserlaubnis für die Gewichte. Quelle und Lizenztext verlinken, Einschränkungen in der deutschen und englischen Hilfe erklären. Bei fehlender Freigabe keinen automatischen Bezug anbieten.
- Reiner Dateiimport für berechtigte Nutzer wird im Katalog mit `localImportOnly: true` und im Zweck als lokaler Import gekennzeichnet. Die App darf keine Gewichte beziehen. Die Quellenadresse dient der Herkunftsangabe und als Cache-Schlüssel. Der Schalter dokumentiert den Modus, technisch durchsetzen und testen muss ihn die App.
- Nutze die vorhandene lokale Laufzeit aus `assets/vendor`. Änderungen an Bibliotheken laufen über `scripts/vendor.json`. MediaPipe und Sprachmodelle verwenden die gemeinsamen Module aus `assets/shared` gemäß AGENTS.md.
- Pro Modell oder Familie in `scripts/models.json` Name, Quelle, Urheber, Lizenz, Apps, Zweck in beiden Sprachen und alle tatsächlich verwendeten URL-Präfixe unter `match` pflegen. Bei Bedarf `more`, `licenseUrl` und `webgpu: "required"` ergänzen. Der erste passende Präfix gewinnt. Beim Wechsel der URL alte Cache-Einträge berücksichtigen.
- `node scripts/build.mjs` erzeugt NOTICE.md, Speicherkatalog und Offline-Dateien. Die Gewichte bleiben außerhalb des Website-Builds.

## Im Browser

1. Beim Öffnen und bei WebMCP-Aufrufen keine Modelle herunterladen. Erst den lokalen Speicher prüfen. Bei Bedarf vor dem Download mit `Tools.confirm` und der Aktion `download` nachfragen. Quelle und fehlende Größe nennen.
2. Nur feste Modelladressen abrufen. Bei eigenen Fetch-Aufrufen Anmeldedaten und Referrer weglassen. Nutzereingaben, Bilder und Diagnosedaten bleiben lokal. Keine Telemetrie. Große Verarbeitung in einen Worker auslagern.
3. Bei langen Vorgängen `PipVideo.progress` für alle Phasen verwenden. Größe und Fortschritt anzeigen. Bei festen Dateien nach Möglichkeit Länge und SHA-256 vor der Inferenz prüfen. Manipulierte oder unvollständige Dateien verwerfen.
4. App-spezifische Modelle in `<app>-models` ablegen. Gemeinsame Caches gemäß AGENTS.md weiterverwenden. Bei fehlendem Speicher auf die aktuelle Sitzung hinweisen. Löschung mit Rückfrage anbieten und aktive Sitzungen freigeben. Fehler und Abbruch müssen einen neuen Versuch zulassen.
5. In der Hilfe Quelle, Lizenzbedingungen, Offline-Grenzen, Genauigkeit und Löschweg nennen. Beim Modellwechsel Dateigröße, Prüfsumme, Eingabeformat und Klassenreihenfolge erneut abgleichen.

## Prüfungen je Änderung

- `tests/build.spec.mjs` prüft das Verzeichnis, Präfixe und Hugging-Face-Quellen. Inhaltliche Lizenzprüfung bleibt Handarbeit.
- App-Tests mit lokalen Ersatzdateien oder simulierten Antworten schreiben. Kein echter Modelldownload in der CI. Ablehnen, fehlerhafte Datei, Wiederholung, Cache-Treffer nach Neuladen, Offline-Betrieb, Löschen und Zugriff über WebMCP prüfen. Beispiele in `tests/age-gender.spec.mjs` und `tests/smart-rotom.spec.mjs`.
- Mit einem freigegebenen Modell einmal im Browser das Ergebnis gegen eine bekannte Eingabe prüfen. Bei großen Dateien den Speicherbedarf auf Mobilgeräten prüfen. Die Tests mit echten Gewichten lokal und separat ausführen.
