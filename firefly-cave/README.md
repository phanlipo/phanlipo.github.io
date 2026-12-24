# Glühwürmchen – Aufbau

Ein Glühwürmchen fliegt mit Flügelschlägen (Tippen) durch eine endlose Tropfsteinhöhle. Sein Licht wird schwächer, Tautropfen füllen es auf. Eigenes Spiel mit eigener Figur, Grafik und Tönen. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste mit Licht, Höhle als Canvas, Karte für Start/Pause/Ergebnis (Schwierigkeit), Einstellungen, Hilfe
engine.js    window.FireflyEngine: Höhle erzeugen, Flug, Licht, Tropfen, Zusammenstoß – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Tippen/Tastatur, Zeichnen, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Die Höhle ist 100 Einheiten hoch, 10 Einheiten = 1 m. Der Gang ist ein Streckenzug aus Eckpunkten (Mitte, halbe Höhe) alle 24 Einheiten, dazu Tropfsteine von oben oder unten. Neben einem Tropfstein bleibt mindestens `gap` frei.
- `opening(x)` liefert die freie Höhe. Zeichnung und Zusammenstoß nutzen dieselben Werte.
- Fester Zeitschritt (1/120 s): gleiches Spiel bei jeder Bildrate.
- Punkte: 1 je Meter, 5 je Tautropfen. Ein Tropfen gibt 35 % Licht. Licht aus → Ende.
- Vor dem ersten Flügelschlag und nach einer Pause schwebt das Glühwürmchen, bis getippt wird.
- `tests/firefly-cave.spec.mjs` lässt einen einfachen Bot durch viele Zufallshöhlen fliegen: Wird die Höhle enger oder schneller, zeigt er, ob sie noch zu schaffen ist.

## Oberfläche (app.js)

- Das Feld ist immer genau 100 Einheiten hoch; auf breiten Bildschirmen sieht man weiter voraus.
- Die Szene ist in Hell und Dunkel dieselbe (Höhle), Farben als Tokens in `index.html`.
- Gespeichert nur `firefly-cave.settings.v1` (Schwierigkeit, Töne, Vollbild, Vibrieren, Bestwert je Schwierigkeit).
