# Gesicht altern lassen (`face-aging`)

Foto → Gesicht finden → wie bei den Trainingsfotos zuschneiden → KI (SAM) berechnet das Gesicht in einem gewählten Alter (0–100 Jahre).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche, Ablauf, Zuschnitt (Canvas), Speichern (Tools.keep), WebMCP |
| `aging.js` | Logik ohne DOM: Modell-Adressen und -Größen, Ausrichtung aus den Gesichtspunkten (FFHQ), Canvas-Transformation, Tensoren |
| `age-worker.js` | ONNX Runtime: lädt die drei Modelle (eine Fortschrittsanzeige, Cache Storage `face-aging-models`), rechnet |
| `face-worker.mjs` | MediaPipe Face Landmarker (IMAGE-Modus, CPU) mit Netzsperre gegen die Nutzungsstatistik (`assets/shared/mediapipe-worker.mjs`) |
| `heic-worker.js` | HEIC-Decoder (gemeinsamer Code in `assets/shared/`) |

## Modell

**SAM** – „Only a Matter of Style: Age Transformation Using a Style-Based Regression Model“ (Alaluf, Patashnik, Cohen-Or, SIGGRAPH 2021), https://github.com/yuval-alaluf/SAM. Für den Browser in ONNX umgewandelt und auf Hugging Face abgelegt: https://huggingface.co/phanlipo/sam-aging-onnx (Modellkarte mit Ein-/Ausgängen, Skripten zum Nachbauen und Lizenzen). Die App lädt eine feste Revision (`REV` in `aging.js`).

| Teil | Datei | Größe | Läuft |
|---|---|---|---|
| pSp-Encoder (Foto → Stil-Code) | `psp_int8.onnx` | 268 MB | einmal je Gesicht, danach freigegeben |
| Alters-Encoder (Foto + Alter → Änderung) | `age_int8.onnx` | 268 MB | je Alter |
| StyleGAN2-Generator (Code → Bild 1024 px, als 512 px) | `dec.onnx` | 169 MB | je Alter, WebGPU wenn vorhanden |

- **Umwandlung:** die CUDA-Operationen von StyleGAN2 durch reines PyTorch ersetzt, die modulierte Faltung so umgestellt, dass die Gewichte fest sind (moduliert werden die Aktivierungen – rechnerisch gleich, Abweichung 1e-5). Encoder dynamisch auf int8 quantisiert (Pixel-Abweichung im Mittel 1,6/255), Generator fp32 (fp16 liegt im Repo, wird aber nicht genutzt: WASM rechnet nur fp32).
- **Encoder nur auf dem Prozessor:** int8 (`ConvInteger`) kann WebGPU nicht; der Generator nutzt WebGPU, bei Fehlern WASM.
- **Speicher:** pSp wird nach dem Einlesen eines Gesichts freigegeben; scheitert eine Sitzung (zu wenig Speicher), gibt der Worker die anderen frei und versucht es einmal neu. Download ohne zweite Kopie: Puffer in der Größe aus `Content-Length`.
- **Lizenz:** SAM MIT; die StyleGAN2-Gewichte von NVIDIA nur nicht-kommerziell (NVIDIA Source Code License-NC) – in der Hilfe genannt.

## Entscheidungen

- **Zuschnitt wie FFHQ** (`Aging.align`): Augenmitten (Mittel der 6 Umrisspunkte je Auge, wie die dlib-Punkte, mit denen FFHQ zugeschnitten wurde) und Mundwinkel; Quadrat mit Kante max(2 · Augenabstand, 1,8 · Augen-Mund-Abstand) · 2, Mitte etwas unter den Augen, gedreht wie das Gesicht. Ränder außerhalb des Fotos werden gespiegelt (3 × 3 gespiegelte Kacheln). Sehr große Fotos werden vorher verkleinert, damit das Zeichnen keine Pixel überspringt.
- **Eine Rückfrage für alles:** Gesichtsmodell und KI zusammen (ca. 700 MB), beim ersten Foto. Danach rechnet die App sofort das eingestellte Alter. Abgelehnt → Hinweis, nichts geladen; beim nächsten Tippen auf „Bild berechnen“ wieder gefragt.
- **Mehrere Gesichter:** das größte zuerst, „Anderes Gesicht“ wechselt (Ergebnisse gehören zum Gesicht und werden dabei verworfen).
- **Behalten (`Tools.keep`):** Foto, Zuschnitt (PNG), Ergebnisse (`r-<alter>`, PNG) und `state`. Nach dem Neuladen rechnet die App mit dem behaltenen Zuschnitt weiter, ohne das Gesicht neu zu suchen.
- **Alle Alter:** 0, 10 … 100 Jahre nacheinander mit demselben `create()` wie ein einzelnes Bild (Vorhandenes übersprungen); „Stopp“ wirkt nach dem laufenden Bild, damit der Worker nicht mitten in einer Sitzung abgebrochen wird.
- **GIF:** alle berechneten Alter aufsteigend, 512 px, harte Schnitte (Überblenden würde das GIF vervielfachen), das Alter steht auf jedem Bild. Encoder `assets/shared/gif.js` (gemeinsam mit `face-timelapse`). Wird gecacht, bis sich Bilder oder Sprache ändern – so klappt Teilen auch, wenn das erste Antippen zum Erstellen gebraucht wurde.
- **Service Worker:** vor dem Start der Worker wartet die App kurz, bis er die Seite steuert – sonst fehlten die Rechenprogramme offline (wie `face-timelapse`).

## Tests

`tests/face-aging.spec.mjs` mit `tests/face-aging-fakes.mjs`: nachgebauter Gesichts-Worker und winzige Ersatz-Modelle (`tests/fixtures/tiny-face-aging.py`), die ein graues Bild mit dem Wert Mittelwert(Eingabe) + Jahre/100 liefern – so laufen die echte Worker-Pipeline und onnxruntime ohne 700-MB-Download. Von Hand mit den echten Modellen: Seite lokal ausliefern, Hugging-Face-Adresse in `aging.js` auf lokale Kopien zeigen lassen (große Dateien nicht über `route.fulfill`, das bricht ab).

## Offene Ideen

- Ergebnis zurück ins ganze Foto setzen (Ausschnitt einblenden).
- Altersreihe als ein Bild (Raster) oder als Video mit Überblenden.
- Kleinere Encoder (4-bit) für Handys mit wenig Speicher.
