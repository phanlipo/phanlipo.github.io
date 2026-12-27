# Affentour – Aufbau

Jump ’n’ Run mit einem Affen, fünf Reittieren und Fahrzeugen, drei Partnern, Fässern, Bonusräumen, Bossen und Laden. Eigene Figur, Level, Grafik und Töne. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste, Canvas, Karte für Levelwahl/Pause/Ergebnis, Daumentasten, Hilfe
bosses.js    window.MonkeyBosses: Ablauf der drei Bosse und ihrer Geschosse – ohne DOM
engine.js    window.MonkeyEngine: Bewegung je Gefährt, Partner, Fässer, Bonusräume, Zusammenstöße, Herzen, Bananen – ohne DOM
levels.js    window.MonkeyLevels: Bausteine je Gefährt (PARTS), Bonusräume (ROOMS), 12 Level und 3 Boss-Level (PLAN)
draw.js      window.MonkeyDraw: Kulissen, Boden, Gegner, Affe und Gefährte
app.js       Ablauf, Partnerwahl, Laden, Steuerung, Kamera, Töne, Fortschritt, WebMCP
```

## Regeln (engine.js)

- Einheiten sind Kacheln und Sekunden, y zeigt nach **oben**, der normale Boden liegt bei 0. Fester Zeitschritt 1/120 s.
- Ein Level besteht aus Abschnitten mit je einem Gefährt (`run`, `boar`, `fish`, `cart`, `bird`, `rocket`). Wer die Grenze überschreitet, steigt um; zurück geht es nicht. Das Wildschwein bleibt im nächsten Fußweg dabei, bis etwas den Affen trifft; so kommt man mit ihm zu Türen, die es verlangen.
- Wasser: Der Fisch wartet am Anfang (`FISH`). Wer ihn verfehlt, schwimmt selbst (`swim`). Abschnitte `swim` in PLAN haben keinen Fisch und nutzen die Bausteine von `fish`.
- Partner (`frog`, `squirrel`, `armadillo`) wirken nur zu Fuß. Der Käfig am Start gibt einen mit, wenn man noch keinen hat oder ihn noch nicht kennt.
- Fässer: Richtung `aim(barrel, time)` nur nach der Uhr, 0 = rechts, je Schritt 45° nach links. Ein Schuss fliegt gerade und höchstens 10 Kacheln; Abstände in Labyrinthen deshalb 6 Kacheln (schräg 8,5).
- Bonusraum: eigenes kleines Level mit Aufgabe und Zeit. `enterRoom` legt den Stand des großen Levels in `room.saved`, `leaveRoom` holt ihn zurück. Ein Treffer kostet kein Herz, nur den Raum.
- Bosse sind nur im Zustand `open` verwundbar und dann harmlos.
- Alles wird mit einer einzigen Taste gesprungen, geflattert, getaucht oder gesteuert; Lore und Rakete fahren von selbst.
- Gegner bewegen sich nur nach der Uhr (`foeAt`). Ein Spielstand ist deshalb klein und lässt sich für die Suche schnell kopieren.
- Nach einem Sturz geht es am Anfang des Bausteins weiter.

## Level bauen (levels.js)

- Ein Baustein ist `[Breite, b => …]`. Er beginnt und endet mit zwei freien Kacheln auf Höhe 0 (im Wasser: freies Wasser), dann passt jeder hinter jeden. Fisch-Abschnitte enden mit `shore` (Treppe aus dem Wasser), jedes Level mit `goal`.
- Jedes Level hat genau zwei Türen (`door`), die Räume dazu stehen in `rooms` von links nach rechts. Die vier Buchstaben setzt `build` selbst an die Stelle der höchsten Banane in vier Bausteinen – Bananen deshalb nur dorthin legen, wo man hinkommt.
- Boss-Level stehen hinter den 12 Leveln (Index 12–14), die Reihenfolge im Spiel ist `ORDER`. So bleiben alte Spielstände gültig.
- Jedes Level braucht genau drei goldene Bananen; ihre Reihenfolge von links nach rechts steht im Spielstand.
- `tests/monkey-bot.mjs` sucht für jedes Level einen Weg ohne einen einzigen Treffer und für jede goldene Banane, jeden Buchstaben und jede Tür einen Weg vom Anfang ihres Bausteins, löst jeden Bonusraum in der Zeit und besiegt jeden Boss ohne Treffer. Ein unschaffbares Level macht den Test rot.
