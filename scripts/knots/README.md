# Bewegungsdaten für Knoten

Vom Projektstamm aus ausführen.

```sh
node scripts/knots/bake.mjs
node scripts/build.mjs
npm run test:app -- knots
```

Der erste Befehl erzeugt `knots/motion.json` vollständig neu. Der zweite aktualisiert die App-Version und den Offline-Cache.

## Daten und Berechnung

- `guides.json` enthält die ursprünglichen fünf Aufzeichnungen von Knots Made Easy. Die Lizenz steht in `knots/MIT-knots.txt`. Die beiden Schleifen folgen den beiden räumlichen Bahnen aus `bowPath` in `knots/ropes.js`.
- Bei diesen sieben Anleitungen folgt das Seil mit 20 Stützzeitpunkten pro Sekunde den vorgegebenen Bewegungen. Die App interpoliert und gleicht die Gesamtlänge jedes Strangs vor der Kameraprojektion aus.
- Bei den fünfzehn Pfadanleitungen löst das Skript die räumlichen Bedingungen für die ganze lose Form und die Zwischenformen beim Straffen. Die App zeichnet zunächst den Weg bis zur aktuellen Position nach. Beim Straffen läuft frei werdende Länge in die Enden. Beim Sackstich verbindet ein mitwandernder Bogen die beiden Schenkel.
- Der geführte XPBD-Löser rechnet in Seildurchmessern. Er begrenzt Dehnung, Biegung über den Abstand übernächster Punkte und Annäherung an andere Stränge oder feste Auflagen. Die tangentiale Korrektur bei Kontakt nähert Reibung an. Die Vorgaben bestimmen die Handbewegungen und den Zug.

## Prüfung und Grenzen

Die Geometrietests in `tests/knots.spec.mjs` messen die Abstände der dargestellten Kurvenpunkte vor der Projektion. Bei den Pfadanleitungen umfasst der komplette Weg alle gezeichneten Teilstrecken. Für die bewegte Falte und alle Bewegungen beim Straffen prüfen die Tests zusätzlich Zwischenstände mit 60 Hz. Die Längenprüfung beginnt bei Pfadanleitungen, sobald das gesamte Seil sichtbar ist.

Die Prüfungen sind Stichproben. Sie belegen weder durchgehende Kollisionsfreiheit zwischen Stützpunkten noch die Tragfähigkeit eines realen Knotens. Die Parameter sind für die Darstellung gewählt. Einen neuen Verlauf zusätzlich von vorn und hinten mit einem real gebundenen Knoten vergleichen.
Bei Four-in-Hand und Windsor prüft die Simulation die Mittellinien. Die Stoffbreite, Falten und die fertige Form sind grafisch modelliert. Die Prüfung umfasst keine Kollisionen der Stoffkanten.
