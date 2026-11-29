# Hausfunk (`intercom`)

Chat und Sprechfunk für alle Geräte im Haus, direkt von Gerät zu Gerät per WebRTC, ohne Server. Gedacht als gemeinsame Grundlage für die WebRTC-Ideen „Haus-Telefon/Chat“, „Chat mit mehreren Parteien“, „Walkie-Talkie mit mehr als 2 Geräten“ und „Babyphone“: **eine** App, damit eine einmal hergestellte Verbindung für alles genutzt wird (eine WebRTC-Verbindung lebt nur in der geöffneten Seite).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Einrichtung (Name), Gespräche (Alle / eine Person), Chat, Sprechtaste, Einladen/Beitreten über `P2PConnect.room`, WebMCP |
| `net.js` | `window.IntercomNet`: das Netz aus direkten Verbindungen (ohne DOM), Protokoll im Kopf der Datei |
| `../assets/shared/p2p.js` | Verbindung, Codes, QR; Ton/Bild auf einer offenen Verbindung (Neuverhandlung über den Datenkanal) |

## Netz

- Jedes Gerät ist mit jedem direkt verbunden (Vollvermaschung, höchstens 8 Geräte – mit Ton reicht das, Video später eher bis 4).
- Nur die **erste** Verbindung eines neuen Geräts läuft über QR-Codes (Einladung von irgendeinem verbundenen Gerät). Die Verbindungen zu allen anderen handeln die Geräte über die bestehenden Datenkanäle aus: dieselben `O1~…`/`A1~…`-Codes, nur als Nachricht statt als QR-Code, einmal weitergereicht über das Gerät, das beide kennen. Von zwei Geräten bietet immer das mit der kleineren Kennung an.
- Kennungen gelten nur für eine Sitzung (zufällig bei jedem Start). Gespräche mit einer Person sind deshalb nach ihrem **Namen** gespeichert; der Name wird beim ersten Start abgefragt.
- Kein Zentralgerät: Verlässt ein Gerät das Netz, bleiben die anderen verbunden.
- Nach Schließen/Neustart der App wird neu gekoppelt (ohne Server keine dauerhafte Kopplung: ICE-Zugangsdaten und Adressen ändern sich je Sitzung).

## Sprechfunk

- Jede Seite legt je Verbindung einen eigenen sendenden Audio-Transceiver an (`sendonly`), gleich nach der Begrüßung. Ein- und Ausschalten mit `sender.replaceTrack(track | null)` – ohne neue Aushandlung, deshalb ohne Verzögerung beim Drücken. Losgelassen werden keine Pakete gesendet.
- Gesprochen wird zum gewählten Gespräch: an alle oder nur an eine Person (nur deren Sender bekommt die Spur). `{t:'talk', on, to}` zeigt beim Empfänger an, wer spricht; nach dem Loslassen entsteht ein Eintrag im Chat (Dauer, keine Aufnahme).
- Halten = sprechen; kurzes Tippen (< 350 ms) rastet ein bis zum nächsten Tippen. Leertaste/Enter auf dem Knopf.
- Mikrofon erst beim ersten Sprechen, aus nach 60 s ohne Sprechen oder sobald die Seite verborgen ist.

## Fotos und Dateien

- Je Verbindung eine Datei nach der anderen (Warteschlange je Link) auf dem geordneten Kanal: `{t:'file', k, to, name, type, size}`, die Bytes als Binärstücke (64 KB, Gegendruck über `peer.drain`), `{t:'fileEnd', k}`. Chat-Texte dürfen dazwischen kommen; Binärstücke gehören immer zur offenen Datei.
- An alle = an jedes Gerät einzeln. Höchstens 50 MB je Datei.
- Gesendete und empfangene Dateien liegen in `Tools.keep` (`f-<k>`), die Nachricht im Verlauf merkt sich Name, Typ, Größe. Fällt eine Nachricht aus dem Verlauf (500) oder wird gelöscht, geht die Datei mit. Nicht Teil der Sicherung.
- Fotos (JPEG, PNG, GIF, WebP, AVIF, BMP) erscheinen als Bild, alles hat einen Download-Knopf.

## Anrufe

- Das anrufende Gerät führt den Anruf: `{t:'call', k, to}` lässt die Geräte des Gesprächs klingeln (40 s), `{t:'callAccept'|'callDecline', k}` zurück an den Anrufer (beschäftigt = Ablehnen mit `busy`), der Anrufer meldet allen Teilnehmern, wer dabei ist (`{t:'callMembers', k, ids}`). Jeder schickt Mikrofon (und Kamera) an genau diese Verbindungen. `{t:'callLeave'}` an den Anrufer, `{t:'callEnd'}` vom Anrufer beendet für alle.
- Ton über dieselben Audio-Sender wie Sprechfunk und Babyphone. Video: ein sendender Video-Transceiver je Verbindung, angelegt beim ersten Einschalten der Kamera (neue Aushandlung über den Datenkanal), danach `replaceTrack`. Ob ein Bild kommt, sagt `{t:'cam', on}` – ein angehaltener Sender schaltet die Spur beim Empfänger nicht zuverlässig stumm.
- Im Chat: „Anruf · Dauer“ bzw. „Verpasster Anruf“.

## Babyphone

- Station: eigenes Mikrofon ohne Echo-Unterdrückung und ohne automatische Lautstärke (sonst sagt der Pegel nichts), Pegel per `AnalyserNode` alle 200 ms (RMS in dBFS, −60 dB → 0, −10 dB → 100), lautester Wert je Sekunde als `{t:'baby', on:true, level}` an alle – zugleich das Lebenszeichen. `{t:'baby', on:false}` beim Beenden.
- Zuhören: `{t:'babyListen', on}`; die Station legt ihr Mikrofon nur auf die Sender dieser Verbindungen (dieselben Transceiver wie beim Sprechfunk; Sprechen schaltet sie danach wieder auf den Babyphone-Ton).
- Elterngeräte: Karte je Station mit Pegel. Meldung (Ton, wenn nicht zugehört wird; Vibration; Hinweis) ab der Einstellung `babyAlert` (Standard 50). Alarm, der sich alle 3 s wiederholt, bis „Verstanden“: Lebenszeichen fehlt > 4,5 s oder Verbindung zu (ohne `on:false`). Der Ton braucht ein vorheriges Tippen (AudioContext wird beim ersten Tippen vorbereitet).
- Station: Bildschirm an (`Tools.wakeLock`), dunkelt nach 15 s ab, Tippen zeigt ihn wieder.
- Später: Video, Gegensprechen direkt aus der Karte, Nachtlicht.

## Gespeichert

`intercom.settings.v1` (Name, Einstellungen, gewähltes Gespräch, Babyphone-Schwelle), `intercom.chat.v1` (letzte 500 Nachrichten, ungelesene je Gespräch). Kein IndexedDB: Texte passen in `localStorage`, Dateien liegen in `Tools.keep`.

## Grenzen (bewusst)

- **Kein Push:** Web-Push braucht einen Server, der die Nachricht an den Push-Dienst schickt. Nachrichten erreichen nur verbundene Geräte mit offener App.
- **iPhone:** Safari friert Web-Apps im Hintergrund ein, die Verbindung bricht ab. Deshalb hält die App den Bildschirm an, solange Geräte verbunden sind (abschaltbar).
- Ohne STUN nur im selben WLAN/Hotspot.

## Nächste Schritte

1. ~~Fotos und Dateien im Chat~~ (erledigt). Später: an die App teilen (`tool:share-target`), Kamera-Foto direkt.
2. ~~Anruf mit Ton/Video~~ (erledigt). Später: Chat während des Anrufs, Bildschirm teilen.
3. ~~Babyphone als Modus~~ (erledigt). Später mit Video.
4. Nachrichten für gerade nicht verbundene Geräte auf einem dauerhaft laufenden Gerät zwischenspeichern und beim Wiederverbinden zustellen.
5. Benachrichtigung über `registration.showNotification()`, solange die App im Hintergrund noch läuft (Android).
