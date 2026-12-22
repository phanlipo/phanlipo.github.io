# Radio

Internetradio: Sender antippen und hören, eigene Sender per Stream-Adresse, M3U/PLS-Adresse oder -Datei, Einschlaf-Timer.

- `radio.js` (`window.Radio`) – ohne DOM und Netz: Eingaben prüfen, M3U/PLS lesen, Ersatznamen.
- `index.html` – Oberfläche, Speicher, Player, WebMCP. Mitgelieferte Sender: `PRESETS` (nur beim ersten Start; wer sie löscht, bekommt sie nicht zurück).

## Entscheidungen

- **Direkte Stream-Adresse statt Playlist:** `<audio>` braucht kein CORS, das Lesen einer `.m3u`/`.pls` per `fetch` schon. Darf die App eine Playlist nicht lesen, sagt sie das und nennt die Auswege.
- **Radio Bollerwagen:** `player.ffn.de/radiobollerwagen.mp3` und `.m3u` leiten beide auf `http://stream.ffn.de/…` um (CSP und Mixed Content blockieren das). Eingetragen ist deshalb derselbe Stream über https; `HTTPS_STREAMS` in `radio.js` setzt die veröffentlichten Adressen um. `stream.ffn.de` verteilt auf wechselnde Server (`*.radiohost.de`), deren Adressen nie fest eintragen.
- **Stopp statt Pause:** trennt die Verbindung; Abspielen verbindet neu und ist wieder live. Pausen von außen (Anruf, Kopfhörer ab) zählen als Stopp.
- **Neu verbinden:** Lief der Sender schon, mit wachsenden Pausen (`RETRY_MS`). Spielte er noch nicht, bis zu `FIRST_TRIES` Versuche zu je 10 s: Große Sender verteilen per Umleitung auf viele Server, ein einzelner davon kann hängen (Vermutung nach einer Diagnose vom Handy: 20 s ohne Daten und ohne Fehler). Bei Radio Bollerwagen wechselt die Zuteilung alle paar Sekunden, nach dem Warten kommt also meist ein anderer.
- `http://` wird zu `https://`: anderes blockiert der Browser auf einer https-Seite.
- **HLS (`.m3u8`)** spielt nur, wo der Browser es selbst kann (kein hls.js). Titelanzeige (ICY-Metadaten) geht nicht: Der Browser reicht sie nicht an die Seite weiter.

## Offene Erweiterungen

- **Sendersuche über [Radio Browser](https://www.radio-browser.info) – zurückgestellt (2026-12).** Offenes, von Freiwilligen gepflegtes Senderverzeichnis mit freier Schnittstelle ohne Schlüssel. Plan: unter „Sender hinzufügen“ ein Suchfeld und Vorschläge („Beliebt in Deutschland“, Musikrichtungen), Antippen übernimmt den Sender. Abfrage nur nach Tippen, nie per KI-Agent, nur `https`-Streams; in der Hilfe erklären, dass der Server Suchbegriffe und IP-Adresse sieht. Vor dem Umsetzen prüfen (bisher nicht abgefragt): CORS, Nutzungsbedingungen, aktuelle Serveradressen, Qualität der Einträge (doppelt, veraltet).
  Alternative: feste Liste mit 100–200 deutschen Sendern mitliefern – keine Anfragen beim Stöbern, aber die Adressen veralten und müssen gepflegt werden.

Tests: `tests/radio.spec.mjs`, WebMCP in `tests/webmcp.spec.mjs`.
