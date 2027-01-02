# Ideen: zurückgestellt & verworfen

Ideen für **neue Seiten** und Ideen, die **nicht zur Architektur passen** (statisch, ohne Server, offline, strenge CSP) – mit Begründung, damit dieselbe Frage nicht neu geklärt werden muss. Wird nicht veröffentlicht (`.md`).

Status: **geplant** (soll kommen), **zurückgestellt** (passt gerade nicht, später neu prüfen), **verworfen** (passt grundsätzlich nicht).

Neue Einträge oben. Umgesetzte Ideen hier entfernen; Stand, Entscheidungen und offene Erweiterungen einer bestehenden App stehen in `<app>/README.md`.

## WLAN-Analyser für offene Netze – zurückgestellt (2027-01)

Die PWA soll offene WLANs in der Nähe nach Signalstärke (dBm), Kanal und Frequenzband (2,4, 5 oder 6 GHz) vergleichen. Auch installierte PWAs haben keine Browser-API für WLAN-Scans. Die Signalstärke allein sagt zudem wenig über die tatsächliche Internetqualität aus.

**Neu prüfen, wenn** mobile Browser WLAN-Scans erlauben oder der Import von Scan-Daten aus einer nativen App ausreicht.

## Bildbeschreibung in ganzen Sätzen („Bild zu Text“) – zurückgestellt (2026-12)

Teil von Issue #415: „Objekte erkennen“ (`object-finder`) sollte neben den Rahmen auch beschreiben, was auf dem Bild zu sehen ist. Umgesetzt ist nur die Objekterkennung (EfficientDet-Lite0, 4,6 MB, 80 Arten).

**Warum nicht jetzt:** Dafür braucht es ein Bild-Sprachmodell statt eines Detektors – und keines passt zu den Regeln (auf dem Gerät, offline, auf dem Handy brauchbar, Lizenz):

- **Kleine Captioning-Modelle** (ViT-GPT2, BLIP-base, Florence-2-base über transformers.js): 150–500 MB Download gegen 4,6 MB, nur Englisch (Deutsch bräuchte zusätzlich die Übersetzungsmodelle aus `translator`), auf Handys ohne WebGPU mehrere Sekunden bis Minuten je Bild; die Sätze sind kurz und oft falsch („a man holding a cell phone“).
- **Kleine VLMs** (SmolVLM-256M/500M, Moondream): besser, aber praktisch nur mit WebGPU schnell genug und weiterhin mehrere hundert MB.
- **Gemma 4 E2B** (in `scripts/models.json` für `ai-chat`, Apache-2.0) kann Bilder verstehen, ist aber mehrere GB groß und WebGPU-pflichtig – als Zusatz zu einer 5-MB-Erkennung unverhältnismäßig.
- **Cloud-Dienste:** verworfen (Bilder verlassen das Gerät).

**Neu prüfen, wenn:** ein permissiv lizenziertes Modell unter etwa 100 MB auf einem Mittelklasse-Handy ohne WebGPU in wenigen Sekunden brauchbare (am besten deutsche) Sätze liefert – oder `ai-chat` Bilder annimmt; dann eher dort „Bild beschreiben“ anbieten und aus `object-finder` dorthin verweisen.

## Link-Kürzer – zurückgestellt (2026-11)

Kurze Links wie `phanlipo.github.io/go/abc`, die auf eine lange Adresse weiterleiten.

**Warum nicht jetzt:** GitHub Pages kann nichts speichern – ein Kurzlink lässt sich nicht im Browser anlegen, jeder neue Link braucht einen Commit. Für eine Handy-Seite zu umständlich.

**Geprüfte Wege:**

- **Feste Unterseiten (bester Weg):** `go/links.json`, `build.mjs` erzeugt je Code `go/<code>/index.html` mit Meta-Refresh, `noindex` und Link zum Antippen – ohne JavaScript, kein CSP-Problem. Haken: neuer Link = Commit/PR.
- **Issue + GitHub Action:** App öffnet `github.com/…/issues/new?…`, eine Action prüft (nur Repo-Besitzer, nur `https`), trägt ein, mergt per PR. Kein Token auf dem Gerät, aber eine Action mit Schreibrecht und 2–3 Minuten je Link.
- **URL-Parameter (`/go/?u=…`) – verworfen:** macht den Link länger und ist ein offener Redirect (Phishing hinter der eigenen Domain).
- **GitHub-API aus der Seite – verworfen:** Token mit Schreibrecht auf dem Gerät, `tool:connect`-Ausnahme, wegen geschütztem `main` trotzdem ein PR.

**Neu prüfen, wenn:** Kurzlinks oft gebraucht werden (dann feste Unterseiten, ggf. mit Issue + Action) oder die Seite einen Speicher/Server bekommt.
