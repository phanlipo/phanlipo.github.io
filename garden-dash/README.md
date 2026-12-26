# Gartenflitzer – Aufbau

Endloses Laufspiel auf drei Spuren: Eine Maus flitzt über einen Gartenweg, weicht Blumentöpfen aus, springt über Steine, duckt sich unter Efeu und sammelt Beeren. Eigenes Spiel mit eigener Figur, Welt, Grafik und Tönen. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste mit Kleeblatt und Flugzeit, Canvas, Karte für Start/Pause/Ergebnis, Einstellungen, Hilfe
engine.js    window.GardenEngine: Weg erzeugen, Bewegung, Einsammeln, Zusammenstoß – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Wischen/Tippen/Tastatur, Zeichnen, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Einheiten sind Meter und Sekunden, Spuren -1, 0, 1. Fester Zeitschritt (1/120 s): gleiches Spiel bei jeder Bildrate.
- Hindernisse stehen in Reihen. Zwischen zwei Reihen liegen immer `react` Sekunden Laufzeit, egal wie schnell die Maus ist. Nie stehen drei Töpfe nebeneinander. Die ersten fünf Reihen haben nur ein Hindernis.
- Jede 11. Reihe bringt ein Kleeblatt (fängt einen Zusammenstoß ab) oder eine Pusteblume (5 s über allem, mit Beerenspur).
- Punkte: 1 je Meter, 5 je Beere.
- `tests/garden-dash.spec.mjs` lässt einen Bot durch viele Zufallswege laufen: Wer Tempo oder Abstände ändert, sieht dort, ob jeder Weg zu schaffen ist.

## Oberfläche (app.js)

- Kein 3D: flache Canvas-Formen, nur Größe und Ort folgen der Entfernung (`at`). Drei Spuren passen immer in die Breite, auf hohen Bildschirmen schaut die Kamera von weiter oben.
- Alle 400 m wechselt das Licht (Morgen, Mittag, Abend, Nacht), unabhängig von Hell/Dunkel.
- Ein Wisch zählt schon während der Bewegung; Tippen am Rand bzw. in der Mitte ersetzt das Wischen.
- Gespeichert nur `garden-dash.settings.v1` (Schwierigkeit, Töne, Vollbild, Vibrieren, Bestwert je Schwierigkeit).
