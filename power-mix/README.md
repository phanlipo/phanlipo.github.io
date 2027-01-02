# Strommix

Die Seite vergleicht die jährliche inländische Stromerzeugung in 15 europäischen Ländern. Der Schieberegler wählt das Ende der Zeitreihe beziehungsweise das Jahr für Balken, Donut und Sankey. Die Kennzahlen und der Vorjahresvergleich beziehen sich auf alle Quellen. Die Legende steuert nur Diagramm, Wertetabelle und Bildexport. Das Sankey zeigt eine Gruppierung der Erzeugung und keine grenzüberschreitenden Stromlieferungen.

## Daten

- [OWID Energy Data](https://github.com/owid/energy-data/tree/e7897aed55b514b8d16e0a3d8f1518789ac3de31), Pablo Rosado, Hannah Ritchie, Edouard Mathieu und Max Roser. Datenauszug vom 27. April 2026. OWID stellt seine eigenen Beiträge unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) bereit.
- Die Zuordnung der ursprünglichen Datenquellen folgt dem [Codebuch](https://github.com/owid/energy-data/blob/e7897aed55b514b8d16e0a3d8f1518789ac3de31/owid-energy-codebook.csv). Genannt sind [Ember, Yearly Electricity Data und Europe](https://ember-energy.org/data/yearly-electricity-data/) und [Energy Institute, Statistical Review of World Energy](https://www.energyinst.org/statistical-review/). Für die Ausgangsdaten gelten die Bedingungen der jeweiligen Anbieter.
- Ausgewählt sind 390 Länderjahre mit neun vollständig befüllten Erzeugungsspalten. Wind, Solar, Wasser, Bioenergie und sonstige Erneuerbare ohne Bioenergie bilden zusammen den erneuerbaren Anteil. Die übrigen Quellen sind Kernenergie, Kohle, Gas und Öl. Bei der Verarbeitung werden TWh in ganze GWh umgerechnet und die Jahressummen mit electricity_generation abgeglichen. Der Browser erhält nur den geprüften Auszug.

Zum Reproduzieren im Projektstamm ausführen. Für spätere Jahre Zeitraum, Übersetzungen und Referenztests gemeinsam aktualisieren.

```sh
curl -fsSL https://raw.githubusercontent.com/owid/energy-data/e7897aed55b514b8d16e0a3d8f1518789ac3de31/owid-energy-data.csv -o /tmp/owid-energy.csv
echo '266f2e2baad7975351bc9bb4aa061d22b1da9fe4c47d51d2ac6071e01e171f76  /tmp/owid-energy.csv' | sha256sum -c
python3 scripts/power-mix.py /tmp/owid-energy.csv
node scripts/build.mjs
```

## Gemeinsames Diagrammmodul

Die App lädt nach common.js das Skript ../assets/shared/charts.js. Nur dieses Modul lädt die lokale ECharts-Datei. Ein Modell enthält type, revision, title, labels, unit, digits, credit und series. Jede Reihe hat eine stabile id, einen übersetzten Namen name, eine Gruppe group für Sankey und ein gleich langes Array values mit endlichen, nichtnegativen Zahlen. Für Einzeljahre gilt der letzte Wert. Derzeit werden kategorische Zeitachsen und Flüsse von Quellen über Gruppen zu einer Summe unterstützt.

- Charts.create(host, model) erstellt die Instanz mit Legende, Wertanzeige, Werkzeugleiste, Tabelle und Export.
- update(model) übernimmt neue Daten. Revision und Diagrammtyp steuern das Zurücksetzen des Ausschnitts. Bei Wechsel von Sprache oder Theme aktualisiert die App das Modell.
- view() und resetView() lesen beziehungsweise ändern den Ausschnitt. Die Auswahl der Reihen bleibt erhalten.
- exportFile({format, scope}) liefert eine Datei für png oder svg. view verwendet den Ausschnitt, filtered den gesamten Zeitraum. Ausgeblendete Reihen entfallen in beiden Fällen. Bei Einzeljahresgrafiken verändert Zoom die Geometrie, alle sichtbaren Reihen bleiben in der Legende.
- destroy() beendet die Größenbeobachtung und gibt die Grafik frei.

Die Datei tests/power-mix.spec.mjs prüft die Kennzahlen, Bedienung und Offline-Exporte. Der WebMCP-Lesezugriff liefert alle neun Jahreswerte in GWh.
