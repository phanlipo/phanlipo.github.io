# Motocross – Aufbau

Motocross von der Seite für eine Person: feste Strecken gegen die Uhr, mit Gas, Bremse und Gewichtsverlagerung. Abgrenzung zur `uphill-rally`: dort endlos fahren, Sprit, Münzen und Garage; hier kurze Strecken mit Ziel, Checkpoints, Medaillen und Geist der Bestfahrt. Strecken und Grafik sind eigene. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Zeit und Fortschritt, Canvas, vier Tasten, Streckenwahl (ganze Fläche) bzw. Karte für Pause/Ergebnis, Einstellungen, Hilfe
tracks.js    window.MotoTracks: Strecken als Bausteine (flach, Hang, Absprung, Landung, Buckel, Schlamm, Checkpoint) mit Grip und Medaillenzeiten
engine.js    window.MotoEngine: Strecke bauen, Fahrphysik mit festem Zeitschritt, Checkpoints, Saltos, Medaillen, Bot – ohne DOM
app.js       Ablauf (pick → play ⇄ paused → over), Tasten, Geist, Zeichnen, Geräusche, Bestzeiten, WebMCP
../scripts/moto-solve.mjs   fährt die Strecken mit dem Bot und sucht die schnellste Zeit (Grundlage der Medaillenzeiten)
```

## Regeln

- **Veröffentlichte Strecken und Fahrwerte (`BIKE`, Physik) nie ändern:** Bestzeiten, Geister und Medaillen gehören zu genau diesem Boden. Neue Strecken hinten anhängen.
- Neue Strecke: aus dem Stand muss man überall herauskommen (Grabenwände höchstens etwa 0,8 steil, bei wenig Grip flacher), Checkpoints nur auf flachem Boden. Medaillen: Gold = beste Zeit aus `moto-solve.mjs` plus etwa 8 %, Silber = Gold × 1,25, Bronze = Gold × 1,8. Texte `t.<id>`/`d.<id>` in `app.js`; Farben je `theme` in `PAL`.
- Die Uhr startet mit dem ersten Gas, läuft bei Stürzen weiter (1,1 s bis zum Checkpoint). Jeder auf den Rädern gelandete Salto zieht 1 s ab.
- Zeiten werden auf Hundertstel abgeschnitten (`cs`), gezeigt und verglichen wird derselbe Wert.

## Physik (engine.js)

Meter, Sekunden, Kilogramm, y nach **oben**, Zeitschritt 1/240 s. Ein starrer Körper (Motorrad mit Fahrer) auf zwei Federbeinen; nur das Hinterrad treibt an, die Kraft kommt allein über die Reibung am Boden – daraus entstehen Wheelies. Gewicht verlagern: am Boden ein Drehmoment (`leanGround`), in der Luft eine Drehung bis `spinMax`. Ohne Verlagern beruhigt sich die Drehung (`calm`), Gas hebt die Nase langsam (`gasSpin`) – sonst käme man mit Dauergas überall durch. Sturz, sobald der Helm den Boden berührt. Der weggeschleuderte Fahrer und der Staub sind nur Zeichnung.

## Speicher

- `motocross.settings.v1`: gewählte Strecke, Töne, Vibration, Geist, Vollbild
- `motocross.best.v1`: je Strecken-Kennung `{ time, faults, flips, splits, ghost }`; `ghost` = x, y, Winkel in Hundertsteln, hintereinander, alle 0,1 s. Eine Strecke ist frei, wenn die vorige eine Zeit hat.
