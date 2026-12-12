# Alter & Geschlecht (`age-gender`)

Live-Kamera → Gesichter finden → je Gesicht quadratisch zuschneiden → KI schätzt Alter und Geschlecht → Rahmen und Werte im Bild und als Liste darunter.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche, Kamera, Schleife (Zeichnen, Erkennen, Schätzen), Download-Rückfrage, WebMCP |
| `estimate.js` | Logik ohne DOM (Seite und `age-worker.js`): Modell-Adressen, Zuschnitt, Tensor, Ausgabe lesen, Tracking und Glättung |
| `face-worker.mjs` | MediaPipe Face Detector (BlazeFace short range, IMAGE-Modus, CPU) mit Netzsperre gegen die Nutzungsstatistik |
| `age-worker.js` | ONNX Runtime: lädt das Modell (Cache Storage `age-gender-models`), WebGPU wenn vorhanden, sonst WASM |

## Modell

[age-gender-prediction](https://huggingface.co/abhilash88/age-gender-prediction) (ViT-Base mit zwei Köpfen, Apache-2.0, trainiert mit UTKFace; laut Modellkarte 4,5 Jahre mittlerer Fehler, 94,3 % Geschlecht) als ONNX von [onnx-community](https://huggingface.co/onnx-community/age-gender-prediction-ONNX), feste Revision in `estimate.js`. Eingang `pixel_values` [n,3,224,224] (ImageNet-Mittel/-Streuung), Ausgang `logits` [n,2] = [Alter in Jahren, P(weiblich)] – das Sigmoid steckt im Modell. fp32, 345 MB.

## Entscheidungen

- **Zuschnitt:** Die Box des Detektors reicht von den Brauen bis zum Kinn; die Trainingsfotos zeigen den ganzen Kopf. Quadrat 1,6 × Box, Mitte 5 % der Boxhöhe höher (an Beispielfotos ausprobiert: engere Zuschnitte schätzen einige Jahre jünger). Ränder außerhalb des Bilds grau.
- **Zwei Takte:** Die Gesichtserkennung läuft, sobald der Worker frei ist (Rahmen folgen flüssig); die Schätzung für alle Gesichter zusammen (ein Batch, höchstens 4) läuft, wenn ihr Worker frei ist, höchstens alle 250 ms. Ohne WebGPU dauert eine Schätzung 1–3 s, die Rahmen bewegen sich trotzdem.
- **Tracking und Glättung** (`AgeGender.track`/`update`): Boxen werden über die Überlappung (IoU > 0,2) dem Gesicht vom letzten Bild zugeordnet; die ersten drei Schätzungen werden gemittelt, danach zählt jede neue 30 %. Gesichter, die 1 s nicht gesehen wurden, verschwinden.
- **Nummern** von links nach rechts, wie auf dem Bildschirm (beim gespiegelten Selfie gespiegelt).
- **Geschlecht:** unter 65 % Sicherheit „unklar“; abschaltbar. Hinweis unter der Liste und in der Hilfe, dass es nur eine Schätzung nach dem Aussehen ist.
- **Eine Rückfrage** für alles (~370–390 MB) beim ersten Kamerastart; abgelehnt → Hinweis mit Knopf „KI herunterladen“.
- **Diagnose:** keine Schätzwerte (personenbezogen), nur Zustände und Zeiten.
- **Kamera im Hintergrund aus;** ein Start, der dabei läuft, bricht ab (`camGen`) und startet beim Zurückkommen neu.

## Tests

`tests/age-gender.spec.mjs` mit `tests/age-gender-fakes.mjs`: Fake-Kamera (vier Farbflächen), nachgebauter Gesichts-Worker mit festen Boxen in der roten und grünen Fläche und ein winziges Ersatzmodell (`tests/fixtures/tiny-age-gender.py`: Alter aus dem Rotkanal, P(weiblich) aus dem Grünkanal) – so prüfen die erwarteten Werte Zuschnitt, Tensor und Worker. Die echte Gesichtserkennung läuft mit `tests/fixtures/blaze_face_short_range.tflite` (findet im Farbbild kein Gesicht, Netzsperre). Von Hand mit dem echten Modell: Seite lokal ausliefern, die Modell-Adresse in `estimate.js` auf eine lokale Kopie zeigen lassen (345 MB nicht über `route.fulfill`).

## Offene Ideen

- int8-Fassung des Modells (~90 MB, schneller auf dem Prozessor) auf Hugging Face ablegen und nutzen.
- Foto statt Live-Bild; Schnappschuss mit Werten speichern/teilen.
