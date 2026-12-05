# Bücher lesen – Architektur

E-Book-Leser für EPUB-Dateien mit gemeinfreien Klassikern und Wikisource-Suche. Statisch, ohne Server, ohne Fremdbibliothek, offline nutzbar. (Diese Datei wird nicht veröffentlicht.)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Bibliothek (Bühne), Leser mit Kopfleiste und unterer Leiste, Dialoge Inhalt/Lesezeichen, Suche, Buchinfo; Menü-Unterseiten „Bücher hinzufügen“ und Einstellungen |
| `epub.js` | `Epub` – ZIP lesen/schreiben (`DecompressionStream`/`CompressionStream`, CRC32), EPUB öffnen (container.xml, OPF, EPUB3-nav, EPUB2-NCX, Cover, DRM-Erkennung über `encryption.xml`), Kapitel als sicheres DOM (`sanitize`), EPUB3 schreiben (`build`). Kein App-DOM. |
| `wikisource.js` | `Wikisource` – MediaWiki-API (Suche, `action=parse`), Aufräumen der Seiten (Datenkasten, Seitenzahlen, Bilder), Werk aus Unterseiten oder Kapitelmarken, Modell für `Epub.build` |
| `app.js` | Bibliothek, Leser (Scrollen/Blättern), Inhalt, Lesezeichen, Suche, Einstellungen, Wikisource-/URL-Formular, WebMCP |
| `classics/*.epub` | Vier Klassiker zum Start, offline im Service Worker |

## Entscheidungen

- **Keine EPUB-Bibliothek.** epub.js/foliate-js bringen viel mehr mit als nötig (und Iframes/eval-Wege). Ein EPUB ist ein ZIP mit XHTML; Entpacken kann der Browser selbst (`DecompressionStream('deflate-raw')`). Grenzen gegen ZIP-Bomben in `Epub.LIMITS`.
- **Kapitel werden nachgebaut, nie eingesetzt.** `sanitize` übernimmt nur Elemente einer Positivliste, keine Attribute außer Sprungzielen (`id` mit Präfix `s<i>-`), `alt`, Tabellen-`colspan`/`rowspan`, `ol start` und Ausrichtung (als Klassen `ta-c`/`ta-r`). Kein Buch-CSS, keine Skripte, keine Formulare, keine Iframes. Bilder als `blob:`-URLs aus dem ZIP, Links im Buch per `data-section`/`data-target`, fremde Links mit `target=_blank` und `rel=noopener noreferrer`. Inline-Handler werden vor dem `DOMParser` aus dem Text entfernt, sonst meldet Chrome CSP-Verstöße schon beim Parsen.
- **Leseposition = Block-Index** (n-tes Blockelement im Kapitel) plus Kapitel, nicht Pixel – bleibt bei anderer Schrift, Größe und Bildschirmbreite gültig. Fortschritt in Prozent gewichtet die Kapitel nach ihrer Größe im ZIP.
- **Blättern mit CSS-Spalten** (`column-width` = Seitenbreite, `scrollLeft` in Seitenschritten; ab 900 px zwei Spalten). Tippen links/rechts blättert, Mitte zeigt/verbirgt die Leisten, Wischen blättert.
- **Speicher:** EPUB-Dateien und Cover über `Tools.keep` (`book-<id>.epub`, `cover-<id>.jpg`), Bibliothek, Positionen, Lesezeichen, Einstellungen in `book-reader.library.v1`, `.progress.v1`, `.bookmarks.v1`, `.settings.v1`. Ohne Cache Storage bleiben Bücher nur bis zum Neuladen (`memFiles`). Löschen sofort mit „Rückgängig“; die Datei geht erst nach 8 s (oder beim nächsten Start, `tidyKept`).
- **Gemeinfreie Bücher:** Wikisource (de/en) erlaubt CORS (`origin=*`), Project Gutenberg nicht – deshalb erklärt die Hilfe, das EPUB im Browser zu laden und dann zu öffnen. „Von Adresse laden“ (`tool:connect`) holt EPUBs von Servern mit CORS-Freigabe, nur nach Knopfdruck, ohne Cookies. Wikisource antwortet bei vielen Anfragen mit 429 – `api()` wartet dann (Retry-After) und versucht es bis zu dreimal; zwischen Unterseiten 200 ms Pause, höchstens 150 Kapitel.
- **Klassiker** wurden mit dem eigenen Code (`Wikisource.fetchBook` + `Epub.build`) aus de.wikisource erzeugt: Die Verwandlung, Das Urteil (Kafka), Immensee (Storm), Die Bremer Stadtmusikanten (Grimm, Fassung 1857). Neu erzeugen: Seite im Browser öffnen, über „Bücher hinzufügen“ → Wikisource suchen, das Buch in der Bibliothek speichern und die Datei nach `classics/` legen; in `CLASSICS` (app.js) Datei, Titel, Autor und `urn:wikisource:<lang>:<Titel>` eintragen.
- **Suche** über alle Kapitel als Text (Wörter mit beliebigem Leerraum dazwischen, ohne Groß/Klein), höchstens 300 Treffer; der gewählte Treffer wird im Kapitel mit `<mark>` markiert.

## Tests

`tests/book-reader.spec.mjs` mit Testbüchern aus `tests/fixtures/book-reader/make.py` (Python `zipfile`, unabhängig vom EPUB-Schreiber der App) und einer nachgebildeten Wikisource-API; WebMCP in `tests/webmcp.spec.mjs`.

## Ideen für später

- Vorlesen über `assets/shared/speech.js` (Satz für Satz mit Markierung).
- Optionaler CORS-Proxy (Einstellung, wie `rss-reader`) für Project Gutenberg.
- Notizen/Markierungen im Text, Export als Text.
