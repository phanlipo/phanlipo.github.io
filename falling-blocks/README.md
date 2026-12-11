# Fallende Blöcke – Aufbau

Spiel mit fallenden Blöcken aus vier Quadraten: schieben, drehen, volle Reihen verschwinden lassen. Eigene Umsetzung des Spielprinzips (Name, Farben, Grafik, Töne und Bedienung sind eigene). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste, Spielfeld als Canvas, Karte für Start/Pause/Ergebnis, Tasten, Einstellungen, Bestenliste, Hilfe
engine.js    window.BlocksEngine: Feld, Formen, Drehen mit Ausweichen, 7er-Beutel, Schwerkraft, Einrasten, Reihen, Punkte, Stufen – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Tasten mit Wiederholung, Wischgesten, Tastatur, Zeichnen, Töne, Bestenliste, WebMCP
```

## Regeln (engine.js)

- Feld 10 × 20, darüber 2 versteckte Reihen, in denen ein neuer Block erscheint. Zellen: 0 leer, 1…7 Blocktyp.
- Formen als Matrizen, Drehen dreht die Matrix; passt es nicht, werden der Reihe nach kleine Verschiebungen probiert (`KICKS`: seitlich, eins hoch, zwei seitlich).
- Zufall: 7er-Beutel (jeder Typ einmal je sieben Blöcke), Zufallsfunktion wird übergeben (Tests: feste Folge).
- Schwerkraft: 0,8 s je Reihe auf Stufe 1, je Stufe 15 % schneller (mindestens 0,03 s). Schneller fallen: 30 Reihen/s, 1 Punkt je Reihe; Fallen lassen: 2 Punkte je Reihe.
- Einrasten: 0,5 s nach dem Aufliegen; Schieben/Drehen auf dem Stapel startet die Zeit neu, höchstens 15-mal.
- Punkte: 1/2/3/4 Reihen = 100/300/500/800 × Stufe; alle 10 Reihen eine Stufe höher (nie unter der Startstufe, höchstens 20).
- Ende: kein Platz für den neuen Block oder ein Block rastet ganz oberhalb des sichtbaren Felds ein.

## Oberfläche (app.js)

- Ablage und Vorschau als Leiste über dem Feld (Mini-Kästchen 0,42 Zellen), damit das Feld die ganze Breite bekommt; die Zellgröße folgt meist der Höhe.
- Tasten unter dem Feld (abschaltbar): Ablegen, Links, Drehen, Rechts, Schneller fallen, Fallen lassen. Links/Rechts wiederholen nach 0,17 s alle 0,05 s, solange sie gedrückt sind (Pointer Capture).
- Wischen auf dem Canvas: seitlich ein Feld je Zellbreite, nach unten eine Reihe je Zellhöhe, kurzes Tippen dreht, schnelles Wischen nach unten (> 0,8 px/ms) lässt fallen.
- Gespeichert nur `falling-blocks.settings.v1` (Startstufe, Schatten, Tasten, Töne, Vollbild, Vibrieren, die zehn besten Spiele) – nicht das laufende Spiel.
- Während `play` ist die Kopfleiste ausgeblendet (Klasse `playing`), Pause oben links; „Spielen“ schaltet per `Tools.fullscreen.enter()` ins Vollbild (abschaltbar), Verlassen des Vollbilds oder der App pausiert.
- Tests halten die Uhr an (`page.clock`) und legen `Math.random` fest; Lage des Blocks, Punkte und belegte Zellen stehen in der Diagnose.
