# Naturblick – lokale Artenmodelle

## Standard für Ergebniskarten

Jeder Treffer aus Katalog, Wikipedia, iNaturalist, Fotosuche, Stimmen und Umgebung verwendet dieselbe aufklappbare Artkarte. Der Kopf enthält Name und Lesezeichen. Das Öffnen eines Kartenbereichs ändert weder den Suchbegriff noch die anderen Karten.

| Bereich | Inhalt und Aktion |
| --- | --- |
| Info | Kurze Bildervorschau, Merkmale, bei Tonaufnahmen der Wiedergabezeitpunkt. Konkrete Giftwarnungen bleiben oberhalb der Bereichsauswahl sichtbar. |
| Bilder | Vollständige Galerie, vergrößerbare lokale Fotos und zusätzliche Bildsuchen. Pflanzenteile nur bei bekannten Pflanzen. |
| Fundorte | Nach Antippen exakte Zuordnung und Meldedaten bei GBIF. |
| Quellen | Artikel, Beobachtungen, Bildnachweise und Lizenzen. |

Bei mehreren Fototreffern öffnet die App den ersten Vorschlag. Das Lesezeichen ist in jedem Bereich verfügbar.

## Kategorien und Namen

„Weiß ich noch nicht“ nutzt iNaturalist Small, „Wildkamera“ SpeciesNet. Die übrigen Kategorien grenzen die Rangliste von BioCLIP 2 Europa vor der Auswahl der drei Vorschläge ein. Tiere umfasst auch Vögel und Insekten. Pl@ntNet ist unter „Pflanzen & Bäume“ separat verfügbar. Die manuelle Modellauswahl befindet sich unter „Weitere Optionen“.

Die deutschen Namen und Gruppen in `europe.js` stammen aus der [iNaturalist-Taxa-API](https://api.inaturalist.org/v1/docs/) mit `locale=de` für die Taxon-IDs der 512 europäischen Referenzarten. Der wissenschaftliche Name bleibt Suchbegriff und Speicherschlüssel. Bei weiteren Arten kann ein deutscher Wikipedia-Artikel den Anzeigenamen ergänzen.

## Integriertes iNaturalist Small

Unter **Fotosuche → Weiß ich noch nicht** lädt Naturblick beim ersten Vergleich nach Bestätigung rund 22 MB von [Hugging Face](https://huggingface.co/phanlipo/inaturalist-small-onnx). Die Dateien bleiben im Modellcache und lassen sich über „Speicher & Daten“ entfernen. Eine Konfiguration ist nicht nötig.

Quelle ist [iNaturalist Vision Small 2](https://github.com/inaturalist/model-files/releases/tag/v25.01.15), eine inoffizielle ONNX-Konvertierung von `INatVision_Small_2_fact256_8bit.tflite` mit 507 Klassen aus `taxonomy.csv` in Reihenfolge von `leaf_class_id`. RGB-Eingabe 299 × 299 im Bereich 0 bis 255. Kein Standortmodell. Durch die unterschiedliche Berechnung quantisierter Schichten können Ergebnisse vom Original abweichen. Rotbuche ist enthalten, Ingwer fehlt. Vorschläge sind keine Verzehrfreigabe.

## Eigenes Artenmodell

Unter **Einstellungen → Lokales Artenmodell (ONNX)** ein öffentliches Hugging-Face-Modell als `nutzer/modell` auswählen. Nur vertrauenswürdige Modelle mit passender Lizenz verwenden. Für die öffentliche iNaturalist-Suche ist kein Modell nötig.

Im Hauptverzeichnis des Modell-Repositories auf `main` liegen zwei Dateien.

- `model.onnx` (maximal 256 MB) ist ein eigenständiger Bildklassifikator für ONNX Runtime Web mit WASM, ohne externe Gewichtsdateien. Ein RGB-Eingang vom Typ float32 mit Form `[1, 3, size, size]`. Erster Ausgang `[1, N]` mit Logits oder Wahrscheinlichkeiten, höhere Werte zuerst. Kein reiner Embedding-Encoder.
- `labels.json` (maximal 8 MB) beschreibt die Vorverarbeitung und enthält die wissenschaftlichen Namen in exakt derselben Reihenfolge wie die N Klassen, beginnend bei Index 0. Das Beispiel zeigt zwei Klassen und beispielhafte ImageNet-Werte. Die Werte müssen dem Training entsprechen.

```json
{
  "size": 224,
  "mean": [0.485, 0.456, 0.406],
  "std": [0.229, 0.224, 0.225],
  "labels": ["Fagus sylvatica", "Amanita muscaria"]
}
```

Die App schneidet mittig ein Quadrat aus, skaliert auf die Seitenlänge `size` (16–1024 Pixel) und berechnet kanalweise `(RGB / 255 - mean) / std`. Sie zeigt bis zu drei Vorschläge. Eine unbekannte Art kann auch dann einen Treffer ergeben, wenn sie im Modell fehlt. Kein Treffer erlaubt eine Aussage über den sicheren Verzehr.

**Fotosuche → Foto wählen → Mit Artenmodell vergleichen** lädt die Dateien nach Bestätigung. Bei erfolgreichem Vergleich speichert die App beide Dateien gemeinsam für weitere Vergleiche im Browser. Für einen neuen Modellstand das Eingabefeld leeren, speichern und das Repository erneut auswählen. Ein Wechsel entfernt den bisherigen Download. Das Foto wird für diesen Vergleich ausschließlich auf dem Gerät verarbeitet.

## Stimmen

[BirdNET 2.4](https://huggingface.co/tphakala/BirdNET-v2.4) läuft als ONNX-Modell im Worker. Powered by BirdNET, K. Lisa Yang Center for Conservation Bioacoustics am Cornell Lab of Ornithology und TU Chemnitz. ONNX-Konvertierung von tphakala. Modell und Namensliste nur für nichtkommerzielle Nutzung unter [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Für `bird-de.json` wurden die deutschen Namen aus [BirdNET-Go](https://github.com/tphakala/birdnet-go/blob/main/internal/classifier/data/labels/V2.4/BirdNET_GLOBAL_6K_V2.4_Labels_de.txt) in unveränderter Reihenfolge extrahiert. Beim Modellwechsel alle 6.522 wissenschaftlichen Namen gegen die neue Klassenliste abgleichen.

Die Aufnahme endet nach 15 Sekunden oder beim Verlassen des Reiters. Dateien bis 25 MB werden lokal dekodiert. BirdNET nutzt die ersten 15 Sekunden als Mono mit 48 kHz. Pro Art zählt der höchste Sigmoid-Wert aus den 3-Sekunden-Fenstern. Die Anzeige ist auf fünf Vorschläge ab 0,25 begrenzt. Das ist eine für die App gewählte Schwelle, keine bestätigte Bestimmung. Standort und Jahreszeit fließen nicht in die Wertung ein.

### Perch 2.0 für Tierlaute

[Perch 2.0](https://huggingface.co/tphakala/Perch-v2) von Google Research läuft mit dem ONNX-Export ohne DFT (FP32, rund 414 MB einschließlich Namensliste). BirdNET bleibt die Voreinstellung. Nur nach Auswahl und Bestätigung wird Perch geladen. Der Browser benötigt beim Start deutlich mehr Arbeitsspeicher als die Downloadgröße. Bei Speicherproblemen den Reiter neu öffnen und BirdNET wählen.

Der Worker verarbeitet die ersten 15 Sekunden in Fünf-Sekunden-Fenstern bei 32 kHz und wertet die 14.795 Logits des Ausgangs `label` aus. Die Kopfzeile der Namensdatei ist keine Klasse. Die Vorschläge zeigen wissenschaftliche Namen. Die Schwelle 0,25 ist eine Heuristik und keine kalibrierte Artwahrscheinlichkeit.

## Weitere Datenquellen und Modelle

- [GBIF](https://techdocs.gbif.org/en/openapi/) verknüpft Vorkommensdaten mit Taxonomie. Beim Öffnen der Verbreitung im Profil fragt die App nach einer exakten Artzuordnung. Sie zählt weltweit als anwesend gemeldete Nachweise mit Koordinaten ohne markierte Geodatenprobleme. Die fünf meistgemeldeten Länder verlinken auf die gefilterte GBIF-Karte. Es wird kein Gerätestandort benötigt.
- [BioCLIP 2](https://huggingface.co/chichama/bioclip-2-onnx-int8) vergleicht den normierten Bildvektor mit [512 europäischen Referenzarten](https://huggingface.co/phanlipo/bioclip2-europe) nach Kosinusähnlichkeit. Mit dem INT8-Modell und den quantisierten Textvektoren beträgt der Download rund 309 MB. Arten außerhalb der Auswahl können nicht erkannt werden.
- [SpeciesNet](https://huggingface.co/sasakiuri/speciesnet-v4.0.3b-onnx) verwendet den Wildkamera-Klassifikator v4.0.3b (FP16, rund 113 MB). Der Worker beschneidet das Bild oben und unten und verarbeitet RGB in 480 × 480 Pixeln (NHWC). Die 2.498 Klassen umfassen auch Tiergruppen und leere Aufnahmen. Objektdetektor und geografische Filter der [Gesamtpipeline](https://github.com/google/cameratrapai) sind nicht enthalten.

## Giftwarnungen aus der Schweiz

Quelle ist die [Giftpflanzen- und Phytotoxin-Datenbank TPPT von Agroscope](https://www.agroscope.admin.ch/de/giftpflanzen-phytotoxin-datenbank-tppt), [I14Y-Metadaten und Lizenz Opendata BY](https://www.i14y.admin.ch/de/catalog/datasets/bd-plantes-toxiques-phytotoxines/description). Die Artkarte nennt die Quelle und die ursprüngliche Pflanzennummer unter „Quellen“. Der Auszug ist übersetzt und bearbeitet. Agroscope bewertet damit weder die Zuverlässigkeit einer Fotoerkennung noch einen konkreten Fund.

Aus der Tabelle „Plants“ der [XLSX-Datei](https://www.agroscope.admin.ch/dam/de/sd-web/ty8Qf1mgVGOk/tppt-xls.xlsx) werden 784 von 844 Datensätzen als lokale Warnprofile genutzt. Leere, unbekannte und als ungiftig markierte Werte erzeugen keine Warnung und keine Verzehrempfehlung. Rein stimulierende oder östrogenartige Wirkungen sind keine Giftigkeitsstufe. Tierartspezifische Einschränkungen bleiben erhalten. Die Pflanzenteile sind ein gemeinsames Feld der Quelle und keine abschließende Liste. Bei mehrdeutigen Angaben entfällt die Zeile. Die Angaben sind keine tierärztliche oder medizinische Beratung.

Die Zuordnung erfolgt über den wissenschaftlichen Namen mit einer expliziten Schreibvariante für Atropa bella-donna. Keine Rückschlüsse aus Gattung oder Namensähnlichkeit. Taxonomische Gruppen sind gekennzeichnet. Hybridnamen, Sorten und einzelne Unterarten werden nicht auf die ganze Art übertragen. Warnungen für Pilze stammen weiterhin aus dem lokalen Katalog.

Zur Aktualisierung mit Python 3 und openpyxl im Projektstamm `python3 scripts/nature-id/tppt.py /pfad/tppt-xls.xlsx` ausführen. Änderungen der Feldwerte, Pflanzennummern und Warnungen prüfen, danach `node scripts/build.mjs` ausführen. Die App selbst braucht weder Python noch eine Netzwerkverbindung für den Abgleich.
