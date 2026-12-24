# Gesichtertausch (`face-swap`)

Live-Kamerabild → Gesichtspunkte (MediaPipe Face Landmarker, 478 Punkte) → jedes Gesicht wird als Dreiecksnetz mit dem Bild eines anderen Gesichts neu gezeichnet (WebGL).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche, Kamera, WebGL-Zeichnen, gespeicherte Gesichter (Tools.keep), Foto, WebMCP |
| `swap.js` | Logik ohne DOM (`FaceSwap`): Deckkraft am Rand, Vertex-Daten, Paare (wer bekommt welches Gesicht), Ausschnitt, Hautfarbe und Farbfaktor, Glätten |
| `mesh.js` | Dreiecke des Face-Mesh (854) und Umriss in Reihenfolge – einmal aus `@mediapipe/tasks-vision` 1.2.3 erzeugt (siehe Kopf der Datei), kein Build-Schritt |
| `face-worker.mjs` | MediaPipe mit Netzsperre gegen die Nutzungsstatistik (`assets/shared/mediapipe-worker.mjs`); VIDEO-Landmarker fürs Kamerabild, IMAGE-Landmarker für Fotos und „Aus Kamera“ |
| `heic-worker.js` | HEIC-Decoder (gemeinsamer Code in `assets/shared/`) |

## Entscheidungen

- **Kein KI-Modell zum Tauschen**, nur Geometrie: Jedes Dreieck des Netzes wird aus dem Quellgesicht (Texturkoordinaten = dessen Punkte) an die Stelle desselben Dreiecks im Zielgesicht gezeichnet. Läuft auf jedem Handy flüssig; Download nur die Gesichtserkennung (3,8 MB Modell + 14 MB MediaPipe).
- **Augen und Mund sind Löcher** im Netz: Das Zielgesicht behält eigene Augen und Mund und blinzelt/spricht mit.
- **Weicher Rand:** Deckkraft je Punkt nach Ringen vom Umriss aus (`alphas(soft)`), 0 = harte Kante.
- **Hautfarbe:** Mittelwert an 16 Hautpunkten (Wangen, Stirn, Nase, Kinn) in einer 96-px-Kopie des Kamerabilds; Faktor je Farbkanal Ziel/Quelle, begrenzt auf 0,55–1,8.
- **Tauschen:** Gesichter von links nach rechts sortiert, jedes bekommt das nächste (bei zwei: tauschen). Quelle ist die Kamera-Textur selbst, gezeichnet wird auf die Leinwand – keine Rückkopplung.
- **Gespeicherte Gesichter** (höchstens 12): Ausschnitt um das größte Gesicht (+25 %, max. 480 px) als JPEG und die Punkte relativ zum Ausschnitt in `Tools.keep` (`face-<id>.jpg`, `faces`). Nicht in der Sicherung (Bilder). Beschädigte Einträge werden beim Laden verworfen.

## Tests

`tests/face-swap.spec.mjs` mit `tests/face-swap-fakes.mjs`: Der Ersatz-Worker legt das echte Netz flach (Tutte-Einbettung: Umriss auf einer Ellipse, jeder andere Punkt in der Mitte seiner Nachbarn) – das ergibt Smiley-förmige Gesichter mit Augen- und Mundlöchern auf dem Vierfarben-Kamerabild aus `camera-fakes.mjs`, so lässt sich der Tausch Pixel für Pixel prüfen.

## Offene Ideen

- Tauschen auch in einem Foto oder Video (ohne Kamera).
- Licht und Schatten des Zielgesichts übernehmen (Laplace-Überblendung statt Farbfaktor).
