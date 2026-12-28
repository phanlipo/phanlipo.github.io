# Hausarztpraxis – Aufbau

Aufbauspiel auf dem gemeinsamen Kern `assets/shared/tycoon.js` + `tycoon-ui.js` (Aufbau und Regeln: `brewery/README.md`). Hier liegt nur das Thema. (`.md` wird nicht veröffentlicht.)

- **Ziffern:** jede Sprechstunde in `products` hat `needs` (Kurs, Gerät, VERAH). Die EBM-Ziffern gibt es, Beträge, Zeiten und Voraussetzungen sind fürs Spiel erfunden – das muss in der Hilfe stehen bleiben.
- **Zimmer:** nutzbar ist das Kleinere aus Zimmern (`slots` der Stufe + `rooms` der Standorte) und Besetzung (`hands`: du 2, in Weiterbildung +1, Fachärzt:in +2). Wer nur ein fehlendes Zimmer besetzen würde, lässt sich nicht einstellen.
- **Dauer und Andrang:** Patienten kommen reichlich, knapp ist die Zeit im Zimmer. Deshalb bringt jede Sprechstunde je Stunde mindestens halb so viel wie die Akut-Sprechstunde (Test „balance“), und jede MFA und VERAH macht jede Sprechstunde um 10 % größer (Wirkung `size`).
- **Förderung:** Antrag (45 min) → eine Bewilligung je Kopf, Kosten und Lohn auf 25 %. Nach 25 Sprechstunden wird daraus eine angestellte Fachärzt:in mit vollem Lohn.
- **Löhne** gehen je abgerechneter Behandlung ab, höchstens 75 % des Preises. So kostet Wegbleiben nichts und niemand bleibt stecken.
- **Automatisierung** (`auto`, höchstens 100 %): Der Zulauf deckt anfangs 25 % des Bedarfs der schnellsten verfügbaren Sprechstunde in allen besetzbaren Zimmern. Bis 400 Ruf steigt der Anteil linear auf 37,5 %. Automatisierung deckt den entsprechenden Anteil der Lücke bis zur Vollauslastung. Nach sechs wartenden Runden stoppt der automatische Zulauf. Manuell gewonnene Patienten bleiben erhalten.

Gespeichert: `gp-practice.game.v1`, `gp-practice.view.v1`. Kennungen in `theme.js` nie umbenennen.

Tempo mit einem einfachen Bot nachgeprüft: Platz 1 bei stündlichem Spielen nach etwa 4 Tagen, bei drei Besuchen am Tag nach etwa 10 Tagen.

## Versorgung & Verträge

Alle Beträge, Fallquoten und Fristen sind erfundene Spielwerte. Beim Abrechnen (auch durch das Team) wird zuerst jeder fünfte Akutfall der HZV zugeordnet. Dieser Fall zählt weder zum regulären Honorar noch zu den Zuschlägen oder zur Plausibilitätsprüfung. Die HZV zahlt 10 € sofort und je 5 € an den nächsten zwei Kalendertagen. Pro aktivem Vertrag kommen rechnerisch 0,05 Patienten je Stunde zusätzlich. Die übrigen Akutfälle zählen für die Hausarztvermittlung, alle regulären Fälle für KIM. Aufträge und feste Gruppen haben ihre eigenen Preise.

Die Zähler und offenen Folgezahlungen stehen im Spielstand unter `services`. Alte Spielstände beginnen ohne gebuchte Dienste. Der Kauf gilt ab der nächsten Abrechnung, auch für noch offene Fälle.
