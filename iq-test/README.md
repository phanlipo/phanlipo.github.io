# IQ-Test

Standardtest, Test in Mensa-Art und Kindermodus (4–6, 7–10 Jahre) mit erzeugten Aufgaben.

- `words.js`: Wort-Analogien (Deutsch/Englisch, fünf Stufen). Neue nur am Ende anfügen.
- `engine.js`: ohne DOM. `IQ.create(mode, seed)` erzeugt immer denselben Test, gespeichert werden nur Startzahl und Antworten. Ändert sich ein Generator oder eine Testliste, `VERSION` erhöhen – laufende Tests der alten Version verwirft die Seite; der Verlauf enthält fertige Werte und bleibt.
- `figures.js`: Zeichnungen (SVG) zu den Zellen der Aufgaben.
- `app.js`: Seite, Verlauf, Vorlesen, WebMCP.

## Entscheidungen

- **Schätzung statt Messung:** Es gibt keine Eichstichprobe (kein Server, kein Tracking). Jede Aufgabe hat eine *angenommene* Schwierigkeit auf der IQ-Skala; daraus und aus den Antworten rechnet `estimate` mit einem Rasch-Modell mit Ratewahrscheinlichkeit den Erwartungswert und einen 90-%-Bereich. Das sagen Startkarte, Ergebnis und Hilfe – nicht weglassen.
- **Weniger als die Hälfte beantwortet:** kein IQ-Wert.
- **Mensa:** nur die Aufnahmegrenze (obere 2 %, IQ 130 bei Streuung 15), keine Mensa-Aufgaben, kein Logo, kein Eindruck einer Verbindung zum Verein.
- **Kinder ohne IQ-Wert:** Dafür bräuchte es Altersnormen, und eine falsche Zahl schadet.
- **Merkaufgaben** fehlen, weil sie sich ohne Aufsicht leicht umgehen lassen (Bildschirmfoto).
