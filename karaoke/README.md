# Karaoke

Singen ins Mikrofon mit laufenden Notenbalken und Punkten (Prinzip wie UltraStar/SingStar, eigene Umsetzung). Stufe 1 nutzt die gemeinfreien Lieder aus `assets/shared/songs.js` (Liederbuch): Sie haben schon Tonhöhe, Dauer und silbengenauen Text, also genau das, was eine Karaoke-Datei braucht.

## Aufbau

- `karaoke.js` – Logik ohne DOM (`window.Karaoke`):
  - `detect(buf, sampleRate)` – Tonhöhe nach YIN (de Cheveigné & Kawahara 2002) auf einem Block aus `AnalyserNode.getFloatTimeDomainData` (2048 Werte), 65–1100 Hz, `null` bei Stille oder ohne klare Periode. Keine Bibliothek, kein Modell.
  - `timeline(song, { verses, speed, Songs })` – macht aus Melodie und Liedtext Noten in Sekunden (`t0`, `t1`, `midi`, `text`, `hold`, `wordEnd`) und Zeilen. Bindebögen werden eine Note, `_` hält die Silbe über eine neue Note (eigene Tonhöhe, kein Text), zwischen Strophen ein Takt Pause. **Das Format hängt nicht am Liederbuch** – andere Quellen (siehe Stufe 2) liefern dieselbe Struktur.
  - `Scorer` – je Note die Zeit, in der die Stimme im Toleranzbereich lag. Die Oktave zählt nicht (`fold`). Eine Note zählt voll ab 80 % ihrer Länge, Punkte nach Notenlänge gewichtet, höchstens 10.000.
- `ultrastar(text)` in `karaoke.js` – UltraStar-Datei → dieselbe Struktur (siehe Stufe 2).
- `index.html` – drei Ansichten auf der Bühne: Lied wählen → Singen (Canvas mit Balken, Stimmlinie und Treffern, Liedtext mit Silbe, Pegel) → Ergebnis (Punkte, Bestwert, Aufnahme anhören/speichern).
- Zeit kommt aus `AudioContext.currentTime`; Pause = `AudioContext.suspend()` (hält Melodie, Zeit und Aufnahme an).
- Melodie und Begleitung (`song.piano.voices`) spielt `assets/shared/piano-sound.js`; für die Aufnahme werden Mikrofon und `PianoSound.output()` in einen `MediaStreamDestination` gemischt und mit `MediaRecorder` aufgenommen (nur im Speicher, bis zur nächsten Runde).
- Mikrofon mit `echoCancellation: true` (nimmt die eigene Melodie aus dem Lautsprecher heraus, soweit der Browser kann), ohne Rauschunterdrückung und automatische Lautstärke (verfälschen gehaltene Töne).
- Verzögerung (Einstellung, Standard 100 ms): Die Stimme wird mit der Note verglichen, die so viel früher dran war (Mikrofon, Analyse, Bluetooth).

Gespeichert: `karaoke.settings.v1` (Quelle `book`/`own`, Lied, Strophe, Stufe, Melodie, Begleitung, Lautstärke, Tempo, Verzögerung, Aufnahme), `karaoke.scores.v1` (`{ <lied>: { best, date } }`, nur bei Runden bis zum Ende).

## Stand und nächste Schritte

1. **Liederbuch (umgesetzt):** 71 Lieder mit Text, Strophen einzeln oder alle, drei Stufen, Melodie/Begleitung, Aufnahme, Bestwerte, WebMCP (`list_songs`, `open_song`, `get_results`).
2. **UltraStar-Datei + eigene Musik/Video (umgesetzt):** „Eigenes Lied“ liest `.txt` im UltraStar-Format (`Karaoke.ultrastar`: `#BPM` = Viertel je Minute, ein UltraStar-Schlag = 1/16, `#GAP` in ms, `*` golden = doppelt, `F`/`R`/`G` frei = ohne Wertung, `-` Zeilenwechsel, Duette: erste Stimme; UTF-8 oder Windows-1252; `#RELATIVE` nicht). Die Musik (oder ein Video hinter den Balken) wählt der Nutzer mit; Zeitbasis ist dann `media.currentTime`, die Musik läuft über einen `MediaElementSource` in den `AudioContext` (für die Aufnahme). Ohne Musikdatei spielt `PianoSound` die Melodie. Beide Dateien überleben ein Neuladen (`Tools.keep`: `song.txt`, `song.media`). Bestwerte unter `own:<Titel – Interpret>`. Keine Lieder mitliefern (Urheberrecht), nur das Format lesen. Offen: `tool:share-target` für `.txt` + Audio, `#VIDEOGAP`/getrennte Video- und Audiodatei.
3. **Noten aus einem Video gewinnen (zu prüfen):** braucht drei Modelle auf dem Gerät – Gesang abtrennen (z. B. HT-Demucs/Open-Unmix als ONNX, 80–300 MB, langsam ohne WebGPU), Tonhöhe der Gesangsspur (CREPE-tiny o. ä., oder YIN aus `karaoke.js` auf der getrennten Spur) und Text mit Zeitstempeln (Whisper wie in `voice-transcriber`, Wortzeiten). Danach Noten quantisieren und Silben zuordnen, Ergebnis als UltraStar-Datei speichern und in Stufe 2 singen. Vorher Größe, Lizenz und Laufzeit auf einem Mittelklasse-Handy messen; Modelle nach `scripts/models.json`.
4. **Mehrere Sänger (Idee):** jedes Handy ein Mikrofon über `assets/shared/p2p.js`, ein Gerät zeigt Balken und Punkte (Duett, Wettstreit).
