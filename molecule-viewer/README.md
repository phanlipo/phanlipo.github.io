# Molekül-Viewer – Aufbau

Moleküle in 3D: Sammlung von über 70 Stoffen, eigene SMILES, Dateien (MOL/SDF, XYZ, PDB), Darstellung als Kugel-Stab, Kalotten, Stäbe oder Strukturformel, Atome antippen, Abstände und Winkel messen. (`.md` wird nicht veröffentlicht.)

```
index.html        Oberfläche: Darstellungs-Chips, Molekül-Auswahl (Dialog), Atom-/Mess-/Info-Panel, Bild, WebMCP
viewer.mjs        3D-Ansicht (three.js): Atome und Bindungen als InstancedMesh, Trackball-Drehen, Zoom, Antippen, Markierung
formula2d.mjs     Strukturformel als SVG (Skelettformel) aus den 2D-Koordinaten
structure.mjs     Molekül-Modell, XYZ/PDB lesen, Bindungen aus Abständen, Summenformel, Ausrichtung (ohne Bibliothek)
chem.mjs          OpenChemLib → Modell: SMILES/Molfile, Konformer + MMFF94s+, 2D-Layout (Seite und Build-Skript)
chem-worker.mjs   Modul-Worker mit OpenChemLib (ca. 2,5 MB), erst bei der ersten SMILES-/MOL-Eingabe gestartet
elements.mjs      Periodensystem: Namen (de/en), Atommassen, CPK-Farben (Jmol), kovalente und Van-der-Waals-Radien
molecules.mjs     Sammlung mit fertigen 3D- und 2D-Koordinaten – erzeugt, nie von Hand ändern
```

## Modell

Ein Molekül ist ein schlichtes Objekt (JSON- und `postMessage`-fähig, beschrieben in `structure.mjs`): Ordnungszahlen `z`, Ladungen, Koordinaten `pos` in Å (flach), Bindungen `[a, b, Ordnung]` (aromatische Ringe als Kekulé-Formel), optional `xy` (2D-Formel für die ersten `n2d` Atome = alle außer Wasserstoff) und `info` (PDB: Rest und Atomname). `finish()` zentriert und dreht es so, dass die längste Achse waagrecht liegt – nur Drehungen, nie Spiegelungen (sonst würden R und S vertauscht; geprüft im Test über L-Alanin bzw. die Sammlung).

## Sammlung

Quelle ist `scripts/molecules/library.mjs` (SMILES, erwartete Summenformel, Namen und ein Satz je Sprache). `node scripts/molecules/build.mjs` rechnet die Strukturen einmal mit OpenChemLib (fester Zufallsstartwert, ca. 1 Minute) und schreibt `molecules.mjs`; das Skript bricht ab, wenn eine Summenformel nicht zur SMILES passt. So zeigt die App die Sammlung sofort, ohne die Bibliothek zu laden. Nach einem Update von `openchemlib` das Skript erneut laufen lassen.

## Eigene Strukturen

- **SMILES und MOL/SDF** laufen im Worker: `ConformerGenerator` (füllt Wasserstoffe auf, beachtet R/S und E/Z) und eine kurze MMFF94s+-Minimierung. 3D-Molfiles behalten ihre Koordinaten. Grenze 250 Atome ohne Wasserstoff (darüber dauert es auf dem Handy zu lange). Fehler kommen als Codes (`smiles`, `format`, `no3d` …) und werden auf der Seite übersetzt.
- **XYZ und PDB** liest `structure.mjs` direkt; Bindungen aus Abständen (kovalente Radien + 0,4 Å, Raster für große Proteine), PDB ohne Wasser, nur erstes Modell und Alternativposition A. Bis 20 000 Atome; ab 3 000 bzw. 8 000 Atomen werden die Kugeln gröber.
- Eigene SMILES liegen in `molecule-viewer.own.v1`, die zuletzt geöffnete Datei per `Tools.keep` (`molecule-file`), bis ein anderes Molekül gewählt wird.

## Darstellung (viewer.mjs)

- Eine InstancedMesh für alle Atome (Instanz = Atomnummer, ausgeblendete Wasserstoffe mit Größe 0) und eine für die Bindungs-Hälften (Farbe des jeweiligen Atoms). Doppel-/Dreifachbindungen bei Kugel-Stab als parallele dünne Stäbe in der Ebene eines Nachbaratoms.
- Gedreht wird die Molekül-Gruppe per Quaternion (keine Pole wie bei einer Orbit-Kamera). Gerendert wird nur bei Änderungen.
- Antippen: Strahl gegen die Atom-Kugeln, sonst das nächste Atom im Umkreis von 16 px (kleine Wasserstoffe, Stäbe).
- Beschriftungen und Mess-Nummern sind HTML über dem Canvas (`project()`), höchstens 400 Atome.
