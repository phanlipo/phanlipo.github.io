# Liederbuch

Lieder: `assets/shared/songs.js` (Format und Regeln im Kopf der Datei), Auswahl: `assets/shared/song-picker.js` (auf `picker.js`, Baustein „Große Auswahl“ in `UI-KONZEPT.md`). Alles nutzen auch Karaoke und Klavier.

## Nationalhymnen: Stand und nächste Schritte

Nur aufnehmen, wenn Melodie **und** Text gemeinfrei sind (alle Urheber über 70 Jahre tot; sind Text und Musik füreinander geschrieben, zählt der zuletzt Verstorbene, § 65 Abs. 3 UrhG). Keine Melodie aus dem Gedächtnis: immer gegen eine Quelle prüfen.

- **Drin:** Deutschland, Frankreich, Vereinigtes Königreich (England), USA, Niederlande, Belgien, Spanien (ohne Text), Südafrika (nur Sontongas „Nkosi Sikelel’ iAfrika“; „Die Stem“ ist geschützt, Komponist † 1977), Österreich (Wortlaut von 1947), Schweiz, Dänemark, Schweden, Finnland (schwedisches Original), Polen, Slowakei, Ungarn, Italien, Griechenland, Israel, Japan (die letzten drei in lateinischer Umschrift), Australien (Originaltext von 1878), Kanada (französisches Original), Indonesien, Tschechien, Albanien, Neuseeland (englisch), Ukraine (lateinische Umschrift), Vatikan (Hymnus von Gounod, ohne Text), Mexiko (Refrain).
- **Erlaubt, Silben noch nicht belegt:** Indien (Tagore † 1941; „Uchhala jaladhi taranga“ hat in der Quelle weniger Noten als Silben), Kroatien, Andorra, Isle of Man (die oberste Spur der Datei ist nicht die Melodie). Erst mit einer Quelle, die Text und Noten verbindet; in den Wikipedia-Artikeln (Kroatien: en, hr, it) steht keine.
- **Erlaubt, Melodie ungeklärt:** San Marino (ohne Text; die Quelle notiert an zwei Stellen F statt des erwarteten Fis, erst mit einer zweiten Quelle).
- **Erlaubt, Noten fehlen:** Argentinien (Wikipedia en, es, it: kein Notensatz).
- **Quellen außerhalb der Sammlung:** Tschechien: Commons, „Notový záznam české státní hymny Kde domov můj.pdf“ (LilyPond-Quelltext auf der Seite); Ukraine: ru.wikisource, „Гимн Украины“; Neuseeland: flutetunes.com (MIDI).
- **Nicht aufnehmen:** Pakistan (Textdichter † 1982), Malaysia (Text aus den 1950er-Jahren, Rechte ungeklärt), China (Textdichter † 1968), Russland (Textdichter † 2009). Vatikan höchstens ohne Text.
- **Quelle für weitere Länder:** 36 MIDI-Dateien aus [anthem-scores, CREDITS.md](https://github.com/MarianBecher/anthem-scores/blob/main/CREDITS.md) (ohne Argentinien und Neuseeland). Wikimedia drosselt Cloud-Umgebungen (HTTP 429), deshalb auf dem eigenen Rechner laden, **außerhalb des Repos** (nichts davon einchecken); bei Fehlern einfach noch einmal starten:

```bash
mkdir -p hymnen && cd hymnen &&
curl -fsSL -o CREDITS.md https://raw.githubusercontent.com/MarianBecher/anthem-scores/refs/heads/main/CREDITS.md &&
sed -nE 's/^- \*\*([A-Z-]+)\*\*.*MIDI: ([^ ?]+).*/\1 \2/p' CREDITS.md | while read -r land url; do
  [ "$(head -c 4 "$land.mid" 2>/dev/null)" = MThd ] && continue
  curl -fsSL --retry 5 -o "$land.mid" "$url" </dev/null && echo "ok      $land" || echo "FEHLER  $land"
  sleep 5
done; cd .. && zip -r hymnen.zip hymnen && echo "$(ls hymnen/*.mid | wc -l) von 36 Dateien"
```

Die Wikipedia-Seiten in CREDITS.md enthalten oft einen Notensatz (`<score>`, abrufbar mit `&action=raw`) mit Silben unter den Noten – die beste Quelle für die Zuordnung.

Danach je Land: Rechte prüfen, Melodie nach C-Dur übertragen, Silben den Noten zuordnen (eine Silbe, `_` oder `*` je Note), Eintrag `hymne-<land>` in der Gruppe `anthems`, Anzahl in `karaoke/README.md` anpassen, `node scripts/build.mjs`, Tests für songbook, karaoke und piano.

Offline geprüft (von Hand per Playwright, Dezember 2026): Alle drei Apps laden ohne Netz, die Auswahl im Liederbuch öffnet und zeichnet eine Hymne. Offen: Der Test „is an installable PWA and works offline“ brach im Chromium der Cloud-Umgebung und lokal unter Windows (Chromium 1217 statt der passenden Version) bei allen geprüften Apps mit `in-incognito` ab, auch bei einer unveränderten.
