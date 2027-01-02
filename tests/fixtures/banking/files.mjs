// Fabricated examples only. DE00 intentionally fails the IBAN checksum.
export const rent = '02.02.2025;02.02.2025;Testhaus;Lastschrift;Miete;;800,00;EUR;-200,00;EUR';
export const pay = '31.01.2025;31.01.2025;Testwerk;Gutschrift;"Gehalt; ""Test""\nJanuar";X1;1.000,00;EUR;1.000,00;EUR';
export function ing(rows=[rent,pay], id='1111') {
  return Buffer.from(`Umsatzanzeige;Testkonto

IBAN;DE00 0000 0000 0000 00${id}
Kontoname;Testkonto
Bank;ING
Kunde;Testperson
Zeitraum;01.01.2025 - 28.02.2025
Saldo;800,00;EUR

Sortierung;Test

Hinweis zum Test

Buchung;Wertstellungsdatum;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Referenz;Saldo;Währung;Betrag;Währung
${rows.join('\n')}
`,'latin1');
}
export function dkb(amount='-12,5') {
  return Buffer.from(`\uFEFF"Girokonto";"DE00000000000000002222"
"Zeitraum:";"01.01.2025 - 28.02.2025"
"Kontostand vom 28.02.2025:";"1.987,50\u00a0€"
""
"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz"
"02.02.25";"02.02.25";"Gebucht";"Testperson";"Testmarkt";"Brötchen";"Ausgang";"DE00000000000000003333";"${amount}";"";"";""
"01.02.25";"01.02.25";"Gebucht";"Testfirma";"Testperson";"";"Eingang";"DE00000000000000004444";"2.000";"";"";"X2"`);
}
