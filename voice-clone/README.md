# Stimme klonen (`voice-clone`)

Eigene Stimme ein paar Sekunden aufnehmen (oder eine Audiodatei wählen), danach aus beliebigem Text Audio mit dieser Stimme erzeugen („Generieren“), das automatisch abgespielt wird und sich danach noch einmal anhören, als WAV herunterladen oder teilen lässt. Zero-Shot-Voice-Cloning mit **Pocket TTS** (Kyutai) ganz im Browser – kein Training, kein Server: aus der Aufnahme wird ein Sprecher-Zustand berechnet, mit dem das Modell spricht.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Aufnahme/Datei → Stimme speichern, Text, Generieren, Menü „Meine Stimmen“, Einstellungen, Hilfe |
| `voice-clone.js` | Seiten-Script: Aufnahme (ScriptProcessor), Aufbereitung, Stimmenliste, Generieren (alle Sätze, dann ein Stück), Wiedergabe, WAV, WebMCP |
| `tts-worker.js` | Modell-Worker (klassisch, `onnxruntime-web` aus `assets/vendor`): Download mit Fortschritt, Stimme vorbereiten, Sprechen |
| `tokenizer.js` | SentencePiece-Unigram-Tokenizer (eigene kleine Umsetzung, liest `tokenizer.model` direkt) |

## Modell

- Quelle: `KevinAHM/pocket-tts-onnx` auf Hugging Face, **feste Revision** (`58a6d00c…`), Ordner `onnx/german/` bzw. `onnx/english_2026-04/`, nur die INT8-Dateien (zusammen ca. 146 MB je Sprache). Lizenz der Gewichte CC BY 4.0 (wie `kyutai/pocket-tts`), mit dem Verbot, Stimmen ohne Einwilligung zu klonen – deshalb die Einwilligungs-Bestätigung vor dem Speichern und der Abschnitt „Nur mit Erlaubnis“ in der Hilfe.
- **Nicht** genutzt: `voices.bin` mit den eingebauten Stimmen (52 MB, im Demo-Space unter CC BY-NC geführt) – die App klont nur.
- Gemeinsamer Cache `text-to-speech-models` wie die anderen KI-Stimmen; „Heruntergeladene KI-Modelle löschen“ entfernt nur die Pocket-TTS-Dateien.

## Pipeline (nach `pocket_tts_onnx.py` des Exports)

1. **Stimme:** Aufnahme → 24 kHz mono, Stille an den Rändern weg (0,2 s davor, 0,3 s danach bleiben), höchstens 12 s, auf RMS 0,1 angeglichen (Spitzen ≤ 0,95). Im Worker auf ganze Frames (1920 Samples = 80 ms) gekürzt → `mimi_encoder` → `bos_before_voice` davor → `flow_lm_main` (Prefill) = KV-Zustand der Stimme. Der Zustand bleibt im Worker (höchstens 2 Stimmen, je ~50 MB).
2. **Text:** wie `_prepare_text_prompt` (eine Zeile, Großbuchstabe vorn, Punkt am Ende, `;` → `,` laut `bundle.json`) → Token-IDs → `text_conditioner` → `flow_lm_main` (Prefill auf dem Stimm-Zustand).
3. **Frames:** je Schritt `flow_lm_main` (Latent des vorigen Frames, zu Beginn NaN) → `conditioning` + `eos_logit`; `flow_lm_flow` einmal (LSD 1 Schritt) von Rauschen mit Standardabweichung √Temperatur. Ende: `eos_logit > -4`, dann noch 3 (≤ 4 Wörter: 5) Frames. Obergrenze (Tokens/3 + 2 s) × 12,5 Frames und der KV-Cache (1000).
4. **Ton:** `mimi_decoder` in Blöcken zu 15 Frames, sein Zustand läuft über die Blöcke.

Die Zustände (`state_*`) beschreibt `bundle.json` (`flow_lm_state_manifest`, `mimi_state_manifest`): Form, Typ, Startwert. Sessions verändern ihre Eingaben nicht, deshalb startet jeder Satz direkt vom gespeicherten Stimm-Zustand.

Der Text wird auf der Seite mit `Speech.splitText` in Sätze (≤ 200 Zeichen) geteilt; jeder Satz wird einzeln erzeugt (Fortschrittsbalken je Satz). Erst wenn alle fertig sind, werden sie mit ihren Pausen zu einem Stück zusammengesetzt und automatisch abgespielt – kein Stocken, wenn das Rechnen langsamer als Echtzeit ist (auf dem Handy die Regel). Das `AudioContext` wird beim Tippen auf „Generieren“ entsperrt, deshalb darf die Wiedergabe später ohne weiteres Tippen starten. Danach: Anhören/Stopp, Herunterladen (WAV), Teilen.

## Speicher

- `voice-clone.voices.v1`: `[{ id, name, seconds, created }]`
- `voice-clone.settings.v1`: `{ voice, lang, temperature, text, readIdx }`
- `Tools.keep('voice-<id>')`: die aufbereitete Aufnahme als WAV (24 kHz, 16 bit, ≤ 12 s ≈ 560 KB). Nicht in der Sicherung – nach dem Laden einer Sicherung erscheinen solche Stimmen als „Aufnahme fehlt“.

## Stand und offene Punkte

- Geschwindigkeit: auf dem Rechner (1 Thread, ohne Cross-Origin-Isolation auf GitHub Pages) etwa 0,5× Echtzeit; jeder Frame kopiert die KV-Caches (6 × 8 MB) in WebAssembly hinein und heraus. Mögliche nächste Schritte: WebGPU mit Zuständen im GPU-Speicher (`preferredOutputLocation`), oder ein Export mit kleinerem Cache.
- Weitere Sprachen des Exports (Französisch, Italienisch, Portugiesisch, Spanisch) ließen sich über `BUNDLES` ergänzen.
- Geklonte Stimmen in anderen Apps (`Speech`): bräuchte gemeinsamen Speicher über App-Grenzen – derzeit nicht vorgesehen (jede App schreibt nur unter ihrem Präfix).
