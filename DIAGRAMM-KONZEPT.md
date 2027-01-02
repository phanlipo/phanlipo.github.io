# Diagramme · Bestand und Anforderungen

## Phase 1 – Bestandsaufnahme

**Stand** · [main, d8a11763](https://github.com/phanlipo/phanlipo.github.io/tree/d8a11763) mit 178 gelisteten Apps, zusätzlich [Kontoblick, PR #605](https://github.com/phanlipo/phanlipo.github.io/pull/605) auf Stand 21db67de. Die Vorlage ist ausgenommen.

## Ergebnis

Auf main zeigen fünf Apps klassische Datenvergleiche und vier weitere Mess- oder Simulationsdiagramme. Kontoblick ergänzt die erste Gruppe als sechste App. Damit ergeben sich **zehn Apps mit quantitativen Diagrammen** im untersuchten Umfang. Daneben gibt es spezialisierte Zeichenflächen, etwa den Funktionsplotter und Audio-Editoren.

Für die zehn Apps liegen die Zeichenfunktionen jeweils in der App. Die wiederkehrenden Aufgaben reichen von der Berechnung einer Balkenlänge bis zur Umrechnung zwischen Datenwerten, Bildschirmposition und Zeigergeste. Die umfangreichste allgemeine Canvas-Funktion für mehrere Reihen liegt in Quantenmagnetismus. Der Datensammler bringt insbesondere Wertabfrage und Bildexport mit.

## Datenvergleiche

Die Links führen zur Implementierung. Die letzte Spalte hält fest, worauf es bei einem späteren Vergleich ankommt.

| App und Fundstelle | Darstellung und Technik | Verhalten und Besonderheiten |
|---|---|---|
| [Datensammler](data-logger/index.html#L404) · drawChart | Canvas 2D, je Messgröße eine Zeitkurve mit Punkten, Achsen und Raster | Zeitraumfilter wirkt auf Diagramme, die Tabelle behält ältere Werte. Statistik, Einheiten, leere Reihen und Einzelwerte. [hoverAt](data-logger/index.html#L550) findet Punkte für Maus und Touch. [exportCanvas](data-logger/index.html#L682) zeichnet die Ausgabe für den Bildexport. |
| [Finanzrechner](finance-calculator/index.html#L599) · chart | SVG, gestapelte Jahressäulen aus zwei Rechtecken, Legende und Achsen | Sparplan zeigt Einzahlungen und Ertrag, Kreditrechner Tilgung einschließlich Sondertilgung und Zinsen. Beschriftetes SVG und zugehörige Wertetabellen. |
| [Stundenzettel](timesheet/index.html#L590) · renderYear | HTML und CSS, horizontale Balken in der Jahrestabelle | Gemeinsame Mittellinie für Plus- und Minusstunden. Der Saldo steht als Text neben dem dekorativen Balken. Die Tagesanzeige hat zusätzlich einen Sollwertmesser. |
| [Fünf Buchstaben](daily-word/app.js#L165) · renderStats | HTML und CSS, horizontale Häufigkeitsbalken | Anzahl der gelösten Spiele je Versuchszahl. Breite relativ zur häufigsten Klasse, Anzahl als Text. Keine Zeitachse. |
| [Wetter](weather/index.html#L894) · Tagesvorschau und [renderBars](weather/index.html#L1414) | HTML und CSS, Temperaturintervalle und Niederschlagssäulen | Die Intervalllage kodiert Tiefst- und Höchstwert. Regen nutzt eine Wurzelskala mit Obergrenze 10 mm/h, markiert den aktuellen Radarzeitpunkt und hat eine Textbeschreibung. Die Radarkarte ist eine eigene Darstellung. |
| [Kontoblick im PR](https://github.com/phanlipo/phanlipo.github.io/blob/21db67dede741295e71955f41d828c89795a80a3/banking/app.mjs#L184) · chart | HTML und CSS, horizontale Balken pro Monat, Konto und Ausgabenkategorie | Einnahmen und Ausgaben nutzen innerhalb eines Diagramms dasselbe Maximum. Beträge stehen als Text daneben. Filter ändern die Bezugsmenge und damit die Skala. Monatsbudget und Exportstände haben eigene Filterregeln. |

## Messungen und Simulationen

| App und Fundstelle | Darstellung und Technik | Verhalten und Besonderheiten |
|---|---|---|
| [Handy-Sensoren](sensors/index.html#L1353) · drawGraph | Canvas 2D, parallele Zeitreihen, Pulskurve, [Spektrum](sensors/index.html#L1697) und Spektrogramm | Rollende Zeitfenster, feste Wertebereiche, Nulllinie und mehrere Farben. Das Spektrogramm trennt das laufende Raster von der Achsenebene. |
| [Videoanalyse](video-analysis/app.js#L581) · drawGraph | Canvas 2D, Streudiagramm mit optionaler Ausgleichskurve | Frei wählbare Messgrößen bestimmen Achsen und Einheiten. Ungültige Punkte entfallen. Die Modellkurve wird auf den Zeichenbereich beschnitten. Video-Markierungen bilden eine eigene Ebene. |
| [Quantenmagnetismus](quantum-magnetism/app.js#L379) · plot | Canvas 2D für mehrere Reihen, Zeitverlauf, Hysterese und Energiespektrum. HTML-Balken für Wahrscheinlichkeiten | [Legende und Zeitfenster](quantum-magnetism/app.js#L425), [Referenzlinien und aktueller Parameter](quantum-magnetism/app.js#L516). Bei einer Hystereseschleife ist die Reihenfolge der Messpunkte wichtig. Eine Sortierung nach X würde die Schleife verfälschen. |
| [Physik verstehen](physics-lab/index.html#L2102) · drawGraph und mehrere Fachfunktionen | SVG-Kurven, Hüllkurven und Säulen, unter anderem [Zerfall](physics-lab/index.html#L2892) und [Radar](physics-lab/index.html#L3445) | Werte und Markierungen folgen der jeweiligen Simulation. Zwischen physikalischer Szene, animiertem Modell und zugehörigem Diagramm unterscheiden. |

## Angrenzende Darstellungen

Diese Fälle sind getrennt gezählt. Ob sich gemeinsame Teile lohnen, bleibt offen.

| Bereich | Fundstellen und Abgrenzung |
|---|---|
| Mathematische Kurven | Der [Funktionsplotter](function-plotter/app.js#L336) wertet Funktionen im aktuellen Ausschnitt aus. Verschieben, Zoom, Ablesen und PNG-Ausgabe hängen vom Koordinatensystem ab. |
| Audio | [Audio Studio](audio-studio/index.html#L524) zeichnet eine auswählbare Wellenform. Die [Loop-Station](loop-station/index.html#L679) verdichtet Spurspitzen auf Canvas. Auswahl und Wiedergabeposition gehören zur Bedienung. |
| Musik | [Karaoke](karaoke/index.html) und [Piano](piano/index.html) zeichnen zeitlich laufende Noten auf Canvas. Die Ausrichtung folgt der Tonhöhe beziehungsweise Tastatur. |
| Beziehungen und Dokumente | [Stammbaum](family-tree/index.html#L148) und [Mindmap](mind-map/index.html) ordnen Beziehungen an. Der [Markdown-Editor](markdown-editor/index.html) lädt Mermaid lokal und rendert Diagrammcode als SVG für Vorschau und Druck. |
| Einzelwerte | [Speicher & Daten](storage-manager/index.html) zeigt die Speicherbelegung, [Sprach-Memo](voice-memo/index.html) den Aufnahmepegel. Ein einzelner Füllstand ist separat von Vergleichen mehrerer Werte erfasst. |

## Mehrfach implementierte Aufgaben

| Aufgabe | Überschneidung | Relevanter Unterschied |
|---|---|---|
| Wert auf Länge abbilden | Fünf Buchstaben, Stundenzettel, Kontoblick, Wetter | Häufigkeitsmaximum, symmetrischer Nullpunkt, gemeinsames Gruppenmaximum, nichtlineare Skala und verschobener Intervallanfang |
| Datenkoordinaten auf Pixel abbilden | Datensammler, Videoanalyse, Quantenmagnetismus, Sensoren | Zeitstempel, beliebige XY-Paare, geordnete Kurven oder fortlaufend abgetastete Signale |
| Mehrere Reihen unterscheiden | Finanzrechner, Quantenmagnetismus, Sensoren, Kontoblick | Stapeln, Überlagern und getrennte Balken haben unterschiedliche Bedeutungen |
| Zeigerposition auswerten | Datensammler, Funktionsplotter, Audio Studio | Nächster Messpunkt, berechneter Funktionswert oder ausgewähltes Zeitintervall |
| Für Bildausgabe erneut zeichnen | Datensammler und Funktionsplotter | Mehrere Messgrößen mit Statistik gegenüber einem mathematischen Ausschnitt |
| Alternative zum Bild anbieten | Stundenzettel, Finanzrechner, Wetter, Datensammler | Direkter Zahlenwert, vollständige Tabelle, Zusammenfassung oder Statistik mit anderer Filterreichweite |

## Bestehende Prüfungen

- [Datensammler](tests/data-logger.spec.mjs#L69) prüft unter anderem Statistiken, zugängliche Namen, gezeichnete Farben, Tooltips und Zeitraumfilter.
- [Finanzrechner](tests/finance-calculator.spec.mjs#L38) zählt SVG-Rechtecke. [Wetter](tests/weather.spec.mjs) zählt die Niederschlagssäulen als HTML-Elemente. Diese Prüfungen hängen von der Zeichentechnik ab.
- [Kontoblick](https://github.com/phanlipo/phanlipo.github.io/blob/21db67dede741295e71955f41d828c89795a80a3/tests/banking.spec.mjs) prüft Gruppierungen, Summen, Filter und Kategorien. Die korrekten relativen Balkenlängen sind damit noch nicht belegt.
- Für Stundenzettel und Fünf Buchstaben ließ sich in den jeweiligen App-Tests keine direkte Prüfung der Balkengeometrie finden. Die fachliche Berechnung und die grafische Kodierung sind getrennte Prüffragen.

## Vorgehen und Grenzen

Erfasst wurden die Startseiten-Einträge aus index.html und die zugehörigen HTML-, CSS-, JS- und MJS-Dateien. Die Suche kombinierte deutsche und englische Fachbegriffe mit Zeichenoperationen wie getContext, lineTo, fillRect, SVG-Elementen, dynamischen Prozentbreiten und Höhen. Treffer wurden mit App-Zweck und Quelltext abgeglichen. Die Übersicht zählt jede App einmal nach ihrem Schwerpunkt. Icons, Karten, Ladestatus, Spielgrafik und reine Tabellen zählen nicht als quantitative Diagramme.

Die Prüfung von [Bibliotheksverzeichnis](scripts/vendor.json), [gemeinsamen Skripten](assets/shared/) und Einbindungen ergab keine gemeinsam verwendete Bibliothek für die zehn quantitativen Darstellungen. Mermaid ist als Dokumentwerkzeug vorhanden. Das sagt noch nichts über seine Eignung für die übrigen Apps aus.

Dies ist eine statische Bestandsaufnahme. Selten aktivierte Ansichten können bei der Quelltextsuche übersehen werden. Es gab in dieser Phase keine Laufzeitmessungen, Browser-Vergleiche oder vollständige Barrierefreiheitsprüfung. Die Anforderungen folgen in Phase 2. Bibliothekswahl und Migration bleiben offen.

## Phase 2 – Anforderungen

**Festgelegt** · Normale Auswertungen unterstützen Wertabfrage, Ein- und Ausblenden von Datenreihen sowie Zoom und Verschieben. Jedes Diagramm bietet PNG- und SVG-Export. Standard ist die aktuelle Ansicht, optional können alle gefilterten Daten exportiert werden. Nur echte Rasterdaten dürfen in SVG als Raster eingebettet sein. Für Kontoblick sind ein Donutdiagramm für Kategorien und ein Sankey-Diagramm für Geldflüsse verbindlich vorgesehen.

**Zur Abstimmung** · Die folgenden Bedienregeln, Sonderfälle und Abnahmekriterien konkretisieren diese Vorgaben. Die Auswahl der Zeichentechnik bleibt offen. Ziel bleibt eine gemeinsame Lösung mit höchstens einer zusätzlichen Diagrammbibliothek.

### Geltungsbereich

Ein Diagramm stellt quantitative Daten durch Position, Länge, Fläche oder Farbe dar. Auch kompakte Vergleiche wie die Monatsbalken im Stundenzettel fallen darunter. Für eine Gruppe solcher Balken bildet die gesamte beschriftete Reihe das Diagramm. Eine gemeinsame Detailansicht kann die Bedienung und beide Exporte aufnehmen.

Mess- und Simulationsdiagramme behalten ihre fachlichen Funktionen. Bei kombinierten Ansichten gilt die Exportpflicht für den Diagrammteil, etwa die Messkurve der Videoanalyse. Karten, reine Fortschrittsanzeigen, Dokumentgrafiken und Spielgrafiken sind gesonderte Darstellungen. Die Abgrenzung von Diagramm und Editor bei der Audiobearbeitung bleibt zu klären.

### Bedienung

| ID | Anforderung | Prüfkriterium |
|---|---|---|
| B1 | Werte per Touch, Maus und Tastatur abrufen | Tippen, Zeigen und Pfeiltasten erreichen für denselben Datenpunkt dieselbe Angabe aus Reihe, Kategorie oder Zeitpunkt, Wert und Einheit. Escape oder erneutes Tippen schließt die Angabe. Sie bleibt im sichtbaren Bereich. |
| B2 | Datenreihen einzeln ein- und ausblenden | Die Legende zeigt den Zustand auch ohne Farbe. Jede Reihe lässt sich per Tastatur und Touch bedienen. Ausblenden verändert weder Quelldaten noch fachliche Summen. Alle Reihen lassen sich wiederherstellen. |
| B3 | Ausschnitt vergrößern, verkleinern und verschieben | Touch-Gesten, Maus und Tastatur sind nutzbar. Es gibt bedienbare Alternativen zu Ziehen und Mehrfingergesten. Eine Aktion stellt die Ausgangsansicht wieder her. Beim Scrollen über ein inaktives Diagramm bleibt die Seite bedienbar. |
| B4 | Auswahl und Ausschnitt nachvollziehbar halten | Sichtbare Zeitspanne und aktive Filter sind erkennbar. Zoom verändert den Ausschnitt, Filter verändern die Datenbasis. Nach einer Filteränderung liegen Fokus und Wertanzeige auf einem gültigen Datenpunkt oder werden zurückgesetzt. |

Bei einer einzelnen Reihe ist kein zusätzlicher Legendenschalter nötig. Bei Kategorien verändert Zoom die Zahl sichtbarer Kategorien. Verschieben bewegt das sichtbare Fenster. Für kleine Diagramme mit bereits sichtbaren Zahlen kann die Wertabfrage direkt über die beschrifteten Werte erfolgen. Diese Vereinfachungen sind Vorschläge.

### Export für jedes Diagramm

| ID | Anforderung | Prüfkriterium |
|---|---|---|
| E1 | PNG und SVG lokal erzeugen | Beide Dateien lassen sich nach dem ersten Laden im Flugmodus erstellen und ohne die App öffnen. Sie benötigen keine externen Schriftarten, Bilder oder Skripte. |
| E2 | Exportumfang wählen | „Aktuelle Ansicht“ übernimmt Zoom und Position. „Alle gefilterten Daten“ umfasst den gesamten gefilterten Bereich unabhängig vom Zoom. Beide Varianten erhalten Titel, Einheiten, Legende und Filter. Die Achsen passen zum exportierten Bereich. Die App-Ansicht bleibt unverändert. Bedienelemente, Fokusrahmen und kurz eingeblendete Wertanzeigen bleiben außen vor. |
| E3 | Lesbarkeit und Vektorqualität erhalten | PNG bleibt auch bei doppelter Anzeigebreite lesbar. SVG enthält skalierbare Linien, Formen und Beschriftungen. Ein eingebetteter Screenshot des gesamten Diagramms erfüllt das Kriterium nicht. |
| E4 | Privatsphäre wahren | Export nur nach Nutzeraktion. Keine versteckten Reihen, Originaldateinamen, Rohdatentabellen oder zusätzlichen personenbezogenen Metadaten. Freitext wird auch in SVG sicher als Text behandelt. |
| E5 | Live-Daten konsistent erfassen | Kurven, Achsen, Zeitstempel und Legende stammen aus demselben Messstand. Ein Export unterbricht die Messung nicht. |

Festgelegte Ausnahme zu E3 · Nur echte Rasterdaten wie das Messfeld eines Spektrogramms dürfen als eingebettete Rasterebene vorliegen. Achsen, Skala und Beschriftungen bleiben Vektoren. Eine Canvas-Zeichenfläche allein ist kein Grund für eine Rasterausgabe.

### Darstellung und Datenqualität

| ID | Anforderung | Prüfkriterium |
|---|---|---|
| D1 | Gemeinsames Erscheinungsbild | Schriften und Farben folgen dem UI-Konzept. Reihen behalten ihre Zuordnung bei Filterwechsel und im Dunkelmodus. Vorzeichen oder Muster machen Unterschiede auch ohne Farbe erkennbar. |
| D2 | Mobil, Desktop und barrierefrei | Bei 375 px und auf breiten Bildschirmen bleiben Beschriftungen erreichbar. Bedienelemente bieten mindestens 44 px große Touch-Ziele, sichtbaren Fokus und verständliche Namen. Eine Text- oder Tabellenansicht vermittelt die Werte auch ohne Grafik. WCAG 2.1 AA und reduzierte Bewegung berücksichtigen. |
| D3 | Zahlen und Einheiten verständlich darstellen | Deutsch und Englisch verwenden die gemeinsamen Zahlen- und Datumsformate. Achsen dürfen abkürzen. Die Wertabfrage liefert die fachlich vorgesehene Genauigkeit, etwa Cent bei Geldbeträgen. |
| D4 | Skalen fachlich korrekt wählen | Vergleichbare Balken haben eine gemeinsame Nullbasis. Negative Werte, gestapelte Anteile und Intervalle bleiben unterscheidbar. Abweichende Skalen wie die Wurzelskala für Regen sind sichtbar erklärt. |
| D5 | Randfälle unterscheiden | Keine Daten, einzelner Wert, nur Nullen, konstante Reihe, fehlende Messung und ungültiger Wert haben definierte Darstellungen. Datenlücken werden nicht als Null ausgegeben. Die Reihenfolge einer Hysteresekurve bleibt erhalten. |
| D6 | Bei vielen Daten bedienbar bleiben | Mit typischen und großen Datenmengen pro App werden Ladezeit, Reaktionszeit, Speicherbedarf und Exportdauer gemessen. Verdichtung erhält relevante Spitzen. Eine Wertabfrage bleibt zum ursprünglichen Messwert rückverfolgbar. Grenzwerte sind noch offen. |

### Kontoblick · verbindliche Diagrammtypen

Die Typen und ihr Zweck sind festgelegt. Für die fachliche Abnahme gelten folgende Vorschläge.

| ID | Diagramm | Prüfkriterium |
|---|---|---|
| K1 | Donut für Ausgabenkategorien | Die Mitte zeigt die Summe der einbezogenen Ausgaben. Segmente und Legende zeigen je Kategorie Betrag und Anteil mit nachvollziehbarer Bezugsgröße. Eine Kategorie belegt den ganzen Ring. Ohne Ausgaben erscheint ein Leerzustand. |
| K2 | Sankey für Geldflüsse | Einnahmequellen fließen in einen gemeinsamen Betrag, daraus gehen Ausgaben je Kategorie und ein möglicher Überschuss ab. Bei höheren Ausgaben gleicht ein als Fehlbetrag gekennzeichneter Zufluss die Differenz aus. Keine erfundene direkte Zuordnung von Einnahmequelle zu Einzelkauf. Erkannte Eigenüberträge bleiben ausgeschlossen. |

**Rechenprobe** · Bei 2.000 € Einnahmen, 900 € Miete und 300 € Lebensmitteln zeigt der Donut 1.200 € mit 75 % und 25 %. Im Sankey verbleiben 800 € Überschuss. Bei nur 1.000 € Einnahmen bleiben die Anteile gleich und es ergeben sich 200 € Fehlbetrag. Diese Probe gilt auch für beide Dateiformate.

### Abnahme anhand vorhandener Apps

| Szenario | Konkreter Nachweis |
|---|---|
| Kontoblick | Ein synthetisches Jahr auf zwei Konten filtern, eine Reihe ausblenden und drei Monate vergrößern. PNG und SVG zeigen standardmäßig drei Monate, auf Wunsch das gesamte gefilterte Jahr. Die Budgetberechnung bleibt beim Zoomen gleich. |
| Datensammler | Einen unregelmäßigen Zeitverlauf mit Lücke und Einzelwert prüfen. Wert, Einheit und Zeitpunkt stimmen bei Touch, Maus und Tastatur überein. |
| Finanzrechner und Stundenzettel | Zwei gestapelte Beträge, einen negativen Saldo und einen Nullmonat vergleichen. Beschriftungen, Basislinie und Vorzeichen bleiben in beiden Exporten nachvollziehbar. |
| Wetter und Fünf Buchstaben | Die Temperaturspanne behält beide Endpunkte. Regenwerte und Häufigkeiten bleiben trotz unterschiedlicher Skalen korrekt ablesbar. |
| Handy-Sensoren und Videoanalyse | Während einer laufenden Messung exportieren. Bei einer Punktwolke die Ausgleichskurve separat ausschalten und den Ausschnitt verschieben. |
| Quantenmagnetismus und Physik verstehen | Eine Schleife mit mehrfach belegten X-Werten und eine Simulation mit Referenzmarkierung prüfen. Die Darstellung behält die fachliche Reihenfolge und den Messstand bei. |

### Noch zu entscheiden

1. Soll „Alle gefilterten Daten“ auch per Legende ausgeblendete Reihen einschließen? Der aktuelle Entwurf lässt diese in beiden Exportvarianten ausgeblendet.
2. Soll eine ausgeblendete Reihe beim erneuten Öffnen der App ausgeblendet bleiben?
3. Welche Spezialansichten der Audio- und Musik-Apps zählen als Diagramm?
4. Welche Datenmengen und Geräte dienen als Referenz für D6?

## Phase 3 – Vergleich der technischen Möglichkeiten

**Empfehlung zur Abstimmung** · Apache ECharts mit SVG-Renderer ist der bevorzugte Kandidat für einen Prototyp. Plotly.js erfüllt die geprüften Exportfälle ebenfalls. Entscheidende Unterschiede sind die Größe des vollständigen Browserpakets und die vorhandenen Werkzeuge für Datenbereiche, Legenden und mehrere Darstellungstechniken. Eine Bibliothek ist noch nicht ausgewählt oder eingebunden.

### Welche Lösungen decken die Anforderungen ab?

| Kandidat | Bedienung B1–B4 | Export E1–E5 | Kontoblick K1–K2 | Aufwand und Grenze |
|---|---|---|---|---|
| Eigene Zeichenfunktionen zusammenführen | Teile für Wertabfrage und Koordinaten vorhanden. Gemeinsame Navigation und Legenden fehlen. | Der Datensammler exportiert Bilder. Für echte Vektorgrafiken brauchen Canvas-Ansichten eine weitere Zeichentechnik. | Donut und insbesondere Flusslayout, Beschriftung und Interaktion neu bauen | Keine zusätzliche Abhängigkeit. Das Team pflegt Layout, Eingabe, Export und Barrierefreiheit selbst. |
| Bereits vorhandenes Mermaid | Dokumentorientiert. Wertabfrage, Bereichssteuerung und interaktive Legenden im Editor fehlen. | Der Editor erzeugt SVG. Bildexport und Übernahme der interaktiven Ansicht sind offen. | Sankey-Syntax vorhanden. Ein Kreisdiagramm allein erfüllt K1 nicht. | Vorhandene Bibliothek, aber erheblicher eigener Aufwand für Messreihen und dynamische Auswertungen. |
| Chart.js | Tooltips und Legende vorhanden. Zoom und Verschieben benötigen zusätzliche Logik oder ein Plugin. | Canvas liefert PNG. Für native SVG-Geometrie fehlt ein Ausgabeweg im geprüften Paket. | Donut vorhanden. Sankey erfordert eine Erweiterung oder eigene Implementierung. | Kleinste geprüfte Browserdatei. Mehrere Lücken bei den Pflichtfunktionen unter der Vorgabe höchstens einer neuen Bibliothek. |
| Apache ECharts | Tooltip, Legende und dataZoom für Achsen vorhanden. Tastatur und Bedienung von Donut und Sankey gesondert prüfen. | SVG-Renderer liefert Vektorpfade. PNG aus demselben SVG im Test erfolgreich. Beide Exportumfänge erfordern eigene Zustandslogik. | Beide Typen im Browserpaket getestet. | Mittlere Paketgröße. SVG für Auswertungen plausibel. Für große Live-Datenreihen Aufwand für Aktualisierung und Vektorexport prüfen. |
| Plotly.js | Hover, Legende und Navigation für kartesische Diagramme vorhanden. Bedienung hängt vom Diagrammtyp ab. | SVG und PNG im Test direkt über toImage. Bei WebGL-Spuren sind eingebettete Rasterdaten ein Risiko für E3. | Beide Typen im Browserpaket getestet. | Größtes Paket im Vergleich. Eine kleinere angepasste Variante wurde nicht gemessen. |

Keine Lösung ist bereits für alle 17 Kriterien abgenommen. Insbesondere deckt ein Zoom für kartesische Achsen die Navigation in einem Flussdiagramm nicht automatisch ab. Bei allen Kandidaten bleiben D1–D5 mit den Projektvorgaben für Darstellung, Datenqualität und Barrierefreiheit abzugleichen.

### Messwerte der Browserdateien

| Paket und geprüfte Datei | Lizenz | Bytes minifiziert | Bytes gzip |
|---|---|---:|---:|
| [Chart.js 4.6.5](https://www.npmjs.com/package/chart.js/v/4.6.5) · dist/chart.umd.min.js | MIT | 232.755 | 78.840 |
| [Apache ECharts 6.1.0](https://www.npmjs.com/package/echarts/v/6.1.0) · dist/echarts.min.js | Apache-2.0 | 1.121.883 | 368.202 |
| [Plotly.js 4.4.0](https://www.npmjs.com/package/plotly.js-dist-min/v/4.4.0) · plotly.min.js | MIT | 4.715.471 | 1.442.839 |

Verglichen wurden die vollständigen minifizierten Browserdateien aus den angegebenen npm-Archiven, einzeln mit Python gzip auf Stufe 9 komprimiert. Die Messung betrifft weder die Größe auf dem Gerät noch Laufzeit oder Speicherverbrauch. ECharts benötigt bei diesem Vergleich rund ein Viertel der komprimierten Bytes von Plotly. Die Browserdateien enthalten ihrerseits Drittcode. Vor Einbindung sind Lizenztexte, NOTICE, Herkunft, bekannte Sicherheitsmeldungen und die projektübliche Versionsprüfung zu kontrollieren.

### Isolierter Funktionstest

In Chromium bei 375 px Fensterbreite wurden die Dateien ohne Paketinstallation außerhalb des Projekts geladen. Eine lokale Testseite mit 340 px breiter Zeichenfläche erlaubte Skripte nur von der eigenen Herkunft und unterband externe Verbindungen. Für Donut und Sankey wurden die synthetischen Werte 900 und 300 eingesetzt. Bei den drei Kandidaten gab es keine zusätzlichen Anfragen am Test-Router.

| Fall | SVG-Pfade Donut / Sankey | PNG Donut / Sankey |
|---|---|---|
| ECharts, SVG-Renderer | 2 / 5 | Beide Bilder über SVG → Canvas erzeugt und als PNG mit 340 px Breite dekodiert |
| Plotly.js | 4 / 2 | Beide über toImage erzeugt und mit 340 px Breite dekodiert |
| Chart.js | Kein nativer SVG-Export im Versuch | Donut mit 340 px Breite dekodiert. Sankey ohne Erweiterung nicht verfügbar. |

Alle vier untersuchten SVG-Ausgaben enthielten Pfade und keine eingebetteten Bildelemente. Die Pfadzahl ist ein technischer Befund und kein Qualitätsmaß. Der Versuch belegt die grundsätzlichen Ausgabewege. Er prüft weder Bildtreue noch vollständige Beschriftungen, Sicherheit aller Funktionen, Tastaturbedienung oder die Performance auf Mobilgeräten.

### Entscheidungsgrenze vor Phase 4

1. **Bedienung** · An Zeitreihe, Donut und Sankey alle drei Bedienarten mit Touch, Maus und Tastatur vorführen. Augenmerk auf Scrollkonflikte, Fokus und kleine Segmente legen.
2. **Export** · Je Typ beide Dateiformate und beide Ausschnitte mit ausgeblendeten Reihen prüfen. Exporte ohne Netzwerk öffnen und auf versteckte Daten, unerwünschte Rasterbilder, abgeschnittene Texte und externe Referenzen prüfen.
3. **Leistung** · Identische synthetische Reihen und Geräte verwenden. Als Startpunkte für Messungen eignen sich 1.000 Buchungen, 10.000 Messpunkte und ein fortlaufendes Sensorfenster. Dies sind Vorschläge für Lastfälle, keine vereinbarten Grenzwerte.
4. **Projektintegration** · Offline-Cache, strikte CSP, Deutsch und Englisch, Hell und Dunkel sowie Hilfstechniken prüfen. Bei ECharts insbesondere reine Textausgabe für nutzergesteuerte Beschriftungen und Tooltips prüfen. Keine gelockerte CSP voraussetzen.

Die Entscheidung über einen Prototyp bleibt offen. Der Vergleich ändert weder bestehende Apps noch die Liste der Projektabhängigkeiten.

### Technische Referenzen

- [ECharts · Canvas oder SVG](https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/) und [dataZoom](https://echarts.apache.org/en/option.html#dataZoom)
- [Plotly · Bildexport](https://plotly.com/javascript/static-image-export/) und [Sankey](https://plotly.com/javascript/sankey-diagram/)
- [Chart.js · API](https://www.chartjs.org/docs/latest/developers/api.html) und [Zoom-Erweiterung](https://www.chartjs.org/chartjs-plugin-zoom/latest/)
- [Mermaid · Sankey](https://mermaid.js.org/syntax/sankey.html)

## Phase 4 – Architekturvorschlag

**Stand** · Der Entwurf bezieht sich auf main bei b2db422d einschließlich Kontoblick. Die Bestandsaufnahme in Phase 1 beschreibt weiterhin ihren ursprünglichen Stand. Alle folgenden Pfade und Schnittstellen für Diagramme sind Vorschläge. Es gibt noch keine neue Laufzeitabhängigkeit.

### Zuständigkeiten

| Ebene | Verantwortlich für | Beispiel aus Kontoblick |
|---|---|---|
| App | Daten einlesen, validieren, filtern, fachlich auswerten und beschriften | Nur gebuchte Umsätze nach Abzug erkannter Umbuchungen aggregieren. Die App berechnet Budget und Fehlbetrag. |
| Gemeinsames Modul in assets/shared/charts.js | Datenmodell prüfen, Auswahl verwalten, Legende, Wertabfrage, Tastatur, Tabellenalternative und Export anbieten | Die Reihe „Ausgaben“ ausblenden oder drei Monate auswählen. Das Budget bleibt gleich. |
| Interner Adapter im selben Modul | Übersetzung in die Bibliotheksoptionen, Zeichenfläche, Größenänderung und Aufräumen | Der erste Versuch verwendet ECharts mit SVG. Nur der Adapter kennt die konkreten ECharts-Optionen. |
| Projektbasis | Gemeinsame Formatierung, Sprache, Theme, Dateidownload und Offline-Build | Tools.fmt, Tools.locale, Tools.theme, Tools.download und die bestehenden Service Worker nutzen. |

Die App gibt nur die für das Diagramm benötigten Daten weiter. Ein Monatsvergleich benötigt Monat und Summen. Einzelbuchungen, IBAN, Verwendungszweck und Tresorschlüssel bleiben außerhalb der Diagrammschnittstelle. Das Modul schreibt weder Daten noch Ansichtsoptionen in den Browserspeicher. Eine spätere dauerhafte Auswahl wäre eine ausdrückliche Entscheidung der jeweiligen App.

### Datenmodell

Jedes Diagramm hat eine stabile ID, einen Typ, einen lokalisierten Titel, die fachliche Einheit und eine Datenrevision. IDs bleiben beim Sprachwechsel gleich. Werte sind Zahlen, Beschriftungen sind Text. Fehlende Messwerte erhalten den Wert null. Einheiten, Skalierung und Nachkommastellen sind ausdrücklich angegeben. Kontoblick übergibt Geld in ganzzahligen Cent. Erst die Anzeige rechnet in Euro um.

| Modell | Inhalt | Prüfung |
|---|---|---|
| Reihen | Geordnete Punkte je Reihe mit ID, X-Wert, Y-Wert und optionaler Stapelgruppe | X-Achse als Zeit, Zahl oder Kategorie festlegen. Reihenfolge bei XY-Kurven erhalten. Lücken unterbrechen Linien. |
| Intervalle | Kategorie, Unter- und Obergrenze | Beide Grenzen müssen endlich sein und in der richtigen Reihenfolge stehen. |
| Donut | Kategorien mit ID, Bezeichnung und Betrag | Nur nichtnegative Werte. Bei Summe null den Leerzustand zeigen. |
| Sankey | Eindeutige Knoten und gewichtete Verbindungen mit Quell- und Ziel-ID | Referenzen und nichtnegative Gewichte prüfen. Kontoblick prüft zusätzlich die Bilanz am gemeinsamen Knoten in Cent. |
| Raster | Messwerte mit Zeit- und Frequenzgrenzen sowie Farbskala | Nur für echte Rastermessungen. Achsen und Legende bleiben im Export skalierbar. |

Die App meldet fachlich ungültige Daten vor der Übergabe. Das Modul weist widersprüchliche Modelle wie doppelte IDs oder unbekannte Ziele sichtbar zurück. Ein fehlerhaftes Update darf keine alte Grafik unter einer neuen Überschrift stehen lassen.

### Öffentliche Schnittstelle

Vorgeschlagene Aufrufe für eine Instanz. Das Beispiel zeigt die Trennung von App-Daten und Ansicht und ist noch kein ausführbarer Projektcode.

| Aufruf | Verhalten |
|---|---|
| `Charts.create(host, model)` | Richtet die Bedienung einmal ein und liefert eine Instanz. Bei geschlossenem Abschnitt wartet das Zeichnen auf eine messbare Fläche. |
| `chart.update(model)` | Ersetzt eine komplette Datenrevision. Passende Reihen-IDs behalten ihren Zustand. Ein ungültiger Ausschnitt wird auf den verfügbaren Bereich begrenzt oder zurückgesetzt. |
| `chart.view()` | Gibt eine Kopie von Ausschnitt, sichtbaren Reihen und Fokus zurück. Enthält keine zugrunde liegenden Messwerte. |
| `chart.resetView()` | Zeigt den vollen gefilterten Bereich. Die Auswahl der Reihen bleibt erhalten. Eine eigene Aktion blendet alle Reihen ein. |
| `chart.exportFile({format, scope})` | Liefert asynchron eine Datei. Formate sind png und svg. Der Standardumfang view verwendet die aktuelle Ansicht, filtered alle gefilterten Daten unabhängig vom Zoom. |
| `chart.destroy()` | Beendet Beobachter, Gesten und ausstehende Zeichenaufträge, verwirft Exportergebnisse und gibt Daten sowie Bibliotheksinstanz frei. |

Ein Größenwechsel löst eine Anpassung der vorhandenen Instanz aus. Ein zentraler Listener je Seite verteilt Sprach- und Themewechsel nur an aktive Instanzen. Apps liefern übersetzte Inhalte bei Sprachwechsel neu. Einträge in geschlossenen Abschnitten werden erst bei Bedarf gezeichnet. Beim Sperren des Tresors werden alle Instanzen und temporären Dateien verworfen. Ein verspätet fertiggestellter Export darf danach keinen Download starten.

### Zusammenspiel von Filtern, Ansicht und Export

1. Die App berechnet aus ihren Filtern eine Datenrevision. Diagramm, zugängliche Wertetabelle und Export verwenden dieselbe Revision.
2. Zoom, Fokus und Legende verändern nur die Ansicht. Eine Eingabe per Maus, Tastatur oder Touch aktualisiert dieselbe Auswahl. Beim Wechsel der Eingabemethode bleibt der aktive Wert erhalten.
3. Der Export erfasst Revision, Ansicht, Sprache, Farben und Messzeitpunkt beim Auslösen. Ein separater Zeichenbereich erzeugt die Datei, ohne die sichtbare Ansicht kurzzeitig umzustellen. Für Live-Daten wird der Messstand währenddessen festgehalten.
4. Eine separate Exportdarstellung erhält nur die ausgewählten Werte. Außerhalb des Ausschnitts liegende Daten bloß per SVG-Maske zu verstecken wäre unzureichend. Für eine Linie am sichtbaren Rand können berechnete Schnittpunkte verwendet werden.
5. SVG erlaubt nur die benötigten Grafikelemente, sichere Textknoten und lokale Verweise. Skripte, Ereignisattribute, externe URLs und eingebettetes HTML sind ausgeschlossen. Für echte Rastermessungen ist eine lokale eingebettete Bildschicht zulässig. PNG entsteht aus derselben Darstellung über Canvas und Tools.canvasBlob. Der Download erfolgt mit Tools.download nach bewusster Aktion.
6. Bei Exportfehlern bleiben Filter und Grafik erhalten. Die Oberfläche erklärt die fehlgeschlagene Aktion. Ein fehlgeschlagener SVG-Export wird nicht durch einen als SVG verpackten Screenshot ersetzt.

**Offene Semantik** · Vorschlag für die Legende ist, ausgeblendete Reihen bei beiden Exportumfängen wegzulassen. Bei einem Donut kann das Ausblenden die Bezugsgröße verändern. Der Entwurf sieht eine ausdrücklich bezeichnete sichtbare Teilsumme vor. Bei einem Sankey müssen alle sichtbaren Zu- und Abflüsse bilanziert bleiben. Bis diese Regel festgelegt ist, dient die Auswahl eines einzelnen Flusses der Hervorhebung. Sie entfernt keine Beträge.

### Bedienung und Fehlerfälle

- Für zeitliche Reihen bewegen Pfeiltasten den Fokus zwischen Werten. Bei mehreren Reihen ist ein Wechsel an derselben Position möglich. Bei Donuts folgt der Fokus der Legende, bei Sankey den Knoten und den zugehörigen Verbindungen. Die zugängliche Tabelle bietet dieselben Werte auch ohne Zeigergeste.
- Die Seite bleibt mit einem Finger scrollbar. Eine aktivierte Detailansicht bietet Zoom, Verschieben und Zurücksetzen über beschriftete Bedienelemente. Bei Donut und Sankey vergrößert Zoom die Darstellung, ohne Beträge neu zu berechnen.
- Für große Messreihen aktualisiert das Modul höchstens einmal pro Animationsbild. Die App behält vollständige Messdaten, das Modul erhält den benötigten Ausschnitt. Bei Verdichtung müssen Spitzen und der Bezug zum Originalwert erhalten bleiben.
- Bei fehlender Bibliothek bleiben Überschrift, Textwerte und Tabelle verfügbar. Fehlerhinweise enthalten keine Nutzerdaten. Ohne Diagramm kann die App weiterhin importieren, rechnen und filtern.
- Farben und Beschriftungen folgen den bestehenden Design-Tokens. Gemeinsame Steuerelemente verwenden base.css, Tabler-Icons und die Projektregeln für Touch-Ziele, Fokus und reduzierte Bewegung. Diagnose und WebMCP erhalten keinen zusätzlichen Zugriff auf die Daten.

### Einbindung und Offlinebetrieb

Der [Build](scripts/build.mjs#L529) sucht gemeinsame Skripte direkt im Quelltext der App. Die App bindet nach assets/common.js den wörtlichen Pfad `../assets/shared/charts.js` ein. Das gemeinsame Skript darf den ebenfalls wörtlichen Pfad `../assets/vendor/echarts/echarts.min.js` verwenden. Der exakte Dateiname hängt vom späteren Eintrag in [scripts/vendor.json](scripts/vendor.json) ab.

Der Build verfolgt gemeinsame Module nicht rekursiv. Deshalb bleibt der Adapter im ersten Entwurf in derselben Datei. Eine spätere Aufteilung erfordert explizite Verweise oder eine gesondert getestete Erweiterung der Build-Erkennung. Apps ohne Diagramme sollen keine Diagrammbibliothek vorab laden.

Bei Freigabe einer Bibliothek erfolgt die Aufnahme ausschließlich über den Vendor-Prozess des Projekts. Das Paket wird für nutzende Apps offline zwischengespeichert. Das Ausführen der Bibliothek kann bis zur ersten sichtbaren Grafik warten. Ein gleichzeitiger Start mehrerer Diagramme teilt sich einen Ladevorgang. Ein erneuter Versuch ist nach einem Fehler möglich. Die CSP bleibt unverändert.

### Nachweise vor einer Entscheidung

| Prüfung | Kriterien | Nachweis |
|---|---|---|
| Bedienung und Zustand | B1–B4, D2 | Touch, Tastatur, Maus, Wechsel der Eingabemethode, wiederholtes Öffnen und Schließen, keine verlorene Tab-Reihenfolge |
| Daten und Darstellung | D1–D5, K1–K2 | Synthetische Beträge und Messwerte, Bilanzprobe, Lücken, Sprachwechsel, heller und dunkler Modus, 375 px und Desktop |
| Export | E1–E5 | Zwei Formate mal zwei Ausschnitte pro Typ. Dateien offline öffnen, Inhalte und Vektorelemente prüfen. Markierte Testwerte außerhalb der Auswahl dürfen nicht in der Datei auftauchen. |
| Betrieb und Last | D6, E5 | Zeit bis zur ersten Grafik, Eingabeverzögerung, Exportzeit und Speicher nach wiederholtem Öffnen messen. Auch bei laufender Messung exportieren. |
| Integration | E1, E4 | Nach Online-Installation offline neu laden und erstmals ein Diagramm öffnen. Unbeteiligte App ohne Bibliothek prüfen. Tresor während eines Exports sperren. |

## Phase 5 – Vorgeschlagene Reihenfolge

Die Schritte sind ein Plan für spätere, getrennt prüfbare Änderungen. Es gibt noch keinen Umsetzungsbeschluss.

| Schritt | Umfang | Voraussetzung für den nächsten Schritt |
|---|---|---|
| 1. Isolierter Vergleich | Monatsvergleich, Donut, Sankey und eine Messreihe ausschließlich mit erfundenen Daten testen. ECharts ist erster Kandidat, Plotly die Vergleichsoption, falls ein Pflichtkriterium scheitert. | Ergebnisse zu Bedienung, Export, CSP und Last dokumentieren. Eine Bibliothek oder Eigenentwicklung ausdrücklich auswählen. |
| 2. Kontoblick | Bestehende Summen und Tabellen erhalten. Zuerst Monatsvergleich, dann Kategorien und Geldflüsse ergänzen. | Beträge, Filter und Tresorsperre bleiben korrekt. Beide Exportumfänge und beide Formate funktionieren offline. |
| 3. Datensammler | Zeitkurven, Wertabfrage und bisherigen gemeinsamen Bildexport abgleichen. | Zeitfilter beeinflusst die vorhandene Datentabelle weiterhin wie bisher. Bestehende Tests für Einzelwerte, leere Reihen und Bildausgabe bleiben aussagekräftig. |
| 4. Finanzrechner | Gestapelte Jahressäulen für Sparplan und Kredit übernehmen. | Werte stimmen mit den Rechentabellen überein. Tests prüfen Stapel und Beträge auch unabhängig von der Anzahl der SVG-Rechtecke. |
| 5. Kompakte Vergleiche | Stundenzettel, Fünf Buchstaben und Wetter einzeln prüfen. | Mehrwert und zusätzliche Ladegröße je App belegen. Bestehende einfache Darstellung mit gemeinsamer Detailansicht als Alternative vergleichen. |
| 6. Messungen und Simulationen | Videoanalyse, Handy-Sensoren, Quantenmagnetismus und Physik verstehen einzeln bewerten. | Fachliche Funktionen, Reihenfolge, Messrate und Exporttreue nachweisen. Spezialdarstellung beibehalten, wenn der gemeinsame Renderer die Anforderungen verfehlt. |

Jeder Schritt soll unabhängig zurückgenommen werden können. Änderungen am Diagramm dürfen weder gespeicherte Fachwerte noch das Format vorhandener Sicherungen ändern. Die verbindlichen Projektregeln in UI-KONZEPT.md und AGENTS.md werden erst nach einer Entscheidung über die gemeinsame Lösung angepasst.

### Farbskala der Heatmap

Viridis ist die Vorgabe. Die beschriftete Skala bleibt in Ansicht und Export sichtbar. Nur Apps mit `allowPaletteSelection: true` im Diagrammmodell bieten die Auswahl weiterer Farbskalen an.
