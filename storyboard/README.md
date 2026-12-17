# Storyboard

Zwei JSON-Dateien – Corporate Design und Storyboard – werden zu animierten Folien, die vorgelesen werden; Export als PDF oder Video. Das Format der JSON-Dateien steht in der Hilfe der App und im Kopf von `model.js`.

## Aufbau

| Datei | Inhalt |
|---|---|
| `model.js` (`window.SB`) | JSON lesen und prüfen (Fehler mit `code`, `field`, `n` – übersetzt auf der Seite), Beispiele, Zeitplan: Schätzung der Sprechdauer, Länge einer Folie, wann Aufzählungspunkte erscheinen. Kein DOM. |
| `render.js` (`window.SBRender`) | Zeichnet einen Zeitpunkt einer Folie auf ein Canvas. Raster: die kurze Seite hat 720 Einheiten, die Canvas-Größe ist beliebig. Vorschau, Videobilder und PDF-Seiten kommen alle von hier – deshalb sehen sie gleich aus. |
| `export.js` (`window.SBExport`) | PDF mit pdf-lib (Folien als JPEG; Handout A4 mit Sprechertext als echtem Text, Standardschrift Helvetica – Zeichen außerhalb von WinAnsi werden „?“), Video mit Mediabunny (WebCodecs). |
| `app.js` | Seite: Laden (Formular beim ersten Start, Bearbeiten im Menü), Abspielen mit `SpeechUI.reader`, Export-Knöpfe, WebMCP. |
| `tts-worker.js` | KI-Stimmen (gemeinsame Engine `assets/shared/onnx-tts.js`). |

## Präsentationsmodus

Der Vollbild-Knopf der Kopfleiste (`data-fullscreen-button`, `common.js`) schaltet die ganze Seite ins Vollbild; mit geladenem Storyboard setzt `app.js` dann `body.presenting`: nur die Folie auf Schwarz, Kopf- und Bedienleiste schweben darüber und gleiten nach 3 s weg (`body.bars-hidden`). Tippen oder Maus holt sie zurück (dieser Tipp blättert nicht), Pfeil-/Bild-Tasten blättern ohne sie. Das Feature „Vollbild“ (Manifest `fullscreen`) ist bewusst nicht gesetzt: sonst hätte die installierte App kein Umschalten und damit keinen Präsentationsmodus.

## Zeit

- Jede Folie: 0,5 s Vorlauf, dann der Sprechertext, 0,8 s Nachlauf; mindestens `duration`, die Aufbau-Animationen + 1,5 s, ohne Sprechertext 4 s (`SB.slideDuration`).
- Beim **Abspielen** bestimmt die echte Stimme das Tempo: die Folie wechselt, wenn das Vorlesen fertig ist; für die Animationen wird die Dauer geschätzt (`SB.estimate`, 150 Wörter je Minute × Tempo).
- Im **Video** zählt die gemessene Länge der KI-Stimme (Samples), ohne KI-Stimme die Schätzung. Folien dauern ganze Videobilder (30 fps); Bilder ohne Bewegung werden einmal mit längerer Dauer geschrieben. Bilder kürzer als 1/30 s können den Encoder anhalten – deshalb wird in ganzen Bildern gezählt.

## Ton im Video

Gerätestimmen (Web Speech API) spricht das Betriebssystem – ihr Ton lässt sich in der Seite nicht abgreifen. Nur KI-Stimmen liefern Samples: `app.js` ruft den Worker direkt (`Speech.client`, eigene Instanz, Download nur nach `Tools.confirm`), `export.js` legt alle Sätze mit `OfflineAudioContext` auf eine Spur mit 48 kHz und gibt sie Mediabunny (AAC oder Opus). Kokoro Englisch braucht den Modul-Worker von „Text zu Sprache“ und ist deshalb für das Video nicht verfügbar.

## Speicher

`storyboard.design.v1` und `storyboard.board.v1` enthalten die JSON-Texte so, wie der Nutzer sie geschrieben hat (Strings, damit das Bearbeiten im Menü sie unverändert zeigt), `storyboard.settings.v1` PDF-Art, Auflösung, Untertitel und die zuletzt gezeigte Folie. Bilder stecken als Base64 im JSON; passt das nicht in `localStorage`, gilt es bis zum Neuladen (Hinweis).
