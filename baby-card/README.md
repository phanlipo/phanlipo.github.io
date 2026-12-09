# Baby-Dankeskarte (`baby-card`)

Vorderseite einer Dankeskarte zur Geburt im Postkartenformat: Foto, Angaben, Design → JPG (300 dpi), PDF, Drucken.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche, Angaben (Texte der Karte in der App-Sprache), Foto (Tools.keep), Ziehen/Vergrößern des Ausschnitts, Export (JPG, PDF über pdf-lib, Drucken, Teilen), WebMCP |
| `designs.js` | Zeichnen ohne DOM (`BabyCard.draw`): zehn Designs, Farbpaletten, Schriften, Textsatz, der bis zum Passen verkleinert |
| `heic-worker.js` | HEIC-Decoder (gemeinsamer Code in `assets/shared/`) |

## Entscheidungen

- **Eine Zeichenfunktion für alles:** Vorschau, Design-Kacheln und Export rufen dieselbe Funktion mit anderer Pixelgröße auf; alle Maße hängen an `u` = 1 % der kürzeren Kartenseite. Deshalb sieht das gespeicherte Bild genau wie die Vorschau aus.
- **Text passt immer:** `stack` legt Überschrift, Name, Angaben, Text und Gruß in eine Box und verkleinert alle Größen gemeinsam, bis alles passt. Überschrift und Name brechen nie um, sondern werden einzeln kleiner. Werte wie „52 cm“ trennen nicht (geschützte Leerzeichen).
- **Ausschnitt:** `photo.x/y` ist die Mitte des sichtbaren Teils (Bruchteil des Fotos), `zoom` ≥ 1 auf „cover“. `coverRect` begrenzt die Mitte, damit nie Rand sichtbar wird; die Seite nutzt dieselbe Funktion beim Ziehen.
- **Beschnittzugabe:** Die Leinwand ist 3 mm je Seite größer, der Ursprung liegt auf der Schnittkante. Hintergründe und Fotos, die an den Rand stoßen, laufen weiter (`bleedRect`), der gewählte Ausschnitt bleibt gleich. Im PDF stehen `TrimBox`/`BleedBox`.
- **A4:** zwei Karten mit Schnittmarken (quer: untereinander auf A4 hoch, hoch: nebeneinander auf A4 quer), ohne Beschnittzugabe.
- **Gespeicherte Standardtexte:** Überschrift und Dankestext sind `null`, solange sie niemand ändert, und werden beim Anzeigen in der App-Sprache eingesetzt.
- **Symbole** (Kalender, Wecker, Gewicht, Lineal, Ort) sind eigene Linienzeichnungen in `icon()`, keine Icon-Schrift; gesperrte Großbuchstaben zeichnet `fillSpaced` Buchstabe für Buchstabe (ohne `letterSpacing`, das nicht jeder Browser kann).
- **Verzierungen** (Sterne, Herzen) kommen aus einem festen Zufallsgenerator und lassen Foto und Textbox frei.
