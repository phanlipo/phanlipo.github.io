# Obstkorb – Aufbau

Früchte fallen lassen, zwei gleiche verschmelzen zur nächstgrößeren. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Punkteleiste mit nächster Frucht, Canvas, Karte, Einstellungen, Hilfe
engine.js    window.FruitEngine: Kreisphysik, Verschmelzen, Spielende – ohne DOM, auch in den Tests
app.js       Zielen, Zeichnen, Töne, laufendes Spiel speichern, WebMCP
```

- Einheiten: Der Korb ist 10 breit und 13,5 hoch, y zeigt nach unten, der Rand liegt bei 2,4. Fester Zeitschritt 1/120 s.
- Physik: Positionen bewegen, Überlappungen in 8 Durchgängen auseinanderschieben (schwere Früchte weichen weniger), Geschwindigkeit aus dem wirklichen Weg. Dadurch bleibt ein Stapel ruhig liegen und nichts explodiert.
- Vorbei ist es, wenn eine Frucht 2 s lang über den Rand ragt; frisch gefallene zählen 0,9 s lang nicht.
- Die Zeichnung einer Frucht bleibt im Kreis (bis auf das Blatt): Was man sieht, stößt auch an.
