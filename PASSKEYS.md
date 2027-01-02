# Biometrie und Passkeys für lokale Tresore

Mit [passkey-vault.mjs](assets/shared/passkey-vault.mjs) kann eine App vertrauliche JSON-Daten lokal verschlüsseln. [Kontoblick](banking/vault.mjs) zeigt die Einbindung, [app.mjs](banking/app.mjs) die Bedienung und Fehlertexte. Das Modul braucht `assets/common.js` und einen sicheren Kontext (HTTPS oder localhost).

WebAuthn verlangt eine Nutzerbestätigung. Ob dafür Gesicht, Fingerabdruck, Geräte-PIN oder ein anderer zugelassener Weg verwendet wird, entscheidet der Anbieter. Die App erhält keine biometrischen Daten. Der Anbieter kann Passkeys zwischen Geräten synchronisieren. Die Tresordaten bleiben im lokalen Browserprofil, solange die Person sie nicht selbst exportiert. Für eine serverseitige Kontoanmeldung ist eine eigene WebAuthn-Prüfung auf dem Server erforderlich.

## Eine App anbinden

1. Einen eigenen stabilen Präfix deklarieren, etwa `<meta name="tool:storage" content="tagebuch.">`. So erfasst die App-Sicherung den verschlüsselten Datensatz. Bei mehreren Apps niemals den Speicherschlüssel von Kontoblick übernehmen.
2. Pro Tresor eine Instanz in einem App-Modul anlegen. Den Import wörtlich schreiben, damit der Build die Datei offline bereitstellt.
3. Den Zugriff direkt aus einem Tastendruck starten. Während eines Vorgangs weitere Aufrufe blockieren, Speichervorgänge nacheinander ausführen und Fehler sichtbar anzeigen.

```js
import { createPasskeyVault } from '../assets/shared/passkey-vault.mjs';

const vault = createPasskeyVault({
  appName: 'Tagebuch',
  storage: 'tagebuch.vault.v1'
});

async function openWithPasskey() {
  const state = await vault.usePasskey();
  if (state !== undefined) return state;
  const initial = { entries: [] };
  await vault.save(initial);
  return initial;
}
```

Die Funktion nur für neue Tresore oder bei `vault.hasPasskey()` als Einstieg verwenden. Für einen reinen Passworttresor zuerst `unlock(password)` aufrufen. Solange `save()` beim ersten Anlegen nicht erfolgreich war, gibt es keinen dauerhaft gespeicherten Tresor.

| Situation | Verhalten der Oberfläche |
| --- | --- |
| `!vault.exists()` | Passkey als Hauptaktion, Passwort als Alternative. Ohne WebAuthn nur Passwort anbieten. |
| Bestehender Tresor | Bei `hasPasskey()` vorrangig `usePasskey()` anbieten. Bei `hasPassword()` ist `unlock(password)` verfügbar. Beide liefern den gespeicherten Zustand. |
| Nach erfolgreicher Passwortentsperrung | Fehlt der Passkey, richtet `usePasskey()` ihn ein und speichert ihn direkt. Dabei den geöffneten Zustand behalten. |
| Nach erfolgreicher Passkey-Entsperrung | Fehlt das Passwort, kann `addPassword(password)` einmalig einen Ersatzweg speichern. Bei neuen Passwörtern Länge und Wiederholung in der App prüfen. Kontoblick verlangt mindestens zehn Zeichen. |
| Änderungen und Sperren | Mit `save(state)` einen JSON-kompatiblen Zustand sichern. Bei Speicherfehlern vor Datenverlust warnen. Zum Sperren nach Abschluss aller Schreibvorgänge die Seite neu laden. Nach Sicherungsimport oder Profilwechsel ebenfalls neu laden. |

## Was beim Entsperren passiert

Bei Passkey-Einrichtung erzeugt der Browser einen Passkey. Ein separater Abruf mit Nutzerverifikation muss für den gespeicherten PRF-Eingabewert 32 Byte liefern. Daraus importiert Web Crypto einen Schlüssel, der den Tresorschlüssel per AES-GCM schützt. Erst dieser Tresorschlüssel verschlüsselt die Daten mit einem frischen IV bei jeder Speicherung.

Für einen neuen Passkey-Tresor ist der Tresorschlüssel zufällig. Ein Ersatzpasswort schützt eine zweite Kopie desselben Schlüssels. Bei einem ursprünglich per Passwort angelegten Tresor bleibt der mit PBKDF2-SHA-256 abgeleitete Schlüssel erhalten. Kontoblick verwendet weiter `banking.vault.v1`.

**Sicherung und Verlust** – Eine Sicherung enthält nur die beim Export eingerichteten Zugangswege. Nach dem Ergänzen eines Passworts erneut exportieren. Ohne passenden Passkey oder damals eingerichtetes Passwort lassen sich die Daten nicht wiederherstellen. Ein Passkey allein ersetzt keine Datensicherung.

**Grenzen** – Alle Apps auf demselben Host teilen die WebAuthn-Domain und bei gleichem Origin auch den Browserspeicher. Eigene Schlüssel und Präfixe verhindern Verwechslungen. Sie schützen nicht vor bösartigen Skripten desselben Origins. Nie Klartext, Passwörter, PRF-Ergebnisse oder Schlüssel in Diagnose, URL oder zusätzliche Speicher schreiben.

## Erfahrungen mit Chrome auf Android

- Bei Kontoblick trat im App-Regal und in Chrome vor dem ersten Dialog `NotReadableError` auf. Die Registrierung lässt die Anbieterwahl offen und versucht es nur bei diesem Fehler einmal ohne die PRF-Erweiterung mit neuer Challenge. Beim anschließenden Abruf bleibt PRF erforderlich.
- Bei abgebrochener Registrierung keinen automatischen zweiten Dialog öffnen. Meldet `awaitingConfirmation()` nach dem Abruf eine ausstehende Bestätigung, beim nächsten Tippen erneut `usePasskey()` aufrufen. So wird derselbe Passkey verwendet.
- Wenn nur NFC, USB oder ein anderes Gerät angeboten werden, den bevorzugten Passkey-Dienst und die Displaysperre prüfen. Positive Browserangaben zu PRF und Gerätebestätigung garantieren keinen passenden lokalen Anbieter.
- Fehlt das PRF-Ergebnis, bleibt der Tresor geschlossen. Bei der Ersteinrichtung kann der Anbieter bereits einen Passkey gespeichert haben. Passwort als Alternative anbieten. Einen bestehenden Tresor bei Fehlern niemals durch einen leeren ersetzen.

## Prüfen

`node scripts/build.mjs` ausführen und im erzeugten Service Worker den Pfad zum Modul prüfen. Die [Kontoblick-Tests](tests/banking.spec.mjs) laufen mit `npm run test:app -- banking`. Für weitere Apps auch Sperren, erneutes Öffnen, Passwort-Fallback, Abbruch, fehlende PRF-Ausgabe und Offline-Start prüfen. Auf einem echten Gerät zusätzlich die Anbieterauswahl und das Öffnen einer Sicherung testen. Ein virtueller Authenticator kann keine Android-Systemdialoge bestätigen.
