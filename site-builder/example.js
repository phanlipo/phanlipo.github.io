/* Website-Baukasten – eingebautes Beispiel: eine erfundene Hausarztpraxis (alle Namen, Adressen und Nummern
   ausgedacht; nur 116 117 und 112 sind die echten Notrufnummern). Zeigt jede Bereichs-Art außer gallery.
   SiteExample.yaml(heute) → YAML-Text; der Praxisurlaub liegt immer 20–30 Tage in der Zukunft, damit die
   Meldung nicht veraltet. */
(function (root) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  function yaml(today) {
    const now = today instanceof Date ? today : new Date();
    const from = plus(now, 20), until = plus(now, 30);
    return `# Beispiel für den Website-Baukasten: eine erfundene Hausarztpraxis
# Aufbau: site (Name), design (Aussehen), topbar (Leiste ganz oben), sections (Bereiche untereinander), footer.
# Bereichs-Arten: hero, news, hours, cards, team, text, gallery, faq, contact, notice.
# Texte: Leerzeile = neuer Absatz, Zeilenumbruch bleibt erhalten, "- " = Liste, **fett**, *kursiv*, [Linktext](https://…).
# Bilder: Name eines hochgeladenen Bildes (image: praxis.jpg) oder Adresse https://…

site:
  name: Hausarztpraxis am Lindenplatz
  tagline: Allgemeinmedizin in Musterstadt
  description: Hausarztpraxis Dr. med. Anna Beispiel und Dr. med. Jonas Muster in Musterstadt – Sprechzeiten, Leistungen, Team, Anfahrt.
  logo: stethoscope   # Symbol-Name, bis zu 3 Buchstaben oder ein Bild
  lang: de

design:
  preset: fresh       # fresh, warm, classic, calm, bold
  primary: "#0f766e"  # Hauptfarbe
  accent: "#f59e0b"   # Akzentfarbe
  font: sans          # sans, serif, rounded
  corners: round      # round, soft, square
  hero: gradient      # gradient, solid, light

topbar: "Notfall außerhalb der Sprechzeiten: Bereitschaftsdienst [116 117](tel:116117) · Lebensgefahr: [112](tel:112)"

sections:
  - type: hero
    id: start
    eyebrow: Ihre Hausarztpraxis in Musterstadt
    title: Gut versorgt – von Anfang an.
    text: Herzlich willkommen! Wir begleiten Sie in allen Fragen der hausärztlichen Versorgung – von der Vorsorge über die Behandlung bis zur Pflege.
    # image: praxis.jpg          # eigenes Foto unter „Bilder“ hochladen und hier eintragen
    buttons:
      - label: 01234 56 78 90 anrufen
        href: tel:+491234567890
        icon: phone
      - label: Sprechzeiten
        href: "#sprechzeiten"
        icon: clock
        style: secondary
    facts:
      - icon: phone
        label: Termine & Rezepte
        value: 01234 56 78 90
        href: tel:+491234567890
      - icon: map-pin
        label: Adresse
        value: Lindenplatz 3, Musterstadt
        href: "#kontakt"
      - icon: bus
        label: Bus 5
        value: Haltestelle „Lindenplatz“
        href: "#kontakt"

  - type: news
    id: aktuelles
    title: Aktuelles
    items:
      - title: Praxisurlaub
        date: ${iso(from)}
        until: ${iso(until)}
        tone: warning
        text: In dieser Zeit ist die Praxis geschlossen. Die Vertretung übernimmt die Praxis Dr. Vorbild, Marktstraße 8, Telefon 01234 98 76 54.
      - title: Grippeimpfung
        tone: success
        text: Ab sofort impfen wir gegen Grippe. Die Kosten übernimmt Ihre Krankenkasse – rufen Sie uns für einen Termin an.

  - type: hours
    id: sprechzeiten
    title: Sprechzeiten
    intro: Termine bitte telefonisch vereinbaren. Praxisurlaub und geänderte Zeiten stehen unter „Aktuelles“.
    columns: [Sprechstunde, Telefon]
    rows:
      - day: Montag
        times: ["8:00–12:00\\n15:00–18:00", "8:00–12:00\\n15:00–17:30"]
      - day: Dienstag
        times: ["8:00–12:00\\n15:00–18:00", "8:00–11:00\\n15:00–17:30"]
      - day: Mittwoch
        times: ["8:00–12:00", "8:00–12:00"]
      - day: Donnerstag
        times: ["8:00–12:00\\n15:00–19:00", "8:00–11:00\\n15:00–18:30"]
      - day: Freitag
        times: ["8:00–12:00", "8:00–12:00"]
    note: |
      **Außerhalb der Sprechzeiten:** Ärztlicher Bereitschaftsdienst [116 117](tel:116117).

      **Bei Lebensgefahr: [112](tel:112).**

  - type: cards
    id: leistungen
    title: Leistungen
    intro: Alle Untersuchungen und Behandlungen einer modernen hausärztlichen Grundversorgung – unter einem Dach.
    columns: 3
    items:
      - icon: heartbeat
        title: EKG & Belastungs-EKG
        text: Ruhe-EKG, Fahrradergometrie und 24-Stunden-Blutdruckmessung zum Mitnehmen.
      - icon: report-medical
        title: Ultraschall
        text: Sonographie des Bauchraums und der Schilddrüse.
      - icon: lungs
        title: Lungenfunktion
        text: Messung der Lungenfunktion, z. B. bei Asthma oder COPD.
      - icon: microscope
        title: Labor
        text: Blutuntersuchungen mit täglichem Laborservice.
      - icon: vaccine
        title: Impfungen
        text: |
          - Grippe, Pneumokokken, Gürtelrose
          - Tetanus, FSME, Reiseimpfungen
      - icon: home
        title: Hausbesuche & Pflege
        text: Hausbesuche für Patientinnen und Patienten, die nicht in die Praxis kommen können; Beratung zu Pflege und Vorsorgevollmacht.

  - type: notice
    tone: info
    title: Neu bei uns?
    text: Bringen Sie zum ersten Termin Ihre Versichertenkarte, Ihren Medikamentenplan und – wenn vorhanden – Befunde mit.

  - type: team
    id: team
    title: Unser Team
    groups:
      - title: Ärztin und Arzt
        columns: 2
        members:
          - name: Dr. med. Anna Beispiel
            role: Fachärztin für Allgemeinmedizin
            text: Schwerpunkte Vorsorge, Diabetes und Palliativmedizin.
            # photo: beispiel.jpg
            details:
              - Studium der Medizin in Musterstadt
              - Innere Medizin am Städtischen Klinikum
              - seit 2015 in eigener Praxis
          - name: Dr. med. Jonas Muster
            role: Facharzt für Allgemeinmedizin, Sportmedizin
            text: Schwerpunkte Sportmedizin und Akupunktur.
            details:
              - Chirurgie und Innere Medizin
              - Sportmedizinische Weiterbildung
              - seit 2020 in der Praxis
      - title: Praxisteam
        compact: true
        members:
          - name: Petra Probe
            role: Praxismanagement
          - Lena Vorlage
          - Tim Entwurf
          - Sara Skizze

  - type: faq
    id: fragen
    title: Häufige Fragen
    nav: Fragen
    items:
      - q: Wie bekomme ich einen Termin?
        a: Bitte rufen Sie uns während der telefonischen Sprechzeiten an unter [01234 56 78 90](tel:+491234567890).
      - q: Wie bestelle ich ein Wiederholungsrezept?
        a: Telefonisch oder per E-Mail an [praxis@example.org](mailto:praxis@example.org). Bitte nennen Sie Name, Geburtsdatum und das Medikament.
      - q: Was tun im Notfall nachts oder am Wochenende?
        a: Ärztlicher Bereitschaftsdienst [116 117](tel:116117). Bei Lebensgefahr sofort die [112](tel:112) wählen.

  - type: contact
    id: kontakt
    title: Kontakt & Anfahrt
    address: |
      Lindenplatz 3
      12345 Musterstadt
    phone: 01234 56 78 90
    fax: 01234 56 78 99
    email: praxis@example.org
    map: false
    items:
      - icon: bus
        label: Mit Bus und Bahn
        value: Bus 5 bis „Lindenplatz“
      - icon: wheelchair
        label: Barrierefrei
        value: Eingang ebenerdig, Aufzug im Haus
    text: |
      **Rezepte und Überweisungen** bestellen Sie telefonisch oder per E-Mail. Für Termine rufen Sie uns bitte an.
    buttons:
      - label: Anrufen
        href: tel:+491234567890
        icon: phone
      - label: E-Mail schreiben
        href: mailto:praxis@example.org
        icon: mail
        style: secondary

  - type: text
    id: impressum
    title: Impressum
    nav: false
    text: |
      **Hausarztpraxis am Lindenplatz**
      Dr. med. Anna Beispiel · Dr. med. Jonas Muster
      Lindenplatz 3, 12345 Musterstadt
      Telefon 01234 56 78 90 · praxis@example.org

      *Beispieltext – vor dem Veröffentlichen durch die echten Pflichtangaben ersetzen (Kammer, KV, Berufsbezeichnung, Berufsordnung).*

footer:
  text: |
    **Hausarztpraxis am Lindenplatz** · Lindenplatz 3 · 12345 Musterstadt · Telefon [01234 56 78 90](tel:+491234567890)
  links:
    - label: Impressum
      href: "#impressum"
`;
  }

  root.SiteExample = { yaml };
})(typeof window !== 'undefined' ? window : globalThis);
