# Hausfunk (`intercom`)

Chat und Sprechfunk für alle Geräte im Haus, direkt von Gerät zu Gerät per WebRTC. Ohne Konto ganz ohne Server; mit einem geteilten Profil (Supabase) finden sich die Geräte über einen verschlüsselten Raum und Abwesende bekommen Nachrichten über einen verschlüsselten Briefkasten (siehe „Über das Konto“). Gedacht als gemeinsame Grundlage für die WebRTC-Ideen „Haus-Telefon/Chat“, „Chat mit mehreren Parteien“, „Walkie-Talkie mit mehr als 2 Geräten“ und „Babyphone“: **eine** App, damit eine einmal hergestellte Verbindung für alles genutzt wird (eine WebRTC-Verbindung lebt nur in der geöffneten Seite).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche: Einrichtung (Name), Gespräche (Alle / eine Person), Chat, Sprechtaste, Einladen/Beitreten über `P2PConnect.room`, WebMCP |
| `net.js` | `window.IntercomNet`: das Netz aus direkten Verbindungen (ohne DOM), Protokoll im Kopf der Datei |
| `room.js` | `window.IntercomRoom`: Verbinden und Briefkasten über das geteilte Profil (ohne DOM), auf `Cloud.room` und `E2E` |
| `../assets/shared/cloud.js` | `Cloud.room`: Realtime-Raum (Presence, Broadcast), Geräte und Briefkasten in der Datenbank |
| `../assets/shared/e2e.js` | `E2E`: Geräteschlüssel (ECDH P-256), Versiegeln (HKDF + AES-GCM), Sicherheitscode |
| `../assets/shared/p2p.js` | Verbindung, Codes, QR; Ton/Bild auf einer offenen Verbindung (Neuverhandlung über den Datenkanal) |

## Netz

- Jedes Gerät ist mit jedem direkt verbunden (Vollvermaschung, höchstens 8 Geräte – mit Ton reicht das, Video später eher bis 4).
- Nur die **erste** Verbindung eines neuen Geräts läuft über QR-Codes (Einladung von irgendeinem verbundenen Gerät). Die Verbindungen zu allen anderen handeln die Geräte über die bestehenden Datenkanäle aus: dieselben `O1~…`/`A1~…`-Codes, nur als Nachricht statt als QR-Code, einmal weitergereicht über das Gerät, das beide kennen. Von zwei Geräten bietet immer das mit der kleineren Kennung an.
- Kennungen gelten nur für eine Sitzung (zufällig bei jedem Start). Gespräche mit einer Person sind deshalb nach ihrem **Namen** gespeichert; der Name wird beim ersten Start abgefragt.
- Kein Zentralgerät: Verlässt ein Gerät das Netz, bleiben die anderen verbunden.
- Nach Schließen/Neustart der App wird neu gekoppelt (ohne Server keine dauerhafte Kopplung: ICE-Zugangsdaten und Adressen ändern sich je Sitzung; ein gespeichertes DTLS-Zertifikat – bräuchte IndexedDB – änderte daran nichts).

## Nachrichten an Abwesende

- Nachrichten an **eine Person** bekommen einen Zustand: `wait` (niemand da), `sent`, `ok` (`{t:'ack', k}` vom Empfänger, auch bei Wiederholungen). Bis `ok` schickt das eigene Gerät sie bei jeder neuen Verbindung mit diesem Namen erneut (`flushWaiting`); der Empfänger erkennt Doppelte an `k` + Absender. Liegt in `intercom.chat.v1`, übersteht also einen Neustart.
- Nachrichten an alle und Dateien warten nicht (an alle hieße: für jeden einzelnen merken, wer fehlt).
- Mit geteiltem Profil übernimmt der Briefkasten (unten), auch wenn der Absender selbst offline ist.

## Über das Konto

Nur wenn ein **geteiltes Profil** aktiv ist, man angemeldet ist und Hausfunk dort freigegeben ist (`tool:cloud` `radio`, Recht `all`). Sonst stellt `room.js` keine einzige Anfrage, und alles läuft wie oben per QR-Code.

- **Geräteschlüssel:** `E2E.identity('intercom.local.device.v1')` – zufällige Geräte-ID und ECDH-Schlüsselpaar (P-256), je Profil (der Schlüssel läuft durch `Tools.load/save`). Schlüssel mit `.local.` gehen nie in eine Sicherung und bleiben beim Laden einer Sicherung erhalten (`common.js`, `storage-manager`). Den öffentlichen Schlüssel trägt das Gerät in `public.devices` ein (höchstens 10 je Person, ältere fallen weg).
- **Schlüssel festhalten:** `intercom.cloud.v1` merkt sich je Geräte-ID den ersten gesehenen Schlüssel. Liefert der Server später einen anderen, wird das Gerät nicht benutzt und die Zeile über dem Chat warnt. Der Sicherheitscode (SHA-256 der beiden sortierten Schlüssel, 4 × 5 Ziffern) ist auf beiden Geräten gleich; vergleicht man ihn, ist auch ein beim ersten Mal untergeschobener Schlüssel ausgeschlossen.
- **Raum:** privater Realtime-Kanal `room:intercom:radio:<profil>` (Rechte über `realtime.messages`, `public.room_role`). Presence zeigt nur `{ n: <Netz-ID dieser Sitzung>, v: 1 }` unter der Geräte-ID – und erst, wenn das Gerät eingetragen ist (vorher könnten die anderen nichts für es versiegeln). Kommt ein unbekanntes Gerät dazu, lädt `room.js` die Geräte neu.
- **Verbinden:** dieselben Begrüßungen und `O1~`/`A1~`-Codes wie zwischen Geräten (`net.connect`/`net.signal`, das kleinere Netz bietet an), aber als Broadcast `sig` `{ f, t, b }` mit `b` = `E2E.seal(…)` an genau ein Gerät. Der Server sieht keine Namen, Netzadressen oder Codes. Fehlgeschlagene Versuche werden nach 30 s wiederholt.
- **Gespräche je Person:** Über das Konto verbundene Geräte zählen als `'@' + user_id`; angezeigt wird der Name aus dem Profil, bei mehreren Geräten „Anna · Küche“.
- **Briefkasten:** Eine Nachricht an eine Person (oder an alle) geht direkt an verbundene Geräte und für jedes ihrer *nicht* verbundenen Geräte versiegelt in `public.mailbox` (`ref` = Nachrichten-ID, `body` = `E1.…`, 30 Tage, höchstens 2000 je Absender). Danach Broadcast `mail` `{ t }` als Hinweis; sonst holt jedes Gerät beim Start, beim Wiederverbinden und jede Minute ab, entschlüsselt, zeigt und löscht. Der Absender sieht, ob seine Einträge noch liegen (Zustand „Im Briefkasten“). Nur Text; Dateien, Sprache und Anrufe gehen nur direkt.
- **Zusatzdaten (AAD):** `intercom|radio|<profil>|<art>|<von>|<an>|<ref>` – ein Umschlag passt nur an seine Stelle; der Server kann nichts umleiten oder zwischen Geräten tauschen.
- **Der Server sieht:** wer im Profil welche Geräte hat, wann sie online sind, wer wem wann wie viel schickt. Nicht: Inhalte, Gerätenamen, Netzadressen.
- **Verlassen** stoppt auch den Raum (`room.pause`); „Wieder über „…“ verbinden“ startet ihn neu.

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
- Chat während des Anrufs: *Chat* in der Leiste zeigt die Gespräche, eine Leiste oben führt zurück; Sprechtaste und Anrufknopf sind dann aus.

## Babyphone

- Station: eigenes Mikrofon ohne Echo-Unterdrückung und ohne automatische Lautstärke (sonst sagt der Pegel nichts), Pegel per `AnalyserNode` alle 200 ms (RMS in dBFS, −60 dB → 0, −10 dB → 100), lautester Wert je Sekunde als `{t:'baby', on:true, level}` an alle – zugleich das Lebenszeichen. `{t:'baby', on:false}` beim Beenden.
- Zuhören: `{t:'babyListen', on}`; die Station legt ihr Mikrofon nur auf die Sender dieser Verbindungen (dieselben Transceiver wie beim Sprechfunk; Sprechen schaltet sie danach wieder auf den Babyphone-Ton).
- Elterngeräte: Karte je Station mit Pegel. Meldung (Ton, wenn nicht zugehört wird; Vibration; Hinweis) ab der Einstellung `babyAlert` (Standard 50). Alarm, der sich alle 3 s wiederholt, bis „Verstanden“: Lebenszeichen fehlt > 4,5 s oder Verbindung zu (ohne `on:false`). Der Ton braucht ein vorheriges Tippen (AudioContext wird beim ersten Tippen vorbereitet).
- Station: Bildschirm an (`Tools.wakeLock`), dunkelt nach 15 s ab, Tippen zeigt ihn wieder.
- Später: Video, Gegensprechen direkt aus der Karte, Nachtlicht.

## Im Hintergrund

- **Was den Browser die Seite weiterlaufen lässt** (Stand 2026, nicht garantiert): Android-Chrome friert Seiten nicht ein, die hörbaren Ton abspielen oder das Mikrofon nutzen; stummer Ton zählt nicht. iPhone-Safari hält Web-Apps nach wenigen Sekunden an – dort bleibt nur „App offen, Bildschirm an“.
- **Benachrichtigungen** (Einstellung, Feature `Benachrichtigung` → Klick holt die App nach vorn, `build.mjs`): nur wenn die Seite verborgen ist und noch läuft, über `registration.showNotification`. Kein Push.
- **Media Session:** Titel je nach Lage (Anruf, Babystation, Zuhören), Aktionen `hangup`, `togglemicrophone`, `togglecamera`, `enterpictureinpicture` (automatisches Bild in Bild, wo Chrome es kann), `pause` (Zuhören aus). Unbekannte Aktionen werden still übergangen.
- **Bild in Bild:** Knopf im Anruf, sobald ein Bild ankommt und der Browser es kann (`document.pictureInPictureEnabled`).
- **Babyphone:** Grenze für „Verbindung verloren“ im Hintergrund 20 s statt 4,5 s (gedrosselte Zeitgeber).
- **Zurückkommen:** Welche Verbindungen im Hintergrund abgebrochen sind, steht als Hinweis da; Diagnose protokolliert Hintergrund/Vordergrund (Dauer, verlorene Verbindungen) und `freeze`/`resume`.

### Prüfanleitung auf echten Geräten

Hier nur auf echten Handys zu klären; jeweils danach in beiden Apps *Diagnose kopieren* (Zeilen `background`, `foreground`, `page frozen`, `member gone`).

1. Zwei Android-Handys verbinden, Chat-Nachricht senden, auf Handy B Home-Taste. Nach 1, 5 und 15 Minuten von A schreiben: kommt eine Benachrichtigung? Zurück in B: Hinweis „Im Hintergrund getrennt“?
2. Wie 1, aber B mit gesperrtem Bildschirm.
3. Videoanruf A↔B, auf B *Bild in Bild*, dann Home: läuft das kleine Fenster mit Ton weiter? Auflegen über die Benachrichtigung.
4. Babyphone auf A (am Ladekabel), B hört zu, B in den Hintergrund und Bildschirm sperren: Ton weiter da? A in die Tasche/anderer Raum, Geräusch machen: Meldung auf B? A ausschalten: Alarm auf B nach höchstens 20 s?
5. Wie 4 ohne *Zuhören* auf B: wie lange kommen Meldungen?
6. iPhone: Punkte 1 und 3 – erwartet: Verbindung bricht nach wenigen Sekunden ab, Hinweis beim Zurückkommen.
7. Ergebnisse (Gerät, Android-Version, Browser, Energiesparmodus, Zeiten) hier eintragen.

## Gespeichert

`intercom.settings.v1` (Name, Einstellungen, gewähltes Gespräch, Babyphone-Schwelle), `intercom.chat.v1` (letzte 500 Nachrichten, ungelesene je Gespräch, Namen der Personen), `intercom.cloud.v1` (festgehaltene Schlüssel anderer Geräte), `intercom.local.device.v1` (eigener Geräteschlüssel, nie in einer Sicherung). Kein IndexedDB: Texte passen in `localStorage`, Dateien liegen in `Tools.keep`.

## Grenzen (bewusst)

- **Kein Push:** Web-Push braucht einen Server, der die Nachricht an den Push-Dienst schickt (Edge Function mit VAPID-Schlüssel) – bewusst nicht umgesetzt (`AGENTS.md`: Benachrichtigungen nur lokal). Nachrichten erreichen verbundene Geräte mit offener App, mit Konto zusätzlich über den Briefkasten beim nächsten Öffnen.
- **iPhone:** Safari friert Web-Apps im Hintergrund ein, die Verbindung bricht ab. Deshalb hält die App den Bildschirm an, solange Geräte verbunden sind (abschaltbar).
- Ohne STUN nur im selben WLAN/Hotspot.

## Nächste Schritte

1. ~~Fotos und Dateien im Chat~~ (erledigt). Später: Kamera-Foto direkt.
2. ~~Anruf mit Ton/Video~~ (erledigt). Chat während des Anrufs erledigt. Später: Bildschirm teilen.
3. ~~Babyphone als Modus~~ (erledigt). Später mit Video.
4. ~~Nachrichten an Abwesende~~ (erledigt: vom Absender selbst, mit Konto über den Briefkasten).
5. ~~Benachrichtigung im Hintergrund~~ (erledigt, siehe „Im Hintergrund“). Prüfanleitung auf echten Geräten durchgehen.
6. An die App teilen (`tool:share-target`): zurückgestellt – das Teilen öffnet die App neu und trennt damit alle Verbindungen.
