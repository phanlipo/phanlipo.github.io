# DWG ansehen – Aufbau

CAD-Zeichnungen (DWG, DXF) ansehen: verschieben, zoomen, Ebenen, Messen, als Bild speichern.

## Dateien

| Datei | Aufgabe |
|---|---|
| `index.html` | Oberfläche, Zeichnen auf dem Canvas, Gesten, Ebenen, Messen, Bild, WebMCP |
| `dwg-worker.mjs` | Worker (Modul): liest die Datei mit GNU LibreDWG (`assets/vendor/libredwg`, WebAssembly) und ruft `geometry.mjs` |
| `geometry.mjs` | ohne DOM und ohne LibreDWG: Zeichnungsdaten → Linien, Flächen, Schraffuren, Texte; auch von den Tests importiert |

## Ablauf

1. Die Seite erkennt das Format am Dateianfang (`AC10xx` = DWG, sonst DXF) und schickt die Bytes an den Worker.
2. Der Worker lädt LibreDWG beim ersten Mal (≈ 8 MB, `precache: false` → erst bei Gebrauch im Cache
   `vendor:libredwg@…`, danach offline), liest die Datei (`dwg_read_data`) und wandelt sie in die
   `DwgDatabase` von libredwg-web (`convert`).
3. `geometry.mjs` (`build`) löst Blöcke (INSERT, auch verschachtelt, Reihen; Bemaßungen als ihre Blöcke) mit
   ihrer Transformation auf, rechnet Bögen, Ellipsen, Splines und Polylinien mit Bulges in Punkte um und sammelt
   alles nach Ebene und Farbe (und Linientyp) in Stapeln:
   - `strokes`: Polylinien als `Float32Array` + Startindizes, je Stapel ein `Path2D` auf der Seite,
   - `fills`: gefüllte Flächen (Schraffur SOLID, SOLID/TRACE) mit Deckkraft,
   - `hatches`: Musterschraffuren (Umriss + Musterlinien), auf der Seite mit Clipping gezeichnet,
   - `texts`: TEXT/MTEXT/ATTRIB, Formatcodes entfernt.
   Koordinaten sind relativ zu `origin` (Mitte der Zeichnung): CAD-Dateien liegen oft weit weg von 0/0
   (Landeskoordinaten), Float32 könnte das nicht genau halten.
4. Die Seite zeichnet: Füllungen → Schraffuren → Linien → Texte (Texte in Bildschirm-Pixeln, damit kleine
   Schriftgrößen nicht gerundet werden). Bei großen Zeichnungen verschiebt sie während einer Geste ein Abbild und
   zeichnet neu, wenn der Finger ruht.

## Besonderheiten

- **Einpassen:** `extents()` lässt einzelne Objekte weit abseits weg (2–98 %-Quantile der Objektmitten plus Rand)
  und zählt nur sichtbare Ebenen. In CAD-Dateien liegen oft vergessene Linien Kilometer entfernt.
- **Farben:** ACI 7 sowie reines Weiß/Schwarz sind „Vordergrund“ (schwarz auf hell, weiß auf dunkel); andere Farben
  werden aufgehellt/abgedunkelt, bis sie sich vom Hintergrund abheben (Gelb auf Weiß).
- **DXF:** LibreDWG liefert UTF-8-Texte als einzelne Bytes (`fixUtf8`) und verliert das Vorzeichen der Ebenenfarbe
  (negativ = ausgeschaltet) – die Ebenentabelle liest `dxfLayers` deshalb selbst aus der Datei.
- **Speicher:** Das WebAssembly-Modul reserviert 1 GB Anfangsspeicher (Build von libredwg-web). Klappt das auf
  einem Gerät nicht, meldet die App `err.memory`.
- **Nicht dargestellt:** Papierbereich/Layouts, XREFs, Rasterbilder, 3D-Körper, Linienstärken, Wipeouts.
