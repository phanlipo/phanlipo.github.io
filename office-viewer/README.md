# Office ansehen – Aufbau

Zeigt Word-, Excel- und PowerPoint-Dateien und ihre OpenDocument-Gegenstücke an, **ohne Bibliothek** und ohne Upload. Ziel ist eine gut lesbare Annäherung, kein originalgetreues Layout (dafür bräuchte es LibreOffice als WebAssembly, > 100 MB).

| Datei | Aufgabe |
|---|---|
| `core.js` | `window.Office`: ZIP-Leser (`DecompressionStream('deflate-raw')`), Compound-File-Leser (alte Binärformate), XML-Helfer ohne Namensraum-Präfixe, Einheiten (EMU, Twip, cm/pt), Farben (Theme-Farben mit lumMod/tint), Excel-Zahlenformate (`formatNumber`), Beschreibung der Modelle |
| `ooxml.js` | DOCX (Formatvorlagen-Kette, Nummerierung, Tabellen mit verbundenen Zellen, Bilder, Fußnoten), XLSX (Shared Strings, Zellformate, Füllfarben, Spaltenbreiten), PPTX (Master → Layout → Folie, Platzhalter-Positionen und Textstile geerbt, Gruppen, Tabellen) |
| `odf.js` | ODT, ODS, ODP und flache `.fodt/.fods/.fodp`: Stile über `parent-style-name`, Listen, Tabellen; ODS nimmt den gespeicherten Anzeigetext der Zellen |
| `legacy.js` | DOC (nur Text aus der Piece Table), XLS (BIFF8-Zellen, SST über CONTINUE, Zahlenformate, Füllfarben), PPT (Text je Folie über Persist-Verzeichnis), RTF, CSV/TSV |
| `read.js` | Format am **Inhalt** erkennen (nicht an der Endung), passenden Leser aufrufen; `Office.text()` für WebMCP |
| `index.html` | Oberfläche: Öffnen, Darstellung der drei Modelle, Tabellenblätter, Folien-Skalierung, PDF über den Druckdialog, Behalten der Datei, WebMCP |

## Modelle

Alle Leser liefern eines von drei einfachen Modellen (Kommentar am Ende von `core.js`): `doc` (Absätze mit Läufen, Tabellen, Seitenumbrüche), `sheet` (Blätter mit Zellen als Anzeigetext) oder `slides` (Folien mit absolut positionierten Elementen in px bei 96 dpi, Schriftgrößen in pt). Die Seite baut daraus DOM – **nie HTML aus der Datei**: Text per `textContent`, Farben nur als geprüftes `#rrggbb`, Links nur `http(s)`/`mailto`, Schriftnamen von Sonderzeichen befreit. Bilder werden zu `blob:`-URLs (CSP `img-src blob:`), beim Schließen freigegeben. EMF/WMF können Browser nicht anzeigen → Platzhalter.

## PDF

Der Druckdialog des Browsers erzeugt das PDF („Als PDF speichern“) – echter Text, keine Bibliothek. `@page` bekommt die Seitengröße und Ränder der Datei (Text), die Foliengröße (eine Folie je Seite) bzw. A4 quer (Tabellen, alle Blätter). Der Seitentitel ist während des Druckens der Dateiname.

## Grenzen

Fester Seitenumbruch nur, wo die Datei einen setzt; Kopf-/Fußzeilen, Textumfluss, Diagramme, SmartArt, bedingte Formatierung und Formelberechnung fehlen. Große Tabellen: 5.000 Zeilen × 200 Spalten beim Lesen, höchstens 150.000 Zellen im DOM. ZIP-Einträge bis 150 MB, entpackt zusammen bis 400 MB (Schutz vor ZIP-Bomben). Verschlüsselte Dateien (OOXML in CFB mit `EncryptionInfo`, DOC/XLS mit Verschlüsselungs-Flag) werden erkannt und abgelehnt.

## Testdateien

`tests/fixtures/office/make.py` erzeugt DOCX/XLSX/PPTX mit python-docx, openpyxl und python-pptx und lässt LibreOffice daraus ODT/DOC/RTF, ODS/XLS und ODP/PPT machen.
