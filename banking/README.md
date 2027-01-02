# Kontoblick · Issue #420

Die App verarbeitet CSV-Dateien lokal. Weder Dateinamen noch Kontodaten gehören in Logs oder Agentenwerkzeuge. Auch für neue Formate ausschließlich frei erfundene Beispiele in tests/fixtures/banking/files.mjs anlegen.

## Geprüfte Girokonto-Exporte

| Merkmal | ING Umsatzanzeige | DKB Umsatzliste |
|---|---|---|
| CSV | Semikolon, LF, Windows-1252-kompatibel | Semikolon, LF, UTF-8 mit BOM, Felder in Anführungszeichen |
| Konto | IBAN im Vorspann mit Leerzeichen | Girokonto im Vorspann ohne Leerzeichen |
| Tabellenkopf | Zeile 14, 10 Spalten, Währung zweimal | Zeile 5, 12 Spalten, EUR im Betragstitel |
| Datum | TT.MM.JJJJ | TT.MM.JJ (2000 bis 2099) |
| Betrag | Vorzeichen, Tausenderpunkt und Dezimalkomma | ebenso, auch ohne Nachkommastellen |
| Gegenpartei | Auftraggeber/Empfänger | bei Ausgaben Empfänger, sonst Zahlungspflichtige |
| Stand | Saldo im Vorspann, Zeitraumende als Stichtag angenommen | Kontostand mit Datum und Eurozeichen |

Die Position des Tabellenkopfs darf variieren. Die Spaltenfolge muss übereinstimmen. Andere Banken, Fremdwährungen, vorgemerkte DKB-Buchungen, Excel und PDF sind nicht freigegeben. Bei unbekanntem Format oder ungültiger Zeile wird keine Teilmenge dieser Datei übernommen. Leere Zeilen werden übergangen. Die CSV-Erkennung unterstützt auch CRLF, maskierte Anführungszeichen und Zeilenumbrüche innerhalb zitierter Felder.

## Abgleich

Je Konto werden Buchungs- und Wertstellungstag, Centbetrag, Gegenpartei, Typ, Zweck und Referenzdaten verglichen. ING liefert zusätzlich einen laufenden Saldo, DKB die beteiligten Namen und Gegen-IBAN. Die größte Anzahl gleicher Datensätze in einer einzelnen Datei bleibt erhalten. Ohne stabile Bank-ID sind Änderungen und voneinander getrennte, vollkommen identische Buchungen nicht sicher zu unterscheiden. Kategorien sind änderbare Stichwortvorschläge.

Tests mit npm run test:app -- banking. Die Testvorlagen enthalten absichtlich ungültige DE00-Prüfziffern. Fehler- und Überschneidungsfälle werden aus diesen Vorlagen erzeugt.

## Speicherung

Die gemeinsame Implementierung und Hinweise zur Android-Einrichtung stehen in [PASSKEYS.md](../PASSKEYS.md).

Nach dem Anlegen des Tresors werden normalisierte Buchungen inklusive Abgleichsdaten, Kategorien und Salden nach Import und Kategorieänderung verschlüsselt in banking.vault.v1 gespeichert. Web Crypto verwendet AES-GCM-256 mit frischem 12-Byte-IV pro Speicherung. Beim Sperren lädt die Seite neu.

Neue Tresore können direkt mit einem Passkey angelegt werden. WebAuthn verlangt eine Benutzerverifikation (z. B. Fingerabdruck oder Geräte-PIN). Die PRF-Erweiterung liefert den Schlüssel zum Ver- und Entschlüsseln des zufälligen Tresorschlüssels. Die Einrichtung prüft dies mit einem separaten Abruf. Bei fehlender Unterstützung kann man einen Passworttresor anlegen.

Ein optionales Ersatzpasswort schützt eine zweite Kopie des Tresorschlüssels. Die Passwortableitung nutzt PBKDF2-SHA-256 (600000 Durchläufe, 16 zufällige Salt-Bytes). Das Passwort bleibt ungespeichert. Bei bisherigen Passworttresoren bleibt der abgeleitete Schlüssel der Tresorschlüssel. Nach dem Entsperren lässt er sich zusätzlich mit einem Passkey schützen.

Die lokale App-Sicherung enthält den verschlüsselten Tresor mit den zum Exportzeitpunkt eingerichteten Zugangswegen. Nach dem Hinzufügen eines Ersatzpassworts erneut sichern. Ohne passenden Passkey oder damals eingerichtetes Passwort ist eine Sicherung nicht lesbar. Ein neuer CSV-Import ersetzt keine eigenen Kategorieänderungen.

## Auswertungen

Betragsgleiche Gegenbuchungen auf verschiedenen Konten innerhalb von drei Kalendertagen werden nur bei eindeutiger Zuordnung mit passender Gegen-IBAN oder gleichem explizitem Umbuchungsvermerk ausgeblendet. Die Zuordnung läuft vor Filtern über alle Importe. Die ausgeschlossenen Buchungen stehen im Monatsbudget.

Serien benötigen mindestens drei gleiche Beträge pro Konto und Gegenpartei mit ein oder drei Monaten Abstand und maximal sechs Tagen Differenz beim Kalendertag. Die Kennzeichnung als Abo beruht auf Kategorie und Verwendungszweck. Quartalsausgaben zählen im Fälligkeitsmonat. Nach der letzten Buchung wird genau ein weiterer Termin erwartet. Die Schätzung kann zufällig regelmäßige Ausgaben einschließen oder schwankende Beiträge übersehen.

Budget = gebuchte Einnahmen des Monats abzüglich regelmäßiger Ausgaben einschließlich erwarteter Fälligkeiten. Rest = Budget abzüglich anderer bereits gebuchter Ausgaben. Der Kontostand wird nicht als Einkommen gezählt.
