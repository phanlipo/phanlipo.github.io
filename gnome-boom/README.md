# Wichtel-Wumms – Aufbau

Bomben-Labyrinth: Kisten sprengen, Extras sammeln, ausweichen. Eigene Umsetzung des Spielprinzips (Name, Figuren, Grafik, Level, Töne sind eigene). (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste, Feld als Canvas, Karte für Start/Pause/Ergebnis, Steuerkreuz und Bombenknopf, Einstellungen, Hilfe
engine.js    window.GnomeEngine: Regeln mit festem Zeitschritt, Monster, Computer-Wichtel – ohne DOM, auch in den Tests
draw.js      window.GnomeDraw: zeichnet einen Spielstand (Farben aus den Tokens --g-*), keine Regeln
app.js       Ablauf (idle → play ⇄ paused → between → play … → over), Eingabe, Töne, Bestwerte, WebMCP
```

## Regeln (engine.js)

- Feld 11 × 13 (hoch) bzw. 13 × 11 (quer) Zellen, beim Rundenstart nach der freien Fläche gewählt; Pfeiler auf ungeraden Spalten und Zeilen, außen alles fest.
- Figuren stehen immer auf einer Bahn (mindestens eine Koordinate ganzzahlig). `steer` lässt Menschen neben einer Lücke von selbst in die Bahn gleiten; `walk` führt Computer und Monster von Zellmitte zu Zellmitte.
- Bombe: 2,4 s, Feuer 0,5 s, Kettenreaktion im selben Schritt. Eine getroffene Kiste (`BURN`) bleibt fest, bis das Feuer aus ist; erst dann liegt ihr Extra offen – sonst würde es sofort mitverbrennen.
- Duell: ab 90 s fällt alle 0,4 s eine Mauer, spiralförmig nach innen; damit endet jede Runde. Nach dem Tod des vorletzten Wichtels läuft es 1 s weiter: Trifft es auch den letzten, ist die Runde unentschieden.
- Abenteuer: endlose, ausgewürfelte Level (`monstersFor`). Die Tür liegt unter einer Kiste und ist unzerstörbar, jede Zelle außer den Pfeilern lässt sich freisprengen – kein Level kann unlösbar werden.

## Computer-Wichtel (think)

`danger` rechnet je Zelle aus, wann sie brennt (mit Kettenreaktionen und fallenden Mauern), `flood` sucht nur Wege, auf denen man jede Zelle rechtzeitig wieder verlässt. In Gefahr: zur nächsten sicheren Zelle. Sonst: Bombe legen, wenn sie etwas trifft **und** es danach einen Fluchtweg gibt, oder dorthin gehen, wo es sich lohnt (Extras, Kisten, Gegner; `digMap` = Weg zum Gegner, Kisten mitgerechnet). Stärken (`LEVELS`): Tempo, Denkpause, Fehltritte, Bereitschaft zum Bombenlegen, Sicherheitsabstand, Angriffslust. Zufall wird übergeben (Tests: feste Folge).

## Oberfläche (app.js)

- Steuerkreuz: Es zählt der Pfeil, dessen Mitte dem Finger am nächsten ist – der Daumen kann gleiten, ohne abzusetzen.
- Im Querformat (Handy und Computer) liegen die Knöpfe links und rechts vom Feld.
- Gespeichert nur `gnome-boom.settings.v1` (Einstellungen, Bestwert, erreichtes Level, Bilanz je Stärke).
