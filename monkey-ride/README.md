# Affentour – Aufbau

Jump ’n’ Run mit einem Affen und fünf Reittieren und Fahrzeugen. Eigene Figur, Level, Grafik und Töne. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste, Canvas, Karte für Levelwahl/Pause/Ergebnis, Daumentasten, Hilfe
engine.js    window.MonkeyEngine: Bewegung je Gefährt, Zusammenstöße, Herzen, Bananen – ohne DOM
levels.js    window.MonkeyLevels: Bausteine je Gefährt (PARTS) und die 12 Level (PLAN)
draw.js      window.MonkeyDraw: Kulissen, Boden, Gegner, Affe und Gefährte
app.js       Ablauf, Steuerung, Kamera, Töne, Fortschritt, WebMCP
```

## Regeln (engine.js)

- Einheiten sind Kacheln und Sekunden, y zeigt nach **oben**, der normale Boden liegt bei 0. Fester Zeitschritt 1/120 s.
- Ein Level besteht aus Abschnitten mit je einem Gefährt (`run`, `boar`, `fish`, `cart`, `bird`, `rocket`). Wer die Grenze überschreitet, steigt um; zurück geht es nicht. So steht der Affe nie ohne Fisch im Wasser.
- Alles wird mit einer einzigen Taste gesprungen, geflattert, getaucht oder gesteuert; Lore und Rakete fahren von selbst.
- Gegner bewegen sich nur nach der Uhr (`foeAt`). Ein Spielstand ist deshalb klein und lässt sich für die Suche schnell kopieren.
- Nach einem Sturz geht es am Anfang des Bausteins weiter.

## Level bauen (levels.js)

- Ein Baustein ist `[Breite, b => …]`. Er beginnt und endet mit zwei freien Kacheln auf Höhe 0 (im Wasser: freies Wasser), dann passt jeder hinter jeden. Fisch-Abschnitte enden mit `shore` (Treppe aus dem Wasser), jedes Level mit `goal`.
- Jedes Level braucht genau drei goldene Bananen; ihre Reihenfolge von links nach rechts steht im Spielstand.
- `tests/monkey-bot.mjs` sucht für jedes Level einen Weg ohne einen einzigen Treffer und für jede goldene Banane einen Weg vom Anfang ihres Bausteins. Ein unschaffbares Level macht den Test rot.
