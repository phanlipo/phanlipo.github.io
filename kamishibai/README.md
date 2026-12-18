# Kamishibai

Erzähltheater mit eigenen Bildern: Eine Geschichte kommt als ZIP-Datei (oder als einzeln gewählte Bilder), wird Bild für Bild vorgeführt, auf Wunsch vorgelesen und als PDF zum Drucken oder als ZIP zum Weitergeben gespeichert. Das ZIP-Format steht in der Hilfe der App und im Kopf von `story.js`.

## Aufbau

| Datei | Inhalt |
|---|---|
| `story.js` (`window.Kami`) | ZIP lesen (zentrales Verzeichnis, `stored`/`deflate` über `DecompressionStream`, Namen UTF-8 oder CP437), Geschichte aus `story.json` oder aus Bildern + gleichnamigen `.txt` + `titel.txt` bilden (natürliche Sortierung), ZIP schreiben (`stored`, CRC-32). Kein DOM. Fehler mit `code`, übersetzt auf der Seite. |
| `export.js` (`window.KamiExport`) | PDF mit pdf-lib: zuerst A4 hoch mit Titel, Bildnachweis und allen Texten (Schrift schrumpft 13 → 8 pt, sonst weitere Textseiten), dann je Bild eine A4-Seite (quer bei breiten Bildern), Bild eingepasst mit 12 pt Rand, Nummer im weißen Kreis unten rechts. Bilder vorher über ein Canvas als JPEG (EXIF-Drehung wie angezeigt, Transparenz auf Weiß, höchstens 3000 px). |
| `app.js` | Seite: Öffnen (Formular beim ersten Start, „Weitere Geschichte öffnen“ im Menü, Ziehen, Teilen an die App), Vorführen (Wischen, Tippen, Tasten, Vollbild mit ausblendenden Leisten), Vorlesen mit `SpeechUI.reader` (Satz hervorgehoben, optional automatisch weiterblättern), Bearbeiten im Menü, Export, WebMCP. |
| `tts-worker.js` | KI-Stimmen (gemeinsame Engine `assets/shared/onnx-tts.js`). |

## Speicher

Bilder sind zu groß für `localStorage`: Alles zu den Geschichten liegt in `Tools.keep` (Cache Storage `file:kamishibai`) – `stories.json` (Titel, Bildnachweis, Sprache, Seiten mit Text) und je Seite `img/<geschichte>/<seite>` (das Bild, wie es kam). In `localStorage` stehen nur die Einstellungen (`kamishibai.settings.v1`: gezeigte Geschichte, Seite je Geschichte, automatisch weiterblättern, Text an/aus, Textgröße). Eine Sicherung enthält deshalb keine Geschichten; zum Übertragen gibt es „Als ZIP speichern“.

## Vorführen

Der Vollbild-Knopf der Kopfleiste (`data-fullscreen-button`) setzt mit geöffneter Geschichte `body.presenting`: Kopf- und Werkzeugleiste schweben und gleiten nach 3 s weg (`body.bars-hidden`), ein Tipp holt sie zurück (dieser Tipp blättert nicht), Wischen und Tasten blättern immer. Das Feature „Vollbild“ (Manifest `fullscreen`) ist wie bei `storyboard` bewusst nicht gesetzt, damit die installierte App umschalten kann. Beim Blättern gleitet das alte Bild zur Seite weg wie eine Karte, die aus dem Rahmen gezogen wird (nicht bei „weniger Bewegung“).
