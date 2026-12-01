# Einheitenrechner (`unit-converter`)

Einheiten umrechnen, nach Größen geordnet – erst die SI-Einheiten (mit Präfixen), dann bekannte andere Einheiten
(angloamerikanisch, älter, CGS). Aufbau nach dem Werkzeugkasten-Standard (`UI-KONZEPT.md` 4b).

## Aufbau

- `units.js` – Daten und Umrechnung ohne DOM (`window.Units`): 34 Größen in 5 Gruppen, je Größe eine Bezugseinheit
  (die SI-Einheit, wo es eine gibt). Lineare Einheiten: `ref = (Wert + o) · f` (Offset `o` nur bei Temperaturen),
  umgekehrte Einheiten: `ref = inv / Wert` (Verbrauch: km/l, mpg ↔ l/100 km). `si: true` kennzeichnet SI-Einheiten
  und SI-Einheiten mit Präfix (plus Einheiten, die mit dem SI benutzt werden: t, l, min, h, ha …).
- `index.html` – Übersicht (Kacheln je Gruppe, Suche nach Größe, Einheitenname oder Zeichen), Tab-Leiste nur mit den
  Größen der offenen Gruppe (`data-group`, `assets/shared/toolbox.js`), je Größe eine Karte: Wert, Von, Nach,
  Ergebnis, Umrechnungsfaktor und Tabelle aller Einheiten. Dazu die Karte „SI-Präfixe“ (Quetta bis Quekto).
  Dazu die Karte „Zahlensysteme“ (Gruppe Alltag, nur in `index.html`, keine Einheiten): ganze Zahlen zur Basis 2–36
  als `BigInt`, höchstens 400 Zeichen, Ergebnis in Großbuchstaben, zum Lesen gegliedert (2 und 16 in Vierer-, 8 in
  Dreiergruppen, 10 mit Tausendertrennzeichen), Kopieren ungegliedert. Overview, Tabs und Karten werden aus den Daten erzeugt.
- `sizes.js` – Kleider- und Schuhgrößen ohne DOM (`window.Sizes`): je Art (Damen, Herren, Hemden, Kinder, Schuhe) eine
  Tabelle, eine Zeile je Größe, eine Spalte je Größensystem. Das erste System ist der Schlüssel (so wird die Größe
  gespeichert). Schuhgrößen werden aus der Leistenlänge berechnet (EU = 1,5 · Leisten cm, UK = 3 · Leisten Zoll − 25,
  US Herren = UK + 1, US Damen = UK + 2,5, Fußlänge ≈ Leisten − 1,5 cm). Karte „Kleidergrößen“ (Gruppe Alltag): Art als
  `.chips`, die Größenliste in der Schreibweise des „Von“-Systems (doppelte Buchstaben bekommen die Schlüsselgröße dazu).
- Gespeichert (`unit-converter.state.v1`): offene Größe, je Größe Wert und Einheiten, Präfix- (`p`), Zahlensystem- (`n`) und Kleidergrößen-Karte (`k`: offene Art, je Art Größe und Systeme), die Sprache, in der die Zahlen
  geschrieben sind (damit „1,000“ nach einem Sprachwechsel tausend bleibt).

## Entscheidungen

- Faktoren sind die festgelegten Werte (Zoll, Pfund, Gallone, psi, PS, kcal thermochemisch, BTU (IT) …); Näherungen
  (Hefnerkerze) tragen `approx` und erscheinen mit „≈“.
- Anzeige mit 10 gültigen Stellen (gegen Rundungsreste wie 211,99999999999994), ab 10¹⁵ und unter 10⁻⁶ als
  Zehnerpotenz. Kopieren ohne Tausendertrennzeichen, mit E-Schreibweise für sehr große/kleine Zahlen.
- Zahlensysteme ohne Kommastellen und ohne Zweierkomplement (negative Zahlen mit Minus) – feste Bitbreiten wären
  eine eigene Einstellung; bei Bedarf als Erweiterung.
- Kein Umrechnen zwischen Größen (z. B. l/100 km ↔ kWh/100 km).
- Kleider- und Schuhgrößen sind Tabellen mit üblichen Richtwerten, keine Faktoren – Marken weichen ab (Hinweis in der Karte
  und in der Hilfe). Buchstabengrößen bei Damen und Herren je Zeile eindeutig nach verbreiteten deutschen Tabellen (Damen 38 = M, Herren 50 = L).

## Offene Erweiterungen

- Weitere Alltagsgrößen: Datenrate (Mbit/s ↔ MB/s), Kochen (Gramm ↔ Tassen je Zutat), Kinderschuhe, Jeansgrößen (W/L), US-Kindergrößen (2T …).
- Zahlensysteme: Zweierkomplement mit fester Bitbreite (8/16/32/64), Kommastellen.
