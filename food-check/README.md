# Lebensmittel-Check

Gleicht die Zutaten eines Produkts mit einem persönlichen Profil ab (14 EU-Hauptallergene, Unverträglichkeiten und Ernährung, eigene Begriffe). Produkte per Barcode (Kamera oder Nummer) bei Open Food Facts nachschlagen oder die Zutatenliste selbst eingeben. Issue #418.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: erster Start (nur Profil), Prüfen (Scannen / Nummer / Zutaten), Ergebnis, Menü (Profil, Verlauf, Einstellungen), WebMCP |
| `match.js` | `FoodMatch` ohne DOM und ohne Seitentexte: Wortlisten je Profil-Eintrag, `check(product, items, lang)`, `fromOff(json)` (Antwort prüfen und in ein Produkt umbauen), `gtin(raw, format)` (Prüfziffer, UPC-E → UPC-A, UPC-A → EAN-13). Beschreibung am Dateianfang |

## Open Food Facts (Entscheidung zur festen Adresse)

Die Projektregeln erlauben feste fremde Server über `tool:connect`, wenn sie der Zweck der App sind, erst nach Zustimmung angefragt werden und die Hilfe es erklärt (wie Bright Sky in `weather`, Tankerkönig in `fuel-prices`). Hier:

- `tool:connect` = `https://world.openfoodfacts.org` (CSP `connect-src`), CORS erlaubt `*`.
- Erste Abfrage nur nach `Tools.confirm` mit Erklärung; Einstellung „Produkte bei Open Food Facts nachschlagen“ zum Abschalten (`online`: `null` = noch nicht gefragt, `true`, `false`). Nie durch einen KI-Agenten.
- Anfrage: `GET /api/v2/product/<code>.json?fields=…` mit `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, Zeitlimit 15 s. Es geht nur die Barcode-Nummer hinaus, nie das Profil; der Abgleich läuft auf dem Gerät.
- Antworten: 200 `{ status: 1, product }`, unbekannter Code 404 `{ status: 0 }`, 429 bei zu vielen Anfragen. Unterschieden werden nicht gefunden, zu viele Anfragen, Serverfehler, offline/Zeitüberschreitung und kaputte Antworten; bei Fehlern wird ein gespeicherter Stand gezeigt, falls vorhanden.
- Lizenz: Datenbank ODbL, Inhalte DbCL – Quelle steht unter jedem Ergebnis und in der Hilfe. Produktbilder werden nicht geladen.

## Abgleich

- Quellen je Eintrag: `allergens_tags` → enthalten, `traces_tags` → Spuren, `ingredients_analysis_tags` (vegan, vegetarisch, Palmöl) → enthalten bzw. unklar, Wörter in der Zutatenliste (Seitensprache, Haupttext, andere Sprache) und in `ingredients_tags`.
- Status: `contains` > `traces` > `unclear` (keine Zutaten, als unvollständig markiert, Analyse „unbekannt“) > `absent`. „Nicht gefunden“ heißt nie „frei davon“ – das steht bei jedem Ergebnis, zusammen mit dem Hinweis, die Packung zu lesen.
- Produkttexte werden nur als Text eingesetzt (`textContent`, Markierungen als `<mark>` aus Textknoten).

## Speicher

- `food-check.profile.v1`: `{ on: [ids], custom: [{ id, term, on }], done }`
- `food-check.settings.v1`: `{ online, history, mode, last }`
- `food-check.history.v1`: bis 50 `{ code, at, product }` (das umgebaute Produkt, für Verlauf und Offline-Prüfung)

Die Diagnose enthält nur Anzahlen und Zustände – keine Profil-Einträge, Begriffe, Barcodes oder Zutaten.

## KI-Agenten

`check_ingredients` (Liste auf dem Gerät prüfen, Ergebnis erscheint in der App), `get_result`, `get_profile`. Kein Nachschlagen, keine Profiländerung.

## Tests

`tests/food-check.spec.mjs` (Open Food Facts per Route nachgebaut, Kamera als Canvas-Stream mit EAN-13 aus bwip-js), `tests/webmcp.spec.mjs` („food-check tools“).
