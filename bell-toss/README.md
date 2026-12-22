# Glockenwurf – Aufbau

Physikspiel: mit einem Federkatapult Kugeln auf wacklige Bauten schießen, bis jede Glocke geläutet hat. Eigenes Spiel – Name, Grafik, Kugelarten, Töne und alle Level sind dafür gemacht. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste mit Level und Glocken, Feld als Canvas, Ergebnis-Karte, Level-Dialog, Einstellungen, Hilfe
engine.js    window.BellEngine: Physik und Regeln ohne DOM, auch in Tests und im Löser
levels.js    window.BellLevels: 15 Level (von Hand gebaut)
app.js       Zielen, Zeichnen, Töne, Sterne, WebMCP
../scripts/bell-solve.mjs   sucht Lösungen durch zufälliges Spielen
```

## Physik (engine.js)

- Meter und Sekunden, y nach oben, fester Schritt 1/120 s. Kreise und konvexe Vielecke; Kontakte über Trennachsen und Clipping, aufgelöst mit sequentiellen Impulsen (Impulse des letzten Schritts als Startwert, sonst wackeln Stapel).
- **Bauten schlafen** (`still`), bis eine Kugel ein loses Teil berührt: Sie stehen genau so, wie das Level sie beschreibt, und rechnen beim Zielen nichts.
- Glocke läutet bei einem Stoß ab 2,2 m/s. Ein Block bricht, wenn der Impuls eines Kontakts über `strength` liegt; die Kugel fliegt dann mit 70 % ihrer Geschwindigkeit weiter.
- Ein Schuss endet, wenn alles 0,4 s ruhig ist, spätestens nach 9 s. Danach verschwinden die Kugeln.
- Kein Zufall: gleicher Winkel und gleiche Kraft ergeben dasselbe Ergebnis.

## Zielen

Treffpunkt und Bogen sind getrennt: `aim(type, x, y, arc)` rechnet aus einem Treffpunkt und dem Bogen (0 = flachste, 1 = höchste mögliche Bahn) Winkel und Kraft aus. Jede Reglerstellung trifft denselben Punkt; ein unerreichbarer Punkt rückt nach unten, bis er erreichbar ist. Geschossen wird nur per Knopf. Die frühere Steuerung (vom Ziel weg ziehen und loslassen) war per Finger nicht genau genug: Winkel und Kraft in einer Bewegung, Schuss beim Loslassen.

## Level ändern

Positionen stehen als `x` = Mitte, `y` = Unterkante. Danach `node scripts/bell-solve.mjs <nummer>` ausführen und die Lösung in `SOLUTIONS` in `tests/bell-toss.spec.mjs` eintragen; der Test spielt jede Lösung nach und prüft, dass Bauten von allein stehen bleiben.

Gespeichert nur `bell-toss.settings.v1` (letztes Level, Sterne je Level, Zielhilfe, Töne, Vibrieren).
