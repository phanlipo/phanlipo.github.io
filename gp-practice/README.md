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

### Fachliche Orientierung für Niedersachsen (Stand 28.12.2026)

- [KBV zum eArztbrief](https://www.kbv.de/praxis/digitalisierung/anwendungen/earztbrief) nennt für Versand (86900) 28 Cent und Empfang (86901) 27 Cent, zusammen höchstens 23,40 € pro Arzt und Quartal. Im Spiel sind beide Richtungen zusammengefasst und der Zeitgewinn ist erfunden.
- [KBV zur Terminvermittlung](https://www.kbv.de/praxis/praxisfuehrung/terminvermittlung) nennt für die hausärztliche GOP 03008 im Jahr 2026 unter Voraussetzungen 16,69 € und kündigt den Wegfall der besonderen Vergütung zum 01.01.2027 an. Im Spiel bleibt die Vermittlung als zeitunabhängiger Bonus erhalten. Die reale Abrechenbarkeit bei HZV hängt vom Vertrag ab.
- Die Teilnahme ist nach [§ 73b Abs. 3 SGB V](https://www.gesetze-im-internet.de/sgb_5/__73b.html) freiwillig. Das [AOK-Fachportal zur HZV](https://www.aok.de/gp/vertraege/arztpraxen/hzv?regionalize=7) erläutert die gesonderte Vergütung. Eine aktuelle Vergütungsanlage der AOK Niedersachsen konnte nicht verifiziert werden. Die Spielpauschalen sind keine regionalen Vertragssätze.
