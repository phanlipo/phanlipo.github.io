# Container beladen (`container-loading`)

Wie viele Paletten passen höchstens in einen Seecontainer – nach Bodenfläche, Stapelhöhe und Gewicht.

## Aufbau

- `index.html`: Oberfläche, Vorgaben (Container, Paletten), Prüfung der Eingaben, Ladeplan (SVG), Kopieren/Teilen, WebMCP.
- `packing.js`: Rechnung ohne DOM (`globalThis.ContainerPacking`), in Node per `vm` ladbar.

## Rechnung

1. **Boden** (`floorPlan`): gleich große Rechtecke a × b (beide Richtungen) auf L × W.
   - *Guillotine-DP* über Rasterpunkte (Summen i·a + j·b): jeder Zustand ist voll in einer Richtung belegt
     oder wird quer/längs in zwei Teile geschnitten. Schnell, aber nicht immer optimal.
   - *Exakte Abschnitte*: Für kurze Längen (bis 3 × längere Palettenseite) sucht eine Tiefensuche über alle
     Rasterpositionen mit Flächen-Schranke nach mehr Paletten (Schrittbudget, damit ungewöhnliche Maße nicht
     hängen). So entstehen verzahnte Muster, z. B. 10 statt 9 Industriepaletten im 20'-Container.
   - *Rucksack über die Länge*: Abschnitte hintereinander (exakt oder Guillotine), das Beste gewinnt.
2. **Lagen**: stapelbar → min(Max. Lagen, ⌊Innenhöhe / Palettenhöhe⌋), sonst 1. Jede Palette muss durch die Tür.
3. **Gewicht**: ⌊Zuladung / Palettengewicht⌋ begrenzt die Gesamtzahl.
4. **Luft zwischen Paletten** g: Paletten und Container werden um g vergrößert gerechnet (Abstand nur zwischen Paletten).

Erwartete Werte in `tests/container-loading.spec.mjs` sind von Hand nachgerechnet (Kommentare dort).
Containermaße sind typische ISO-Werte (Zuladung = 30 480 kg Gesamtgewicht minus Leergewicht, abgerundet).
