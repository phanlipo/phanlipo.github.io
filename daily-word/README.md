# Fünf Buchstaben – Aufbau

Jeden Tag ein Wort mit fünf Buchstaben, dazu beliebig viele Übungswörter. (`.md` wird nicht veröffentlicht.)

```
index.html   Oberfläche (Bühne): Heute/Üben, Raster, Tasten, Statistik im Menü, Hilfe
words.js     erzeugt von scripts/daily-words.mjs: erlaubte Wörter und Lösungen je Sprache
engine.js    window.DailyEngine: Wort des Tages, Farben eines Versuchs, Statistik – ohne DOM, auch in den Tests
app.js       Eingabe, Anzeige, Teilen, Speichern, WebMCP
```

- **Wort des Tages:** Tag 1 ist der 1. Dezember 2026, gezählt nach dem Kalendertag am Ort des Nutzers. Das Wort ist `SOLUTIONS[(Tag − 1) % Anzahl]`. Jede Änderung an `scripts/daily-words.txt` verschiebt deshalb die Wörter aller kommenden Tage – nur mit Absicht ändern, nie nebenbei.
- **Lösungen** sind von Hand ausgesucht (Grundform, bekannt, nichts Anstößiges); **erlaubt** ist alles mit fünf Buchstaben aus den npm-Paketen `all-the-german-words` und `word-list` (MIT). Wörter mit ß fehlen.
- Die Sprache der Wörter folgt der Sprache der App; Spielstand und Statistik gibt es je Sprache.
- Richtig = eckig, an anderer Stelle = rund: Die Farbe ist nie der einzige Hinweis.
- WebMCP gibt die Lösung erst heraus, wenn das Spiel vorbei ist.
