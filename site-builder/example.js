/* Website-Baukasten – eingebautes Beispiel: anonymisierte Hausarztpraxis. Aufbau und Inhalte folgen einer echten
   Praxis-Website; Namen, Orte, Werdegänge und Nummern sind ersetzt (nur 116 117 und 112 sind die echten
   Notrufnummern, Adressen nutzen example.org). Zeigt jede Bereichs-Art außer gallery.
   SiteExample.yaml(heute) → YAML-Text; der Praxisurlaub liegt immer 20–30 Tage in der Zukunft, damit die
   Meldung nicht veraltet. */
(function (root) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  function yaml(today) {
    // not instanceof: a Date from another realm (the tests load this file in a vm context) would fail it
    const now = today && typeof today.getFullYear === 'function' ? today : new Date();
    const from = plus(now, 20), until = plus(now, 30);
    return `# Beispiel für den Website-Baukasten: anonymisierte Hausarztpraxis (alle Namen und Nummern erfunden)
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
    title: Kompetent, zuverlässig und freundlich.
    text: Liebe Patientinnen und Patienten, herzlich willkommen! Wir begleiten Sie in allen Fragen der hausärztlichen Versorgung – von der Vorsorge über die Behandlung bis zur Pflege.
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
      - title: Grippe- und COVID-Impfung
        tone: success
        text: Wir bieten Impftermine gegen Grippe und COVID-19 an. Die Grippeimpfung übernimmt Ihre Krankenkasse – rufen Sie uns für einen Termin an.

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
      **Außerhalb der Sprechzeiten:** Ärztlicher Bereitschaftsdienst [116 117](tel:116117) – die Bereitschaftspraxis im Städtischen Klinikum ist ohne Anmeldung geöffnet.

      **Bei Lebensgefahr: [112](tel:112).**

  - type: cards
    id: leistungen
    title: Leistungen
    intro: Alle Untersuchungen und Behandlungen einer modernen hausärztlichen Grundversorgung – unter einem Dach.
    columns: 3
    items:
      - icon: heartbeat
        title: EKG & Belastungs-EKG
        text: Ruhe-EKG und Fahrradergometrie, 24-Stunden-Blutdruckmessung zum Mitnehmen.
      - icon: report-medical
        title: Ultraschall
        text: Sonographie des Bauchraums und der Schilddrüse.
      - icon: lungs
        title: Lungenfunktion
        text: Messung der Lungenfunktion, z. B. bei Asthma oder COPD.
      - icon: microscope
        title: Labor
        text: Blutuntersuchungen mit täglichem Laborservice.
      - icon: sun
        title: Hautkrebsvorsorge
        text: Untersuchung der Haut im Rahmen der Vorsorge.
      - icon: first-aid-kit
        title: Kleine Chirurgie
        text: Versorgung von Verletzungen und kleinere Eingriffe. Notfallraum mit Überwachung, Sauerstoff und Defibrillator.
      - icon: needle
        title: Akupunktur
        text: Ergänzend zur Schulmedizin, z. B. bei Schmerzen.
      - icon: run
        title: Sportmedizin
        text: Sportmedizinische Untersuchungen und Beratung.
      - icon: home
        title: Pflege & Vorsorge
        text: Unterstützung bei der Pflegebegutachtung, Beratung zu Patientenverfügung und Vorsorgevollmacht.

  - type: cards
    id: impfungen
    title: Impfungen & Reisemedizin
    intro: Bitte bringen Sie zu jedem Impftermin Ihren Impfpass mit.
    columns: 2
    items:
      - icon: vaccine
        title: Standardimpfungen
        text: |
          - **Grippe:** jährlich empfohlen, Kassenleistung
          - **Pneumokokken:** ab 60 Jahren und bei geschwächtem Immunsystem
          - **Gürtelrose (Zoster):** 2 Impfungen, ab 60 Jahren
          - **HPV:** für Mädchen und Jungen von 9 bis 14 Jahren, Kassenleistung
          - **FSME:** 3 Grundimpfungen, Auffrischung alle 3 Jahre, Kassenleistung
      - icon: plane
        title: Reisemedizin
        text: |
          Beratung vor Fernreisen und längeren Auslandsaufenthalten, z. B. Hepatitis A/B, Typhus, Tollwut und Malaria-Vorbeugung. Bitte vorab überlegen: Reiseland und Region, Art und Zeitraum der Reise, Vorerkrankungen und Medikamente.

          Die Reiseberatung wird privat nach GOÄ berechnet – fragen Sie Ihre Krankenkasse nach einer Erstattung. Gelbfieber-Impfungen bietet das Gesundheitsamt an.

  - type: cards
    id: selbstzahler
    title: Selbstzahlerleistungen
    nav: false
    intro: Nicht jede sinnvolle Untersuchung bezahlt die gesetzliche Krankenkasse. Die Kosten besprechen wir vorher mit Ihnen.
    columns: 4
    items:
      - icon: shield-check
        title: Check-up
        text: Mit Labor, EKG, Ergometrie, Lungenfunktion und schriftlichem Bericht.
      - icon: run
        title: Sportmedizin
        text: Untersuchung vor Training und Wettkampf.
      - icon: plane
        title: Reisemedizin
        text: Beratung und Impfungen vor Fernreisen.
      - icon: needle
        title: Akupunktur
        text: Als Wunschbehandlung.

  - type: notice
    tone: info
    title: Neu bei uns?
    text: Bringen Sie zum ersten Termin Ihre Versichertenkarte, Ihren Medikamentenplan und – wenn vorhanden – Befunde mit.

  - type: team
    id: team
    title: Unser Team
    groups:
      - title: Ärztinnen und Ärzte
        columns: 2
        members:
          - name: Dr. med. Anna Beispiel
            role: Fachärztin für Allgemeinmedizin, Notfall- und Palliativmedizin
            text: Erfahrung aus Dermatologie (u. a. Hautkrebs-Sprechstunde), Innerer Medizin und Anästhesie.
            # photo: beispiel.jpg
            details:
              - Dermatologie an einer Universitätsklinik
              - Innere Medizin an zwei Krankenhäusern der Region
              - Allgemeinmedizin, zuletzt Mitinhaberin einer Hausarztpraxis
              - Anästhesie am Städtischen Klinikum
          - name: Dr. med. Jonas Muster
            role: Facharzt für Allgemein- und Arbeitsmedizin, Notfall- und Sportmedizin
            text: Schwerpunkte Prävention und Akupunktur.
            details:
              - Chirurgie und Innere Medizin
              - Allgemeinmedizin in zwei Hausarztpraxen
              - viele Jahre leitender Betriebsarzt eines großen Unternehmens
          - name: Dr. med. Lea Vorbild
          - name: Dr. med. Paul Entwurf
      - title: Praxisteam
        compact: true
        members:
          - name: Petra Probe
            role: Verwaltung & Telefon
          - Lena Vorlage
          - Sara Skizze
          - Mia Muster
          - Tom Testmann
          - Jana Platzhalter

  - type: faq
    id: fragen
    title: Häufige Fragen
    nav: Fragen
    items:
      - q: Wie bekomme ich einen Termin?
        a: Bitte rufen Sie uns während der telefonischen Sprechzeiten an unter [01234 56 78 90](tel:+491234567890).
      - q: Wie bestelle ich ein Wiederholungsrezept oder eine Überweisung?
        a: Telefonisch oder per E-Mail an [praxis@example.org](mailto:praxis@example.org). Bitte nennen Sie Name, Geburtsdatum und das Medikament.
      - q: Kann ich mich per E-Mail beraten lassen?
        a: Nein. Die ärztliche Berufsordnung erlaubt keine individuelle Beratung von Personen, die wir nicht persönlich kennen. Bitte vereinbaren Sie einen Termin.
      - q: Was tun im Notfall nachts oder am Wochenende?
        a: Ärztlicher Bereitschaftsdienst [116 117](tel:116117) – die Bereitschaftspraxis im Städtischen Klinikum ist ohne Anmeldung geöffnet. Bei Lebensgefahr sofort die [112](tel:112) wählen.
      - q: Wer hilft beim Antrag auf Pflegegeld?
        a: Den Antrag stellen Sie bei Ihrer Pflegeversicherung. Wir beraten Sie zu den Leistungen und bereiten mit Ihnen die Begutachtung vor.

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
      - icon: car
        label: Mit dem Auto
        value: Parkmöglichkeiten in der Umgebung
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

      Gesetzliche Berufsbezeichnung: Ärztin / Arzt (verliehen in Deutschland).
      Zuständige Kammer: Ärztekammer Musterland, Kammerweg 1, 12345 Musterstadt.
      Kassenärztliche Vereinigung Musterland, Kammerweg 2, 12345 Musterstadt.

      *Beispieltext – vor dem Veröffentlichen durch die echten Pflichtangaben ersetzen.*

  # Vor dem Veröffentlichen ergänzen: Anbieter, bei dem die Website liegt (Hoster), und dessen Server-Protokolle.
  - type: text
    id: datenschutz
    title: Datenschutz
    nav: false
    text: |
      Verantwortlich: Dr. med. Anna Beispiel und Dr. med. Jonas Muster, Anschrift wie im Impressum.

      Diese Website setzt keine Cookies, nutzt keine Analyse- oder Werbedienste und bindet keine Karten, Schriften oder Videos fremder Anbieter ein. Links zu anderen Websites öffnen erst nach Ihrem Klick.

      Wenn Sie uns eine E-Mail schreiben, verwenden wir Ihre Angaben nur, um Ihr Anliegen zu bearbeiten. Bitte schicken Sie keine ausführlichen Gesundheitsdaten per E-Mail – rufen Sie uns lieber an.

      Sie haben das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung sowie auf Beschwerde bei der zuständigen Datenschutz-Aufsichtsbehörde.

footer:
  text: |
    **Hausarztpraxis am Lindenplatz** · Lindenplatz 3 · 12345 Musterstadt · Telefon [01234 56 78 90](tel:+491234567890)
  links:
    - label: Impressum
      href: "#impressum"
    - label: Datenschutz
      href: "#datenschutz"
`;
  }

  root.SiteExample = { yaml };
})(typeof window !== 'undefined' ? window : globalThis);
