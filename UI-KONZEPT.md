# UI-Konzept: einheitliche Bedienelemente, Werkzeuglisten und Icons

**Status:** abgestimmt und umgesetzt (November 2026), die Entscheidungen stehen in Abschnitt 8. Die Regeln in Kurzform stehen in `AGENTS.md` unter „Bedienelemente & Icons“; die allgemeinen Prüfungen in `tests/ui.spec.mjs`.
**Grundlage:** Screenshots aller 57 Apps und der Vorlage (375 px, hell, Deutsch; jeweils die Startansicht und das geöffnete Menü) sowie eine Auswertung des Codes (Knöpfe, Icons, eigenes CSS je App).

Ziel: Wer eine App kennt, findet sich in jeder anderen sofort zurecht. Gleiche Handlungen sehen überall gleich aus, und Icons machen Knöpfe auf dem Handy schneller erkennbar.

---

## 1. Bestandsaufnahme

### Was schon einheitlich ist

- **Kopfleiste:** App-Icon, Titel, ☰ und 0–3 Schnellaktionen (`.head-btn`, 44 px). Die Icons sind durchweg **Tabler Outline** und meist gleich zugeordnet: `download` für Speichern (4 Apps), `arrow-back-up` für Rückgängig (5), `trash` (5), `copy` (2), `logout` für „Spiel verlassen“ (3), `pencil` für Bearbeiten (4), `x` für Schließen (3).
- Karten, Menü-Sheet, Fußzeile, Sprachumschalter, `.btn` / `.btn.primary`, Farb-Tokens, Dark Mode.
- Der Startbildschirm der Mehrspieler-Spiele (`card-games`, `quartet`, `sea-battle`) folgt schon einem gemeinsamen Muster.

### Befunde

| # | Befund | Beispiele |
|---|---|---|
| 1 | **Icons stehen fast nur in der Kopfleiste.** Von 1 207 Knöpfen im HTML haben 81 ein SVG-Icon (7 %), 51 ein Emoji (4 %), **1 075 nur Text (89 %)**. Hauptaktionen wie „PDF wählen“, „Transkribieren“, „Hinzufügen“ oder „Erinnerung speichern“ haben kein Icon. | fast alle |
| 2 | **Drei Icon-Quellen nebeneinander:** Tabler-SVG (in rund 30 Apps von Hand ins HTML kopiert, z. B. `download` viermal), **Emoji als Funktionssymbol** (🔴 Aufnehmen, ▶️ Start, ➕ Neue Schatzsuche, 📂 Öffnen, 🖥️ Computer, 📱 Zu zweit, 🎤 Aufnehmen, 🔁 Nochmal, 📳 Schwingen erkennen, 🍾 Drehen …) und **Textzeichen** (▶ ✕ ↔ ⇥ ▾). Emoji sehen auf Android, iPhone und Windows verschieden aus, lassen sich nicht einfärben (Akzent, Dark Mode, deaktiviert) und sitzen unterschiedlich hoch. | `loop-station`, `treasure-hunt`, `rock-paper-scissors`, `tic-tac-toe`, `talking-animal`, `camera-effects`, `move-play`, `reaction-game`, `whip`, `spin-the-bottle` |
| 3 | **Auswahlleisten baut jede App selbst:** `.seg` ist in 24 Apps einzeln definiert, in mindestens 8 verschiedenen CSS-Varianten (eckig/rund, 1 px/2 px Rand, Grid/Flex). Dazu kommen `.tabs`, `.chips`, `.choice(s)`, `.opts`, `.options`. Sichtbar wird das als dunkle eckige Leiste (`api-check`), Pillen mit Emoji (`dice-coin`), Pillen-Tabs (`duty-roster`, `wind-instruments`), abgeschnittene Pillen (`brew-calculator`) und zweizeilige Segmente („Link / Text“ in `qr-code`). | siehe links |
| 4 | **Kachel-Auswahl** (Optionen mit Bild) in unterschiedlichen Größen und mit unterschiedlicher Kennzeichnung der Auswahl: Tabler-Icon in Akzentfarbe (`sensors`), Emoji (`whip`, `whoopee-cushion`, `talking-animal`, `camera-effects`, `rock-paper-scissors`), Illustration (`plush-puzzle`). | |
| 5 | **Werkzeugleisten unten** (Bühnen-Apps) ohne gemeinsames Muster: Icon + Text (`mind-map`), nur Icon (`paint`), Buchstaben B/I/S/H ohne Text (`markdown-editor`), Icon + Emoji-Text (`loop-station`), Textzeichen `⇥ ( ) [ ]` (`code-runner`). | |
| 6 | **Hauptaktion uneinheitlich:** mal volle Breite (`dice-coin`, `marquee`, `doc-scanner`), mal schmal links (`api-check`, `data-logger`, `rss-reader`, `reminders`), mal zentriert (`pdf-viewer`, `piano`). **Gesperrte Knöpfe** erscheinen als blasse Akzentfarbe (`pdf-edit`, `pdf2word`, `video-to-audio`, `voice-transcriber`) – das wirkt wie „lädt“, und niemand sagt, was noch fehlt. | |
| 7 | **„Datei wählen“ in vier Varianten:** gestrichelte Fläche als Knopf (`audio-studio`, `pdf2word`, `video-to-audio`, `voice-transcriber`), Fläche mit Knopf darin (`image-converter`), großer Primärknopf (`pdf-edit`, `video-analysis`, `doc-scanner`), zentrierter Knopf im Leerzustand (`pdf-viewer`). Nirgends zeigt ein Icon, welche Art Datei gemeint ist. | |
| 8 | **Leerzustände** einmal nur als Text (`calc-pad`, `ai-chat`), einmal mit Emoji-Bild (`loop-station`, `treasure-hunt`) oder in gestricheltem Rahmen (`image-swipe`, `qr-code`, `raffle`), mal mit und mal ohne Knopf. | |
| 9 | **Schrittnummern** „1 · Audiodatei wählen“ gibt es nur in einigen Apps, als „1 ·“, als „1.“ oder in Tabs (`brew-calculator`). | `audio-studio`, `pdf2word`, `video-to-audio`, `voice-transcriber`, `securpharm-scanner`, `image-converter` |
| 10 | **Hinweise und Status** sehen jedes Mal anders aus: orangefarbener Randbalken (`ai-chat`), Emoji 🔕 (`reminders`), grauer Kasten (`duty-roster`), Fließtext. | |
| 11 | **Menü:** Jedes Menü beginnt mit der großen Karte „📲 Als App installieren“ (etwa ⅓ der Bildschirmhöhe), die eigenen Einträge der App rutschen nach unten. Abschnitte sind mal offene Karten (Einstellungen, Verlauf), mal zugeklappt (Daten sichern, Anleitung). Es gibt keine Icons, verschiedene Überschriftgrößen (`camera-effects`: „Personenerkennung“ größer als „Einstellungen“) und verstreute Text-Knöpfe als Aktionen (`pdf-viewer`: Andere PDF öffnen / Herunterladen / PDF schließen; `mind-map`). „Löschen“ ist mal rot, mal nicht. | alle |
| 12 | **Formularfelder:** 29 Apps haben noch ihr eigenes `.field`-CSS, nur 2 nutzen schon `.form-field`. | |

---

## 2. Leitlinien

1. **Ein Icon-Satz:** nur **Tabler Outline**, Strichstärke 2, Farbe `currentColor`. Er ist schon die Quelle der App-Icons (`scripts/vendor.json`, Eintrag `tabler-icons`).
2. **Feste Größen:** 24 px in Kopfleiste und Werkzeugleiste, 20 px in Knöpfen mit Text und in Menüzeilen, 16 px neben Fließtext und in Hinweisen, 32–48 px in Kacheln und Leerzuständen.
3. **Beschriftung, wenn Platz ist.** Knöpfe, Umschalter, Kacheln und Menüzeilen haben immer Text (Icon davor bzw. darüber). In Kopfleiste und Werkzeugleiste entscheidet der Platz (Regeln in Abschnitt 4 und 4a). Ein Knopf ohne sichtbaren Text nimmt ein Icon aus dem Lexikon (Abschnitt 3) und hat immer `aria-label` und `title`.
4. **Ein Wort, ein Icon – und umgekehrt.** Das Lexikon ist verbindlich: Wer „Teilen“ anbietet, nimmt `share`; `share` bedeutet nie etwas anderes.
5. **Keine Emoji in der Oberfläche.** Weder als Funktionssymbol noch als Bild in Kacheln, Statusmeldungen, Überschriften oder Leerzuständen (auch nicht 📲 im Menü). Stattdessen gilt diese Reihenfolge: (a) ein passendes Tabler-Icon (es gibt z. B. `hand-two-fingers`, `hand-grab`, `hand-stop`, `file-text`, `cat`, `dog`, `pig`, `fish`, `horse`, `robot`, `alien`, `ghost`, `wind`, `droplet`, `cloud-storm`, `ball-football`, `ping-pong`, `target`, `gift`, `bottle`, `map-2`, `key`, `trophy`, `swords`), (b) eine vorhandene eigene SVG-Illustration der App (z. B. die Tiere in `plush-puzzle`, die Katze in `talking-animal`), (c) nur Text. Ausgenommen sind Inhalte, die Nutzer selbst eingeben, und Datensätze, deren Zweck Emoji sind (Emoji-Beispiel in `image-swipe`).
6. **Pro Ansicht eine Hauptaktion** (`.btn.primary`). Auf dem Handy nimmt sie die volle Breite ein und steht am Ende ihrer Karte, in Bühnen-Apps unten in Daumennähe.
7. **Die Akzentfarbe markiert genau zwei Dinge:** die Hauptaktion und die aktuelle Auswahl. Icons erscheinen in Akzentfarbe nur in Kacheln und in aktiven Werkzeugen.
8. **Gesperrt heißt erklärt:** Ein gesperrter Knopf bekommt einen sichtbaren Hinweis, was noch fehlt (z. B. „Erst ein Video wählen.“).

---

## 3. Icon-Lexikon

Verbindliche Zuordnung von Bedeutung zu Tabler-Name. Alle Namen sind gegen `@tabler/icons@3.50.0` geprüft. Wo ein Icon heute schon so verwendet wird, ist das vermerkt – das Lexikon übernimmt den Bestand und ergänzt ihn.

### Datei & Daten

| Bedeutung (DE / EN) | Tabler | heute schon |
|---|---|---|
| Neu, Hinzufügen / New, Add | `plus` | – (➕ in `treasure-hunt`, „+“ als Text) |
| Neue Datei / New file | `file-plus` | `markdown-editor` |
| Öffnen, Datei wählen / Open | `folder-open` | `piano` (📂 in `treasure-hunt`) |
| Datei hierher ziehen (Ablagefläche) / Drop file | `file-upload` | – |
| Datei anhängen / Attach file | `paperclip` | `todo-notes` |
| Speichern, Herunterladen / Save, Download | `download` | `paint`, `function-plotter`, `loop-station`, `markdown-editor` |
| Teilen / Share | `share` | `markdown-editor`, `pdf-viewer` (`paint` hat eine abweichende Variante) |
| Kopieren / Copy | `copy` | `ai-chat`, `calc-pad` |
| Einfügen / Paste | `clipboard` | `calc-pad` |
| Drucken / Print | `printer` | – |

### Bearbeiten

| Bedeutung | Tabler | heute schon |
|---|---|---|
| Bearbeiten / Edit | `pencil` | `lucky-wheel`, `raffle` |
| Löschen / Delete | `trash` | `calc-pad`, `code-runner`, `loop-station`, `mind-map`, `paint` |
| Leeren, Radieren / Clear | `eraser` | `code-runner`, `paint` |
| Rückgängig / Undo | `arrow-back-up` | 5 Apps |
| Wiederholen / Redo | `arrow-forward-up` | `business-card`, `loop-station` |
| Zurücksetzen / Reset | `restore` | – |
| Suchen / Search | `search` | – |
| Filtern / Filter | `filter` | – |

### Medien & Geräte

| Bedeutung | Tabler | heute schon |
|---|---|---|
| Abspielen / Pause / Stopp | `player-play` / `player-pause` / `player-stop` | `playlist-player`, `move-play` (▶ als Zeichen in `audio-studio`, `text-to-speech`, `plush-puzzle`) |
| Aufnehmen / Record | `player-record` (rot gefüllt während der Aufnahme) | – (🔴 in `loop-station`, 🎤 in `talking-animal`) |
| Zum Anfang / Vor / Zurück | `player-skip-back` / `player-skip-forward` | `playlist-player` |
| Ton an / aus | `volume` / `volume-off` | `move-play` |
| Mikrofon an / aus | `microphone` / `microphone-off` | `wind-instruments` |
| Kamera, Foto / Kamera wechseln | `camera` / `camera-rotate` | `camera-effects` |
| Video / Bild / Musik | `video` / `photo` / `music` | `cast-demo` |

### Ansicht & Navigation

| Bedeutung | Tabler | heute schon |
|---|---|---|
| Menü | `menu-2` | `common.js` |
| Schließen / Close | `x` | `business-card`, `piano`, `treasure-hunt` |
| Zurück / Weiter (Seite, Woche, Oktave) | `chevron-left` / `chevron-right` | `piano`, `duty-roster` |
| Aufklappen | `chevron-down` | (▸ ▾ als Zeichen in `<summary>`) |
| Vollbild / Vollbild beenden | `maximize` / `minimize` | Kopfleiste per `data-fullscreen-button` (`common.js`), z. B. `air-hockey`, `fireplace`; in eigener Leiste `pdf-viewer` |
| Mini-Fenster im Vordergrund (Bild in Bild, beide Arten, siehe 4e) | `picture-in-picture` | `voice-memo`, `timer`, `voice-transcriber` |
| Alles zeigen, Einpassen | `focus-centered` | `mind-map` |
| Vergrößern / Verkleinern | `zoom-in` / `zoom-out` | – („+“/„−“ als Text in `function-plotter`) |
| Neu laden (Update) | `refresh` – in der Kopfleiste nur dafür | `common.js` |
| Aktualisieren: neue Daten holen (Kopfleiste, Symbol ohne Text) | `cloud-download` | `weather` |
| Favorit / Favourite (gefüllt = gesetzt) | `star` | Startseite |
| Symbolansicht / Icon view (Raster statt Liste, gedrückt = an) | `layout-grid` | Startseite |
| Sperren / Entsperren / Lock, Unlock | `lock` / `lock-open` | `keepass-viewer`, `pdf-viewer` |
| Geheimes zeigen / verbergen / Show, hide | `eye` / `eye-off` | `keepass-viewer`, `mail-account-qr` |
| Wieder verbinden (über das Konto) / Connect again | `plug-connected` | `intercom` |
| Ende-zu-Ende verschlüsselt (Zustand, kein Knopf) | `lock` | `intercom` (über das Konto verbundene Geräte) |

### Spiel & Mitspieler

| Bedeutung | Tabler | heute schon |
|---|---|---|
| Mitspieler, Zu zweit / Players | `users` | `spin-the-bottle` (👥 in `move-play`, `tic-tac-toe`) |
| Ein Spieler | `user` | – (👤 in `move-play`) |
| Gegen den Computer | `device-desktop` | – (🖥️ in `rock-paper-scissors`, 🤖 in `tic-tac-toe`) |
| Mit anderen Handys | `devices` | – |
| Beitreten (Code scannen) | `scan` | – |
| Zufall, Würfeln | `dice-5` | – (🎲) |
| Mischen | `arrows-shuffle` | – |
| Seiten tauschen | `arrows-left-right` | `scoreboard` |
| Bestwerte | `trophy` | `reaction-game` |
| Tipp | `bulb` | `laser-mirrors` |
| Lösung zeigen | `eye` | `plush-puzzle` |
| Spiel verlassen (Sitzung beenden) | `logout` | `card-games`, `quartet`, `sea-battle` |
| Anmelden / Abmelden (Konto) | `login` / `logout` | `cloud.js` (Seite „Profile & Konto“, `profiles/`) |
| Geteiltes Profil anlegen / Mitglied aufnehmen, Person einladen | `users-plus` / `user-plus` | `cloud.js` |
| Laufende Runde stoppen | `player-stop` | `move-play` |

### Status

| Bedeutung | Tabler | Farbe |
|---|---|---|
| Info | `info-circle` | `--muted` / Text |
| Warnung | `alert-triangle` | Warnfarbe |
| Fehler | `alert-circle` | `--err` |
| Erledigt | `circle-check` | `--ok` |
| Benachrichtigungen an / aus | `bell` / `bell-off` | – (🔕 in `reminders`) |

### Menü-Abschnitte (gelten für alle Apps)

| Abschnitt | Tabler |
|---|---|
| Einstellungen | `settings` |
| Verlauf | `history` |
| Daten sichern & übertragen | `database` |
| Hilfe & Fehlersuche | `help-circle` |
| Fehlersuche | `bug` |
| App weiterempfehlen | `share` |
| Als App installieren | `device-mobile-down` |
| Sprache | `language` |
| Darstellung: Hell / Dunkel / System | `sun` / `moon` / `sun-moon` |
| Alle Tools | `apps` |

App-eigene Listen im Menü (Meine Mindmaps, Feeds, Playlists, Profile) bekommen ein passendes Icon aus derselben Bibliothek, das in der App-README festgehalten wird.

---

## 4. Bausteine in `base.css`

Neue gemeinsame Klassen, damit Apps keine eigenen Varianten mehr bauen müssen. Alle Bausteine haben Touch-Ziele ≥ 44 px, funktionieren hell und dunkel und nutzen nur Tokens.

| Baustein | Markup (gekürzt) | Regel |
|---|---|---|
| **Icon** | `<svg class="ic" aria-hidden="true"><use href="../assets/icons.svg#download"/></svg>` bzw. `Tools.icon('download')` | Größe über den Kontext (siehe Leitlinie 2), Farbe `currentColor` |
| **Knopf mit Icon** | `<button class="btn primary block">${icon} Audio herausziehen</button>` | Icon vor dem Text, Abstand 8 px. `.block` = volle Breite. `.btn.icon` = quadratisch 44 px, nur Icon + `aria-label` |
| **Umschalter** `.seg` | `<div class="seg" role="radiogroup">` mit Knöpfen `aria-pressed` | 2–4 kurze, sich ausschließende Optionen, gleich breit, Auswahl in Akzent, optional Icon. Ersetzt alle 8 eigenen `.seg`-Varianten |
| **Chips** `.chips` | Reihe von Pillen, waagrecht scrollbar | 5+ Optionen oder Ansichten (Woche/Team/Räume, Instrumente, Würfelseiten). Mehr als etwa 10 Optionen: `<select>`, ab etwa 20 die **Große Auswahl** |
| **Große Auswahl** `Picker` | `<button class="picker-btn" id="song">` + `Picker.init({ button, items, groups, value, onPick, … })` aus `assets/shared/picker.js` | ab etwa 20 Einträgen oder wenn man nach mehr als dem Namen sucht (Lieder: Titel, Land, Komponist, Liedtext), statt eines langen `<select>`: Der Knopf zeigt die Wahl und ihre Kategorie, ein Tippen öffnet ein Blatt mit Suchfeld, Kategorien als `.chips` und einer Liste in Gruppen (`.list-rows`, aktuelle Wahl mit Haken). Die Tastatur geht auf dem Handy erst beim Tippen ins Suchfeld auf. Einträge ohne Kategorie („Automatisch“, „Keine“) stehen ganz oben; ohne Kategorien entfallen die Chips. Die zweite Zeile des Knopfs ist mit `detail` frei wählbar. Lieder aus `songs.js`: `SongPicker.init` aus `song-picker.js` (Beispiele `songbook`, `karaoke`, `piano`). **Blatt oder Liste auf der Seite:** Das Blatt ist für eine Einstellung neben der Hauptaufgabe (Lied, Zeitzone, Land). Ist das Stöbern selbst die Hauptsache (`poems`, `cookbook`), stehen Suche, `.chips` und `.list-rows` offen auf der Seite, mit derselben Suche (`Tools.search`). „Zuletzt benutzt“ und Zufall gehören nur dorthin. Favoriten kommen ins Blatt nur, wo man immer wieder dieselben wenigen Einträge wählt (Lieder: Option `favorites`, Stern je Zeile und Chip „Favoriten“ nach „Alle“), nicht bei einmaligen Einstellungen (Zeitzone, Land). **Ausnahmen** (bleiben `<select>`): Stimmen (`speech-ui.js`: nach Gerät und KI gruppiert, selten geändert) und Einheiten (`unit-converter`: bekannte Namen, die App hat schon eine Suche). `tests/ui.spec.mjs` meldet jedes andere `<select>` ab 20 Einträgen (`LONG_SELECTS`) – nur, was beim Start gefüllt ist; wächst eine Liste erst durch Nutzung, selbst daran denken |
| **Kacheln** `.tiles` | Raster mit Bild oben und Text darunter | Optionen mit Bild (Sensoren, Geräusche, Stimmen, Effekte). Bild = Tabler-Icon oder eigene SVG-Illustration, nie Emoji. Immer mit Text. 3 Spalten bei 375 px, Auswahl = Akzentfläche |
| **Werkzeugleiste** `.toolbar` | unten in Bühnen-Apps **und als Aktionsleiste unter einem Ergebnis** (Text, Bild, Tabelle, Code: ab 2 Nebenaktionen wie Kopieren, Vorlesen, Teilen, Speichern, Drucken, Öffnen, Leeren), Knöpfe mit Icon, darunter ein kurzes Wort | **Aktionen zu einem Ergebnis** stehen ab 2 Stück immer in einer `.toolbar` direkt unter dem Ergebnis, nicht als `.row` aus `.btn` (die würde auf dem Handy umbrechen). Wörter kurz (Kopieren, Teilen, Speichern, CSV, JSON), Genaueres im `aria-label`/`title`; die Hauptaktion bleibt `.btn.primary` außerhalb der Leiste. **Beschriftung, wenn Platz ist:** Jeder Eintrag braucht mit Wort mindestens 64 px Breite, also bis zu 5 Einträge bei 375 px. Passen mehr hinein, zeigt die Leiste nur Icons (44 px, `aria-label` und `title`). Das macht `base.css` automatisch per Container-Abfrage, die App setzt immer beide (Icon und Wort). Werkzeuge, die nicht passen, kommen hinter „Mehr“: letzter Knopf der Leiste mit `dots`, Wort „Mehr“, `aria-expanded`/`aria-controls`; er öffnet direkt neben der Leiste ein `.toolbar-more` (Raster, Icon mit Wort, schließt nach Gebrauch und mit Escape). In die Leiste kommen die meistgebrauchten Werkzeuge (Beispiel `markdown-editor`: Rückgängig · Fett · Überschrift · Liste · Mehr). **Mit mehr Platz** (Tablet, Computer) rücken die Werkzeuge hinter „Mehr“ nach, solange jedes 64 px bekommt, und passen alle, verschwindet „Mehr“. Das übernimmt `assets/shared/toolbar-fit.js` (siehe 4c), nie eine feste Aufteilung. Aktives Werkzeug in Akzent |
| **Mehrzeiliges Textfeld** `textarea` | `<label class="form-field"><span>Notiz</span><textarea id="x"></textarea></label>` oder unter einer Überschrift | Standard für **jedes** `textarea` direkt in `base.css`: volle Breite, Innenabstand 10/12 px, Zeilenhöhe 1,5, in der Höhe ziehbar, Fokusrahmen in Akzent, Platzhalter gedämpft, auf dem Handy 16 px Schrift. Apps setzen höchstens eine andere Mindesthöhe. `.mono` für Codes, JSON und Rohdaten (Monospace, lange Zeichenketten brechen um) |
| **Editorfläche** `.editor-area` | `<div class="editor-area"><textarea …></textarea></div>` | Vollbild-Editoren (Markdown, Code): eine umrandete Fläche, die den freien Platz füllt; das Textfeld darin ohne eigenen Rahmen, Fokus zeigt die Fläche. Sonderfall Rechenzettel (liniertes Papier mit Ergebnisspalte) behält seine eigene Fläche |
| **Ablagefläche** `.dropzone` | `<label class="dropzone">` mit Icon `file-upload`, „PDF wählen“ und „oder hierher ziehen“ | einziges Muster zum Datei-Wählen; Tippen öffnet die Dateiauswahl, Ziehen funktioniert auf dem PC auf der ganzen Seite, Einfügen mit Strg+V bei Foto-Apps (`Tools.dropFiles`). Kamera/Aufnahme als zweiter Knopf darunter |
| **Suche** `.search-field` | `<div class="search-field">${icon search}<input type="search" enterkeyhint="search" placeholder="…" aria-label="…"></div>`, mit sichtbarer Beschriftung in `.form-field` | Suche in einer Liste: runde Pille mit Lupe, darunter die Treffer (Zahl, wenn sie hilft), sonst `.empty-state` „Nichts gefunden“. **Regeln immer aus `Tools.search`:** jedes Wort muss vorkommen, die Reihenfolge ist egal; Groß-/Kleinschreibung, Umlaute, Akzente, ß und Apostrophe zählen nicht. Codes und Formeln (ICD, Summenformel) kommen als Zusatzregel der App dazu. Nicht gemeint: Suche im Dokument mit Fundstellen (PDF, E-Book, Editor) und Ortssuche. Ausnahmen mit Begründung in `tests/build.spec.mjs` |
| **Leerzustand** `.empty-state` | Icon 44 px (gedämpft), ein Satz, optional Hauptaktion | statt freiem Text oder Emoji-Bild; Kinder-Apps dürfen eine Illustration nehmen |
| **Schritt** `.step` | `<h2><span class="step">1</span>Video wählen</h2>` | für feste Abläufe (Datei → Einstellung → Ergebnis), runder Zahlpunkt in Akzent |
| **Hinweis** `.notice` (`.info`, `.warn`, `.err`, `.ok`) | Icon aus dem Abschnitt „Status“ + Text | ersetzt Randbalken, Emoji-Status und graue Kästen; Fehler mit `role="alert"` |
| **Kennzahl** `.stat-box` | große Zahl + kleine Beschriftung | Punkte, Spielstände (`reaction-game`, `rock-paper-scissors`); Rechenergebnisse als `.calc-result` (siehe 4b) |
| **Übersicht** `.tool-overview` + **Tab-Leiste** `.tabbar` | Kacheln `[data-open]` in Gruppen mit `h2`, im Werkzeug `‹ Übersicht` + Tabs `role="tab"` | Apps mit mehreren Werkzeugen oder Rechnern, siehe 4b „Werkzeugkasten“ |
| **Feld mit Einheit** `.input-unit` | `<span class="input-unit"><input type="text" inputmode="decimal"><span class="unit">cm</span></span>` in `.form-field` | Einheit grau rechts im Feld statt im Label; Felder eines Rechners in `.calc-fields` (Raster, ab ~400 px zwei Spalten) |
| **Ergebnis** `.calc-result` | `<div class="calc-results"><div class="calc-result main"><span class="k">Volumen</span><b class="v">25,45 <small>L</small></b></div></div>` | Frage oben klein, Antwort groß darunter, linksbündig wie die Felder; Hauptergebnis `.main` in Akzent getönt. Herleitung/Tabellen in `<details class="sub">` |
| **Gesperrt** | `.btn:disabled` grau statt blasser Akzent, dazu `.notice.info` mit Grund | Leitlinie 8 |
| **Ankreuzfeld** `.check` | `<label class="check"><input type="checkbox"><span>Töne an<small>Erklärung</small></span></label>` | Kasten (22 px) links, Text rechts, Zeile 44 px; Erklärung als `<small>` darunter. Mehrere untereinander in `.checks`. Gilt auch für Radios mit Erklärung (Format-, Modellwahl); 2–4 kurze Optionen ohne Erklärung bleiben `.seg`. Test: jedes Ankreuzfeld steckt in `label.check` (oder `.seg`/`.chips`/`.tiles`) |
| **Rückfrage** `Tools.confirm` / `Tools.prompt` | `if (!await Tools.confirm(t('delQ'), { action: 'delete' })) return;` | statt `confirm()`/`prompt()` des Browsers: Dialog im Stil der App (Blatt von unten auf dem Handy, kleines Fenster ab 641 px). `action` benennt den Knopf: `ok`, `delete`, `reset`, `leave` (rot), `replace`, `load`, `download`; `ok`/`cancel` für eigene Wörter. Kein `confirm()`/`prompt()` mehr im Code |
| **Meldung** `Tools.toast` / `Tools.message` / `Tools.failed` / `Tools.notSaved` / `Tools.copied` | `Tools.toast(t('copied'))` · `Tools.message({ kind: 'err', title, text, action })` | kurz und flüchtig oder als große Karte zum Wegwischen, siehe **4d** |
| **Rückgängig** `Tools.undo(text, fn)` | kurzer Toast mit Knopf „Rückgängig“ (mindestens 6 s, siehe 4d) | **Einen einzelnen Eintrag** (Zettel, Datei, Skript, Vorlage, Datenpunkt) sofort löschen und Rückgängig anbieten statt nachzufragen. Rückfrage bleibt für Löschen von vielem (Verlauf leeren, alles zurücksetzen), für Downloads und für Verlassen einer Mehrspieler-Runde. `Tools.toast(text, { action: { label, icon, run } })` für andere Aktionen |
| **Dialog** `dialog.dialog` | `.dialog-head` (Titel + ✕ mit `data-close`), `.dialog-body`, `.dialog-actions` | eigene Dialoge (Formular, Passwort, Bild, Anleitung) im selben Rahmen wie die Rückfrage: Blatt von unten auf dem Handy, Fenster ab 641 px, `.wide` bis 900 px, `.full` ganzer Bildschirm. `[data-close]` und Tippen auf den Hintergrund schließen (`data-keep` verhindert Letzteres). Hauptaktion rechts, Gefährliches `.danger` ganz links |
| **Liste zum Verwalten** `.list-rows` | `<ul class="list-rows"><li><button class="open"><span class="name">…</span><span class="meta">…</span></button><button class="btn icon">trash</button></li></ul>` | gespeicherte Dinge (Dateien, Skripte, Zettel, Verlauf, Personen): eine Zeile je Eintrag, getrennt durch Linien, `.open` öffnet, `.name` mit … gekürzt (`.wrap` bricht um), `.meta` als kleine zweite Zeile, `li.current` fett; `.boxed` für Zeilen mit eigenem Kasten (Personen, Dateien eines Auftrags); `li.muted` für „Noch keine …“ |
| **Schieberegler** `input[type=range]` | `<div class="form-field range"><label for="v">Lautstärke <output>80 %</output></label><input type="range" id="v"></div>` | jeder Regler volle Breite, 44 px zum Greifen, Akzentfarbe direkt aus `base.css`; Wert rechts neben der Beschriftung (Ziffern gleich breit). In einer `.row` nimmt der Regler den freien Platz |
| **Farbe** `input[type=color]` | `<div class="form-field"><label for="c">Schrift</label><input type="color" id="c"></div>`, mehrere nebeneinander in `<div class="color-fields">` | nur der native Farbwähler des Browsers/Systems (sieht je Gerät anders aus – gewollt), kein eigener Wähler, kein HEX-Textfeld, keine Bibliothek. Aussehen nur aus `base.css`: volle Feldbreite, 44 px hoch, Rahmen und Fokus wie andere Felder; in einer Listenzeile ohne Beschriftung ein 44-px-Quadrat mit `aria-label`. Feste Farbvorschläge (Kacheln, Paletten) dürfen davor stehen; geändert wird beim Ereignis `input` (Vorschau sofort). Kein App-CSS für `input[type=color]` (Test `color-input.spec.mjs`) |
| **Karte** `.map-ctl` / `.map-pop` / `.map-attr` | `<div class="map-ctl">` mit `.btn.icon` `zoom-in` · `zoom-out` · `stack-2` (Ebenen, `aria-haspopup`/`aria-expanded`), daneben `<div class="menu-list map-pop" role="group" hidden>` mit Knöpfen `aria-pressed`; Quelle als `.map-attr` unten rechts | jede Karte auf einem Canvas mit `assets/shared/map-view.js` (`MapView.View`: Ansicht, Gesten, Tastatur, Ebenen, Hilfen für Beschriftung, Maßstab, Stecknadel, eigener Standort) und `map-controls.js` (Zoom-Knöpfe, Menü neben dem Knopf: Escape schließt, Tippen auf die Karte schließt nur). Knöpfe oben rechts in der Karte, untereinander; Ebenen und Kartenart hinter einem Knopf statt Schaltern unter der Karte. Beispiele `weather` (Regen, Temperaturen, Warnungen, Karte), `map-measure` (Messart, Kartenart) |
| **Fortschritt** `<progress>` / **Pegel** `.meter` | `<progress value="40" max="100">` · `<div class="meter"><i style="width:40%"></i></div>` | `progress` für laufende Arbeit (Download, Export), 8 px in Akzent; `.meter` für Live-Pegel (Mikrofon, Sensor), Farbe mit `.ok`/`.warn`/`.err`, Höhe darf die App ändern (Spielanzeige). Was passiert, steht als Text daneben |

Die Bildtafel „Bausteine“ (siehe unten) zeigt Menü, Datei-App, Bühnen-App und Spiel als Entwurf.

---

## 4b. Werkzeugkasten: Apps mit mehreren Werkzeugen oder Rechnern

**Standard** für jede App, die mehrere eigenständige Werkzeuge bündelt (`sensors`, `brew-calculator`, `medical-calculator`, `finance-calculator`, `unit-converter`). Aus dem Vergleich der drei bisherigen Varianten (Kacheln + Tabs in `sensors`, Sprung-Pillen in `brew-calculator`, umbrechende Pillen im ersten Finanzrechner) ist das die am besten erkennbare: alles auf einen Blick, Icon und Wort, große Ziele, nichts abgeschnitten.

1. **Start = Übersicht:** Kacheln (`.tiles` in `.tool-overview`, Tabler-Icon über dem Namen), ab etwa 6 Werkzeugen in Gruppen mit kleiner Überschrift (`h2`). Keine Nummern („1 ·“), keine Sammelseite „Mehr“ – jedes Werkzeug bekommt eine Kachel.
2. **Im Werkzeug = Tab-Leiste oben** (`.tabbar`, klebt beim Scrollen): links `‹ Übersicht`, daneben ein Tab je Werkzeug (Icon über kurzem Wort, offenes Werkzeug in Akzent unterstrichen), waagrecht wischbar; das offene Tab rückt in die Mitte. Pfeiltasten/Pos1/Ende wechseln. Bei vielen Werkzeugen (etwa ab 15) tragen die Tabs `data-group`: die Leiste zeigt dann nur die Gruppe des offenen Werkzeugs (Beispiel `unit-converter`); eine Suche über der Übersicht hilft beim Finden.
3. **Zurück-Taste** des Handys führt vom Werkzeug zur Übersicht (ein History-Eintrag), nicht aus der App.
4. **Das zuletzt offene Werkzeug** öffnet nach dem Neuladen wieder (Zustand `{ view, tab }` im Speicher der App).
5. **Ein Werkzeug = eine Karte** (`section.card.panel`, `role="tabpanel"`), Überschrift ohne Nummer.
6. **Rechner** darin: Felder mit Einheit (`.input-unit`) in `.calc-fields`, Ergebnisse als `.calc-result` (Hauptergebnis `.main`), Meldungen als `.notice`, „Formeln & Erklärung“ und Tabellen in `details.sub`.
7. **KI-Agenten:** Ein WebMCP-Werkzeug öffnet „sein“ Werkzeug (`box.open(name)`), damit das Ergebnis sichtbar ist.

Verhalten aus **`assets/shared/toolbox.js`** (`Toolbox.init({ state, onChange, onSelect, onOverview })`); Markup im Kommentar am Anfang der Datei und in `base.css`. Apps mit nur einem Rechner brauchen keine Übersicht, nutzen aber dieselben Felder und Ergebnisse.

---

## 4a. Kopfleiste: Schnellaktionen nach Bedarf

Es gibt keine feste Höchstzahl. Die Zahl richtet sich nach dem Bedarf der App und dem Platz:

- **In die Kopfleiste** gehört, was während der Hauptaufgabe immer wieder gebraucht wird und keinen Platz auf der Seite hat (Rückgängig, Speichern/Teilen des Ergebnisses, Vollbild, Kamera wechseln, Ton). Einmalige oder seltene Aktionen kommen ins Menü, Hauptaktionen auf die Seite.
- **Platzregel (wird getestet):** Bei 375 px Breite mit sichtbarem ↻-Knopf für Updates muss der Titel mindestens 96 px breit bleiben und darf nicht abgeschnitten werden. Bei einem kurzen Titel sind so bis zu 4 Schnellaktionen möglich, bei einem langen weniger. Was nicht passt, kommt als erste Zeile ins Menü.
- **Beschriftung:** In der Kopfleiste stehen nur Icons, denn für Text ist kein Platz. Deshalb nur Icons aus dem Lexikon.
- **Reihenfolge** von links nach rechts: Bearbeiten (Rückgängig/Wiederholen) → Ansicht (Vollbild, Alles zeigen) → Ergebnis (Speichern, Teilen) → ↻ → ☰.
- Knöpfe, die gerade nichts bewirken, werden ausgeblendet (`hidden`), nicht nur gesperrt. Ausnahme: Rückgängig/Wiederholen, deren Platz stabil bleiben soll.

---

## 4c. Große Bildschirme (Tablet, Computer)

Die Apps werden für das Handy entworfen (375 px). Auf breiteren Bildschirmen gelten dieselben Bausteine, sie nutzen den Platz aber, statt nur ein gestrecktes Handy-Layout zu zeigen. Eigene Desktop-Oberflächen gibt es nicht.

1. **Kompakte Leisten:** Ab 641 px ist ein `.toolbar`-Eintrag höchstens 120 px breit (`base.css`). Unter einem Ergebnis (in einer Karte) beginnt die Leiste links, in Bühnen-Apps steht sie mittig. Die Einträge werden nicht über die ganze Breite verteilt.
2. **Nichts verstecken, was Platz hätte:** Werkzeugleisten mit „Mehr“ zeigen so viele Werkzeuge, wie mit 64 px je Eintrag passen. Passen alle, entfällt „Mehr“. Umsetzung: `ToolbarFit.init({ bar, more, order })` aus `assets/shared/toolbar-fit.js`. Die App rendert wie auf dem Handy (meistgebrauchte Werkzeuge in die Leiste, den Rest in `.toolbar-more`); `order` legt die Reihenfolge in der breiten Leiste fest (Rückgängig neben Wiederholen, Fett neben Kursiv). Welche Werkzeuge zuerst nachrücken, bestimmt die Reihenfolge des Gebrauchs. Beispiele `markdown-editor`, `code-editor`.
3. **Seitenbreite nach Art der App:** Formulare mit einer Aufgabe stehen 760 px breit in der Mitte (Vorlage `template/`, `--page-width: 760px`, `main{max-width:var(--page-width)}` – so bleiben Hilfe und Datensicherung bündig). Apps mit Schritten oder Eingabe und Ergebnis sind bis 1100 px breit und nutzen `<main class="cols">`: Karten ab 861 px in zwei Spalten, `.full` über beide; feste Anordnungen per `grid-template-areas` in derselben Media-Query (Beispiele `doc-scanner`, `collage-maker`). Auf dem Handy bleibt die Reihenfolge des HTML. Inhalte, die Breite brauchen (Tabellen, Wochenpläne, Seitenvorschauen), bleiben breit. Ein Hauptknopf (`.btn.block`) wird so nie breiter als 860 px; Bühnen-Apps nutzen die ganze Fläche, ihre Knöpfe bleiben daumengroß.
4. **Dialoge und Menü** macht `base.css` selbst: ab 641 px stehen Dialoge in der Mitte (480 px, `.wide` 900 px), ab 700 px öffnet das Menü als Leiste von rechts.
5. **Maus und Tastatur:** Icon-Knöpfe haben `title` (Hinweis beim Darüberfahren), Hover-Farben kommen aus `base.css`. Tastenkürzel (z. B. Strg+B, Escape schließt „Mehr“) sind willkommen, aber nie der einzige Weg zu einer Funktion. Rückgängig/Wiederholen immer über `Tools.undoKeys({ undo, redo })` (Strg/⌘+Z, Strg/⌘+Umschalt+Z, Strg+Y).
6. **Ansicht wählbar (Auto / Mobil / Desktop):** im Block „Allgemein“ des Menüs neben Sprache und Darstellung, für alle Apps gemeinsam (`tools.layout.v1`). *Mobil* zeigt auf breiten Fenstern die Handy-Ansicht als 430 px breite Spalte in der Mitte: `common.js` schreibt Breiten- und Ausrichtungs-Bedingungen der `@media`-Regeln auf Handy-Werte um (zusammen mit der Darstellung), rechnet `vw` in px der Spalte um, und `matchMedia`/`innerWidth` antworten für die Spalte; Menü und Dialoge bleiben in der Spalte, Bühnen-Apps behalten ihre festen Leisten darin. *Desktop* setzt auf schmalen Geräten den Viewport auf 1100 px mit passendem Zoom (wie „Desktop-Website“ im Browser). Ein Wechsel, der auf dem Gerät etwas ändert, öffnet die Seite neu; sonst bleibt alles, wie es ist. Apps brauchen dafür nichts – außer die Breite nie über `screen.width` oder `document.documentElement.clientWidth` abzufragen.
7. **Getestet** wird mit 375 px (Handy, Standard der Prüfungen), allgemein bei 768 und 1280 px (`tests/ui.spec.mjs`: kein seitliches Scrollen, kompakte Leisten) und, wo sich das Verhalten mit der Breite ändert, zusätzlich mit 768 px und 1280 px (Beispiel `tests/markdown-editor.spec.mjs`).

---

## 4d. Meldungen: kurzer Toast oder große Nachricht

**Darf man es verpassen? Dann kurz. Sonst Nachricht.** Beide Formen kommen fertig aus `common.js`; Aussehen, Ort, Dauer und Schließen regeln Apps nie selbst.

| | **Kurz** `Tools.toast(text)`, `Tools.undo(text, fn)` | **Nachricht** `Tools.message({ title, text, kind, icon, action, urgent, key })` |
|---|---|---|
| Zweck | bestätigt, was man gerade getan hat („Text kopiert“) | sagt etwas, das man lesen soll („Nicht gespeichert“, „Dein Team hat gearbeitet“) |
| Text | ein Satz, **höchstens 40 Zeichen** in jeder Sprache | Überschrift bis 40, Text bis etwa 140 Zeichen, höchstens ein Knopf |
| Ort | unten, über Leisten und Knöpfen, lässt Tippen durch | **oben unter der Kopfleiste mit eigenem Platz:** schiebt den Inhalt nach unten und verdeckt nichts |
| Verschwindet | von allein, Dauer nach Textlänge (mindestens 2,5 s, mit Knopf 6 s) | erst mit ✕, Wischen zur Seite oder ihrem Knopf |

**Was wohin gehört**

| Fall | Baustein |
|---|---|
| Das Ergebnis ist ohnehin zu sehen (Liste ändert sich, Punkte steigen) | keine Meldung |
| Bestätigung, deren Ergebnis man nicht sieht | `Tools.toast` |
| Einzelner Eintrag gelöscht | `Tools.undo` |
| Daten ließen sich nicht speichern | **immer** `Tools.notSaved(text)`: Überschrift „Nicht gespeichert“, der Text sagt Folge und Abhilfe |
| Kopieren | **immer** `Tools.copied(ok, text)`: kurzer Toast, bei Misserfolg die Nachricht „Nicht kopiert“ |
| Etwas anderes ging schief und hat keinen festen Platz auf der Seite | `Tools.failed(text)`; mit Knopf zur Lösung `Tools.message({ kind: 'err', …, action })` |
| Etwas fehlt noch, der Knopf tut deshalb nichts („Noch kein Text“, „Höchstens 10 Orte“) | `Tools.toast`, besser den Knopf sperren |
| Nur ein Teil ging („Höchstens 20 Fotos – die übrigen fehlen“) | `Tools.message({ kind: 'warn', … })` |
| Zusammenfassung nach Abwesenheit, etwas Langes ist fertig | `Tools.message({ kind: 'info' oder 'ok', … })` |
| Einschränkung, die weiter gilt | `.notice.warn` an der Stelle |
| Eingabe fehlt oder ist falsch | `.form-error` am Feld |
| Entscheidung nötig, vorher geht es nicht weiter | `Tools.confirm` |

**Was die Bausteine von selbst tun**

- **Eine Karte zur Zeit**, Fehler zuerst, die übrigen warten. Gleicher `key` (sonst gleicher Text) erscheint nicht doppelt. `Tools.message` liefert `{ close }`, um eine Meldung zu entfernen, wenn das Problem behoben ist. `Tools.failed` nimmt auch eine Liste und fasst zusammen, was ohne ein Tippen dazwischen schiefgeht (mehrere Dateien): eine Karte mit den ersten drei.
- **Keine Fehltipper:** Karten kommen und gehen nicht, solange ein Finger auf dem Bildschirm ist oder jemand schreibt.
- **Gescrollte Seite:** Die Karte bleibt oben haften, der Inhalt rückt um genau ihre Höhe. Eigene Leisten mit `position: sticky` am oberen Rand nehmen `top: var(--msg-h, 0px)`.
- **Bühnen-Apps:** Die Fläche wird kleiner wie beim Drehen des Geräts (`resize`); Zeichnungen und Spielstände müssen das aushalten.
- **Kopfleiste ausgeblendet** (laufendes Spiel mit `body.playing`, Lesen): Nachrichten warten, bis sie wieder da ist. Sofort erscheinen `urgent` (drohender Datenverlust, `Tools.notSaved`) und, außer im laufenden Spiel, Fehler.
- **Vollbild:** Den Hinweis, wie man es verlässt, zeigt der Browser; Apps fügen keinen eigenen hinzu. Nachrichten warten danach 5 s, kurze Toasts stehen entsprechend länger. Im Vollbild eines einzelnen Elements erscheinen Meldungen in diesem Element.
- **Dialog oder Menü offen:** Meldungen erscheinen darin (unter der Kopfzeile oder der Überschrift), eine Karte wandert beim Schließen zurück auf die Seite.
- **Wischen** beginnt nicht in den äußeren 24 px (Zurück-Geste); ✕ und Escape gehen immer. Der Fokus bleibt, wo er ist.
- **„Rückgängig“ bleibt stehen**, auch wenn danach ein einfacher Toast kommt. Toasts mit Knopf weichen Bedienelementen aus, die später unter ihnen auftauchen.
- **Übergang:** Ein Toast über 40 Zeichen wird von selbst zur Karte und verschwindet nach der Lesezeit (6 bis 12 s). Das trifft nur Texte, die durch eingesetzte Namen länger werden.

**Geprüft:** Verhalten in `tests/message.spec.mjs`; für jede App, dass eine Nachricht kein Bedienelement unerreichbar macht (`tests/ui.spec.mjs`); Textlänge, keine eigene Dauer und keine Fehler als Toast in `tests/build.spec.mjs`. Muster in `template/`.

---

## 4e. Mini-Fenster (Bild in Bild): zeigen oder bedienen

Zwei Techniken des Browsers mit verschiedenem Zweck. Sie bleiben getrennt, jede hat einen gemeinsamen Baustein.

| | **Zeigen** – `assets/shared/pip-video.js` | **Bedienen** – `assets/shared/pip-document.js` |
|---|---|---|
| Technik | Bild in Bild eines stummen Videos, gespeist aus einem Canvas | Document Picture-in-Picture |
| Inhalt | gezeichnetes Bild: Wort, große Zahl, Balken | echter Teil der Seite mit Knöpfen und Feldern |
| Bedienbar | nein (höchstens Abspielen/Anhalten) | ja |
| Wo | Android, Computer; Safari, soweit es das anbietet | nur Computer mit Chrome oder Edge |
| Wofür | Fortschritt langer Arbeit, laufende Zeit; hält die App auf Android meist am Laufen | neben anderen Programmen weiterarbeiten |
| Beispiele | `voice-transcriber` (Fortschritt), `timer` (eigenes Bild) | `voice-memo` |

**Welche?** Muss man im Fenster etwas tippen oder antippen → Bedienen. Sonst → Zeigen. Beides zusammen ist möglich.

1. **Knopf** „Mini-Fenster“ mit `picture-in-picture` und `aria-pressed`; ohne Unterstützung bleibt er verborgen. Beim Fortschritt erscheint er mit Beginn der Arbeit unter Balken und Statuszeile.
2. **Fortschritt** immer über `PipVideo.progress`: jeder Schritt einzeln (Modell laden, vorbereiten, rechnen, fertig, Fehler). Prozent, wenn bekannt, sonst läuft die Zeit – nie eine stehende Anzeige.
3. **Kurze Wörter:** höchstens etwa 25 Zeichen, keine Inhalte des Nutzers (das Fenster liegt über fremden Apps).
4. **Fertig oder Fehler** bleibt im Fenster stehen, bis man es schließt.

---

## 5. Menü als einheitliche Werkzeugliste

Das Menü ist der Ort für alles, was selten gebraucht wird. Es soll in jeder App gleich aufgebaut sein und sich wie eine Liste mit Icons lesen lassen (wie die Einstellungen auf dem Handy):

```
┌ Menü                                   ✕ ┐
│ ┌──────────────────────────────────────┐ │  1. Aktionen der App (data-menu, Menüliste)
│ │ 📂  Andere PDF öffnen                │ │     Zeile 52 px: Icon 20 px · Text, kein Pfeil
│ │ ⬇  Herunterladen                     │ │
│ │ ✕  PDF schließen                (rot)│ │     Gefährliches am Ende, rot
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │  2. Bereiche der App (Orte, Meine Mindmaps, Verlauf …),
│ │ ⟲  Verlauf                       3 › │ │     jeder eine Unterseite, zusammen eine Liste
│ │ ⛁  Meine Mindmaps                  › │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │  3. Standardbereiche, immer in dieser Reihenfolge,
│ │ ⚙  Einstellungen                   › │ │     jeder eine Unterseite; die Einstellungen der App
│ │ ⛁  Daten sichern & übertragen      › │ │     stehen hier als erste Zeile
│ │ ?  Hilfe & Fehlersuche             › │ │
│ │ ⇪  App weiterempfehlen             › │ │
│ │ 📱 Als App installieren            › │ │
│ └──────────────────────────────────────┘ │
│        Alle Tools · Lizenzen             │  4. Fußzeile
└──────────────────────────────────────────┘
```
(Die Zeichen stehen hier nur für die Tabler-Icons.)

**Regeln:**

- **Eine Regel für die oberste Ebene: nur Zeilen, nie aufgeklappter Inhalt.** Eine Zeile ohne Pfeil ist eine Aktion, die sofort etwas tut (`.menu-list`). Eine Zeile mit › ist eine Unterseite: alles, was Inhalt hat (Einstellungen, Verlauf, Listen, Daten sichern, Hilfe, Weiterempfehlen, Installieren). Im Menü gibt es kein ⌄ zum Aufklappen mehr und keine offenen Karten; innerhalb einer Unterseite darf weiter aufgeklappt werden (`details.sub`, z. B. „Formeln & Erklärung“). Grund: Vorher war dasselbe Menü mal offene Karte, mal ⌄, mal ›. Ein langer Einstellungsbereich (z. B. `weather` mit Sprachausgabe) schob die übrigen Zeilen dabei mehrere Bildschirme nach unten. Geprüft in `tests/menu.spec.mjs` für jede App.
- **Reihenfolge:** Aktionen → App-Bereiche → Einstellungen → Daten sichern → Hilfe & Fehlersuche → Weiterempfehlen → Installieren → Fußzeile. Installieren ist in der installierten App ausgeblendet.
- **Einstellungen – ein Ort je App:** Sprache (`Deutsch | English`) und Darstellung (`Hell | Dunkel | System`) gelten für alle Apps gemeinsam (`tools.lang.v1`, `tools.theme.v1`) und sehen überall gleich aus: zwei `.seg` unter der Überschrift „Allgemein“. Hat die App einen eigenen Bereich mit `data-icon="settings"`, hängt `common.js` den Block an dessen Ende; sonst gibt es die Unterseite „Einstellungen“ als erste Zeile der Standardliste. Apps bauen keine eigenen Sprach- oder Farbumschalter. Die Startseite hat dasselbe Menü (`<body data-app-menu>`: Einstellungen, Weiterempfehlen, Installieren, Fußzeile).
- **Sprachausgabe – ein Block für alle Apps, die vorlesen:** Stimme für Deutsch und Englisch (je mit „Probe“), Tempo als Regler, darunter die KI-Stimmen auf dem Gerät (Größe, Löschen). Gilt für alle Apps gemeinsam (`tools.speech.v1`); `SpeechUI.settings` aus `assets/shared/speech-ui.js` setzt ihn in den Einstellungsbereich der App. Ein Download zeigt seinen Fortschritt immer gleich unten (`.speech-dl`, auch über dem offenen Menü). Keine eigenen Stimmen- oder Tempo-Felder in Apps.
- **Abschnitte** schreibt die App als `<section class="card" data-menu data-icon="…">` mit `<h2>` (oder als `<details>` mit `<summary>`). `common.js` macht daraus eine Unterseite (Überschrift → Zeile, gleiche `id`) und setzt Icon und Pfeil (`chevron-right`). Jeder Abschnitt braucht `data-icon`; der Einstellungsbereich hat `data-icon="settings"` (höchstens einer je App). Die Standardbereiche (Einstellungen, Daten sichern, Anleitung, Installieren) bekommen ihr Icon zentral – **das ändert alle Apps auf einmal**, ohne dass eine App angepasst werden muss.
- **Aktionen** im Menü stehen als `.menu-list` mit `<button data-icon="…">` untereinander, nicht als verstreute Text-Knöpfe. „Löschen/Schließen/Verwerfen“ stehen am Ende, in `--err`, mit `trash` bzw. `x`.
- **Überschriften** innerhalb eines Abschnitts sind einheitlich `h3` (16 px). Unterbereiche wie „Personenerkennung“ werden zu eigenen Abschnitten oder zu `h4`.
- **Nach einer Aktion, die zur App zurückführt:** `Tools.menu.close()` (wie bisher).

### Unterseiten

Jeder Abschnitt im Menü ist eine **Unterseite** – auch ein kleiner (früher klappten kleine Abschnitte an Ort und Stelle auf, große wurden Unterseite; die Grenze war im Einzelfall unklar und wuchs mit jeder neuen Einstellung).

Markup: `<section class="card" data-menu data-icon="settings">` mit `<h2>` – `common.js` macht daraus eine `<details class="menu-page">`, bevor das Seiten-Script läuft (Elemente per `id` bleiben erreichbar). `data-menu-page` ist dafür nicht mehr nötig. Im Menü erscheint dann eine Zeile mit Icon, Titel, optional einem Wert oder einer Zahl und `chevron-right`. Ein Tippen schiebt die Unterseite im selben Sheet herein. Ihre Kopfzeile hat `chevron-left` (zurück) und den Titel, ✕ schließt das ganze Menü. Die Zurück-Geste des Handys führt erst zur Menü-Übersicht zurück (eigener History-Eintrag wie heute beim Menü). Eine Ebene reicht, Unterseiten von Unterseiten gibt es nicht. `Tools.menu.open('<id>')` öffnet direkt eine Unterseite (z. B. aus einem Leerzustand: „Datenquelle eintragen“).

---

## 6. Technische Umsetzung

### Icon-Sprite statt kopierter SVGs

- **`assets/icons.svg`**: generiertes Sprite mit `<symbol id="…">` für genau die verwendeten Icons (derzeit rund 175), einmal im Cache für alle Apps. Die Symbole tragen keine eigenen Strich-/Füll-Attribute; das macht `.ic` in `base.css` (`.ic.filled` für gefüllte Icons).
- **Erzeugen:** `node scripts/build-icons.mjs --sprite` sucht die Namen wörtlich in allen veröffentlichten HTML-, JS- und JSON-Dateien und in `template/`: `icons.svg#name`, `icon('name')` (`Tools.icon`), `data-icon="name"`, `icon: 'name'` (Datenlisten) und `"icon": "name"` (JSON, z. B. `move-play/games`). Version aus `scripts/vendor.json` (`tabler-icons`). Die Datei ist eingecheckt und generiert.
- **Prüfen:** `node scripts/build.mjs --check` schlägt ohne Netz fehl, wenn ein verwendeter Name im Sprite fehlt oder ein Symbol nicht mehr gebraucht wird.
- **Offline:** `build.mjs` nimmt `assets/icons.svg` in jedes `sw.js` auf (wie `base.css`).
- **CSP:** Das Sprite kommt vom eigenen Ursprung; `<use href>` braucht keine Ausnahme.
- **`Tools.icon(name, cls)`** in `common.js` gibt `<svg class="ic" aria-hidden="true"><use …/></svg>` als Text zurück – für Knöpfe und Inhalte, die per Script entstehen.
- **Lexikon:** Abschnitt 3 dieses Dokuments; die für Icon-Knöpfe ohne Text prüfbaren Regeln stehen als `LEXICON` in `tests/ui.spec.mjs`.

**Erwogen und verworfen:** Icons beim Build direkt ins HTML schreiben (bläht jede Seite auf, macht handgeschriebenes HTML zu generierten Bereichen) und Icons per Script nachladen (Flackern, ohne Script keine Icons).

### Menü (`common.js`)

- Aktionen (`.menu-list`) und App-Bereiche mit `data-menu` zuerst (aufeinanderfolgende Bereiche als eine Liste), dann die Liste der Standardbereiche (Einstellungen – der eigene Bereich der App oder die gemeinsame Unterseite –, Daten sichern, Hilfe & Fehlersuche, App weiterempfehlen, Als App installieren), dann die Fußzeile. Alle Bereiche sind Unterseiten. Sprache, Darstellung und Ansicht stehen in den Einstellungen.
- `data-icon` setzt ein Icon vor Überschrift bzw. Zeile; der Text kommt dabei in ein eigenes `<span class="menu-label">`, damit Übersetzungen die Icons nicht überschreiben.
- Unterseiten sind `<details class="menu-page">` (`common.js` wandelt `<section data-menu>` um): geöffnet füllen sie das Sheet, die `summary` wird zur Zurück-Zeile; je Unterseite ein eigener History-Eintrag (Zurück-Taste, Escape und CloseWatcher führen erst zur Liste). `Tools.menu.open('id')` öffnet direkt eine Unterseite.

### Allgemeine Tests (`tests/ui.spec.mjs`, `tests/menu.spec.mjs`)

- Kein Emoji in Texten und Beschriftungen (Deutsch, Englisch, geöffnetes Menü), außer in Nutzereingaben und markierten Datensätzen (`data-emoji-content`).
- Alle `<use>` verweisen auf vorhandene Symbole im Sprite.
- Kopfleiste bei 375 px mit sichtbarem ↻: Titel nicht abgeschnitten, nichts überlappt oder läuft über.
- Vollbild-Apps: Texte und Knöpfe liegen hochkant und quer weder unter runden Displayecken noch unter der Kamera (`--edge-*`, AGENTS.md „Rand im Vollbild“).
- Icon-Knöpfe (`.head-btn`, `.toolbar`, `.btn.icon`): zugänglicher Name, Icon aus dem Sprite, 44 px, Icon passend zum Lexikon.
- Werkzeugleiste: Wörter sichtbar ab 64 px je Eintrag, sonst nur Icons (Wort bleibt zugänglicher Name).
- Aktionen zu einem Ergebnis: Kein Behälter außer `.toolbar` hat 2 oder mehr Nebenknöpfe mit Text (`.btn` ohne `.primary` und `.icon`; Icon-Knöpfe je Listeneintrag bleiben `.btn.icon`) mit Ergebnis-Icons (`copy`, `share`, `download`, `printer`, `volume`, `external-link`, `file-export`, `eraser`, `trash`) – geprüft in `tests/ui.spec.mjs` für jede App im Zustand nach dem Laden.
- Ankreuzfelder und Radios stecken in `label.check` (oder `.seg`/`.chips`/`.tiles`).
- Rückfragen: `tests/dialog.spec.mjs` prüft `Tools.confirm`/`Tools.prompt` (Knöpfe, Escape, Handy und Breitbild) und `Tools.undo`; die fachlichen Tests beantworten Rückfragen mit `onDialog(page, d => d.accept())` aus `tests/helpers.mjs` (wie `page.on('dialog')`).
- Menü: Standardbereiche mit Icons; Unterseiten (öffnen, Zurück-Zeile, Zurück-Taste, Escape, ✕, `Tools.menu.open(id)`).
- Die Bausteine laufen über die vorhandenen axe-Prüfungen (hell, dunkel, Englisch).

### Pflege

- `AGENTS.md`, Abschnitt „Bedienelemente & Icons“: die Regeln in Kurzform.
- `template/` zeigt die Bausteine (Knopf mit Icon, `.seg`, `.empty-state`, `.notice`, `.step`, `.menu-list`, Menü-Bereich mit `data-icon`).

### Bewusste Ausnahmen

- **Nutzerinhalte bleiben, wie sie sind:** Emoji, die jemand in der Schatzsuche (Figuren, Stationen, Quiz-Antworten) oder in eigenen Datenquellen (`image-swipe`) eingibt; diese Stellen tragen `data-emoji-content`.
- **Daten ohne Anzeige:** die Farbzuordnung von Emoji in `treasure-hunt/puzzles.js` (färbt Quiz-Kacheln nach dem Emoji des Nutzers) und das Feld `emoji` in `quartet/decks.js` (bleibt für ältere Spielraum-Codes; angezeigt wird ein Tabler-Icon je Kartensatz).
- **Text zum Teilen:** Der Termin-Text von `calendar-events` für Messenger und Zwischenablage behält seine Symbole, weil er keine Oberfläche dieser App ist.
- **Typografische Zeichen** wie ✕/◯ (Spielsteine in `tic-tac-toe`), ✓ und ♥ in Zähltexten sind keine Emoji und bleiben.

---

## 7. Umsetzung in Schritten

Umgesetzt in dieser Reihenfolge, je Schritt eigene Commits; jede geänderte App mit `npm run test:app` geprüft und per Screenshot (375 px, hell/dunkel) angesehen.

1. **Grundlage (sichtbar nur in der Vorlage):** Sprite-Erzeugung, `Tools.icon`, Lexikon, Bausteine in `base.css`, `template/`, Tests, Abschnitt in `AGENTS.md`.
2. **Menü (wirkt auf alle Apps):** Icons für Standardbereiche, Installieren als Zeile ans Ende, `data-icon` für `data-menu`-Abschnitte, `.menu-list`, Unterseiten (`data-menu-page`). „Daten sichern & übertragen“ wird gleich zur Unterseite.
3. **Datei-Apps:** `audio-studio`, `pdf2word`, `video-to-audio`, `voice-transcriber`, `pdf-edit`, `pdf-viewer`, `image-converter`, `doc-scanner`, `video-analysis`, `securpharm-scanner` → `.dropzone`, `.step`, Knöpfe mit Icons, gesperrte Knöpfe mit Grund.
4. **Bühnen-Apps mit Werkzeugen:** `paint`, `mind-map`, `markdown-editor`, `loop-station`, `code-runner`, `business-card`, `calc-pad`, `songbook`, `piano`, `function-plotter`, `playlist-player` → `.toolbar`, kopierte SVGs durch das Sprite ersetzen.
5. **Spiele & Spaß:** `card-games`, `quartet`, `sea-battle`, `tic-tac-toe`, `rock-paper-scissors`, `reaction-game`, `dice-coin`, `lucky-wheel`, `raffle`, `spin-the-bottle`, `scoreboard`, `move-play`, `laser-mirrors`, `plush-puzzle`, `treasure-hunt`, `whip`, `whoopee-cushion`, `talking-animal`, `camera-effects`, `image-swipe`, `wind-instruments` → alle Emoji durch Tabler-Icons, eigene Illustrationen oder Text ersetzen (Leitlinie 5), `.seg`/`.tiles`, ein gemeinsamer Mehrspieler-Startbildschirm. `treasure-hunt` (221 Emoji, auch in Figuren und Stationen) bekommt dafür einen eigenen PR.
6. **Formular-Apps:** `api-check`, `brew-calculator`, `countdown`, `calendar-events`, `data-logger`, `reminders`, `rss-reader`, `qr-code`, `secret-santa`, `duty-roster`, `text-to-speech`, `marquee`, `ai-chat`, `sensors`, `cast-demo` → `.form-field` statt `.field`, `.seg`/`.chips`, `.notice`.

7. **Weitere Bausteine (zweiter Durchgang):** `.check` (41 Apps hatten ein eigenes), `Tools.confirm`/`Tools.prompt` statt der 80 Browser-Rückfragen, `Tools.undo` beim Löschen einzelner Einträge (`calc-pad`, `markdown-editor`, `code-runner`, `dice-coin`, `data-logger`), `dialog.dialog` für die eigenen Dialoge, `.list-rows` für Listen zum Verwalten, Schieberegler, `progress` und `.meter` zentral.

8. **Große Bildschirme (4c, geplant):** Bestandsaufnahme aller 99 Apps bei 768 und 1280 px (Startzustand): kein seitliches Scrollen, aber drei wiederkehrende Muster – einspaltige Karten-Apps auf 1100 px gestreckt (Hauptknopf über 1000 px breit, Textzeilen über 1000 px), Werkzeugleisten mit 2–5 Einträgen über die ganze Breite verteilt (bis 520 px je Eintrag), fehlende Tastenkürzel in Zeichen-Apps. Reihenfolge, je Schritt ein PR:
   1. **`base.css`, wirkt auf alle (umgesetzt):** ab 641 px `.toolbar`-Einträge höchstens 120 px breit, Leiste in Bühnen-Apps mittig, unter einem Ergebnis (in einer Karte) linksbündig (wie `paint`). Allgemeine Prüfung in `tests/ui.spec.mjs` bei 768 und 1280 px (kein seitliches Scrollen, Leisten-Einträge ≤ 120 px). Vorher/Nachher-Screenshots aller Apps; die Handy-Ansicht bleibt gleich. *Verworfen nach den Screenshots:* `.btn.block` global auf 480 px begrenzen (in normal breiten Karten passt der Knopf dann nicht mehr zu den Feldern, mittige Knöpfe rutschen aus der Mitte) und Fließtext global auf 70 Zeichen (verschiebt zentrierten Text, bricht kurze Hinweise um) – beides löst Schritt 2 über die Seitenbreite. Betrifft u. a. `mind-map`, `anatomy`, `planets`, `quantum-magnetism`, `songbook`, `voice-transcriber`, `securpharm-scanner`, `qr-code`, `mailto-generator`, `chain-transaction`, `sudoku`, `dice-coin`, `business-card`, `calendar-events`.
   2. **Seitenbreite nach Art der App (umgesetzt):** Baustein `main.cols` in `base.css` (Karten ab 861 px in zwei Spalten, `.full` über beide, auf dem Handy untereinander in DOM-Reihenfolge); die sechs Apps mit eigenem gleichem Zweispalten-CSS (`code-scanner`, `pdf2word`, `qr-code`, `text-to-speech`, `video-to-audio`, `voice-transcriber`) nutzen ihn jetzt. Schmal (760 px) mit einer Aufgabe: `beer-tally`, `split-costs`, `link-redirect`, `atomic-clock`, Vorlage `template/`. Zweispaltig mit fester Anordnung (`grid-template-areas`), jeweils mit geladener Datei angesehen: `doc-scanner` und `pdf-edit` (Hinzufügen und Speichern nebeneinander, Seiten darunter über die ganze Breite), `collage-maker` (Collage links, Anordnung und Speichern rechts), `audio-studio` (Bearbeiten mit breiter Wellenform und Speichern nebeneinander), `face-timelapse` (Fotos und Aussehen links, Vorschau rechts). `quantum-putt`: Schlag-Knopf daumengroß in der Mitte statt über 1256 px. *Bewusst breit gelassen:* `duty-roster` (der Wochenplan braucht die Breite). `tests/ui.spec.mjs` prüft bei 768 und 1280 px, dass kein `.btn.block` breiter als 860 px wird (Seiten bis 900 px wie `image-converter` und `reflex-party` bleiben so).
   3. **Mehr Inhalt statt mehr Rand (umgesetzt):** `markdown-editor` – dritte Darstellung „Beides“ ab 1100 px: Text links, mitlaufende schreibgeschützte Vorschau rechts (geschrieben wird im Text, ein Weg der Änderung; schmaler wieder nur Text). `pdf-viewer` – im Querformat ab 900 × 600 px zwei Seiten nebeneinander, so groß, dass beide ganz zu sehen sind, Anzeige „3–4 / 10“; Einstellung nur auf Geräten, deren Bildschirm das erreicht (Handys nie, auch nicht quer). `songbook` – Noten 1,25× ab 640 px, 1,5× ab 900 px Kartenbreite statt längerer Zeilen (lesbar am Notenständer). *Nebenbei behoben:* der wackelige Ausschnitt-Test in `pdf-viewer` – Chrome kodiert `canvas.toBlob()`/`convertToBlob()` nur in Leerlaufzeit, die teils nicht kam; jetzt sofort kodiert. Daraus der Standard `Tools.canvasBlob()` (`common.js`) für alle Apps, ESLint verbietet `toBlob`/`convertToBlob`.
   4. **Tastatur (umgesetzt):** Standard `Tools.undoKeys({ undo, redo })` in `common.js`: Strg/⌘+Z → Rückgängig, Strg/⌘+Umschalt+Z und Strg+Y → Wiederholen; übergeben werden die Knöpfe der App (ausgelöst nur, solange sichtbar und nicht gesperrt – dieselbe Logik wie auf dem Bildschirm), sie bekommen `aria-keyshortcuts`. Nicht in Textfeldern (eigenes Rückgängig des Browsers) und nicht bei offenem Dialog/Menü. Eingebaut in alle 14 Apps mit `#btnUndo`: `audio-studio`, `business-card`, `chess`, `dots-and-boxes`, `font-creator`, `four-in-a-row`, `image-swipe`, `loop-station`, `mind-map` (vorher nur mit Fokus auf der Karte), `pdf-edit`, `raffle`, `scoreboard`, `sudoku`, `tic-tac-toe`. `markdown-editor` und `code-editor` nutzen den Rückgängig-Speicher des Textfelds, dort wirkt Strg+Z schon. `paint` und `collage-maker` hatten zunächst gar kein Rückgängig; sie haben es inzwischen (Knöpfe, Wiederholen und Kürzel). `tests/ui.spec.mjs` prüft, dass jeder `#btnUndo`/`#btnRedo` das Kürzel hat.

   Gespeicherte Daten bleiben unverändert; jede geänderte App mit `npm run test:app` und Screenshots bei 375, 768 und 1280 px (hell/dunkel) geprüft – die Handy-Ansicht darf sich dabei nicht ändern.

Gespeicherte Daten und Schlüssel bleiben dabei unverändert; es ändert sich nur die Darstellung.

---

## 8. Entscheidungen

| Frage | Entscheidung | Umsetzung |
|---|---|---|
| Emoji in Kinder- und Spaß-Apps? | **Emoji werden nicht gebraucht** und fallen überall weg, auch in Kacheln und als Spielinhalt. | Leitlinie 5: Tabler-Icon → eigene Illustration → Text; Test „kein Emoji im sichtbaren Text“ |
| Werkzeugleiste immer beschriftet? | **Beschriftung nur, wenn Platz ist.** | `.toolbar` mit Wort ab 64 px je Eintrag, sonst nur Icon mit `aria-label` und `title` (Abschnitt 4); Knöpfe, Kacheln und Menüzeilen haben immer Text |
| Menü flach oder mit Unterseiten? | **Jeder Bereich ist eine Unterseite**, oben stehen nur Zeilen. | Abschnitt 5; eine Ebene; geprüft in `tests/menu.spec.mjs` |
| Anzahl der Schnellaktionen? | **Je nach Bedarf**, begrenzt durch den Platz. | Abschnitt 4a: Bedarfs- und Platzregel (Titel ≥ 96 px bei 375 px mit ↻), getestet |

---

## Anhang: Befunde je App (Kurzfassung)

| App | Auffälligkeiten | Maßnahmen |
|---|---|---|
| ai-chat | Warnung als Randbalken, Senden-Knopf blass | `.notice.warn`, `.btn.icon` mit `send` |
| api-check | dunkle eckige `.seg`, Hauptaktion schmal | `.seg`, `.btn.primary.block` |
| audio-studio | Ablagefläche ohne Icon, ▶ als Zeichen | `.dropzone`, `player-play` |
| brew-calculator | Tab-Pillen abgeschnitten, eigenes `.field` | umgesetzt: Werkzeugkasten (4b), `.input-unit`, `.calc-result` |
| business-card | Werkzeuge Text/Bild/QR als Text-Knöpfe | `.toolbar` bzw. Knöpfe mit Icons |
| calc-pad | gut; Tastenfeld mit eigenen Zeichen | Sprite statt kopierter SVGs |
| calendar-events | nur Text-Knöpfe | Hauptaktion mit Icon `calendar` |
| camera-effects | Tabs mit Emoji, Effekt-Kacheln Emoji | `.seg` mit `palette` / `mood-smile` / `user-scan`, `.tiles` mit Tabler-Icons |
| card-games, quartet, sea-battle | Startbildschirm ähnlich, aber nicht gleich | gemeinsamer Mehrspieler-Start mit `device-desktop` / `devices` / `scan` |
| cast-demo | ok | `.seg` |
| code-runner | Werkzeugleiste mit Textzeichen `⇥ ( ) [ ]` | `.toolbar` (Zeichen als Inhalt erlaubt, aber gleiche Größe) |
| countdown | Ergebnis-Einheiten als Pillen | `.chips` |
| data-logger | Hauptaktion schmal mit „+“ als Text | `plus`, `.block` |
| dice-coin | Emoji in Umschalter | `.seg` mit `dice-5` / `coin` |
| doc-scanner | großer Primärknopf statt Ablagefläche | `.dropzone` + Kamera-Knopf |
| duty-roster | Ansichten als Pillen, grauer Hinweis | `.chips`, `.notice.info` |
| function-plotter | +/− als Text, Emoji im Code | `zoom-in` / `zoom-out` |
| image-converter | Ablagefläche mit Knopf darin | `.dropzone` |
| image-swipe | ♥ als Zeichen | `heart`; das Emoji-Beispiel bleibt (Datensatz, `data-emoji-content`) |
| laser-mirrors | ⚡ Laser-Knopf | `.btn` mit Tabler-Icon |
| loop-station | 🔴 Aufnehmen, ▶️ Start, Emoji im Leerzustand | `player-record`, `player-play`, `.toolbar`, `.empty-state` mit `vinyl` |
| lucky-wheel, raffle | gut | Sprite |
| markdown-editor | Formatierung ohne Beschriftung | erledigt: `.toolbar` mit 4 Werkzeugen + „Mehr“ (`.toolbar-more`) |
| marquee | ok | `.seg` |
| mind-map | Werkzeugleiste schon vorbildlich | als Vorlage für `.toolbar` |
| move-play | 👤/👥 im Umschalter, Emoji in Spielkarten | `.seg` mit `user` / `users`, Spielkarten mit Tabler-Icons |
| paint | Werkzeugleiste ohne Beschriftung, Teilen-Icon abweichend | `.toolbar`, `share` |
| pdf-edit, pdf2word, video-to-audio, voice-transcriber | blass gesperrte Hauptaktion ohne Grund | gesperrt + `.notice.info`, `.dropzone`, `.step` |
| pdf-viewer | drei Kopfleisten-Aktionen, Menü-Aktionen verstreut, lange Einstellungen | `.menu-list`, Einstellungen als Unterseite; Kopfleiste bleibt bei drei (passt laut Platzregel) |
| piano, songbook | Player-Leiste eigen | gemeinsame Player-Leiste (`player-*`) |
| playlist-player | gut, nutzt schon `.form-field` | Sprite |
| plush-puzzle | ▶ als Zeichen | `player-play` |
| qr-code | zweizeiliges Segment „Link / Text“ | `.seg` mit Icons (`link`, `wifi`, `address-book`) |
| reaction-game | Emoji in Spielauswahl (🔨 💡 🦟) | `.seg` mit `hammer` / `bulb` / `bug` |
| reminders | 🔕-Status | `.notice.warn` mit `bell-off` |
| rock-paper-scissors | 🖥️/📱/🎲/🧠 in Umschaltern, Emoji-Handzeichen | `.seg` mit `device-desktop` / `users` / `dice-5` / `brain`; Handzeichen als Tabler-Icons `hand-two-fingers` (Schere), `hand-grab` (Stein), `hand-stop` (Papier); Echse und Spock als eigene Illustrationen (Tabler hat dafür keine Handzeichen) |
| rss-reader | gut, nutzt schon `.form-field` | Knöpfe mit Icons |
| scoreboard | Sportarten mit Emoji | `ball-football`, `ping-pong`, `ball-tennis`, `target`; ohne passendes Icon nur Text |
| secret-santa | 🎁 Knopf | Hauptaktion mit `gift` |
| securpharm-scanner | Schritte, gut | `.seg`, `.step` |
| sensors | Kacheln mit Tabler-Icons – vorbildlich | Vorlage des Werkzeugkastens (4b), nutzt jetzt `base.css` und `toolbox.js` |
| spin-the-bottle | 🍾 Drehen | `rotate-clockwise` |
| talking-animal, whip, whoopee-cushion | 🎤 / 📳 / 🔁 in Bedienknöpfen, Emoji-Kacheln für Stimmen/Geräusche | `microphone`, `device-mobile-vibration`, `repeat`; Kacheln mit Tabler-Icons (z. B. `mouse`, `robot`, `alien`, `wind`, `droplet`, `cloud-storm`, `dice-5`) |
| text-to-speech | ▶ als Zeichen | `player-play` |
| tic-tac-toe | 👥 / 🤖 | `users` / `device-desktop` |
| treasure-hunt | 221 Emoji, auch ➕ 📂 ✏️ in Knöpfen | Knöpfe und Inhalt auf Tabler-Icons (`map-2`, `map-pin`, `compass`, `key`, `trophy`, `swords`, `bolt`, `confetti`) bzw. Illustrationen, eigener PR |
| video-analysis | Primärknopf statt Ablagefläche | `.dropzone` + Aufnehmen |
| wind-instruments | Pillen-Tabs | `.chips` |
