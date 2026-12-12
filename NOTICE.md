# Hinweise zu Fremdsoftware (Third-Party Notices)

Automatisch erzeugt von `scripts/build.mjs` aus `scripts/vendor.json`, `scripts/models.json` und den Lizenzdateien – nicht von Hand ändern.

Die Web-Tools selbst stehen unter der [MIT-Lizenz](LICENSE). Sie enthalten die folgenden Open-Source-Bibliotheken
(aus den npm-Paketen übernommen; Herkunft und Prüfsummen im SBOM [`sbom.cdx.json`](sbom.cdx.json)). Der vollständige Lizenztext liegt
neben jeder Bibliothek in `assets/vendor/<name>/LICENSE` und wird mit ihr ausgeliefert.

| Bibliothek | Version | Lizenz | Copyright | Verwendet für |
|---|---|---|---|---|
| [flag-icons](https://flagicons.lipis.dev/) (`flag-icons`) | 7.6.0 | [MIT](assets/vendor/flag-icons/LICENSE) | Copyright (c) 2013 Panayiotis Lipiridis | Flaggen der Länder im Quartett (Kartensatz „Länder der Welt“) |
| [katex](https://katex.org) (`katex`) | 0.19.1 | [MIT](assets/vendor/katex/LICENSE) | Copyright (c) 2013-2020 Khan Academy and other contributors | Formelsatz (LaTeX) im Brau-Rechner |
| [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (`zxing-wasm`) | 3.1.8 | [MIT](assets/vendor/zxing-wasm/LICENSE) | Copyright (c) 2023 Ze-Zheng Wu | DataMatrix-Decoder (WebAssembly) im SecurPharm-Scanner |
| [zxing-wasm-full](https://github.com/Sec-ant/zxing-wasm) (`zxing-wasm`) | 3.1.8 | [MIT](assets/vendor/zxing-wasm-full/LICENSE) | Copyright (c) 2023 Ze-Zheng Wu | Lesen und Erzeugen aller Codearten (WebAssembly, Reader und Writer) im Code-Scanner |
| [zxing-library](https://github.com/zxing-js/library) (`@zxing/library`) | 0.23.0 | [Apache-2.0](assets/vendor/zxing-library/LICENSE) | Copyright (c) 2005 Sun Microsystems, Inc.; Copyright © 2010-2014 University of Manchester; Copyright © 2010-2015 Stian Soiland-Reyes; Copyright © 2015 Peter Hull | Ersatz-Decoder (JavaScript) im SecurPharm-Scanner |
| [tabler-icons](https://tabler.io/icons) (`@tabler/icons`) | 3.55.0 | [MIT](assets/vendor/tabler-icons/LICENSE) | Copyright (c) 2020-2026 Paweł Kuna | App-Icons (icon.svg und PNG) und das UI-Icon-Sprite assets/icons.svg aller Apps, beide erzeugt von scripts/build-icons.mjs |
| [transformers](https://huggingface.co/docs/transformers.js) (`@huggingface/transformers`) | 4.3.2 | [Apache-2.0](assets/vendor/transformers/LICENSE) | siehe Lizenztext | Whisper-Spracherkennung (Sprache zu Text) und Opus-MT-Übersetzung (Übersetzer) im Browser |
| [onnxruntime-web](https://onnxruntime.ai) (`onnxruntime-web`) | 1.31.0-dev.20260914-8d85527a0 | [MIT](assets/vendor/onnxruntime-web/LICENSE) | Copyright (c) Microsoft Corporation | Rechen-Engine (WebAssembly/WebGPU) für transformers.js und die Sprachmodelle in Text zu Sprache – Version muss zu transformers passen |
| [ogg-opus-decoder](https://github.com/eshaz/wasm-audio-decoders) (`ogg-opus-decoder`) | 1.7.5 | [MIT](assets/vendor/ogg-opus-decoder/LICENSE) | Copyright (c) 2021-2026 Ethan Halsall | Ersatz-Decoder für Ogg-Opus-Sprachnachrichten (z. B. ältere iPhones) |
| [pdfjs](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`) | 6.5.438 | [Apache-2.0](assets/vendor/pdfjs/LICENSE) | siehe Lizenztext | PDF lesen (Text mit Position und Schrift, Bilder, Seiten für die Texterkennung) in PDF zu Word – Legacy-Build für ältere Handys; wasm/ dekodiert JBIG2-, JPEG-2000- und CMYK-Bilder |
| [docx](https://docx.js.org) (`docx`) | 9.16.2 | [MIT](assets/vendor/docx/LICENSE) | Copyright (c) 2016 Dolan | Word-Datei (.docx) erzeugen in PDF zu Word |
| [tesseract](https://tesseract.projectnaptha.com) (`tesseract.js`) | 7.0.0 | [Apache-2.0](assets/vendor/tesseract/LICENSE) | siehe Lizenztext | Texterkennung (OCR) für gescannte PDFs in PDF zu Word und PDF ansehen (assets/shared/ocr.mjs) |
| [tesseract-core](https://github.com/naptha/tesseract.js-core) (`tesseract.js-core`) | 7.0.0 | [Apache-2.0](assets/vendor/tesseract-core/LICENSE) | siehe Lizenztext | Tesseract-Erkennung als WebAssembly für tesseract.js – nur die LSTM-Varianten; der Browser lädt eine davon |
| [tesseract-deu](https://github.com/naptha/tessdata) (`@tesseract.js-data/deu`) | 1.0.0 | [MIT](assets/vendor/tesseract-deu/LICENSE) | Copyright (c) 2015 Jerome Wu (tesseract.js-data); trained data: Copyright Google LLC, tesseract-ocr/tessdata_best (Apache-2.0) | Sprachdaten Deutsch (tessdata_best, ganzzahlig) für die Texterkennung |
| [tesseract-eng](https://github.com/naptha/tessdata) (`@tesseract.js-data/eng`) | 1.0.0 | [MIT](assets/vendor/tesseract-eng/LICENSE) | Copyright (c) 2015 Jerome Wu (tesseract.js-data); trained data: Copyright Google LLC, tesseract-ocr/tessdata_best (Apache-2.0) | Sprachdaten Englisch (tessdata_best, ganzzahlig) für die Texterkennung |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (`qrcode-generator`) | 2.0.4 | [MIT](assets/vendor/qrcode-generator/LICENSE) | Copyright (c) 2009 Kazuhiko Arase | QR-Codes erzeugen im QR-Code-Generator |
| [mediabunny](https://mediabunny.dev) (`mediabunny`) | 1.66.5 | [MPL-2.0](assets/vendor/mediabunny/LICENSE) | siehe Lizenztext | Video-Container lesen (MP4, MOV, WebM, MKV …) und die Tonspur ohne Neukodierung bzw. als WAV speichern in Video zu Audio; Audio lesen, dekodieren und als Opus/AAC speichern im Audio Studio; Video aus Bildern (MP4/WebM) im Gesichter-Zeitraffer |
| [mediabunny-mp3](https://mediabunny.dev/guide/extensions/mp3-encoder) (`@mediabunny/mp3-encoder`) | 1.66.5 | [MPL-2.0](assets/vendor/mediabunny-mp3/LICENSE) | siehe Lizenztext | MP3-Encoder (LAME als WebAssembly, LGPL) für Mediabunny: MP3 speichern in Video zu Audio und Audio Studio |
| [pdf-lib](https://github.com/cantoo-scribe/pdf-lib) (`@cantoo/pdf-lib`) | 2.11.1 | [MIT](assets/vendor/pdf-lib/LICENSE) | Copyright (c) 2019 Andrew Dillon | PDF-Seiten kopieren, drehen, zusammenführen und passwortgeschützte PDFs öffnen in PDF bearbeiten – gepflegter Fork von pdf-lib |
| [js-yaml](https://github.com/nodeca/js-yaml) (`js-yaml`) | 5.5.0 | [MIT](assets/vendor/js-yaml/LICENSE) | siehe Lizenztext | YAML-Specs (OpenAPI/Swagger) lesen im API-Check |
| [phonemizer](https://github.com/xenova/phonemizer.js) (`phonemizer`) | 1.2.1 | [Apache-2.0](assets/vendor/phonemizer/LICENSE) | siehe Lizenztext | Aussprache (Lautschrift, eSpeak NG als WebAssembly – nur Englisch) für Kokoro in Text zu Sprache |
| [piper-wasm](https://github.com/diffusion-studio/piper-wasm) (`@diffusionstudio/piper-wasm`) | 1.0.0 | [GPL-3.0-or-later](assets/vendor/piper-wasm/LICENSE) | siehe Lizenztext | Aussprache für Piper-Stimmen (piper-phonemize mit eSpeak NG und dessen Sprachdaten als WebAssembly) in Text zu Sprache |
| [marked](https://marked.js.org) (`marked`) | 18.4.0 | [MIT](assets/vendor/marked/LICENSE) | Copyright (c) 2018+, MarkedJS (https://github.com/markedjs/); Copyright (c) 2011-2018, Christopher Jeffrey (https://github.com/chjj/); Copyright © 2004, John Gruber | Markdown in HTML umwandeln im Markdown-Editor |
| [dompurify](https://github.com/cure53/DOMPurify) (`dompurify`) | 3.5.1 | [(MPL-2.0 OR Apache-2.0)](assets/vendor/dompurify/LICENSE) | siehe Lizenztext | Gerendertes Markdown von Skripten säubern im Markdown-Editor |
| [turndown](https://github.com/mixmark-io/turndown) (`turndown`) | 7.2.5 | [MIT](assets/vendor/turndown/LICENSE) | Copyright (c) 2017 Dom Christie | Bearbeitete Ansicht zurück in Markdown umwandeln im Markdown-Editor |
| [mermaid](https://mermaid.js.org) (`mermaid`) | 12.4.1 | [MIT](assets/vendor/mermaid/LICENSE) | Copyright (c) 2014 - 2022 Knut Sveidqvist | Diagramme (Mermaid) im Markdown-Editor – erst geladen, wenn eine Datei ein Diagramm enthält |
| [mediapipe](https://ai.google.dev/edge/mediapipe/solutions/guide) (`@mediapipe/tasks-vision`) | 1.2.3 | [Apache-2.0](assets/vendor/mediapipe/LICENSE) | siehe Lizenztext | Gesichter finden im Gesichter-Zeitraffer; Personen erkennen (Objekterkennung) und vom Hintergrund trennen (Segmentierung) in Kamera-Effekte – läuft im Worker, dessen Netzsperre die eingebaute Nutzungsstatistik der Bibliothek blockiert |
| [libheif](https://github.com/catdad-experiments/libheif-js) (`libheif-js`) | 1.23.5 | [LGPL-3.0](assets/vendor/libheif/LICENSE) | siehe Lizenztext | HEIC/HEIF-Fotos (iPhone) dekodieren (libheif mit libde265 als WebAssembly) im Bildkonverter |
| [abcjs](https://abcjs.net) (`abcjs`) | 6.7.3 | [MIT](assets/vendor/abcjs/LICENSE) | Copyright (c) 2009-2026 Paul Rosen and Gregory Dyke | Notensatz (ABC-Notation als SVG) im Liederbuch |
| [pyodide](https://pyodide.org) (`pyodide`) | 314.0.8 | [MPL-2.0](assets/vendor/pyodide/LICENSE) | siehe Lizenztext | Python-Interpreter (CPython als WebAssembly) in Code ausführen |
| [highlight](https://highlightjs.org) (`@highlightjs/cdn-assets`) | 11.12.0 | [BSD-3-Clause](assets/vendor/highlight/LICENSE) | Copyright (c) 2006, Ivan Sagalaev. | Syntax-Hervorhebung im Code-Editor |
| [three](https://threejs.org) (`three`) | 0.187.0 | [MIT](assets/vendor/three/LICENSE) | Copyright © 2010-2026 three.js authors | 3D-Darstellung (WebGL) des Körpers in der Anatomie-App |
| [hash-wasm](https://github.com/Daninet/hash-wasm) (`hash-wasm`) | 4.13.0 | [MIT](assets/vendor/hash-wasm/LICENSE) | Copyright (c) 2020 Dani Biró | Argon2 (WebAssembly) zum Entschlüsseln von KeePass-Datenbanken (KDBX 4) im KeePass-Betrachter |
| [libredwg](https://github.com/mlightcad/libredwg-web) (`@mlightcad/libredwg-web`) | 0.9.7 | [GPL-3.0](assets/vendor/libredwg/LICENSE) | Copyright (c) MLight Lee | Lesen von DWG- und DXF-Zeichnungen (GNU LibreDWG als WebAssembly) im DWG-Viewer |
| [openchemlib](https://github.com/cheminfo/openchemlib-js) (`openchemlib`) | 9.26.0 | [BSD-3-Clause](assets/vendor/openchemlib/LICENSE) | Copyright (c) 2015-2017, cheminfo | Chemie-Bibliothek im Molekül-Viewer: SMILES und Molfiles lesen, 3D-Struktur (Konformer, MMFF94) und 2D-Formel berechnen |
| [hls.js](https://github.com/video-dev/hls.js) (`hls.js`) | 1.7.4 | [Apache-2.0](assets/vendor/hls.js/LICENSE) | Copyright (c) 2017 Dailymotion (http://www.dailymotion.com); Copyright (c) 2013-2015 Brightcove | HLS-Streams (.m3u8) im IPTV-Player abspielen, wo der Browser es nicht selbst kann |

## KI-Modelle (werden erst bei Bedarf geladen)

Diese Modelle sind nicht Teil der Web-Tools. Die Apps laden sie erst nach Rückfrage direkt von der Quelle
(Hugging Face bzw. Google) in den Browser und rechnen damit auf dem Gerät. Es gelten die Lizenzen der Modelle;
Liste von Hand gepflegt in `scripts/models.json`.

| Modell | Lizenz | Urheber | App | Verwendet für |
|---|---|---|---|---|
| [SAM – Only a Matter of Style (ONNX, int8)](https://huggingface.co/phanlipo/sam-aging-onnx) | [MIT (Code) + NVIDIA Source Code License-NC (StyleGAN2-Gewichte, nur nicht-kommerziell)](https://huggingface.co/phanlipo/sam-aging-onnx/blob/main/LICENSE.md) | Yuval Alaluf, Or Patashnik, Daniel Cohen-Or (SAM); NVIDIA (StyleGAN2); ONNX-Umwandlung: phanlipo | [face-aging](face-aging/) | Gesicht älter oder jünger machen |
| [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | Apache-2.0 | Google | [camera-effects](camera-effects/), [face-aging](face-aging/), [face-timelapse](face-timelapse/) | Gesichter und Gesichtspunkte finden |
| [MediaPipe Face Detector (BlazeFace short range)](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector) | Apache-2.0 | Google | [age-gender](age-gender/) | Gesichter im Kamerabild finden |
| [age-gender-prediction (ViT, ONNX)](https://huggingface.co/onnx-community/age-gender-prediction-ONNX), [age-gender-prediction](https://huggingface.co/abhilash88/age-gender-prediction) | Apache-2.0 | abhilash88 (trainiert mit UTKFace); ONNX: onnx-community | [age-gender](age-gender/) | Alter und Geschlecht aus einem Gesicht schätzen |
| [MediaPipe Selfie Segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Apache-2.0 | Google | [camera-effects](camera-effects/) | Person vom Hintergrund trennen |
| [MediaPipe EfficientDet-Lite0](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector) | Apache-2.0 | Google | [camera-effects](camera-effects/) | Gegenstände erkennen |
| [MediaPipe Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) | Apache-2.0 | Google | [move-play](move-play/) | Körperhaltung erkennen |
| [Gemma 4 E2B (ONNX)](https://huggingface.co/onnx-community/gemma-4-E2B-it-qat-mobile-ONNX) | Apache-2.0 | Google DeepMind; ONNX: onnx-community | [ai-chat](ai-chat/) | Sprachmodell für den Chat |
| [Gemma 3 1B / 270M (ONNX)](https://huggingface.co/onnx-community/gemma-3-1b-it-ONNX), [gemma-3-270m-it-ONNX](https://huggingface.co/onnx-community/gemma-3-270m-it-ONNX) | [Gemma Terms of Use](https://ai.google.dev/gemma/terms) | Google DeepMind; ONNX: onnx-community | [ai-chat](ai-chat/) | Kleinere Sprachmodelle für den Chat |
| [Whisper base / small (ONNX)](https://huggingface.co/onnx-community/whisper-base), [whisper-small](https://huggingface.co/onnx-community/whisper-small) | Apache-2.0 | OpenAI; ONNX: onnx-community | [voice-memo](voice-memo/), [voice-transcriber](voice-transcriber/) | Spracherkennung (Sprache zu Text) |
| [Opus-MT (ONNX)](https://huggingface.co/Xenova/opus-mt-de-en) | Apache-2.0 | Helsinki-NLP (University of Helsinki); ONNX: Xenova | [translator](translator/) | Übersetzung je Sprachpaar |
| [Kokoro-82M (ONNX)](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | Apache-2.0 | hexgrad; ONNX: onnx-community | [text-to-speech](text-to-speech/), Sprachausgabe aller Apps | KI-Stimmen Englisch |
| [Kokoro-82M German (ONNX)](https://huggingface.co/crane-local-ai/Kokoro-82M-v1.0-German-ONNX) | Apache-2.0 | crane-local-ai | [text-to-speech](text-to-speech/), Sprachausgabe aller Apps | KI-Stimmen Deutsch |
| [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) | OpenRAIL-M | Supertone | [text-to-speech](text-to-speech/), Sprachausgabe aller Apps | KI-Stimmen |
| [Piper-Stimmen](https://huggingface.co/rhasspy/piper-voices) | MIT (Sammlung); jede Stimme mit eigener Lizenz in ihrer MODEL_CARD | Rhasspy / Open Home Foundation und die Sprecher-Datensätze | [text-to-speech](text-to-speech/), Sprachausgabe aller Apps | KI-Stimmen Deutsch und Englisch |
| [Pocket TTS (ONNX)](https://huggingface.co/KevinAHM/pocket-tts-onnx) | CC-BY-4.0 | Kyutai; ONNX: KevinAHM | [voice-clone](voice-clone/) | Stimme nachbilden und vorlesen |
| [MI-GAN](https://huggingface.co/andraniksargsyan/migan) | MIT | Andranik Sargsyan u. a. (Picsart AI Research) | [photo-editor](photo-editor/) | Retusche: Bereiche schnell auffüllen |
| [LaMa (OpenCV Zoo)](https://huggingface.co/opencv/inpainting_lama) | Apache-2.0 | Samsung AI Center (LaMa); ONNX: OpenCV | [photo-editor](photo-editor/) | Retusche: größere Bereiche auffüllen |
| [Janus-Pro-1B (ONNX)](https://huggingface.co/onnx-community/Janus-Pro-1B-ONNX), [Janus-Pro-1B](https://huggingface.co/deepseek-ai/Janus-Pro-1B) | [MIT (Code) + DeepSeek Model License (Gewichte, mit Nutzungsbeschränkungen)](https://github.com/deepseek-ai/Janus/blob/main/LICENSE-MODEL) | DeepSeek; ONNX: onnx-community | [text-to-image](text-to-image/) | Bilder aus einer Beschreibung malen |

## Weitere Lizenzdateien

Teile einzelner Pakete stehen unter eigenen Lizenzen:

- **pdfjs:** [iccs/LICENSE](assets/vendor/pdfjs/iccs/LICENSE), [standard_fonts/LICENSE_FOXIT](assets/vendor/pdfjs/standard_fonts/LICENSE_FOXIT), [standard_fonts/LICENSE_LIBERATION](assets/vendor/pdfjs/standard_fonts/LICENSE_LIBERATION), [wasm/LICENSE_JBIG2](assets/vendor/pdfjs/wasm/LICENSE_JBIG2), [wasm/LICENSE_OPENJPEG](assets/vendor/pdfjs/wasm/LICENSE_OPENJPEG), [wasm/LICENSE_PDFJS_JBIG2](assets/vendor/pdfjs/wasm/LICENSE_PDFJS_JBIG2), [wasm/LICENSE_PDFJS_OPENJPEG](assets/vendor/pdfjs/wasm/LICENSE_PDFJS_OPENJPEG), [wasm/LICENSE_PDFJS_QCMS](assets/vendor/pdfjs/wasm/LICENSE_PDFJS_QCMS), [wasm/LICENSE_PDFJS_QUICKJS](assets/vendor/pdfjs/wasm/LICENSE_PDFJS_QUICKJS), [wasm/LICENSE_QCMS](assets/vendor/pdfjs/wasm/LICENSE_QCMS), [wasm/LICENSE_QUICKJS](assets/vendor/pdfjs/wasm/LICENSE_QUICKJS)
- **mediabunny-mp3:** [licenses/lame/COPYING](assets/vendor/mediabunny-mp3/licenses/lame/COPYING), [licenses/lame/LICENSE](assets/vendor/mediabunny-mp3/licenses/lame/LICENSE)
