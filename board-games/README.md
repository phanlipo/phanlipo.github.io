# Brettspiele – Aufbau

Zehn Spiele mit vollständiger Information (keine geheimen Karten): Ludo, Domino (offene Hände), Fünf Würfel, Schiebe-Labyrinth, Backgammon, Mauerlauf, Paare finden, Dame, Mühle und Go. Gespielt wird zu mehreren an **einem** Gerät (Tablet, Computer, weitergereichtes Handy), gegen den Computer oder mit mehreren Handys über WebRTC. (`.md` wird nicht veröffentlicht.)

Die Spiele sind eigene Umsetzungen bekannter Spielprinzipien – Namen, Aussehen und Symbole sind eigene (keine geschützten Spielnamen wie „Kniffel“, „Das verrückte Labyrinth“, „Quoridor“, „Memory“).

```
index.html     Oberfläche und Ablauf: Spiel- und Spielerwahl (Lobby = Runde des Gastgebers), Einladen/Beitreten, Spielfläche, gespeichertes Spiel, WebMCP
core.js        window.BoardGames: Farben der Plätze, Würfelaugen (PIPS), Zufall mit Startwert, Zugprüfung, Register der Spiele
ludo.js        Regeln, Computer und Brett von Ludo
domino.js      … Domino (Doppel-Sechs, Ziehen aus dem Vorrat, offene Hände)
five-dice.js   … Fünf Würfel (13 Felder, Bonus ab 63)
maze.js        … Schiebe-Labyrinth (7 × 7, lose Karte, offene Schatzlisten)
backgammon.js  … Backgammon (ohne Verdopplungswürfel; Gammon/Backgammon zählen 2/3)
walls.js       … Mauerlauf (9 × 9, Mauern, nie jemanden einsperren)
pairs.js       … Paare finden (Computer merkt sich je nach Stärke die letzten aufgedeckten Karten)
checkers.js    … Dame (deutsche Regeln: Schlagzwang, Steine schlagen rückwärts, fliegende Damen; Computer: Alpha-Beta-Suche, Schlagfolgen bis zum Ende)
mill.js        … Mühle (Springen mit 3 Steinen als Option; Computer: Alpha-Beta-Suche)
go.js          … Go (9 × 9, 13 × 13, 19 × 19; einfaches Ko, Gebietswertung mit Komi 7,5; Computer bewertet jeden Punkt: Schlagen, Retten, Atari, Form)
../assets/shared/p2p.js, p2p-connect.js   Verbindung ohne Server (QR-Codes, WebRTC, Scanner), P2PConnect.room
```

## Ablauf

- **Plätze:** Jeder Platz hat eine Farbe (`BoardGames.COLORS[i]`, Name = Farbe, wenn keiner vergeben ist) und eine Art: `local` (Mensch an diesem Gerät), `bot` (Computer) oder `peer` (verbundenes Handy). Mehrere `local`-Plätze = gemeinsam an einem Gerät: Die Seite bedient immer den Platz, der gerade dran ist.
- **Der Gastgeber rechnet.** Der Zustand (`state`) liegt nur auf dem Gerät, das das Spiel startet. Jeder Zug – von dieser Seite, vom Computer, von einem Handy – geht durch `act(seat, move)` und wird mit `BoardGames.legal()` geprüft. Unerlaubte oder veraltete Züge werden verworfen (das Handy bekommt den Stand neu).
- **Alle sehen alles.** Nach jeder Änderung bekommt jedes Handy `viewFor(seat)`: den ganzen Zustand `st` plus `players`, `you`, `turn`, `moves` (eigene erlaubte Züge), `over`, `ver`, `round`, `tally`. Die Seite rendert nur diese Sicht – beim Gastgeber `viewFor(null)` (der lokale Platz, der dran ist).
- **Computer und Automatik:** `schedule()` lässt nach der eingestellten Pause den Computer ziehen (`game.bot(state, seat, level)`, Stärke `easy`/`medium`/`hard`). `game.auto(state)` liefert Schritte, die der Gastgeber nach kurzer Zeit selbst ausführt (Paare: Karten zurückdrehen). Bricht ein Handy ab, übernimmt der Computer seinen Platz.
- **Gespeichertes Spiel:** Ohne verbundene Handys wird das laufende Spiel nach jedem Zug in `board-games.game.v1` gespeichert („Weiterspielen“ in der Lobby); ein beendetes Spiel wird gelöscht. Einstellungen und Plätze: `board-games.settings.v1`.
- **Wer beginnt:** `setup(n, seed, opts, first)` – bei „Nochmal“ rückt `first` einen Platz weiter (Domino: höchster Pasch, Backgammon: Eröffnungswurf).

### Nachrichten (JSON über den Datenkanal)

| Von → an | Nachricht |
|---|---|
| Gast → Gastgeber | `{t:'hello', app:'board-games', v:1, name}` · `{t:'move', m, ver}` · `{t:'bye'}` |
| Gastgeber → Gast | `{t:'room', game, players, you}` · `{t:'state', v}` · `{t:'bye'}` |

## Ein Spiel hinzufügen

1. Neue Datei `<spiel>.js` nach dem Muster der vorhandenen, am Ende `BoardGames.register(game)`.
2. In `index.html` per `<script src="<spiel>.js">` einbinden, die id in `ORDER` und das Kürzel in `KEY` eintragen (Texte `<kürzel>.title`, `<kürzel>.desc`), CSS für das Brett ergänzen, Regeln in die Hilfe (Deutsch und Englisch).
3. Tests in `tests/board-games.spec.mjs`: Regeln an selbst gebauten Ständen und das Spiel in der Simulation „computer games of every game …“ mit einer Invariante.

### Vertrag eines Spiels

Regeln ohne DOM (alles außer `ui`), der Zustand ist reines JSON und hat mindestens `n`, `rs` (Zufall) und `moves` (Zähler). Zufall nur über `BoardGames.next/int/die/shuffle(state, …)`; der Computer wählt zufällig nur mit `BoardGames.pick(state, liste)` (ändert den Zufall des Spiels nicht).

| Feld | Aufgabe |
|---|---|
| `id`, `icon`, `players: {min, max}` | Name, Tabler-Icon der Kachel, erlaubte Spielerzahl |
| `strings: {de, en}` | eigene Texte (Präfix z. B. `ld.`), werden mit den Seitentexten an `Tools.i18n` gegeben |
| `options` | optional: `[{ id, label, values, def, text(v, x) }]` – Auswahl in der Lobby, geht als `opts` an `setup` |
| `setup(n, seed, opts, first)` | neuer Zustand |
| `turn(state)` | Platz, der dran ist (`-1` = Spiel vorbei); immer nur einer |
| `moves(state, seat)` | erlaubte Züge dieses Platzes, leer = nicht dran |
| `allowed(state, seat, move)` | optional: prüft auch Züge, die `moves` nicht aufzählt (Fünf Würfel: Würfeln mit `hold`-Maske) |
| `apply(state, seat, move)` | Zug ausführen (nur mit erlaubten Zügen); setzt `state.last` für die Anzeige |
| `result(state)` | `null` oder `{ winners: [Plätze], scores?: [je Platz] }` – mit `scores` zählt die Seite einen Stand über mehrere Spiele |
| `auto(state)` | optional: Zug, den der Gastgeber nach kurzer Pause selbst macht |
| `bot(state, seat, level)` | Zug des Computers |
| `describe(move, state)`, `summary(state)` | englischer Text eines Zugs bzw. englische Beschreibung des Bretts (mit `rules`) für KI-Agenten |
| `ui.board(view, x)` | DOM des Bretts; antippbar ist nur, was in `view.moves` steht |
| `ui.buttons(view, x)` | Knöpfe unter dem Brett: `{ m, label, n?, icon?, primary?, after? }` oder `{ local(), label }` (nur Seitenzustand, z. B. Mauer drehen) |
| `ui.hint`, `ui.info`, `ui.last`, `ui.seat`, `ui.over` | Hinweis für den Platz am Zug, Zusatzzeile, letzter Zug, Angabe am Spieler, Zusatz zum Ergebnis |

`x` (von `index.html`): `t`, `el(tag, cls, text)`, `icon(name)` (HTML eines Sprite-Icons), `die(n, tag)` (Würfel), `name(seat)`, `you`, `move(m)`, `redraw()` (nach Auswahl auf der Seite), `confirm(text)`.

Icon-Namen (Schätze, Bilder) stehen wörtlich als `{ icon: 'name' }` in den Dateien, damit `build-icons.mjs --sprite` sie findet.

## Mögliche Erweiterungen

- Ludo: wahlweise ohne Pflicht zum Herauskommen/Freimachen, bis alle im Ziel sind (Plätze 2–4).
- Fünf Würfel: Joker-Regel für weitere Fünferpasche (+50).
- Backgammon: Verdopplungswürfel, Matches auf Punkte.
- Mauerlauf: Mauern diagonal anzeigen, wo sie gesetzt würden (Vorschau beim Darüberfahren).
- Rückgängig für Spiele ohne Zufall (Mauerlauf, Labyrinth-Laufen) an einem Gerät.
- Wiederverbinden eines Handys nach Abbruch (heute übernimmt der Computer).
- Dame/Mühle/Go: Zug zurücknehmen, Aufgeben; Go: tote Steine beim Zählen antippen (heute müssen sie vorher geschlagen werden), stärkerer Computer (Monte-Carlo im Worker).
- Dame: Varianten (internationale Dame 10 × 10, englische Regeln ohne Rückwärtsschlagen).
