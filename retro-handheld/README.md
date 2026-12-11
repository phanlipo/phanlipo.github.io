# Retro-Handheld – Aufbau

Eine Spielkonsole im Stil der Handhelds der Neunziger: monochromer Bildschirm (160 × 144 Pixel, vier Stufen einer Farbe), Steuerkreuz, A, B, Select, Start. Die vier Spiele sind eigene Umsetzungen bekannter Genres (Grafik, Töne, Namen eigen); keine Markennamen, keine Nachbauten bestimmter Spiele. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Gehäuse mit Bildschirm (Canvas), Steuerkreuz, A/B, Select/Start; Einstellungen, Hilfe
screen.js    window.RetroScreen: Puffer 160 × 144 mit Stufen 0–3, Rechtecke, Sprites ('0'–'3', '.' durchsichtig), eigene 5 × 7-Schrift (A–Z, ÄÖÜ, Ziffern, ←↑→↓) – ohne DOM
games.js     window.RetroGames: runner, bricks, meteors, cave – create(rng), tick(state, input) → Ereignisse, draw(state, screen, info) – ohne DOM, auch in den Tests
app.js       Ablauf (boot → menu → play ⇄ paused → over), Tasten/Steuerkreuz/Tastatur, feste Schritte von 1/60 s, Puffer → Canvas in der Palette, Töne, Bestwerte, WebMCP
```

## Ablauf und Eingabe (app.js)

- Ein Tick = 1/60 s; die Schleife holt verpasste Ticks nach (höchstens 6 je Bild). `input.held` = gedrückt, `input.pressed` = seit dem letzten Tick heruntergedrückt.
- Steuerkreuz: ein Element mit Pointer-Capture; die Richtung folgt dem Daumen (Hauptrichtung vom Mittelpunkt aus, tote Zone 10 px), so kann man ohne Absetzen von ← nach → rutschen. Die vier Knöpfe bleiben für Tastatur und Screenreader (Klick ohne Zeiger = kurzes Antippen).
- A/B/Start/Select reagieren beim Aufsetzen (pointerdown). Vollbild erst beim Loslassen (Browser-Regel: pointerdown mit Touch ist keine Nutzeraktivierung).
- Nach „Spiel vorbei“ zählen Tasten erst nach 0,5 s, damit ein Tipp fürs Spiel nicht sofort neu startet.
- Bildschirm: ganzzahlige Vergrößerung, wenn dabei höchstens 15 % Platz verloren gehen (375 px Handy: genau 2×), sonst passend. Pixelraster als Overlay ab 2×.

## Spiele (games.js)

- **runner:** Sprung v = 3,6 px/Tick; Schwerkraft 0,32, beim Halten von A im Aufstieg 0,14 (höher), mit ↓ 0,6. Ducken senkt die Trefferbox von 11 auf 6 px. Tempo 1,6 + Strecke/2500 bis 4. Abstand der Hindernisse ≥ 70 + 36·Tempo. Fledermäuse ab Strecke 1500. Punkte = Strecke/5.
- **bricks:** Ball 3 px, in Teilschritten ≤ 1 px bewegt (erst x, dann y, jeweils Steinprüfung); Abprall am Schläger mit bis zu 60° je nach Trefferpunkt. Mauern aus `LAYOUTS`, ab der 5. Mauer ein Treffer mehr je Stein. 3 Bälle.
- **meteors:** Schuss alle 10 Ticks, höchstens 3 gleichzeitig; große Meteore (3 Treffer) zerfallen in zwei kleine. Meteor auf der Stadt oder am Schiff = ein Leben weniger, danach 90 Ticks unverwundbar (Schiff blinkt). 3 Leben.
- **cave:** wartet auf A; Halten +0,18 nach oben, sonst 0,14 nach unten (höchstens 2,4). Spalten mit Zufallsweg der Mitte, Lücke 96 → 42 px, Felsen ab und zu. Punkte = Strecke/4.

Gespeichert nur `retro-handheld.settings.v1` (Palette, Raster, Töne, Vibration, Vollbild, gewähltes Spiel, Bestwert je Spiel).
