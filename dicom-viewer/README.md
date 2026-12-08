# DICOM ansehen – Aufbau

Medizinische Bilder im DICOM-Format ansehen: Fenster (Helligkeit/Kontrast), Serien und Filme, Messen, Tags.
Nur zum Ansehen, kein Medizinprodukt (steht auf der Startkarte und in der Hilfe).

## Dateien

| Datei | Aufgabe |
|---|---|
| `index.html` | Oberfläche (Bühne: Bildfläche, Bildleiste, Werkzeugleiste mit „Mehr“ über `toolbar-fit.js`), Hilfe |
| `app.mjs` | Seitenlogik: Öffnen, Bildstapel, Zeichnen mit Fenster/Zoom/Drehung, Gesten, Messen, Abspielen, Tags, behaltene Dateien, WebMCP |
| `dicom.mjs` | ohne DOM: Datei lesen (Part 10, Transfer-Syntax, Sequenzen), Bildbeschreibung, Bilder dekodieren (unkomprimiert, RLE), Fenster (VOI), Sortierung, Tag-Liste; von den Tests importiert |
| `jpeg-lossless.mjs` | eigener Decoder für JPEG Lossless (Prozess 14, …4.57/…4.70) – kann kein Browser |
| `demo/echo.dcm`, `demo/angio.dcm` | Beispielbilder (anonymisierte Demo-Dateien von Rubo Medical Imaging, Patient „Rubo DEMO“): Herz-Ultraschall (RLE, Farbpalette, 11 Bilder) und Herzkatheter (JPEG Baseline, 137 Bilder, 25 Bilder/s) – im Offline-Cache, rund 3 MB |

## Ablauf

1. `parse` liest Präambel + `DICM` + Gruppe 0002 (immer explizit, Little Endian) und dann den Datensatz in der
   Transfer-Syntax: implizit/explizit, Big Endian, deflated (`DecompressionStream('deflate-raw')`). Dateien ohne
   Kopf (alte ACR-NEMA-Exporte) werden am Anfang erkannt. Die VR impliziter Dateien kommt aus dem kleinen
   Wörterbuch in `dicom.mjs` (unbekannte Tags: Bytes bzw. Text, wenn druckbar); `UN` mit undefinierter Länge ist eine
   implizite Sequenz (PS3.5 6.2.2).
2. `imageInfo` sammelt, was zum Anzeigen nötig ist: Größe, Bits, Vorzeichen, Photometrie, Palette, Rescale, Fenster
   der Datei, Bildzeit (FrameTime, FrameTimeVector, CineRate) und Pixelgröße (PixelSpacing, sonst ImagerPixelSpacing =
   am Detektor, sonst Ultraschall-Regionen in cm).
3. `readFrame` liefert ein Bild als gespeicherte Werte (Graustufen, Typed Array mit min/max) oder RGBA (Farbe).
   Gekapselte Pixeldaten: Bilder über die Extended Offset Table, die Basic Offset Table, 1 Fragment = 1 Bild oder den
   Anfangsmarker (FFD8/FF4F). JPEG Baseline dekodiert der Browser (`createImageBitmap`, Rückruf `decodeImage` der Seite),
   12-Bit-JPEG, JPEG-LS, JPEG 2000 und Videos melden `codec` – die Datei öffnet trotzdem, nur mit Meldung statt Bild.
4. Die Seite rechnet Graustufen mit `render` (Modality-LUT linear, VOI-Fenster LINEAR/LINEAR_EXACT/SIGMOID über eine
   Tabelle je Wert, MONOCHROME1, Umkehren) in ein Canvas in Bildgröße und zeichnet es mit einer `DOMMatrix`
   (Einpassen, Zoom, Verschieben, Drehen, Spiegeln, Seitenverhältnis aus der Pixelgröße) auf die Bildfläche.
   Dekodierte Bilder bleiben in einem Cache (bis 400 MB), damit Filme flüssig laufen.

## Besonderheiten

- **Serien:** Mehrere Dateien werden nach Serie und Lage entlang der Schichtnormalen (ImagePositionPatient ×
  ImageOrientationPatient) sortiert, sonst nach InstanceNumber, sonst nach Dateiname. Das Fenster bleibt beim Blättern.
- **Automatisches Fenster:** 0,5–99,5 % der Werte des ersten Bildes (ganzzahlige Werte exakt je Wert gezählt), damit
  einzelne Marker oder Polsterwerte das Bild nicht flach machen.
- **Behalten:** eigene Dateien in `Tools.keep` (`file-0` …, Liste `kept`, zusammen bis 300 MB); ein Beispiel nur als
  Name in den Einstellungen (`lastExample`), es liegt ja im App-Cache.
- **Datenschutz:** Namen und IDs erscheinen nur in der App (Bildecken abschaltbar). Diagnose protokolliert nur
  Technisches (Transfer-Syntax, Größe, Modalität), WebMCP gibt Name, Patienten-ID und Geburtsdatum nie heraus.

## Offen

- JPEG 2000 / HTJ2K und JPEG-LS (häufig auf Patienten-CDs) bräuchten WebAssembly-Decoder (z. B. OpenJPEG, CharLS)
  über `scripts/vendor.json`, in einem Worker, erst bei Gebrauch geladen; 12-Bit-JPEG einen eigenen Decoder.
- DICOMDIR auswerten (Ordner einer CD auf einmal öffnen, Serien zur Auswahl), MPR, Overlays, Präsentationszustände.
