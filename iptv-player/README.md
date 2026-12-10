# IPTV-Player

Fernsehen über das Internet: Sender aus M3U-Playlists abspielen – vorgeschlagene offene Listen frei verfügbarer Sender (iptv-org, Free-TV), eigene Playlists per Adresse oder Datei, einzelne Streams von Hand. Favoriten, Kategorien, Suche, Bild in Bild, Vollbild.

## Dateien

- `iptv.js` (`window.IPTV`) – ohne DOM und ohne Netz: Eingaben prüfen, M3U/M3U8 lesen (`#EXTINF` mit `group-title`/`tvg-name`, `#EXTGRP`, relative Adressen, Dubletten, höchstens 5000 Sender), HLS-Streams von Playlists unterscheiden (`#EXT-X-…`), Kürzel für das Sender-Abzeichen.
- `index.html` – Oberfläche, Speicher, Abrufe, Player, WebMCP.

## Abspielen

- Reihenfolge: erst der eigene Player des Browsers (`video.src`), wenn er HLS kann (`canPlayType('application/vnd.apple.mpegurl')`: Safari, neuere Chrome-Versionen) oder die Adresse kein `.m3u8` ist; dann **hls.js** (`assets/vendor/hls.js/`, erst bei Gebrauch geladen, aber im Offline-Cache). Der eigene Player braucht kein CORS, hls.js schon – deshalb zuerst er.
- hls.js läuft ohne Worker (`enableWorker: false`): es würde ihn aus einer `blob:`-Adresse starten, die die CSP nicht erlaubt.
- Streams nur nach Tippen (Sender, Abspielen, Erneut versuchen, Zurück/Weiter, Medientasten), nie per Agent; nach dem Neuladen wartet der zuletzt gesehene Sender auf ein Tippen. `http://`-Streams lassen sich auf der https-Seite nicht laden und werden beim Einlesen ausgelassen (Anzahl in `skipped`).
- `<meta name="referrer" content="no-referrer">`: weder Playlist- noch Stream-Server sehen, von welcher Seite die Anfrage kommt. Logos (`tvg-logo`) und EPG werden nicht geladen.
- Bild in Bild: Standard-API, sonst Safaris `webkitSetPresentationMode`; Firefox hat nur seinen eigenen Knopf am Video (Knopf ausgeblendet). Automatisch beim Verlassen (Einstellung): Media-Session-Aktion `enterpictureinpicture` (Chrome) und Attribut `autopictureinpicture`.
- Vollbild: `Tools.fullscreen` auf dem Bildbereich (mit Querformat-Sperre, wo erlaubt), auf dem iPhone `video.webkitEnterFullscreen()`.

## Speicher

Schlüssel und Formate stehen oben im Seiten-Skript (`iptv-player.*.v1`): Playlists mit ihren Sendern (für die Liste offline), Favoriten (Name, Adresse, Kategorie – unabhängig von der Playlist), Einstellungen mit dem zuletzt gesehenen Sender. Ist der Speicher voll, wird die neue Playlist nicht übernommen (Meldung).

## Tests

`tests/iptv-player.spec.mjs` mit den Stellvertretern aus `tests/iptv-mock.mjs` (Playlist-Server mit/ohne CORS, Vorschlag, Stream-Server mit einem 4-s-HLS-Stream aus `tests/fixtures/hls/` und einem WebM-Clip). hls.js wird getestet, indem `canPlayType` für HLS leer zurückgibt. Playwright prüft CORS bei erfüllten Antworten nicht – ohne CORS bricht der Stellvertreter Skript-Anfragen deshalb ab. WebMCP in `tests/webmcp.spec.mjs`.
