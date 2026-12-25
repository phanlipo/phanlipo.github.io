# Bowling & Kegeln – Aufbau

Kugel über die Bahn wischen: Bowling (zehn Frames) oder Kegeln (10 Würfe in die Vollen, 10 Abräumen), allein, gegen den Computer oder zu viert an einem Gerät. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Spieler und Spielzettel, Bahn als Canvas, Drall und Knopf, Start-/Ergebniskarte, Einstellungen, Hilfe
engine.js    window.BowlEngine: Bahn, Kugel, Pins, Computer – ohne DOM, auch in den Tests
rules.js     window.BowlRules: Wer ist dran, was zählt – ohne DOM; ein Spiel ist reines JSON
app.js       Ablauf (idle → play → over; im Spiel aim → [swing] → roll → show), Eingabe, Zeichnen, Töne, WebMCP
```

## Physik (engine.js)

- Meter und Sekunden, Schritt 1/240 s, echte Maße (Bahn 18,29 m bzw. 19,5 m bis zum vorderen Pin, Kugeln 6,4 bzw. 2,85 kg). Die Kegelbahn ist schmaler als eine echte, damit sie aufs Handy passt.
- Gerechnet wird **von oben** (2D). Ein Pin ist eine Strecke vom Fuß zum Kopf, so lang, wie seine Neigung sie macht: stehend ein Punkt, liegend 38–40 cm. So reißen fallende Pins ihre Nachbarn um, obwohl sie weiter auseinander stehen, als sie dick sind. Die Neigung ist ein umgekehrtes Pendel: Unter etwa 10° kippt der Pin zurück und bleibt stehen.
- Drall lenkt erst auf den letzten 40 % der Bahn richtig (vorn liegt Öl). Seitenwände neben den Pins werfen Pins zurück.
- Kein Zufall in der Physik. Die Seite verschiebt das Ziel jedes Wurfs zufällig um etwa 1,5 cm (`scatter`), damit sich kein perfekter Wurf wiederholen lässt.
- **Einstellen:** `FLOOR`, die Stoßzahlen (1,65 Kugel–Pin, 1,55 Pin–Pin) und die Wand (0,7) sind so gewählt, dass ein Treffer 4–10 cm neben der Mitte im Mittel gut 9 Pins und etwa jedes zweite Mal einen Strike bringt, mitten drauf rund 8,5; Kegeln knapp 7 von 9.
- **Computer** (`plan`): probiert 33 Richtungen durch, nimmt eine der besten und verfehlt sie zufällig (26/13/5 cm).

## Regeln (rules.js)

Kegeln: fünf Würfe am Stück je Spieler, beim Abräumen behält jeder sein eigenes Bild (`left`). Beim Bowling zeigt der Zettel erst Summen, wenn alle zählenden Würfe da sind; die Punktzahl beim Namen zählt offene Strikes und Spares mit dem, was schon gefallen ist. Umgeworfene Pins werden weggeräumt, verschobene stehen beim nächsten Wurf wieder auf ihrem Platz.

## Bedienung (app.js)

- Seitlich ziehen verschiebt die Kugel, nach oben wischen wirft. Die Richtung gilt **auf dem Bildschirm**: Die Linie geht von der Kugel in Wischrichtung bis zur Reihe des vorderen Pins (`swipeTarget`).
- Der Knopf ist der Weg ohne Wischgeste (Barrierefreiheit, Tastatur): Linie schwenkt, zweites Drücken wirft.
- Der lange Weg zu den Pins ist auf 30 % verkürzt gezeichnet (`SHRINK`), sonst wären die Pins auf dem Handy winzig; die Kamera fährt der Kugel nach (bei „weniger Bewegung“ ein Schnitt).

Gespeichert: `bowling.settings.v1` (Auswahl, Namen, Bande, Töne, Vibrieren, Bestwerte) und `bowling.game.v1` (laufendes Spiel, nach jedem Wurf). Spiele mit Bande zählen nicht als Bestwert.
