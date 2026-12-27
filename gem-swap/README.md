# Edelstein-Tausch – Aufbau

3-Gewinnt mit 40 Leveln und einem Spiel ohne Ende. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Ziele, Canvas, Karte für Levelwahl/Pause/Ergebnis, Einstellungen, Hilfe
levels.js    erzeugt von scripts/gem-levels.mjs (dort stehen Karten und Ziele)
engine.js    window.GemEngine: Tausch, Reihen, Sondersteine, Nachfallen, Ziele – ohne DOM, auch in den Tests
app.js       Eingabe, Animation, Töne, Fortschritt, WebMCP
```

- `swap()` rechnet den ganzen Zug sofort fertig und gibt die Schritte (`swap`, `clear`, `fall`, `shuffle`) zurück; `app.js` spielt sie nur noch ab. Pause mitten in der Animation überspringt sie.
- Sondersteine: 4 in einer Reihe → `row`/`col`, L/T/Kreuz → `bomb`, 5 in einer Reihe → `star` (Farbe -1).
- **Züge je Level** misst `scripts/gem-levels.mjs` mit einem einfachen Spieler (bester Tausch ohne Vorausplanen, 60 Spiele): Median × 1,6 (Level 1–10), × 1,4 (bis 25), × 1,25 (danach). Nach Änderungen an Regeln oder Karten neu ausführen.
- Gibt es keinen Zug mehr, werden die Steine neu gemischt; ein Feld ohne möglichen Zug kommt nie vor.
