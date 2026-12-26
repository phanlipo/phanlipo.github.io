# Handschrift zu Text

Handschrift aus Foto, Bild-/PDF-Datei oder von der Schreibfläche in Text umwandeln, ganz auf dem Gerät.

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Seiten, Schreibfläche, Ergebnis, Liste „Bitte prüfen“ |
| `reader.js` | Logik ohne DOM: Modelle, Zeichentabelle, Zeilen aus der Wahrscheinlichkeitskarte, Lesereihenfolge, Zuschnitt, Dekodieren |
| `read-worker.js` | Download, ONNX Runtime (WASM), Ablauf je Seite |

Ablauf: Bild → Zeilen finden (PP-OCRv6 small det) → jede Zeile gerade ziehen, 48 px hoch → lesen (PP-OCRv6 small rec, CTC) → Wörter mit Sicherheit (schwächster Buchstabe).

## Modellwahl (2026-12)

Gemessen mit [ScaDS.AI German Handwriting](https://huggingface.co/datasets/dronefreak/ScaDS-German-Handwriting) (CC BY 4.0). Zeichenfehler (CER) auf zugeschnittenen Zeilen und ganzen Seiten; die Stichproben sind klein (60–100 Zeilen, 10–14 Seiten), Unterschiede von 1–2 Punkten bedeuten nichts.

| Modell | Größe | Zeilen | Seiten | Zeit je Seite |
|---|---|---|---|---|
| **PP-OCRv6 small** | 31 MB mit Zeilenfinder | 22 % | 14 % | 1 s |
| PP-OCRv6 medium | 77 MB + Zeilenfinder | 40 % (Aussetzer) | 15 % | 4 s |
| PP-OCRv5 latin | 8 MB + Zeilenfinder | 35 % | 18 % | 1 s |
| TrOCR small, deutsch nachtrainiert (`EpsilonGreedy/TrOCR_small_german_handwritten`), int8 | 64 MB + Zeilenfinder | 19 % | 13 % | 5 s |
| TrOCR small, englisch | 64 MB + Zeilenfinder | 26 % | – | – |

(Zeit: Desktop-Prozessor, ein Thread, nativ; im Browser und auf dem Handy länger.)

TrOCR war kaum besser, fünfmal langsamer, müsste selbst umgewandelt und gehostet werden und **erfindet bei Unklarem plausible Wörter**; PP-OCR verliest nur Buchstaben und liefert je Buchstabe eine Sicherheit. Neu prüfen, wenn es ein deutsches Handschriftmodell unter etwa 100 MB mit deutlich weniger Fehlern gibt.

## Eingestellte Werte

Mit der App selbst im Browser auf 16 Seiten (1600 Wörter) gemessen:

- `GROW = 1.0`: CER 12,5 % (1.2: 13,3 %, 1.4: 13,8 %); größere Zuschnitte holen Nachbarzeilen herein.
- `UNSURE = 0.7`: 79 % der markierten Wörter sind falsch, 69 % der falschen werden markiert (0.6: 82 % / 56 %, 0.8: 74 % / 78 %). Rund die Hälfte der Wörter enthält einen Fehler (Groß-/Kleinschreibung und Satzzeichen mitgezählt).

## Grenzen

- Mehrspaltige Seiten werden zeilenweise quer gelesen; quer liegende Seiten muss man drehen.
- Kein Kurrent/Sütterlin, keine Formeln.
