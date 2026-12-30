# Naturblick – lokale Artenmodelle

## Integriertes iNaturalist Small

Unter **Fotosuche → iNaturalist Small** lädt Naturblick beim ersten Vergleich nach Bestätigung rund 22 MB von [Hugging Face](https://huggingface.co/phanlipo/inaturalist-small-onnx). Die Dateien bleiben im Modellcache und lassen sich über „Speicher & Daten“ entfernen. Eine Konfiguration ist nicht nötig.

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
