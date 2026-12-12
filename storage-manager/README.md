# Speicher & Daten (`storage-manager`)

Zeigt, was die Apps dieser Seite im Browser speichern, räumt auf, sichert alle Apps in einer Datei und schätzt, welche KI-Apps auf dem Gerät laufen. Die Seite liest nur den Speicher der eigenen Domain; nichts geht ins Netz.

## Aufbau

- `catalog.js` (erzeugt von `scripts/build.mjs`, nie von Hand ändern): Apps mit Titel, Farbe und `tool:storage`-Präfixen, Modelle aus `scripts/models.json` (mit `match` = Anfänge der Download-Adressen, `webgpu`), große Bibliotheken (`precache: false` in `scripts/vendor.json`) mit den Apps, die sie nutzen.
- Zuordnung im Seiten-Script (`scan()`): localStorage-Schlüssel nach dem längsten passenden Präfix; Caches nach Namen (`pwa:<app>:…`, `vendor:<lib>@<version>`, `file:`/`share:<app>`, `<app>:tiles`), alle übrigen Einträge nach den Modell-Adressen. Was keiner App oder keinem Modell gehört (alte Versionen, entfernte Apps, Modelle ohne `match`), gilt als „nicht mehr gebraucht“.
- Größen aus `Content-Length` der gespeicherten Antworten, sonst aus `blob().size` – die Dateien werden nicht gelesen.
- Sicherung aller Apps: Format wie die App-Sicherung (`common.js`) mit `app: "all"`, `apps.<app>.data` und `common.data` (die gemeinsamen `tools.*`-Schlüssel). Jede App lädt ihren Teil auch selbst (`validateBackup`).
- Geräte-Check: WebGPU (`requestAdapter`, `shader-f16`), `navigator.deviceMemory` (nur Chromium, höchstens 8), Kerne, freier Speicher. Je KI-App das schlechteste Urteil ihrer Modelle: braucht WebGPU und keins da → läuft nicht; braucht WebGPU bei < 4 GB → knapp; sonst ok bzw. langsamer ohne WebGPU.
- Andere App-Symbole sind nicht im Offline-Cache dieser App – daher ein Farbpunkt in der App-Farbe.

## Offene Erweiterungen

- **Umzug aufs neue Handy direkt per QR-Code** über `assets/shared/p2p-connect.js` (`P2PConnect.session`) statt per Datei.
- **Berechtigungen** (Kamera, Mikrofon, Standort, Benachrichtigungen) per `navigator.permissions.query` zeigen, mit welchen Apps sie zu tun haben; entziehen kann eine Seite sie nicht – erklären, wo das im Browser geht.
- **Offline-Bereitschaft:** welche Apps schon eine Offline-Kopie haben (die `pwa:<app>:…`-Caches liest `scan()` bereits).
- **Datenschutz auf einen Blick:** welche Apps fremde Server ansprechen dürfen (`tool:connect`, `tool:media`, YouTube, Modell-Downloads) – aus den Meta-Angaben in `catalog.js`.
- **„Zuletzt benutzt“ je Modell:** der Browser merkt sich das nicht; bräuchte einen gemeinsamen Schlüssel (`tools.models.v1`), den jede KI-App beim Laden setzt.

## Verworfen

- **Gemeinsame Diagnose aller Apps:** würde viel protokollieren; Fehler sucht man in der App, in der sie auftreten.
- **Alle Apps auf einmal offline laden:** jede App hat ihre eigene Offline-Kopie; alles vorab wären schnell Hunderte MB, die niemand wollte.
