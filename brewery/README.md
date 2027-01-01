# Hobbybrauerei – Aufbau

Aufbauspiel mit echten Wartezeiten: Leergut sammeln, brauen, verkaufen, ausbauen, Wettbewerbe. Einzelspieler, ohne Server; die Konkurrenz spielt der Computer. (`.md` wird nicht veröffentlicht.)

```
index.html                    Kopf, Hilfe, Menü; startet TycoonUI mit dem Thema
theme.js                      window.BreweryTheme: alles rund ums Bier (Waren, Rezept, Sorten, Zahlen, Texte, Bild)
../assets/shared/tycoon.js    window.Tycoon: Regeln ohne DOM und ohne Thema (Zeit, Qualität, Markt, Ausbau, Wettbewerb)
../assets/shared/tycoon-ui.js window.TycoonUI: Übersicht und fünf Bereiche (mit Personal sechs), Speichern, WebMCP – für jedes Thema
```

## Neues Spiel mit anderem Thema

1. App wie in `AGENTS.md` „Neue App“ anlegen, `index.html` von hier übernehmen (Meta-Angaben, Farbe, Hilfe anpassen; `tool:webmcp` bleibt gleich).
2. `theme.js` kopieren und füllen. Felder: Kopf von `tycoon.js` (Regeln) und `tycoon-ui.js` (Wörter, Icons, Bild). `scene` darf fehlen, Wörter ohne Eintrag in `text` kommen aus `TEXT` in `tycoon-ui.js`. Die Sätze der Jury (`ty.wishHigh.<param>`, `ty.wishLow.<param>`) sind Pflicht.
3. In `index.html`: eigene Texte der Seite mit `Tools.i18n`, dann `TycoonUI.start({ theme, storage: '<app>' })`.

Anzahl von Waren, Runden, Rezeptwerten, Sorten, Weiterbildungen, Stufen, Konkurrenten und Zielen ist frei. `tests/tycoon.spec.mjs` spielt Regeln und Oberfläche mit einem Flohmarkt-Thema ohne ein Wort Bier. Ein zweites Beispiel mit Personal, Förderung, Automatisierung und Standorten ist `gp-practice` (`staff`, `stream`, `hands`, `groups`, `needs`). Braucht ein Thema eine neue Regel, kommt sie als weiteres Feld in `tycoon.js`, nicht als Sonderfall für eine App.

## Regeln in Kürze

- **Zeit:** gerechnet wird beim Öffnen und jede Sekunde aus der Uhr (`sync`). Wegbleiben schadet nie. Uhr zurückgestellt: Laufendes behält seine Restzeit.
- **Qualität:** 100 minus Abweichung vom Ideal je Rezeptwert (in Toleranzen, `taste`), minus etwas Pech, plus Weiterbildung und Reife (höchstens 5). Die Verkostung nennt Abweichungen ab 0,6 Toleranzen, ab 2 „deutlich“.
- **Markt:** Preise hängen vom Tag und Spielstand ab (`hash`), Neuladen ändert nichts. Jede verkaufte Einheit drückt den Preis; Halbwertszeit 2 Stunden. Auf gesättigtem Markt gibt es auch weniger Ruf.
- **Zufall** steht im Spielstand (`rng`), Neuladen würfelt nicht neu.
- **Personal, das selbst arbeitet** (`does`): abschließen, ansetzen, einkaufen, verkaufen. Die Zeit seit dem letzten Öffnen spielt `sync` Ereignis für Ereignis nach, höchstens 48 Stunden. Es probiert neue Sorten mit Startwerten aus und nutzt danach das beste Rezept. Es verkauft zu 90 % bis zum halben Markt, bei vollem Lager alle freien Flaschen. Reservierungen bleiben erhalten. In den Neuigkeiten steht eine Zeile je Stunde.
- **Alte Spielstände:** neue Felder ergänzt `fresh`, Ziele zählen nach Position – neue nur ans Ende. Echte alte Stände liegen in `tests/fixtures/tycoon/`.
- **Ereignis des Tages** (`events`): Faktoren auf Nachfrage, Einkaufspreise und Funde. Hängt wie die Preise nur vom Tag und Spielstand ab; jedes kommt einmal, bevor sich eines wiederholt.
- **Aufträge** (`jobs`): drei am Tag, drei Tauschversuche, einer zur Zeit, ohne Frist. 30 % über dem Preis eines leeren Marktes und ohne ihn zu füllen. Die Zahl der Angebote ist begrenzt, damit man nicht so lange tauscht, bis das Lager passt. Auf der ersten Stufe reicht immer ein Sud.
- **Stammkunden** (`regulars`): Geschmack wie eine Jury (ein Wert verschoben und doppelt gewertet). Mit dem Marktrezept gefällt es ihnen zu etwa 85 von 100; für mehr braucht es einen eigenen Sud. Treue sinkt nie.
- **Duelle** (`duels`): eins am Tag, nach Qualität oder als Verkauf in 12 Stunden. Der Einsatz ist freiwillig und immer mit „Ohne“ vorgewählt – das Einzige im Spiel, das man durch Wegbleiben verlieren kann. Nach drei Siegen und mit mehr Ruf Übernahme (`takeover`); Übernommene bleiben in Wettbewerb und Rangliste.
- **Personal** hebt auf, was Auftrag und Stammkunden brauchen, und stellt ohne feste Anweisung zuerst her, was dem Auftrag fehlt. Aufgehobenes zählt nicht als volles Lager.
- **Wettbewerb:** einer am Tag, drei Tage bekannt; die Jury wünscht einen Wert um zwei Toleranzen verschoben und wertet ihn doppelt.

Gespeichert: `brewery.game.v1` (Spielstand) und `brewery.view.v1` (offener Bereich, eingestellte Rezepte). Kennungen in `theme.js` (`wheat`, `craft` …) stehen im Spielstand und dürfen nicht umbenannt werden; Unbekanntes lässt `restore` weg.

Tempo mit einem einfachen Bot nachgeprüft: Bei stündlichem Spielen ist die Garage nach gut 2 Tagen, das Brauhaus nach 5–6 Tagen erreicht, bei drei Besuchen am Tag nach etwa 5 bzw. 15 Tagen. Mit Personal bleibt das Tempo fast gleich; es spart vor allem Klicks. Ereignisse, Aufträge, Stammkunden und Duelle ändern es kaum; alle vier Übernahmen dauern nach Platz 1 noch gut eine Woche.
