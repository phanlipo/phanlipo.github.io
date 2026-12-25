# Test fixtures

- `tone.opus` – 2 s, 440 Hz sine, Ogg Opus mono (like a WhatsApp voice message, without speech).
  Created with: `ffmpeg -f lavfi -i "sine=frequency=440:duration=2" -c:a libopus -b:a 16k -ar 48000 -ac 1 tone.opus`

No real voice recordings in the repository (privacy). For an end-to-end transcription
test with a real recording use `tests/manual/whisper-e2e.mjs` (see tests/README.md).

Video zu Audio (`video-to-audio.spec.mjs`, read by `audio-files.mjs`):

- `clip-aac.mp4` – 2 s, 64×48 test picture (H.264) + 440 Hz sine, AAC mono 44.1 kHz.
  `ffmpeg -f lavfi -i "testsrc=size=64x48:rate=10:duration=2" -f lavfi -i "sine=frequency=440:sample_rate=44100:duration=2" -c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 64k -ac 1 -shortest clip-aac.mp4`
- `clip-opus.webm` – 2 s, test picture (VP8) + 880 Hz sine, Opus mono 48 kHz.
  `ffmpeg -f lavfi -i "testsrc=size=64x48:rate=10:duration=2" -f lavfi -i "sine=frequency=880:sample_rate=48000:duration=2" -c:v libvpx -b:v 50k -c:a libopus -b:a 32k -ac 1 -shortest clip-opus.webm`
- `clip-tagged.mp4` – `clip-aac.mp4` with tags (title, artist, album) and recording time (`mvhd`).
  `ffmpeg -i clip-aac.mp4 -c copy -metadata title="Konzert im Park" -metadata artist="Die Band" -metadata album="Live 2024" -metadata creation_time=2024-05-01T12:34:56Z clip-tagged.mp4`
- `silent.mp4` – 1 s test picture without sound track.
  `ffmpeg -f lavfi -i "testsrc=size=64x48:rate=10:duration=1" -c:v libx264 -pix_fmt yuv420p silent.mp4`

Text zu Sprache (`text-to-speech.spec.mjs`):

- `tiny-piper.onnx` – winziges Stand-in für eine Piper-Stimme (gleiche Ein- und Ausgänge: `input`, `input_lengths`,
  `scales` → `output`), das statt Sprache die Phonem-IDs / 1000 × Längenfaktor ausgibt. So prüft der Test die echte
  Pipeline (eSpeak NG → Phonem-IDs → onnxruntime) ohne 60-MB-Download. Erzeugt mit `tiny-piper.py`
  (`pip install onnx`, dann `python tiny-piper.py tiny-piper.onnx`).
- `tiny-kokoro.onnx` – dasselbe für die deutsche Kokoro-Stimme (`input_ids`, `style`, `speed` → `waveform`):
  gibt die Token-IDs / 1000 × Tempo aus. Erzeugt mit `tiny-kokoro.py`.

Stimme klonen (`voice-clone.spec.mjs`):

- `tiny-pocket/` – winzige Stand-ins für Pocket TTS mit den echten Ein- und Ausgängen (`mimi_encoder_int8`, `text_conditioner_int8`,
  `flow_lm_main_int8`, `flow_lm_flow_int8`, `mimi_decoder_int8`), dazu `bundle.json` mit zwei kleinen Zuständen, `bos_before_voice.npy`
  und ein kleines SentencePiece-Modell (`tokenizer.model`, Unigram mit Byte-Fallback wie die echten). Satzende ab dem 6. Frame, jedes
  Latent 0,5, 1920 Samples je Frame – so prüft der Test die echte Pipeline ohne 146-MB-Download. Erzeugt mit `tiny-pocket.py`
  (`pip install onnx numpy sentencepiece`, dann `python tiny-pocket.py tiny-pocket`).

Kamera-Effekte (`camera-effects.spec.mjs`):

- `selfie_segmenter.tflite` – MediaPipe Selfie Segmenter (float16, 250 KB, Apache-2.0), unverändert von
  `https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite`.
  Der Test liefert es statt des Downloads aus und prüft damit die echte Engine (MediaPipe-WebAssembly im Worker).
  Das Personen-Modell (4,6 MB) liegt bewusst nicht im Repository – Test mit echten Fotos: `tests/manual/camera-e2e.mjs`.

Bildkonverter und Dokumentenscanner (`image-converter.spec.mjs`, `doc-scanner.spec.mjs`):

- `photo.heic` – 64×48 HEIC (HEVC) mit vier Farbfeldern (rot | grün / blau | weiß), Stand-in für ein iPhone-Foto.
  Erzeugt mit `photo-heic.py` (`pip install pillow pillow-heif`, dann `python photo-heic.py photo.heic`).

SecurPharm-Scanner (`securpharm-scanner.spec.mjs`):

- `code.heic` – securPharm-DataMatrix (derselbe Code wie im Test) als HEIC, Stand-in für ein iPhone-Foto einer Packung.
  Erzeugt mit `node tests/fixtures/code-heic.mjs` (braucht Python mit `pillow-heif`).

Videoanalyse (`video-analysis.spec.mjs`, `webmcp.spec.mjs`):

- `fall.webm` – 320×240, 30 fps, 1,5 s, VP8, jedes Bild ein Keyframe (genaues Springen). Ein rotes 16×16-Quadrat
  bewegt sich gleichförmig nach rechts und fällt beschleunigt: linke obere Ecke x = 52 + 40·t, y = 22 + 60·t² (Pixel);
  VP8 legt es auf gerade Pixel. Ein schwarzer Balken von x = 0 bis 200 (y = 220…223) ist der Maßstab (200 px = 1 m).
  `ffmpeg -f lavfi -i "color=c=0xe8e8e8:s=320x240:r=30:d=1.5" -f lavfi -i "color=c=red:s=16x16:r=30:d=1.5" -filter_complex "[0]drawbox=x=0:y=220:w=200:h=4:color=black:t=fill[bg];[bg][1]overlay=x='52+40*t':y='22+60*t*t'" -c:v libvpx -b:v 300k -g 1 -auto-alt-ref 0 fall.webm`

Office ansehen (`office-viewer.spec.mjs`, `webmcp.spec.mjs`):

- `office/sample.*` – ein Textdokument, eine Tabelle und eine Präsentation in allen unterstützten Formaten. DOCX/XLSX/PPTX
  schreibt `office/make.py` mit python-docx, openpyxl und python-pptx; LibreOffice macht daraus ODT/DOC/RTF, ODS/XLS
  (die XLSX läuft einmal durch LibreOffice, damit die Formel ein gespeichertes Ergebnis hat) und ODP/PPT.
  `python make.py .` (`pip install python-docx openpyxl python-pptx Pillow`, LibreOffice als `soffice` im Pfad).

DWG ansehen (`dwg-viewer.spec.mjs`, `webmcp.spec.mjs`), Ordner `cad/`:

- `plan.dxf` – Raum 5 × 4 m (mm) mit Wänden, Tür, Schraffuren, Block „Tisch“ (zweimal, einmal gedreht), Ellipse,
  Spline, Texten, Bemaßung, gestrichelter Leitung, einer ausgeschalteten Ebene und einer Linie 900 m abseits.
  Erzeugt mit `cad/make.py` (`pip install ezdxf`, dann `python3 tests/fixtures/cad/make.py`), dort auch die Maße.
- `broken.dwg` (gültiger DWG-Kopf, dann Unsinn) und `not-cad.dxf` (Text) – für die Fehlermeldungen; ebenfalls aus `make.py`.

Echte DWG-Dateien liegen nicht im Repository (Grundrisse sind privat, freie Beispiele gibt es kaum); DWG und DXF
unterscheiden sich in der App nur im Lese-Teil von LibreDWG.

DICOM ansehen (`dicom-viewer.spec.mjs`, `webmcp.spec.mjs`), Ordner `dicom/`:

- Künstliche Bilder mit bekannten Werten (keine echten Patientendaten): ein CT in fünf Kodierungen (explizit/implizit,
  Big Endian, deflated, ohne Datei-Kopf), eine MR-Serie aus drei Dateien in falscher Reihenfolge, JPEG Lossless
  (12 Bit mit Restart-Markern, RGB; gegen libjpeg geprüft, `lossless.raw` = erwartete Werte), RLE MONOCHROME1 mit
  drei Bildern, Farbpalette, RGB planar, YBR, JPEG Baseline, JPEG 2000 (für die Meldung), ein Befund ohne Bild,
  `not-dicom.dcm` (Text). Erzeugt mit `dicom/make.py` (`pip install pydicom numpy pillow pylibjpeg pylibjpeg-libjpeg`,
  dann im Ordner `python3 make.py`), dort auch die Werte.

Foto-Editor (`photo-editor.spec.mjs`, „Personen & Gegenstände entfernen“):

- `tiny-migan.onnx`, `tiny-lama.onnx` – winzige Stand-ins für MI-GAN (`image`, `mask` uint8, 255 = behalten → `result`) und
  LaMa (`image` float 0…1, `mask` float 1 = entfernen, 512 × 512 → `output` 0…255). Sie füllen jedes markierte Pixel mit einer
  festen Farbe (MI-GAN blau, LaMa magenta) statt es zu erfinden. So prüft der Test die echte Pipeline (Ausschnitt, Skalieren,
  onnxruntime, Einsetzen nur an markierten Stellen) ohne 28- bzw. 93-MB-Download. Erzeugt mit `tiny-inpaint.py`
  (`pip install onnx`, dann `python tiny-inpaint.py .`).

IPTV-Player (`iptv-player.spec.mjs`, `webmcp.spec.mjs`, read by `iptv-mock.mjs`), Ordner `hls/`:

- `index.m3u8`, `seg0.ts`, `seg1.ts` – HLS-Stream, 4 s in zwei Segmenten, 64×48 Testbild (H.264) + 440 Hz Sinus (AAC mono).
  `ffmpeg -f lavfi -i "testsrc=size=64x48:rate=10:duration=4" -f lavfi -i "sine=frequency=440:sample_rate=44100:duration=4" -c:v libx264 -pix_fmt yuv420p -g 10 -c:a aac -b:a 32k -ac 1 -shortest -f hls -hls_time 2 -hls_list_size 0 -hls_segment_filename 'seg%d.ts' index.m3u8`

Gesicht altern lassen (`face-aging.spec.mjs`):

- `tiny-sam-psp.onnx`, `tiny-sam-age.onnx`, `tiny-sam-dec.onnx` – winzige Stand-ins für die drei SAM-Modelle mit den echten
  Ein- und Ausgängen (`image` → `w`; `image`, `age` → `delta`; `w` → `image` 512 px): das Bild kommt grau heraus, mit dem Wert
  Mittelwert(Eingabe) + Jahre/100. So prüft der Test die echte Pipeline ohne 700-MB-Download. Erzeugt mit `tiny-face-aging.py`
  (`pip install onnx`, dann `python tiny-face-aging.py .`).

Alter & Geschlecht (`age-gender.spec.mjs`):

- `tiny-age-gender.onnx` – winziges Stand-in für das Alters-/Geschlechtsmodell mit den echten Ein- und Ausgängen
  (`pixel_values` [n,3,224,224] → `logits` [n,2]): Alter = Mittel des Rotkanals (normiert) · 8 + 40, P(weiblich) =
  Sigmoid(Mittel des Grünkanals). So prüft der Test Zuschnitt, Tensor und die echte Pipeline ohne 345-MB-Download.
  Erzeugt mit `tiny-age-gender.py` (`pip install onnx`, dann `python tiny-age-gender.py .`).
- `blaze_face_short_range.tflite` – MediaPipe Face Detector (float16, 230 KB, Apache-2.0), unverändert von
  `https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite`.

Radio (`radio.spec.mjs`): `radio.mp3` – 30 s leiser Ton, mono, 16 kbit/s, ohne ID3/Xing-Kopf wie ein Live-Stream (`ffmpeg -f lavfi -i sine=frequency=330:duration=30 -af volume=0.05 -ac 1 -ar 22050 -b:a 16k -write_xing 0 -id3v2_version 0 radio.mp3`).

- `tycoon/brewery.json`, `tycoon/gp-practice.json` – Spielstände, mit den ersten veröffentlichten Fassungen der
  beiden Aufbauspiele per Skript erspielt (Commits `a53d98e` und `410639e`). Nie neu erzeugen: Sie prüfen, dass alte
  Stände nach Änderungen an `tycoon.js` und den Themen weiterlaufen.
