# Gartenflitzer – Aufbau

Endloses Laufspiel auf drei Spuren: Eine Maus flitzt über einen Gartenweg, weicht Blumentöpfen aus, springt über Steine, duckt sich unter Efeu und sammelt Beeren. Eigenes Spiel mit eigener Figur, Welt, Grafik und Tönen. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste, Canvas mit aktiven Funden, Karte für Start/Pause/Ergebnis, Einstellungen, Hilfe
engine.js    window.GardenEngine: Weg erzeugen, Bewegung, Einsammeln, Zusammenstoß – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Wischen/Tippen/Tastatur, Zeichnen, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Einheiten sind Meter und Sekunden, Spuren -1, 0, 1. Fester Zeitschritt (1/120 s): gleiches Spiel bei jeder Bildrate.
- Hindernisse stehen in Reihen. Zwischen zwei Reihen liegen immer `react` Sekunden Laufzeit, egal wie schnell die Maus ist. Nie stehen drei Töpfe nebeneinander. Die ersten fünf Reihen haben nur ein Hindernis.
- Ab Reihe 6 rollt manches entgegen: Kürbis (ausweichen) und Mähroboter (überspringen). `rolling()` leitet ihren Ort aus der Laufstrecke ab: Sie treffen die Maus genau an `meet` und stehen vorher still, damit sie nicht durch die nächste Reihe rollen.
- Jede 5. Reihe sind Holzstege: einer mit Rampe, manchmal einer daneben ohne. Neben den Stegen bleibt der Weg am Boden immer schaffbar. `ground()` liefert die Höhe unter der Maus; die Seite eines Stegs hält sie auf, nur frontal ist es ein Zusammenstoß.
- Alle 6 Reihen kommt ein Fund, nie zweimal derselbe hintereinander: Kleeblatt (fängt einen Zusammenstoß ab), Pusteblume (5 s über allem, mit Beerenspur), Magnet (8 s, zieht Beeren an), Honigtopf (10 s, Beeren zählen doppelt), Schnecke (6 s, 65 % Tempo), Käse (6 s, rennt alles um, je 10 Punkte), Grashüpfer (12 s Doppelsprung) oder Zauberblüte (Hindernisse auf 45 m werden Beeren).
- Alle 1.000 Punkte (`CHOICE_EVERY`) kommt statt einer Reihe eine Auswahl: drei verschiedene Funde nebeneinander, nur einer lässt sich nehmen, auch im Sprung oder Flug.
- Kürbis (1,6 m) und Topf (2,3 m) sind für einen Sprung vom Weg (1,5 m) zu hoch, für einen Doppelsprung nicht (`TALL`).
- Punkte: 1 je Meter, 5 je Beere (mit Honig 10).
- `tests/garden-dash.spec.mjs` lässt einen Bot durch viele Zufallswege laufen: Wer Tempo oder Abstände ändert, sieht dort, ob jeder Weg zu schaffen ist.

## Oberfläche (app.js)

- Kein 3D: flache Canvas-Formen, nur Größe und Ort folgen der Entfernung (`at`). Drei Spuren passen immer in die Breite, auf hohen Bildschirmen schaut die Kamera von weiter oben.
- Beim Flug steigt die Kamera mit (`lift`), sonst lägen die Beeren auf Augenhöhe hintereinander und hinter der Maus.
- Alle 400 m wechselt das Licht (Morgen, Mittag, Abend, Nacht), unabhängig von Hell/Dunkel.
- Ein Wisch zählt schon während der Bewegung; Tippen am Rand bzw. in der Mitte ersetzt das Wischen.
- Gespeichert nur `garden-dash.settings.v1` (Schwierigkeit, Töne, Vollbild, Vibrieren, Bestwert je Schwierigkeit).
