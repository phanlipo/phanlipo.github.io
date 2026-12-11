# Glibber-Volleyball – Aufbau

Zwei Wackelpudding-Kleckse spielen Volleyball, gegen den Computer oder zu zweit an einem Gerät. Eigene Umsetzung des Spielprinzips (Name, Figuren, Grafik, Physik, Töne sind eigene). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste, Feld als Canvas, Karte für Start/Pause/Ergebnis, Knöpfe für die Daumen, Einstellungen, Hilfe
engine.js    window.VolleyEngine: Physik mit festem Zeitschritt, Punkte, Aufschlag, Computer-Gegner – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Knöpfe (Multitouch, gehalten), Tastatur, Zeichnen, Töne, Bilanz, WebMCP
```

## Physik (engine.js)

- Feld 400 Einheiten breit, y nach oben (Boden y = 0), Netz bei x = 200: ein Pfosten (Radius 3) bis Höhe 80 mit runder Spitze. Keine Decke.
- Klecks = Kreis mit Radius 24, Mitte 24 über den Füßen; läuft 160 E/s, springt mit 340 E/s (Schwerkraft 1100 → etwa 52 hoch), bleibt auf seiner Seite.
- Ball: Radius 9, Schwerkraft 360. Trifft er einen Klecks, fliegt er mit 290 E/s von dessen Mitte weg (plus 30 % der Laufgeschwindigkeit) – wo er trifft, bestimmt die Richtung. Wände 0,9, Netz 0,7.
- Tempo: jeder Treffer im Ballwechsel erhöht es um 0,06 (bis 2). Geschwindigkeiten × Tempo, Schwerkraft × Tempo² – dieselben Bahnen, nur schneller, bis jemand nicht mehr hinkommt. Ohne das gäbe es zwischen guten Spielern kein Ende.
- Punkte: Ball am Boden → Punkt für die andere Seite; vierte Berührung einer Seite in Folge → Punkt für die andere. Danach 1,2 s Pause, Aufschlag durch die Seite, die gepunktet hat: Der Ball schwebt in Höhe 100 über ihrer Hälfte, bis ein Klecks ihn berührt (im Stehen nicht erreichbar, nur im Sprung).
- Fester Schritt DT = 1/120 s; die Seite holt verpasste Schritte nach (höchstens 0,1 s je Bild).

## Computer (aiInput)

Sagt voraus, wo der Ball auf Kopfhöhe herunterkommt (`predict`, mit Wand- und Netzabprall), stellt sich etwas dahinter (vom Netz aus gesehen) und springt, wenn der Ball nah über ihm fällt. Wie weit dahinter, wählt er einmal je ankommendem Ball (`chooseOffset`): Schwer rechnet für mehrere Abstände aus, wo der Ball landen würde (`landingOf`), und zielt möglichst weit weg vom Gegner; Mittel mit mehr Streuung; Leicht nimmt einen zufälligen Abstand, der auch ins Netz gehen kann. Stärken unterscheiden sich außerdem in Laufgeschwindigkeit, Reaktionszeit und Ungenauigkeit. Zufall wird übergeben (Tests: feste Folge).

## Oberfläche (app.js)

- Gegen den Computer: links Laufen (zwei Knöpfe), rechts Springen – zwei Daumen gleichzeitig (Pointer Events mit Pointer Capture je Knopf). Zu zweit: jeder drei Knöpfe auf seiner Seite.
- Tastatur: gegen den Computer steuern Pfeiltasten und A/D/W beide den linken Klecks; zu zweit links A/D/W, rechts die Pfeiltasten.
- Auf hohen Bildschirmen zeigt das Feld mehr Himmel (höchstens 420 Einheiten); ein Ball über dem sichtbaren Himmel bekommt oben eine Markierung.
- Gespeichert nur `jelly-volleyball.settings.v1` (Spielart, Stärke, Punkte bis zum Sieg, Töne, Vollbild, Vibrieren, Bilanz je Stärke) – nicht das laufende Spiel.
