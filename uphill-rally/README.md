# Bergauf-Rallye – Aufbau

Fahrspiel von der Seite für eine Person: Mit dem Geländewagen über eine endlose, immer steilere Strecke, Gas und Bremse, Sprit und Münzen sammeln, mit den Münzen den Wagen verbessern. Spielprinzip wie verbreitete Bergauf-Fahrspiele (Genre); Name, Wagen, Fahrer, Strecken und Grafik sind eigene. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Leiste mit Münzen, Strecke und Sprit, Canvas, Pedale, Karte für Garage/Pause/Ergebnis, Einstellungen, Hilfe
engine.js    window.RallyEngine: Strecken, Gelände, Münzen und Kanister, Fahrphysik mit festem Zeitschritt – ohne DOM, auch in den Tests
app.js       Ablauf (garage → play ⇄ paused → over), Pedale und Tasten, Zeichnen, Motorgeräusch, Garage, WebMCP
```

## Gelände und Fundstücke (engine.js)

- Einheiten: Meter, Sekunden, Kilogramm; y zeigt **nach oben**. Höhe an jedem Stützpunkt (alle `SEG` = 0,5 m) ist eine reine Funktion von Strecke und Index (`sample`): Summe von drei Wellen aus 1D-Gradientenrauschen mit festem Startwert je Strecke, ab 24 m über 80 m eingeblendet, Höhe wächst bis 3000 m auf das (1 + `grow`)-fache. Hinter −14 m steigt der Boden steil an.
- Kanister: der erste bei 140 m, jeder Abstand 20 m länger als der vorige, höchstens 420 m. Münzen: alle 49–71 m eine Reihe aus 5–8, 1,1 m über dem Boden, nicht im Umkreis von 12 m um einen Kanister; Wert 5/10/20/40 je nach Strecke (bis 400/1000/2000 m). Jedes Fundstück hat eine feste Kennung (`f3`, `c12.4`).
- **Strecken nie nachträglich ändern** (Wellen, Startwerte, Schwerkraft, Grip, Fundstücke): Bestweiten gehören zu genau diesen Strecken. Neue Strecken hinten anhängen.

## Physik (engine.js)

- Fester Schritt DT = 1/240 s. Der Wagen ist ein starrer Körper (Masse 260 kg, Trägheitsmoment 210) mit zwei Rädern an Federbeinen („Raycast“-Fahrwerk): Jedes Rad sitzt entspannt am Ende seines Federbeins; ragt es in den Boden, drückt die Feder (k · Einfederung − Dämpfung · Geschwindigkeit, ab dem Federweg 12-fach härter) entlang der Bodennormale. So schieben auch Stufen und steile Hänge den Wagen zurück.
- Räder haben nur ihre Drehung als eigenen Zustand. Motor (Drehmoment fällt linear bis `vmax`) und Bremse drehen das Rad; der Grip bremst das Rutschen am Aufstandspunkt mit einem Impuls, höchstens μ · Last · DT, auf Rad und Wagen. Weil dieser Impuls am Boden unter dem Schwerpunkt angreift, hebt viel Gas die Nase (Wheelie) – keine eigene Rückwirkung des Motors.
- In der Luft kippt Gas den Wagen nach hinten, Bremse nach vorn (`AIR_TORQUE`). Karosserie-Punkte (`HULL`) prallen mit Stoß und Reibung vom Boden ab. Berührt der Helm (`HEAD`) den Boden: `crash`, nach 1,6 s `over`.
- Sprit sinkt in `spec.fuel` Sekunden von voll auf leer; leer (`empty`) rollt der Wagen aus und endet, wenn er 1,6 s steht. Saltos (ganze Drehungen zwischen Abheben und Landen auf den Rädern, 0,6 rad Spielraum) bringen 50 Münzen, Flugzeiten ab 1,2 s 20 Münzen je Sekunde (bei wenig Schwerkraft weniger).
- Verbesserungen (`carSpec`, Stufe 0–5): Motor +14 % Kraft und +9 % Höchsttempo je Stufe, Federung, Reifen +7 % Grip, Tank +20 % Fahrzeit. Preise 150, 400, 900, 1800, 3200; Strecken kosten 0, 1000, 2500, 5000, 8000.

## Oberfläche (app.js)

- Gespeichert nur `uphill-rally.settings.v1`: gewählte Strecke, Münzen, Stufen der Verbesserungen, freigeschaltete Strecken, Bestweite je Strecke (ganze Meter), Töne, Vibrieren, Vollbild – nicht die laufende Fahrt. Münzen werden am Ende einer Fahrt gutgeschrieben, auch bei „Aufhören“ und beim Schließen der App mittendrin (`pagehide`).
- Pedale sind Knöpfe mit Pointer-Events (gedrückt halten, mehrere Finger), Tasten Pfeile/WASD; Verlassen der App und Ende des Vollbilds pausieren, Kopfleiste während der Fahrt ausgeblendet, Bildschirm bleibt an (`Tools.wakeLock`) – wie `marble-maze`.
- Kamera folgt dem Wagen mit etwas Vorschau, zoomt bei Tempo leicht heraus. Farben der Welt je Strecke als Tag- und Nachtfassung (dunkler Modus).
- Tests halten die Uhr an (`page.clock`), treten die Pedale per Pointer- und Tastatur-Events und lesen Zustand und Lage aus der Diagnose.
