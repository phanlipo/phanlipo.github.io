# Führerschein-Theorie (`driving-theory`)

Lernen für die theoretische Fahrerlaubnisprüfung mit einem Fragenkatalog, den die Nutzerin oder der Nutzer selbst als Datei lädt.

## Entscheidungen

- **Keine amtlichen Fragen im Repo.** Die Seite ist öffentlich (GitHub Pages), alles darin ist weiterverteilt. Ob Texte, Bilder und Filme des amtlichen Katalogs (erstellt von TÜV | DEKRA arge tp 21, bekannt gemacht im Verkehrsblatt und im Bundesanzeiger) frei weitergegeben werden dürfen, ist nicht geklärt – deshalb lädt man den Katalog selbst; er bleibt auf dem Gerät. Die eingebauten *Beispielfragen* sind selbst geschrieben (StVO/StVG, Faustformeln der Fahrschulen) und tragen die Kennungen `demo-…`.
- **Katalog in `Tools.keep`** (Cache Storage `file:driving-theory`, Name `catalog`), nicht in `localStorage`: Kataloge mit Bildern sind schnell größer als 5 MB. Damit ist er nicht Teil einer Sicherung (in der Hilfe erklärt).
- **Prüfung** wie bei der Ersterteilung Klasse B: 20 Grundstoff- + 10 Zusatzstofffragen, 45 Minuten, bestanden mit höchstens 10 Fehlerpunkten und weniger als zwei falschen 5-Punkte-Fragen. Die amtliche Auswahl (Punktsumme, Themenverteilung) ist nicht nachgebaut – in der Hilfe als Annäherung beschrieben.
- **Lernstand** je Frage `{ n, w, s }` (beantwortet, falsch, richtig in Folge); gelernt ab `s ≥ 2`. In einer Lernrunde zählt nur die erste Antwort; eine falsch beantwortete Frage kommt in derselben Runde einmal wieder.

## Dateien

- `catalog.js` – ohne DOM: Katalogformat prüfen (`parse`), Antworten prüfen, Filter, Lernstand, Lernrunde, Prüfung zusammenstellen und bewerten, Beispielfragen. Format im Kopfkommentar und in der Hilfe.
- `index.html` – Oberfläche, Sitzungen (Lernen, Fehler, Prüfung mit Zeit), WebMCP.

## Speicher

- `driving-theory.settings.v1` – Quelle (`demo`/`file`), Klasse, Themen, Rundengröße, Antworten mischen
- `driving-theory.progress.v1` – Lernstand je Fragen-ID
- `driving-theory.exams.v1` – die letzten 20 Prüfungsergebnisse

## Offen

- Fragen mit Video (dynamische Situationsdarstellungen) nur mit Start-/Endbild, kein Film.
- Import direkt aus gespeicherten Bundesanzeiger-Seiten (`.mht`) wäre möglich (Aufbau: Aufgabennummer, Kategorie, Fehlerpunkte, Antworten mit `ON.jpg`/`OFF.jpg`).
