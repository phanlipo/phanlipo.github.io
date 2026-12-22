# Bergauf-Rallye – Aufbau

Fahrspiel von der Seite für eine Person: Mit Geländewagen, Motorrad oder Monstertruck über eine endlose, immer steilere Strecke, Gas und Bremse, Sprit und Münzen sammeln, mit den Münzen Fahrzeuge kaufen und verbessern. Spielprinzip wie verbreitete Bergauf-Fahrspiele (Genre); Name, Wagen, Fahrer, Strecken und Grafik sind eigene. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste mit Münzen, Strecke und Sprit, Canvas, Pedale, Garage (ganze Fläche) bzw. Karte für Pause/Ergebnis, Einstellungen, Hilfe
engine.js    window.RallyEngine: Strecken, Fahrzeuge, Gelände, Münzen und Kanister, Fahrphysik mit festem Zeitschritt – ohne DOM, auch in den Tests
app.js       Ablauf (garage → play ⇄ paused → over), Pedale und Tasten, Zeichnen, Motorgeräusch, Garage, WebMCP
```

## Gelände und Fundstücke (engine.js)

- Einheiten: Meter, Sekunden, Kilogramm; y zeigt **nach oben**. Höhe an jedem Stützpunkt (alle `SEG` = 0,5 m) ist eine reine Funktion von Strecke und Index (`sample`): Summe von drei Wellen aus 1D-Gradientenrauschen mit festem Startwert je Strecke, ab 24 m über 80 m eingeblendet, Höhe wächst bis 3000 m auf das (1 + `grow`)-fache. Hinter −14 m steigt der Boden steil an.
- Kanister: der erste bei 140 m, jeder Abstand 20 m länger als der vorige, höchstens 420 m. Münzen: alle 49–71 m eine Reihe aus 5–8, 1,1 m über dem Boden, nicht im Umkreis von 12 m um einen Kanister; Wert 5/10/20/40 je nach Strecke (bis 400/1000/2000 m). Jedes Fundstück hat eine feste Kennung (`f3`, `c12.4`).
- **Strecken nie nachträglich ändern** (Wellen, Startwerte, Schwerkraft, Grip, Fundstücke): Bestweiten gehören zu genau diesen Strecken. Neue Strecken hinten anhängen.

## Physik (engine.js)

- Fester Schritt DT = 1/240 s. Jedes Fahrzeug ist ein starrer Körper (Geländewagen: Masse 260 kg, Trägheitsmoment 210) mit zwei Rädern an Federbeinen („Raycast“-Fahrwerk): Jedes Rad sitzt entspannt am Ende seines Federbeins; ragt es in den Boden, drückt die Feder (k · Einfederung − Dämpfung · Geschwindigkeit, ab dem Federweg 12-fach härter) entlang der Bodennormale. So schieben auch Stufen und steile Hänge den Wagen zurück.
- Räder haben nur ihre Drehung als eigenen Zustand. Motor (Drehmoment fällt linear bis `vmax`) und Bremse drehen das Rad; der Grip bremst das Rutschen am Aufstandspunkt mit einem Impuls, höchstens μ · Last · DT, auf Rad und Wagen. Weil dieser Impuls am Boden unter dem Schwerpunkt angreift, hebt viel Gas die Nase (Wheelie) – keine eigene Rückwirkung des Motors.
- In der Luft kippt Gas den Wagen nach hinten, Bremse nach vorn (`AIR_TORQUE`). Karosserie-Punkte (`HULL`) prallen mit Stoß und Reibung vom Boden ab. Berührt der Helm (`HEAD`) den Boden: `crash`, nach 1,6 s `over`.
- Sprit sinkt in `spec.fuel` Sekunden von voll auf leer; leer (`empty`) rollt der Wagen aus und endet, wenn er 1,6 s steht. Saltos (ganze Drehungen zwischen Abheben und Landen auf den Rädern, 0,6 rad Spielraum) bringen 50 Münzen, Flugzeiten ab 1,2 s 20 Münzen je Sekunde (bei wenig Schwerkraft weniger).
- Verbesserungen (`carSpec(up, fahrzeug)`, Stufe 0–5): Motor +14 % Kraft und +9 % Höchsttempo je Stufe, Federung, Reifen +0,07 Grip, Tank +20 % Fahrzeit – auf die Grundwerte des Fahrzeugs. Preise 150, 400, 900, 1800, 3200; Strecken kosten 0, 1000, 2500, 5000, 8000.
- **Fahrzeuge** (`VEHICLES`): Geometrie (Radstand, Radgröße, Federbein, Karosserie-Punkte, Helm) und Grundwerte je Fahrzeug, Physik für alle gleich. Geländewagen (Allrad, gutmütig), Motorrad 1500 (170 kg, kurz, kleine Räder, nur Hinterrad angetrieben – Vorderrad steigt leicht, in der Luft wendig, sparsam), Monstertruck 3500 (650 kg, Räder 0,78 m, weit auseinander, weich und lang federnd, viel Grip, langsamer, durstig). Rollwiderstand und Motorbremse wachsen mit Masse · Radradius, damit alle ähnlich ausrollen. **Den Geländewagen nie ändern** (die Werte der ersten Fassung, auch unter den alten Namen `MASS`, `WHEEL_R` … exportiert); neue Fahrzeuge hinten anhängen. Jedes Fahrzeug braucht einen Kopf, der den Boden berühren kann, wenn es auf dem Rücken liegt (deshalb hat der Truck einen offenen Käfig statt Dach) – sonst endet eine Fahrt nie.
- Rückwärts: Bremse auf ein stehendes oder rückwärts drehendes Rad treibt es mit `reverse` (Anteil der Kraft) bis `vrev`; bergab an steilen Hängen (Geländewagen ab etwa 17°) reicht das nicht gegen den Hang, die Bremse hält dann nur.

## Oberfläche (app.js)

- Gespeichert nur `uphill-rally.settings.v1`: gewählte Strecke und gewähltes Fahrzeug (`vehicle`, Index), gekaufte Fahrzeuge (`owned`), Münzen, Stufen der Verbesserungen (`up` = Geländewagen wie in der ersten Fassung, `ups.<id>` = die anderen), freigeschaltete Strecken, Bestweite je Strecke (ganze Meter), Töne, Vibrieren, Vollbild – nicht die laufende Fahrt. Münzen werden am Ende einer Fahrt gutgeschrieben, auch bei „Aufhören“ und beim Schließen der App mittendrin (`pagehide`).
- Pedale sind Knöpfe mit Pointer-Events (gedrückt halten, mehrere Finger), Tasten Pfeile/WASD; Verlassen der App und Ende des Vollbilds pausieren, Kopfleiste während der Fahrt ausgeblendet, Bildschirm bleibt an (`Tools.wakeLock`) – wie `marble-maze`.
- Garage: füllt die ganze Spielfläche, Fahrzeug mit Vorschau (`drawCar` auf eigenem Canvas), Strecke, Verbesserungen als 2×2-Kacheln, „Losfahren“ unten fest. Aufteilung per Container-Abfragen auf `.world`: hochkant eine Spalte, ab 560 px zwei Spalten, niedrige Querformate kompakter, große Bildschirme als Karte. Die Leiste oben ist in der Garage ausgeblendet.
- Kamera folgt dem Fahrzeug mit etwas Vorschau, zoomt bei Tempo leicht heraus (große Fahrzeuge etwas weiter weg, `zoom`). Farben der Welt je Strecke als Tag- und Nachtfassung (dunkler Modus).
- Tests halten die Uhr an (`page.clock`), treten die Pedale per Pointer- und Tastatur-Events und lesen Zustand und Lage aus der Diagnose.
