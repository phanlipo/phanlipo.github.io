# Zauberwürfel – Aufbau

3D-Zauberwürfel in fünf Stufen (Einstieg 3×3 mit 4 Zügen, 2×2, 3×3, 4×4, 5×5), jede mit eigenem Look. (`.md` wird nicht veröffentlicht.)

```
index.html        Oberfläche: Stufen-Dialog, Werkzeugleiste, Lösungs- und Zug-Leiste, Hilfe
app.mjs           Spielablauf: Züge (Warteschlange mit Animation), Rückgängig/Wiederholen, Tipp, Lösung, Uhr, Bestzeiten, WebMCP
view.mjs          3D-Ansicht (three.js): Würfelchen mit Aufklebern, Ziehen einer Reihe, Drehen der Ansicht, Hinweispfeil, Looks (STYLES)
cube.js           Modell ohne DOM: Aufkleber, Schichtdrehungen, Notation, Mischen, „gelöst“, Kürzen des Verlaufs
solver.js         Löser ohne DOM: 3×3 Zwei-Phasen-Verfahren (Kociemba), 2×2 optimal (IDA*)
solver-worker.js  Worker für solver.js (Tabellen ca. 1 s, einmal je Sitzung)
```

## Modell

Ein Zustand ist ein `Uint8Array` mit 6·N² Aufklebern (Wert = Seite seiner Farbe, Reihenfolge U R F D L B wie im üblichen Netz). Ein Zug ist `{ a, l, q }`: Achse, Schicht von der negativen Seite aus, Vierteldrehungen gegen den Uhrzeigersinn von der positiven Achse aus gesehen. Die Permutation je Zug wird aus der Geometrie berechnet (Aufkleberpositionen drehen), deshalb gilt derselbe Code für jede Größe.

Gespeichert wird nur Mischung, Züge und Wiederholen-Liste als Notation (`puzzle-cube.game.v1`); der Zustand wird beim Laden nachgerechnet. Mittlere Schichten verschieben die Mitten – der Löser liest die Farben deshalb relativ zu den Mittelsteinen (3×3) bzw. zur Ecke DBL (2×2).

## Löser

- **Würfelchen statt Aufkleber:** `toCubies` liest Ecken (Lage = Index des U/D-Aufklebers, im Uhrzeigersinn gezählt) und Kanten (Lage wie bei Kociemba). Die Wirkung der sechs Grundzüge auf Würfelchen wird aus `cube.js` abgeleitet, nicht abgeschrieben – Modell und Löser können nicht auseinanderlaufen (geprüft in `tests/puzzle-cube.spec.mjs`).
- **3×3:** Phase 1 bringt Ecken- und Kantenlage und die Mittelschicht-Kanten in die Gruppe ⟨U, D, R2, L2, F2, B2⟩ (Koordinaten twist, flip, slice), Phase 2 löst darin (Eckenpermutation, Kantenpermutation, Mittelschicht). Pruning-Tabellen je zwei Koordinaten (Int8Array, je ca. 1 MB). Abbruch bei ≤ 21 Zügen oder nach 0,8 s mit dem besten Ergebnis.
- **2×2:** IDA* mit U, R, F (DBL bleibt fest), Abstandstabellen für Permutation und Lage – kürzester Weg, höchstens 11 Züge.
- **4×4, 5×5:** kein Löser; die Lösung ist der gekürzte, umgekehrte Verlauf (`reverseSolution`). Auch Rückfall, falls der Worker fehlt.

Die Seite prüft jede Lösung vor dem Anzeigen gegen das Modell.

## Looks

`STYLES` in `view.mjs`: Pastell (Einstieg), Bonbon ohne Aufkleber (2×2), Klassisch (3×3), Carbon (4×4), Metall (5×5). Farben immer in der Reihenfolge U R F D L B (weiß, rot, grün, gelb, orange, blau). Die Vorschaubilder im Stufen-Dialog zeichnet `preview()` in `app.mjs` aus denselben Farben.
