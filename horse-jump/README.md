# Springreiten – Aufbau

Endloser Springparcours in 3D: Pferd und Reiterin galoppieren von selbst, der Spieler lenkt seitlich und springt. Grafik aus einfachen three.js-Formen (keine Modelldateien). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste mit Sprüngen, Punkten und Herzen, 3D-Fläche, Karte für Start/Pause/Ende, Knöpfe Links/Springen/Rechts, Einstellungen, Hilfe
engine.js    window.HorseEngine: Parcours (Zufall mit Startwert), Bewegung mit festem Zeitschritt, Sprungbogen, Fehler – ohne DOM, auch in den Tests
scene.mjs    HorseView (three.js): Wiese, Sandbahn, Zaun, Bäume, Hindernisse, Pferd und Reiterin mit Galopp- und Sprunghaltung, Kamera
app.mjs      Spielablauf (idle → play ⇄ paused → over), Tasten/Knöpfe/Finger, Töne, Bestwerte, Diagnose, WebMCP
```

## Regeln (engine.js)

- Einheiten Meter und Sekunden, fester Schritt `DT` = 1/120 s. Das Pferd läuft in +z, `x` ist rechts (die Ansicht zeichnet `−x`, weil three.js bei Blick in +z rechts −x hat). Bahn `|x| ≤ 4,5` m.
- Tempo „Gemütlich/Normal/Schnell“ = 8/10/12 m/s, je fehlerfreiem Sprung 1 % schneller, höchstens +40 %.
- Lenken: seitlich bis 5 m/s (geglättet), in der Luft die Hälfte.
- Sprung: 0,8 s, Hufhöhe als Parabel bis 1,6 m. Ein Druck wird 0,15 s aufgehoben (zählt auch kurz vor der Landung).
- Hindernis = Rechteck aus Breite `w`, Tiefe `depth` (Steilsprung 0,3, Oxer 1,3, Mauer 0,6, Wassergraben 2,6) und Höhe `h` (0,75 m, steigt bis etwa 1,3 m; Wasser 0,35). Über dem Hindernis ist der Hufpunkt, wenn er in z höchstens `REACH` = 0,55 m vor/hinter der Tiefe liegt und seitlich weniger als 0,25 m neben der Breite. Ist er dort tiefer als `h`: **Abwurf** (bzw. **Wasser**). Ganz vorbei, ohne je darüber gewesen zu sein: **vorbeigeritten**. Jeder Fehler kostet ein Herz (3), nach einem Abwurf ist das Pferd 0,9 s langsamer.
- Bester Absprung (`takeoffZ`): halbe Sprungweite vor der Mitte, dann ist der Bogen oben über dem Hindernis. Der Spielraum wird mit Höhe, Tiefe und Tempo kleiner bzw. größer.
- Parcours: Abstand 18–36 m, ab Hindernis 4 Oxer, ab 7 Mauern, ab 10 Wasser, ab 13 manchmal eine Kombination (zweiter Steilsprung dahinter: mindestens 11 m und so weit, dass beim höchstmöglichen Tempo dort 0,35 s Boden zwischen Landung und Absprung bleiben). Der seitliche Versatz ist auf das begrenzt, was man zwischen zwei Sprüngen lenken kann (55 %).
- Punkte: fehlerfreier Sprung 100 + 20 je Sprung der laufenden Serie (höchstens +200).

## Oberfläche (app.mjs)

- Gespeichert nur `horse-jump.settings.v1`: Tempo, Absprung-Hilfe, Töne, Vibrieren, Vollbild und `best[tempo] = { score, clears }` – nicht die laufende Runde.
- Lenken: Pfeiltasten/A/D, Knöpfe „Links“/„Rechts“ (gedrückt halten) oder Finger seitlich ziehen (60 px = voll). Springen: Leertaste/Pfeil hoch/W, Knopf „Springen“, kurzer Tipp auf die Fläche. Pause: P/Escape, Verlassen der App, Ende des Vollbilds.
- Kamera hinter und deutlich über dem Pferd (6,2 m hoch, 6 m dahinter, Blick auf den Boden 6,5 m voraus): Von weiter unten sah ein Pferd in der Luft vor dem Hindernis aus, als wäre es schon an der Stange. Absprung-Hilfe: heller Streifen um den besten Absprung, schwächere Spur von dort bis zum Hindernis.
- Der Parcours ist immer bei Tag zu sehen, auch im dunklen Modus (Wunsch: die Abendfarben gefielen nicht). Kopfleiste, Karte, Anzeige und Knöpfe folgen der Darstellung wie jede App.
- Hindernisse werden über ihre Nummer (`id`) ihrem 3D-Modell zugeordnet; jede Runde zählt wieder ab 1. Deshalb verwirft die Ansicht alle Modelle, sobald sie ein anderes Spielobjekt zeichnet – sonst blieb nach „Losreiten“ der Parcours der Startkarte stehen, und Kasten, Sprünge und Abwürfe passten nicht zu den sichtbaren Hindernissen. `fencesOff` in der Diagnose zählt Hindernisse, die nicht dort gezeichnet sind, wo das Spiel sie hat (soll 0 sein).
- Ohne WebGL: Hinweis auf der Startkarte, „Losreiten“ gesperrt.
- Tests halten die Uhr an (`page.clock`) und lesen Lage und nächstes Hindernis aus der Diagnose (`pos`, `next`).
