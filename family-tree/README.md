# Stammbaum (family-tree)

Zeigt GEDCOM-Dateien (`.ged`) aus Ahnenforschungs-Programmen an – nur lesen, ohne Upload.

## Dateien

- `gedcom.mjs` – ohne DOM, in den Tests direkt importiert:
  - **Text:** `decode()` erkennt BOM (UTF-8, UTF-16 LE/BE, auch UTF-16 ohne BOM), dann `1 CHAR` im Kopf: ANSEL (`decodeAnsel`, Akzente stehen *vor* dem Buchstaben, danach NFC), sonst UTF-8 streng und bei Fehlern Windows-1252.
  - **Zeilen:** `parseLines()` baut aus `Stufe [@xref@] TAG [Wert]` einen Baum; `CONT` (neue Zeile) und `CONC` (ohne Trenner) werden in den Wert der Elternzeile gezogen. Zeilen ohne Stufe (Programme, die Umbrüche nicht als `CONT` schreiben) hängen am vorigen Wert.
  - **Modell:** `parse()` liefert `people` und `families` (Maps nach xref) und `order` (Reihenfolge der Datei). Verweise werden in beide Richtungen ergänzt (manche Programme schreiben nur `FAM → CHIL/HUSB/WIFE` oder nur `INDI → FAMC/FAMS`), kaputte Verweise fallen weg. Geteilte Notizen (`NOTE`/`SNOTE`), Quellen (`SOUR` → Titel) und Medien (`OBJE`) werden aufgelöst.
  - **Daten:** `parseDate()`/`formatDate()` für `ABT/CAL/EST/BEF/AFT/BET…AND/FROM…TO/INT`, Datumstext in Klammern, `B.C.`, Kalender-Kennung (`@#DJULIAN@`) wird übergangen. `yearOf`, `dateKey`, `lifeSpan` für Listen und Sortierung.
  - **Verwandtschaft:** `bloodRelation()` sucht den nächsten gemeinsamen Vorfahren (Generationen hinauf/hinab), `bloodLabel()` benennt das auf Deutsch und Englisch (Ur-…, Cousin n. Grades / *n-th cousin k times removed*, halb bei Geschwistern). `relationship()` versucht danach Partner, Stieffamilie und Schwiegerfamilie.
- `app.mjs` – Oberfläche: Ansichten Familie / Vorfahren (CSS-Grid: Spalte = Generation, jede Person überspannt die Zeilen ihrer Vorfahren, Linien per Pseudo-Elementen) / Nachkommen (verschachtelte Listen) / Alle (Suche), Personenkarte, Überblick, WebMCP.
- `demo/beispiel.ged` – erfundene Beispielfamilie (24 Personen, 5 Generationen) mit allem, was die Tests brauchen: Halbbruder, Scheidung, Ehenamen, ungefähre Daten, `CONT`/`CONC`, geteilte Notiz, Quelle mit Seite.

## Gespeichert

- `family-tree.settings.v1` (localStorage): `{ keep, view, gens }`.
- `Tools.keep` (Cache `file:family-tree`): `file` (die geöffnete Datei) und `state` (`{ focus, home, example }`); beim Beispiel nur `state`. Eine beschädigte behaltene Datei wird beim Start verworfen.

## Datenschutz

Fotos in GEDCOM-Dateien sind meist Adressen beim Anbieter (z. B. MyHeritage). Die App lädt sie nie, sondern zeigt Links (`rel="noopener noreferrer"`), die erst ein Tipp im Browser öffnet. Die Fehlersuche protokolliert nur Zahlen (Personen, Familien, Zeichensatz, Version), keine Namen.
