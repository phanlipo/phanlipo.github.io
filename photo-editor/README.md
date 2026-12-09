# Foto-Editor – Aufbau

Zwei Teile, beide arbeiten nur auf dem Gerät:

1. **Filter** (Ausmalbild, Comic, Skizze …): `filters.js` (ohne DOM), gerechnet in `filter-worker.js`,
   Vorschau mit höchstens 1000 px, Speichern/Drucken mit höchstens 2400 px.
2. **Personen & Gegenstände entfernen** („Entfernen …“, optional vor den Filtern): Der Nutzer malt eine Maske
   über die Vorschau; entfernt wird auf dem ganzen Foto (2400 px). Das Ergebnis ersetzt das Foto, die Filter
   wirken danach darauf.

## Entfernen

- `inpaint.js` (ohne DOM, auch auf der Seite geladen): Modell-Liste, Ausschnitt um die Markierung
  (`cropRect`: doppelte Größe, mindestens 256 px), Maske etwas verbreitern (`dilate`), Skalieren,
  schnelle Füllung ohne Modell (`fill`, Push-Pull + Glätten), Einsetzen nur an markierten Stellen mit weichem Rand
  (`compose`). Pixel außerhalb der verbreiterten Markierung bleiben bitgenau.
- `inpaint-worker.js`: lädt das Modell (Fortschritt, Cache Storage `photo-editor-models`), startet
  onnxruntime-web erst bei Bedarf (WebGPU, sonst WebAssembly; Fehler beim Rechnen auf WebGPU → nochmal auf dem
  Prozessor) und gibt das ganze Foto zurück. Fehler als Codes (`download`, `engine`, `run`), übersetzt auf der Seite.
- Verfahren:

  | Wert | Name | Modell | Größe | Eingabe |
  |---|---|---|---|---|
  | `fast` | Schnell | – | – | Ausschnitt ≤ 640 px |
  | `small` | KI klein | MI-GAN (Picsart, MIT), `andraniksargsyan/migan`, `migan_pipeline_v2.onnx` | 28 MB | Ausschnitt ≤ 1024 px; uint8, Maske 255 = behalten |
  | `large` | KI groß | LaMa (Samsung, Apache-2.0), quantisiert aus dem OpenCV Model Zoo, `opencv/inpainting_lama` | 93 MB | fest 512 × 512; float 0…1, Maske 1 = entfernen, Ausgabe 0…255 |

  Beide Modelle auf Hugging Face, auf eine Revision festgelegt (`inpaint.js`). Download nur nach `Tools.confirm`,
  nie per KI-Agent (es gibt kein WebMCP-Werkzeug zum Entfernen). Im Menü: Liste und Löschen.
- Gemessen (Desktop-Prozessor, WebAssembly, ein Thread): MI-GAN ca. 1 s Laden + 3 s Rechnen, LaMa ca. 7 s + 20 s.
- Behalten (`Tools.keep`): `photo` = bearbeitetes Foto (PNG), `original` = das geöffnete Foto. Die
  Rückgängig-Schritte (höchstens 5) nur im Speicher.
- Tests: `tests/photo-editor.spec.mjs` mit winzigen Ersatzmodellen (`tests/fixtures/tiny-inpaint.py`), die markierte
  Pixel in einer festen Farbe ausgeben.

## Ideen

- Personen automatisch markieren (MediaPipe-Personentrennung wie in `camera-effects`).
- Große Fotos mit LaMa in Kacheln statt einem 512er-Ausschnitt, für schärfere Füllungen.
