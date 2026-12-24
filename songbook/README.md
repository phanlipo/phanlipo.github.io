# Liederbuch

Lieder: `assets/shared/songs.js` (Format und Regeln im Kopf der Datei), Auswahl: `assets/shared/picker.js` (Baustein „Große Auswahl“ in `UI-KONZEPT.md`). Beides nutzen auch Karaoke und Klavier.

## Nationalhymnen: Stand und nächste Schritte

Nur aufnehmen, wenn Melodie **und** Text gemeinfrei sind (alle Urheber über 70 Jahre tot; sind Text und Musik füreinander geschrieben, zählt der zuletzt Verstorbene, § 65 Abs. 3 UrhG). Keine Melodie aus dem Gedächtnis: immer gegen eine Quelle prüfen.

- **Drin:** Deutschland, Frankreich, Vereinigtes Königreich (England), USA, Niederlande, Belgien, Spanien (ohne Text), Südafrika (nur Sontongas „Nkosi Sikelel’ iAfrika“; „Die Stem“ ist geschützt, Komponist † 1977).
- **Erlaubt, Noten fehlen:** Indien (Tagore † 1941), Australien (McCormick † 1916; nur der Originaltext, am heutigen Text beansprucht der Staat Rechte), Argentinien, Neuseeland.
- **Nicht aufnehmen:** Pakistan (Textdichter † 1982), Malaysia (Text aus den 1950er-Jahren, Rechte ungeklärt), China (Textdichter † 1968), Russland (Textdichter † 2009). Vatikan höchstens ohne Text.
- **Quelle für weitere Länder:** 36 MIDI-Dateien aus [anthem-scores, CREDITS.md](https://github.com/MarianBecher/anthem-scores/blob/main/CREDITS.md) (ohne Argentinien und Neuseeland). Wikimedia drosselt Cloud-Umgebungen (HTTP 429), deshalb auf dem eigenen Rechner laden und hochladen; bei Fehlern einfach noch einmal starten:

```bash
mkdir -p hymnen && cd hymnen &&
curl -fsSL -o CREDITS.md https://raw.githubusercontent.com/MarianBecher/anthem-scores/refs/heads/main/CREDITS.md &&
sed -nE 's/^- \*\*([A-Z-]+)\*\*.*MIDI: ([^ ?]+).*/\1 \2/p' CREDITS.md | while read -r land url; do
  [ "$(head -c 4 "$land.mid" 2>/dev/null)" = MThd ] && continue
  curl -fsSL --retry 5 -o "$land.mid" "$url" </dev/null && echo "ok      $land" || echo "FEHLER  $land"
  sleep 5
done; cd .. && zip -r hymnen.zip hymnen && echo "$(ls hymnen/*.mid | wc -l) von 36 Dateien"
```

Danach je Land: Rechte prüfen, Melodie nach C-Dur übertragen, Silben den Noten zuordnen (eine Silbe, `_` oder `*` je Note), Eintrag `hymne-<land>` in der Gruppe `anthems`, Anzahl in `karaoke/README.md` anpassen, `node scripts/build.mjs`, Tests für songbook, karaoke und piano.

Offen: Die Auswahl offline testen. Der Test „is an installable PWA and works offline“ brach im Chromium der Cloud-Umgebung bei allen geprüften Apps mit `in-incognito` ab, auch bei einer unveränderten.
