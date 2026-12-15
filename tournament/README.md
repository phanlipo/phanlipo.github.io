# Turnier (`tournament/`)

Kleine Turniere (Kicker, Tischtennis, Darts …): Mitspieler eintragen, Teams auslosen, Spielplan erzeugen, Ergebnisse eintragen, Tabelle.

## Aufbau

- `tournament.js` – Regeln ohne DOM (`window.Tournament`): Teams auslosen (`makeTeams`, Zufall mit festem Seed; `balanceTeams` nach Stärke), Spielpläne, Ergebnisse, Tabelle, Sieger.
- `index.html` – Oberfläche: Einrichtung (Mitspieler → Teams → Modus) oder laufendes Turnier (nächstes Spiel, Spielplan, Tabelle); Teams als Menü-Unterseite.

## Ausgleich nach Stärke

Nur beim zufälligen Auslosen mit Teams ab 2 Personen. Jede Person hat eine Stärke 1–5 (`s`), mit „Stärke je Position“ stattdessen je eine für Abwehr (`d`) und Sturm (`a`); fehlende Werte zählen als 3.

- `teamStrength`: Durchschnitt des Teams. Mit Positionen spielen `ceil(n/2)` Personen in der Abwehr, der Rest im Sturm; in die Abwehr kommen die, bei denen `d − a` am größten ist (das ist die beste Aufteilung).
- `balanceTeams`: mehrere zufällige Starts aus dem Seed (8, bei mehr als 24 Personen 3), jeweils so lange den besten Tausch zweier Personen zwischen zwei Teams, bis keiner die Teams näher zusammenbringt. Maß: Summe der quadrierten Abstände der Team-Durchschnitte vom Mittel, mit Positionen zusätzlich je halb gewichtet für Abwehr- und Sturm-Durchschnitt. Gleiche Seeds geben gleiche Teams; ein neuer Seed andere, ebenso ausgeglichene.
- Ergebnis je Team: `members` (Abwehr zuerst), `pos` (`'d'`/`'a'`, nur mit Positionen), `strength` (Durchschnitt, eine Nachkommastelle). Beides wird ins Turnier übernommen, damit die Teams-Seite es zeigt, auch wenn später Stärken geändert werden.

## Spielpläne

Der Spielplan hängt nur von Modus und Teamzahl ab und wird nicht gespeichert, sondern bei Bedarf berechnet (`schedule(mode, n)`); gespeichert sind nur Teams und Ergebnisse je Spielnummer.

- **Jeder gegen jeden** (`rr`) / **Hin- und Rückspiel** (`rr2`): Kreismethode – ein Team bleibt, die anderen rotieren; bei ungerader Zahl hat je Runde ein Team spielfrei. Die Rückrunde wiederholt die Hinrunde mit getauschten Seiten.
- **K.-o.** (`ko`): Turnierbaum mit der nächsten Zweierpotenz; Freilose nur in Runde 1, nach Setzliste (1 gegen letzte), daher nie zwei Freilose gegeneinander. Spiele ab Runde 2 verweisen per `fromA`/`fromB` auf die Spiele, deren Sieger sie bestreiten. Ändert sich ein Sieger, werden die Ergebnisse der davon abhängigen Spiele gelöscht.

Die Reihenfolge der Teams (= Setzliste im K.-o.) ist die ausgeloste Reihenfolge.

## Speicher

- `tournament.setup.v1`: `{ players: [Name], size: 1–4, random, seed, mode, balance, positions, ratings: { Name: { s, d, a } } }` – die letzten drei sind neu und fehlen in älteren Daten (dann aus).
- `tournament.current.v1`: `{ v: 1, mode, teams: [{ members: [Name], pos?, strength? }], results: { "<Spielnummer>": [ToreA, ToreB] }, seed, created, view }` – ungültige Daten werden verworfen (`valid`).
