# Poolbillard – Aufbau

8-Ball-Poolbillard von oben für eine Person gegen den Computer oder zwei Personen abwechselnd an einem Gerät. Eigene Umsetzung des Spielprinzips; Tisch, Physik, Gegner und Grafik sind eigene. Aufbau wie `table-tennis/`. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Spielerleiste, Meldung, Tisch als Canvas, Karte für Start/Ergebnis, Leiste zum Stoßen, Einstellungen, Hilfe
engine.js    window.PoolEngine: Tisch, Kugelphysik, 8-Ball-Regeln, Computer-Gegner, Speichern – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play → over), Zielen, Stoß-Leiste, Züge des Computers, Zeichnen, Töne, Bilanz, WebMCP
```

## Tisch und Physik (engine.js)

- Spielfläche 100 × 200 Einheiten (bis zur Bandennase, 1 E ≈ 1,27 cm eines 9-Fuß-Tischs), y nach unten, Kugelradius 2,25. Angestoßen wird von unten: Kopflinie bei y = 150, das Dreieck steht auf dem Fußpunkt (50, 50) mit der Spitze nach unten, die Acht in der Mitte der dritten Reihe, je eine Volle und Halbe in den hinteren Ecken.
- **Taschen:** Die Banden haben an den Ecken auf 6,6 E und an den Mitteltaschen auf ±5 E Lücken. Eine Kugel ist versenkt, sobald ihr Mittelpunkt die Bandenlinie überquert (geht nur in einer Lücke). Die Enden der Banden (Taschenbacken) sind Punkte, an denen Kugeln abprallen – so kann eine Kugel im Loch „wackeln“. Gezeichnet werden Taschen und schräge Backen nur.
- Fester Schritt DT = 1/240 s. Rollwiderstand: Abbremsung 30 + 0,15 · Tempo (E/s²), unter 1,2 E/s bleibt die Kugel liegen. Höchsttempo der Weißen 340 E/s, beim Anstoß 1,8-fach.
- **Stoß Kugel–Kugel:** gleiche Massen, Stoßzahl 0,94, Impuls entlang der Mittelpunktslinie. Bei Überlappung werden beide Kugeln auf den genauen Berührzeitpunkt zurückgesetzt (quadratische Gleichung), damit der Abprallwinkel nicht vom Zeitschritt abhängt; bis zu 4 Durchgänge je Schritt für Ketten (Anstoß).
- **Bande:** Tempo in die Bande × 0,76 zurück, entlang der Bande × 0,96. Kein Effet (kein Drall), keine Sprungbälle.
- `traceAim` (Ziellinie: erste Kugel bzw. Bande, Richtung der Objektkugel entlang der Mittelpunktslinie, der Weißen entlang der Tangente), `simulate` (Stoß auf einer Kopie bis zum Stillstand) nutzen Seite, Computer und Tests.

## Regeln (endShot, vereinfachtes 8-Ball)

- Nach dem Anstoß ist der Tisch offen; die erste ohne Foul versenkte Kugel (nicht beim Anstoß) legt die Gruppen fest (Volle 1–7, Halbe 9–15).
- Weiter dran, wer ohne Foul eine eigene Kugel (offener Tisch: irgendeine außer der Acht) versenkt.
- **Fouls:** Weiße versenkt (`scratch`), keine Kugel getroffen (`nohit`), zuerst eine falsche Kugel getroffen (`wrong`: offener Tisch die Acht; sonst eine fremde; wer auf der Acht ist, muss sie zuerst treffen). Danach Ball in der Hand für den anderen, überall auf dem Tisch (beim Anstoß nur hinter der Kopflinie).
- **Acht:** nach allen eigenen Kugeln ohne Foul versenkt → Sieg (`eight`); zu früh (`eightEarly`) oder mit Foul (`eightFoul`) → verloren. Beim Anstoß versenkt → wieder auf den Fußpunkt (bzw. die nächste freie Stelle dahinter).
- Bewusst weggelassen: Tasche ansagen, Bande nach dem Treffen, Anstoß-Regel mit vier Banden.

## Computer (aiPlan)

Für jede erlaubte Kugel und jede Tasche die „Geisterkugel“ (dort muss die Weiße beim Treffen sein): Schnittwinkel unter ~78°, freie Wege Weiße → Geisterkugel und Kugel → Tasche. Kraft aus der Rollreibung rückwärts gerechnet (`speedFor`), Bewertung nach Schnittwinkel und Wegen. Mittel und Schwer spielen die besten 6 bzw. 12 Stöße vorher in der Simulation durch (nur Stöße ohne Foul, nach denen sie weiter dran sind); Schwer probiert zusätzlich drei Stärken und wertet, wie gut der nächste Stoß von der Endlage der Weißen aus wäre. Leicht nimmt einen der 4 besten ohne Prüfung und meidet dünne Schnitte. Findet sich nichts: weich direkt auf eine erlaubte Kugel, sonst Richtungen durchprobieren, bis eine ohne Foul ist (Sicherheitsstoß). Ball in der Hand: die Weiße hinter eine Geisterkugel legen (gerade oder leicht schräg). Zum Schluss Zielfehler (σ 1,3° / 0,7° / 0,2°) und Kraftfehler. Zufall wird übergeben (Tests: feste Folge).

## Oberfläche (app.js)

- Zielen: Tippen/Ziehen auf dem Tisch richtet den Queue von der Weißen zum Finger; die Dreh-Knöpfe (0,1° je Tippen, gehalten schneller) und Pfeiltasten (1°, mit Umschalt 0,1°) fein. Ball in der Hand: Finger auf/neben der Weißen verschiebt sie (`placeCue` sucht die nächste freie erlaubte Stelle).
- Stoßen: Finger auf die Leiste, seitlich ziehen (80 % der Leistenbreite = volle Kraft), loslassen. Zurück auf unter 2 % = abbrechen. Tastatur: Pfeiltasten/Bild/Pos1/Ende auf der Leiste (`role="slider"`), Eingabe oder Leertaste stößt.
- Züge des Computers als Ablauf: 0,5 s überlegen, Weiße hinlegen, Queue drehen, zurückziehen, stoßen (`cpuFrame`).
- Breiter Bildschirm: Tisch quer, angestoßen von rechts (gleiche Drehung wie `table-tennis`).
- Gespeichert: `pool-billiards.settings.v1` (Spielart, Stärke, Ziellinie, Töne, Vibrieren, Bilanz je Stärke) und `pool-billiards.game.v1` (laufendes Spiel in Ruhe: Lage der Kugeln, Gruppen, wer dran ist; nach jedem Stoß und Hinlegen; nach Spielende gelöscht).
