# Turmverteidigung – Aufbau

Angreifer laufen in Wellen einen Weg entlang, Türme neben dem Weg halten sie auf. Eigene Umsetzung des Spielprinzips (Karten, Türme, Grafik, Töne sind eigene). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste mit Leben/Gold/Welle, Feld als Canvas, Karte für Start/Pause/Ergebnis (Karte, Schwierigkeit),
             unten Wellen-Knopf, doppeltes Tempo und Turmwahl bzw. Verbessern/Verkaufen, Einstellungen, Hilfe
engine.js    window.TowerEngine: Feld 9 × 13, Wege, Türme, Angreifer, Wellen, Schüsse, Speichern zwischen den Wellen – ohne DOM, auch in den Tests
app.js       Spielablauf (idle → play ⇄ paused → over), Tippen/Tastatur, Zeichnen, Effekte, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Feld hochkant 9 × 13. Eine Karte hat einen oder mehrere Wege als Wegpunkte (erster und letzter knapp außerhalb, Wege dürfen sich Zellen teilen – „Gabelung“: zwei Eingänge, die sich treffen). Angreifer haben ihren Weg `p` und ihre Strecke `d`; sie kommen abwechselnd auf die Wege.
- Türme: Bogen (schnell, ein Ziel), Kanone (langsam, Flächenschaden, Rüstung zählt weniger), Frost (wenig Schaden, bremst in der Fläche), Blitz (sofort, springt bis `jump` Zellen weiter, `chain` Treffer, ohne Rüstung), Feuer (kurze Reichweite, setzt in der Fläche in Brand; Brennen ohne Rüstung). Bis Stufe 3; Werte und Preise in `TOWERS`.
- Ziel ist immer der Angreifer, der in Reichweite am weitesten gekommen ist. Pfeil und Frost folgen dem Ziel, die Kanonenkugel fliegt dorthin, wo es beim Schuss stand.
- Rüstung wird von jedem Treffer abgezogen, mindestens 1 Schaden bleibt.
- Wellen aus `waveList(w)`: Krieger, ab Welle 3 in ungeraden Wellen Späher, ab 5 Kolosse, in 10 und 20 Riesen. Lebenspunkte × 1,13 je Welle × Schwierigkeit.
- Verkaufen: voller Preis, solange der Turm noch keine Welle gesehen hat (Vertippen kostet nichts), danach 70 %.
- `step()` rechnet in Scheiben von 1/30 s, damit lange Frames (und doppeltes Tempo) nichts überspringen.
- `snapshot()`/`restore()`: Stand zwischen den Wellen (Gold, Leben, Welle, Türme) – während einer Welle gibt es keinen.

## Oberfläche (app.js)

- Breiter als hoch: das Feld wird gedreht gezeichnet (Zelle x → Bildschirmzeile), die Regeln bleiben hochkant.
- Tempo 1×/2×/4× als Text auf dem Knopf; „Auto“ daneben startet die nächste Welle 5 s nach der letzten (dieselbe Einstellung wie im Menü).
- Nach dem Bauen „Rückgängig“ (`Tools.undo`): Turm weg, ganzes Gold zurück (nur solange er keine Welle gesehen hat).
- Tippen: Turm → auswählen (Reichweite, Verbessern/Verkaufen); freies Feld → gewählten Turm bauen; bei ausgewähltem Turm hebt ein Tippen daneben nur die Auswahl auf.
- Gespeichert: `tower-defense.settings.v1` (Karte, Schwierigkeit, Turmart, Töne, Vibrieren, Vollbild, automatische Welle, Tempo `speed` 1/2/4 – früher `fast: true` = 2, Bestwert = überstandene Wellen je Karte und Schwierigkeit) und `tower-defense.game.v1` (Spielstand nach jeder überstandenen Welle und jedem Bau; nach Neuladen pausiert).
- Balance grob mit einem einfachen Bot nachgeprüft: Leicht und Mittel auf beiden Karten zu schaffen, Schwer in der Schlucht nicht mit einfachen Mitteln.
