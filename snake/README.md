# Schlange – Aufbau

Die Schlange kriecht, frisst und wird länger. Eigene Umsetzung des Spielprinzips (Grafik, Töne, Bedienung sind eigene). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste, Feld als Canvas, Karte für Start/Pause/Ergebnis (Tempo, Rand), Pfeilkreuz, Einstellungen, Hilfe
engine.js    window.SnakeEngine: Feld 15 × 19, Bewegung, Warteschlange für Richtungen, Fressen, Wände/offener Rand – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Wischen, Pfeilknöpfe, Tastatur, Zeichnen, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Start: drei Zellen in der Mitte links, nach rechts. Tempo (Zellen/s): Langsam 5, Mittel 8, Schnell 12, je Bissen +0,12 bis höchstens +5.
- Richtungen kommen in eine Warteschlange (höchstens 3): schnelle Wischer gehen nicht verloren. Umkehren und Wiederholen der letzten Richtung werden verworfen.
- Wände: Kopf außerhalb → Ende. Offen: der Kopf kommt gegenüber heraus.
- Selbst gebissen → Ende; die Zelle, die der Schwanz im selben Schritt verlässt, ist frei (nicht, wenn die Schlange gerade wächst).
- Futter auf einer zufälligen freien Zelle (Zufallsfunktion wird übergeben). Kein Platz mehr → gewonnen.

## Oberfläche (app.js)

- Wischen: sobald der Finger eine Zelle (mindestens 18 px) weit gezogen hat, zählt die Hauptrichtung; danach beginnt der nächste Wischer an dieser Stelle – mehrere Kurven ohne Absetzen.
- Pfeilknöpfe reagieren beim Aufsetzen (pointerdown), nicht beim Loslassen.
- Gespeichert nur `snake.settings.v1` (Tempo, Rand, Tasten, Töne, Vollbild, Vibrieren, Bestwert je Tempo und Rand) – nicht das laufende Spiel.
