# Bücher lesen – Architektur

E-Book-Leser für EPUB-Dateien mit gemeinfreien Klassikern und Wikisource-Suche. Statisch, ohne Server, ohne Fremdbibliothek, offline nutzbar. (Diese Datei wird nicht veröffentlicht.)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Bibliothek (Bühne), Leser mit Kopfleiste und unterer Leiste, Dialoge Inhalt/Lesezeichen, Suche, Buchinfo; Menü-Unterseiten „Bücher hinzufügen“ und Einstellungen |
| `epub.js` | `Epub` – ZIP lesen/schreiben (`DecompressionStream`/`CompressionStream`, CRC32), EPUB öffnen (container.xml, OPF, EPUB3-nav, EPUB2-NCX, Cover, DRM-Erkennung über `encryption.xml`), Kapitel als sicheres DOM (`sanitize`), EPUB3 schreiben (`build`). Kein App-DOM. |
| `wikisource.js` | `Wikisource` – MediaWiki-API (Suche, `action=parse`), Aufräumen der Seiten (Datenkasten, Seitenzahlen, Bilder), Werk aus Unterseiten oder Kapitelmarken, Modell für `Epub.build` |
| `read-aloud.js` | `ReadAloud` – Sätze eines Kapitels in Lesereihenfolge mit ihrer Stelle im Text (`Range`), Markierung (CSS Custom Highlight, sonst der ganze Absatz). Kein App-Zustand. |
| `tts-worker.js` | Worker für die KI-Stimmen (`assets/shared/onnx-tts.js`) |
| `app.js` | Bibliothek, Leser (Scrollen/Blättern), Inhalt, Lesezeichen, Suche, Einstellungen, Wikisource-/URL-Formular, WebMCP |
| `classics/*.epub` | 25 Klassiker zum Start (zusammen ca. 4 MB), offline im Service Worker |

## Entscheidungen

- **Keine EPUB-Bibliothek.** epub.js/foliate-js bringen viel mehr mit als nötig (und Iframes/eval-Wege). Ein EPUB ist ein ZIP mit XHTML; Entpacken kann der Browser selbst (`DecompressionStream('deflate-raw')`). Grenzen gegen ZIP-Bomben in `Epub.LIMITS`.
- **Kapitel werden nachgebaut, nie eingesetzt.** `sanitize` übernimmt nur Elemente einer Positivliste, keine Attribute außer Sprungzielen (`id` mit Präfix `s<i>-`), `alt`, Tabellen-`colspan`/`rowspan`, `ol start` und Ausrichtung (als Klassen `ta-c`/`ta-r`). Kein Buch-CSS, keine Skripte, keine Formulare, keine Iframes. Bilder als `blob:`-URLs aus dem ZIP, Links im Buch per `data-section`/`data-target`, fremde Links mit `target=_blank` und `rel=noopener noreferrer`. Inline-Handler werden vor dem `DOMParser` aus dem Text entfernt, sonst meldet Chrome CSP-Verstöße schon beim Parsen.
- **Leseposition = Block-Index** (n-tes Blockelement im Kapitel) plus Kapitel, nicht Pixel – bleibt bei anderer Schrift, Größe und Bildschirmbreite gültig. Fortschritt in Prozent gewichtet die Kapitel nach ihrer Größe im ZIP.
- **Blättern mit CSS-Spalten** (`column-width` = Seitenbreite, `scrollLeft` in Seitenschritten; ab 900 px zwei Spalten). Tippen links/rechts blättert, Mitte zeigt/verbirgt die Leisten, Wischen blättert.
- **Vorlesen** (`SpeechUI`) beginnt beim ersten sichtbaren Satz und geht kapitelweise bis zum Buchende. Der Text im DOM bleibt unverändert: Markiert wird über einen `Range`, dessen Stelle ohne Leerraum gezählt wird, weil `Speech.splitText` Leerraum zusammenfasst. Die Ansicht folgt nur, solange der zuletzt gelesene Satz zu sehen ist. Jeder andere Sprung (`showSection` ohne `aloud`) beendet das Vorlesen. Nicht als WebMCP-Werkzeug.
- **Speicher:** EPUB-Dateien und Cover über `Tools.keep` (`book-<id>.epub`, `cover-<id>.jpg`), Bibliothek, Positionen, Lesezeichen, Einstellungen in `book-reader.library.v1`, `.progress.v1`, `.bookmarks.v1`, `.settings.v1`. Ohne Cache Storage bleiben Bücher nur bis zum Neuladen (`memFiles`). Löschen sofort mit „Rückgängig“; die Datei geht erst nach 8 s (oder beim nächsten Start, `tidyKept`).
- **Gemeinfreie Bücher:** Wikisource (de/en) erlaubt CORS (`origin=*`), Project Gutenberg nicht – deshalb erklärt die Hilfe, das EPUB im Browser zu laden und dann zu öffnen. „Von Adresse laden“ (`tool:connect`) holt EPUBs von Servern mit CORS-Freigabe, nur nach Knopfdruck, ohne Cookies. Wikisource antwortet bei vielen Anfragen mit 429 – `api()` wartet dann (Retry-After) und versucht es bis zu dreimal; zwischen Unterseiten 200 ms Pause, höchstens 150 Kapitel.
- **Klassiker** – alle mit dem Code der App erzeugt (`Epub.open`/`Epub.sanitize` lesen, `Epub.build` schreibt), nur Text, keine Bilder:
  - *Die Verwandlung*, *Das Urteil* (Kafka), *Immensee* (Storm): aus de.wikisource mit `Wikisource.fetchBook`.
  - *Grimms Märchen* (Project Gutenberg #77905), *Hauffs Märchen* (#6638 + #6640, die Almanache 1826 und 1828), *Ludwig Bechsteins Märchenbuch* (#63465), Luthers *Geistliche Lieder* (#47861): EPUB von gutenberg.org, in einer Playwright-Seite mit `Epub.open` gelesen; Gutenberg-Kopf/-Fuß (`#pg-header`, `#pg-footer`), Bilder, Abbildungen und Links entfernt, `Epub.sanitize`, ein Kapitel je `h2`; Inhaltsverzeichnisse, Transkriptionshinweise und Nachworte weggelassen. Ohne jeden Hinweis auf Project Gutenberg im Buch (dann gilt deren Markenlizenz nicht; Quellen nur in der Hilfe und hier). Grimm alphabetisch statt in der Reihenfolge des Herausgebers (Ausgabe 1921). Einzelheiten: Grimm-Abschnitt 17 hat die Überschrift „Tischchen deck dich …“ nur als Zierzeile, doppelte Titel („Das kalte Herz“) bekommen die Abteilung aus dem `h3`.
  - *Lutherbibel 1912* (eBible.org `deu1912`, public domain): aus dem XHTML je Buch neu gesetzt – `div.psalmlabel` → `h3` „Kapitel n“/„Psalm n“ mit `id="k<n>"`, `div.p`/`div.q` → Absätze, Versnummern als `<sup>`, oben je Buch eine Zeile Kapitel-Links; die Kapitel stehen als Unterpunkte im Inhalt (`chapters[].sub` in `Epub.build`). Prüfsumme der Struktur: 66 Bücher, 1189 Kapitel, 31 102 Verse. Tippfehler der Vorlage „1. Chonik“ korrigiert.
  - *Schullektüren* (Auswahl nach Lektürelisten für Niedersachsen, ungekürzt): aus der Vorlage je Kapitel sauberes HTML erzeugt, `Epub.build` schreibt das Buch; danach alle Wörter mit der Vorlage verglichen (es fehlen nur Titelei, Inhaltsverzeichnis und Hinweise der Quelle). Dramen: ein Kapitel je Akt, Szenen als Unterpunkte (`sub`), Sprecher fett, Bühnenanweisungen kursiv, Verse mit `<br>`.
    - TextGrid Repository (TEI, CC BY 3.0 DE, Kennung in `dc:source`/`dc:rights` des Buchs): *Der Runenberg* (wczw.0), *Des Lebens Überfluß* (wdt6.0), *Die Bergwerke zu Falun* (q5tf.0), *Kleider machen Leute* (qs8d.0), *Der Schimmelreiter* (vtb3.0), *Nathan der Weise* (rkpt.0), *Wilhelm Tell* (tz0c.0), *Robinson Crusoe* (m9v9.0, Übersetzung Konstanz 1829). Falun: Verweis auf eine Fußnote, die in der Vorlage fehlt, entfernt.
    - Project Gutenberg: *Tonio Kröger* (#23313), *Der zerbrochne Krug* (#6647), *Woyzeck* (#5322), *Macbeth* (#1533), *Romeo and Juliet* (#1513), *A Christmas Carol* (#46), *Treasure Island* (#120), *Dr Jekyll and Mr Hyde* (#43), *The Great Gatsby* (#64317). *Woyzeck* liegt dort ohne Umlaute vor (`ae`, `ss`): Umlaute und ß wortweise wiederhergestellt (alte Rechtschreibung), offensichtliche Tippfehler korrigiert.
  - **Rechte (Stand 2026):** Texte der Autoren gemeinfrei (Thomas Mann, † 1955, seit 1.1.2026). Nicht übernommen: *Die Schatzinsel* auf Deutsch (bei den frei verfügbaren Fassungen – Drei Masken 1922, Hesse & Becker – ist der Übersetzer nicht genannt, die Schutzfrist also unklar), Bilder der Grimm-Ausgabe von Dora Polster († 1958, in der EU geschützt bis Ende 2028), Andersen-Ausgabe #19163 (Bearbeitung von Paul Arndt, Lebensdaten unklar). Hauff 1827 (#6639) liegt nur als Text ohne Kapitelmarken vor.
  - Neuer Klassiker: Datei nach `classics/`, in `CLASSICS` (app.js) Datei, Titel, Autor und den `dc:identifier` des Buchs und die Gruppe (`GROUPS`) eintragen (daran erkennt die App, ob er schon in der Bibliothek ist); Test „the bundled classics are text only“ ergänzen.
- **Suche** über alle Kapitel als Text (Wörter mit beliebigem Leerraum dazwischen, ohne Groß/Klein), höchstens 300 Treffer; der gewählte Treffer wird im Kapitel mit `<mark>` markiert.

## Tests

`tests/book-reader.spec.mjs` mit Testbüchern aus `tests/fixtures/book-reader/make.py` (Python `zipfile`, unabhängig vom EPUB-Schreiber der App) und einer nachgebildeten Wikisource-API; WebMCP in `tests/webmcp.spec.mjs`.

## Ideen für später

- Optionaler CORS-Proxy (Einstellung, wie `rss-reader`) für Project Gutenberg.
- Notizen/Markierungen im Text, Export als Text.
