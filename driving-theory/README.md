# Führerschein-Theorie (`driving-theory`)

Lernen für die theoretische Fahrerlaubnisprüfung mit einem Fragenkatalog, den die Nutzerin oder der Nutzer selbst als Datei lädt.

## Entscheidungen

- **Keine amtlichen Fragen im Repo.** Die Seite ist öffentlich (GitHub Pages), alles darin ist weiterverteilt. Ob Texte, Bilder und Filme des amtlichen Katalogs (erstellt von TÜV | DEKRA arge tp 21, bekannt gemacht im Verkehrsblatt und im Bundesanzeiger) frei weitergegeben werden dürfen, ist nicht geklärt – deshalb lädt man den Katalog selbst; er bleibt auf dem Gerät. Die eingebauten *Beispielfragen* sind selbst geschrieben (StVO/StVG, Faustformeln der Fahrschulen) und tragen die Kennungen `demo-…`.
- **Katalog in `Tools.keep`** (Cache Storage `file:driving-theory`, Name `catalog`), nicht in `localStorage`: Kataloge mit Bildern sind schnell größer als 5 MB. Damit ist er nicht Teil einer Sicherung (in der Hilfe erklärt).
- **Prüfung** wie bei der Ersterteilung Klasse B: 20 Grundstoff- + 10 Zusatzstofffragen, 45 Minuten, bestanden mit höchstens 10 Fehlerpunkten und weniger als zwei falschen 5-Punkte-Fragen. Die amtliche Auswahl (Punktsumme, Themenverteilung) ist nicht nachgebaut – in der Hilfe als Annäherung beschrieben.
- **ZIP mit Bildern und Filmen** (`zip.js`, eigener kleiner Leser ohne Bibliothek): `fragenkatalog.json` plus die Dateien, auf die `image`/`imageEnd`/`video` zeigen. Beim Laden wird jede Datei einzeln als `m/<pfad>` in `Tools.keep` abgelegt (nichts wird als Ganzes in den Speicher gelesen); angezeigt über Object-URLs. Einträge „stored“ gehen immer, „deflate“ über `DecompressionStream`. Filme als MP4 (H.264) – die AVI-Filme (MS-MPEG-4 v2) aus dem Bundesanzeiger spielt kein Browser, das Umwandeln übernimmt der private Fetcher (`phanlipo/amtlicher-fragenkatalog`, nicht öffentlich), nicht die App.
- **Gültigkeit nach Datum:** `validFrom`, `removedOn`, `replacedBy`. Gestrichene Fragen fragt die App nicht mehr ab (Lernstand bleibt), angekündigte Streichungen und künftige Fragen zeigt sie mit Hinweis; die Prüfungssimulation nimmt nur heute gültige Fragen (`C.availability`, `C.filter`).
- **Lernstand** je Frage `{ n, w, s }` (beantwortet, falsch, richtig in Folge); gelernt ab `s ≥ 2`. In einer Lernrunde zählt nur die erste Antwort; eine falsch beantwortete Frage kommt in derselben Runde einmal wieder.

## Dateien

- `zip.js` – ZIP-Leser (Zentralverzeichnis, Einträge als Blob-Ausschnitte); Fehler als Codes `zip`, `zip64`, `method`.
- `catalog.js` – ohne DOM: Katalogformat prüfen (`parse`), Antworten prüfen, Filter, Lernstand, Lernrunde, Prüfung zusammenstellen und bewerten, Beispielfragen. Format im Kopfkommentar und in der Hilfe.
- `index.html` – Oberfläche, Sitzungen (Lernen, Fehler, Prüfung mit Zeit), WebMCP.

## Speicher

- `driving-theory.settings.v1` – Quelle (`demo`/`file`), Klasse, Themen, Rundengröße, Antworten mischen
- `driving-theory.progress.v1` – Lernstand je Fragen-ID
- `driving-theory.exams.v1` – die letzten 20 Prüfungsergebnisse

## Offen

- Statische Fragen (Verkehrsblatt) gibt es nicht frei im Netz; der Fetcher liefert nur die Fragen mit Film aus dem Bundesanzeiger.
