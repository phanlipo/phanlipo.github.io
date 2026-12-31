/* Theme "Hausarztpraxis" for the build-up game in assets/shared/tycoon.js (rules) and tycoon-ui.js (screens): patients,
   consultations with billing codes, qualifications, staff with funding, IT, buildings and branches, words and picture.
   Fields: see tycoon.js and brewery/README.md. The codes (EBM) exist, all amounts and times are made up for the game.
   Texts are pairs [German, English]. */
(function (root) {
  'use strict';

  const theme = {
    money: { digits: 0 },
    start: { money: 30000, materials: { patient: 24, supplies: 14 } },
    materials: [
      { id: 'patient', icon: 'users', name: ['Patienten', 'Patients'], lot: 1, price: 100, buy: false },
      { id: 'supplies', icon: 'first-aid-kit', name: ['Päckchen Praxisbedarf', 'Packs of supplies'], lot: 10, price: 1500 },
    ],
    pack: null,
    uses: { patient: 1 },
    hands: 2,
    stream: { material: 'patient', capacity: { base: 0.25, bonus: 0.125, fame: 400, rounds: 6 } },

    tours: [
      { id: 'phone', icon: 'phone', name: ['Selbst ans Telefon gehen', 'Answer the phone yourself'], minutes: 5, finds: { patient: [14, 20] } },
      { id: 'letters', icon: 'mail', name: ['An Vorsorge erinnern', 'Send check-up reminders'], minutes: 30, finds: { patient: [40, 56] } },
      { id: 'talk', icon: 'presentation', name: ['Infoabend in der Turnhalle', 'Information evening in the gym'], minutes: 120, finds: { patient: [105, 145] } },
      { id: 'duty', icon: 'ambulance', name: ['Bereitschaftsdienst übernehmen', 'Take an on-call shift'], minutes: 480, finds: { patient: [280, 380] } },
    ],

    params: [
      { id: 'time', name: ['Zeit je Patient', 'Time per patient'], unit: ['min', 'min'], min: 4, max: 40, step: 1, start: 14,
        low: ['alle fühlen sich abgefertigt', 'everyone feels rushed'], high: ['das Wartezimmer läuft über', 'the waiting room overflows'] },
      { id: 'exam', name: ['Untersuchung', 'Examination'], unit: ['von 10', 'of 10'], min: 0, max: 10, step: 0.5, start: 5, material: 'supplies', per: 0.1,
        low: ['zu wenig untersucht', 'examined too little'], high: ['unnötige Untersuchungen', 'needless examinations'] },
      { id: 'talk', name: ['Gespräch', 'Conversation'], unit: ['von 10', 'of 10'], min: 0, max: 10, step: 0.5, start: 5,
        low: ['Fragen blieben offen', 'questions stayed open'], high: ['zu viel geplaudert', 'too much chatting'] },
      { id: 'docs', name: ['Dokumentation', 'Documentation'], unit: ['von 10', 'of 10'], min: 0, max: 10, step: 0.5, start: 5,
        low: ['lückenhaft dokumentiert', 'patchy records'], high: ['mehr getippt als behandelt', 'more typing than treating'] },
    ],
    products: [
      { id: 'acute', icon: 'stethoscope', name: ['Akut-Sprechstunde', 'Walk-in clinic'], text: ['Ziffer 03000. Husten, Rücken, Krankschreibung: kurz und zielstrebig.', 'Code 03000. Coughs, backs, sick notes: short and to the point.'],
        minutes: 10, price: 1600, ideal: { time: [8, 1.6, 26], exam: [4, 1, 22], talk: [3, 1, 20], docs: [4, 1, 22] } },
      { id: 'checkup', icon: 'heartbeat', name: ['Gesundheits-Check', 'Health check'], text: ['Ziffer 01732. Labor, Blutdruck, Beratung – hier wird gründlich untersucht.', 'Code 01732. Lab, blood pressure, advice – examine thoroughly.'],
        minutes: 20, price: 2600, needs: { extras: ['lab'] }, ideal: { time: [16, 2, 20], exam: [8, 0.9, 28], talk: [5, 1, 20], docs: [6, 1, 22] } },
      { id: 'dmp', icon: 'droplet', name: ['DMP Diabetes', 'Diabetes programme'], text: ['DMP-Ziffern. Werte prüfen und jeden Bogen lückenlos ausfüllen.', 'DMP codes. Check the values and fill in every form.'],
        minutes: 30, price: 3000, needs: { skills: { dmp: 1 } }, ideal: { time: [14, 1.8, 18], exam: [6, 0.9, 22], talk: [6, 0.9, 20], docs: [9, 0.8, 30] } },
      { id: 'skin', icon: 'zoom-in', name: ['Hautkrebs-Screening', 'Skin cancer screening'], text: ['Ziffer 01745. Vom Scheitel bis zur Sohle schauen, reden kannst du später.', 'Code 01745. Look from head to toe, talk later.'],
        minutes: 30, price: 3200, needs: { skills: { skin: 1 } }, ideal: { time: [18, 1.8, 22], exam: [9, 0.8, 32], talk: [2.5, 0.9, 14], docs: [6, 0.9, 22] } },
      { id: 'psycho', icon: 'messages', name: ['Psychosomatik', 'Psychosomatic care'], text: ['Ziffern 35100 und 35110. Zuhören, zuhören, zuhören.', 'Codes 35100 and 35110. Listen, listen, listen.'],
        minutes: 45, price: 4000, needs: { skills: { psycho: 1 } }, ideal: { time: [24, 2, 28], exam: [1.5, 0.8, 14], talk: [9, 0.8, 32], docs: [5, 0.9, 16] } },
      { id: 'sono', icon: 'device-heart-monitor', name: ['Ultraschall Bauch', 'Abdominal ultrasound'], text: ['Ziffer 33042. Genau hinsehen und jedes Bild ablegen.', 'Code 33042. Look closely and file every picture.'],
        minutes: 45, price: 4600, needs: { skills: { sono: 1 }, extras: ['ultrasound'] }, ideal: { time: [15, 1.6, 22], exam: [9.5, 0.7, 32], talk: [3, 0.9, 14], docs: [8, 0.8, 22] } },
      { id: 'visits', icon: 'car', name: ['VERAH-Hausbesuche', 'Nurse home visits'], text: ['Ziffer 03062. Deine VERAH fährt los: Zeit mitbringen und gut zuhören.', 'Code 03062. Your practice nurse sets off: bring time and listen well.'],
        minutes: 60, price: 5200, needs: { staff: { verah: 1 } }, ideal: { time: [28, 2.2, 28], exam: [4.5, 0.8, 18], talk: [7, 0.8, 24], docs: [7, 0.9, 20] } },
      { id: 'palliative', icon: 'heart-handshake', name: ['Palliativbetreuung', 'Palliative care'], text: ['Ziffern 03370 bis 03373. Viel Zeit und Zuwendung, so wenig Untersuchung wie nötig.', 'Codes 03370 to 03373. Much time and care, as little examining as possible.'],
        minutes: 90, price: 8200, needs: { skills: { palliative: 1 }, staff: { verah: 1 } }, ideal: { time: [35, 2, 28], exam: [2, 0.8, 16], talk: [9.5, 0.7, 28], docs: [7.5, 0.8, 18] } },
      { id: 'travel', icon: 'messages', name: ['IGeL · Reiseberatung', 'Self-pay · Travel advice'], text: ['Individuelle Gesundheitsleistung auf Selbstzahlerbasis. Nimm dir Zeit für Reiseziel und Impfpass.', 'A self-pay service. Take time to discuss the destination and vaccination record.'],
        minutes: 25, price: 2800, ideal: { time: [20, 2, 24], exam: [2, 1, 16], talk: [9, 1, 30], docs: [6, 1, 20] } },
      { id: 'sports', icon: 'heartbeat', name: ['IGeL · Sporttauglichkeit', 'Self-pay · Sports physical'], text: ['Die Untersuchung und das Attest werden privat bezahlt. Untersuche gründlich und dokumentiere die Befunde.', 'Patients pay for the exam and certificate. Examine thoroughly and record the findings.'],
        minutes: 35, price: 3700, needs: { extras: ['lab'] }, ideal: { time: [22, 2, 20], exam: [8, 1, 28], talk: [4, 1, 16], docs: [8, 1, 26] } },
    ],

    skills: [
      { id: 'manage', icon: 'coins', name: ['Abrechnungsseminar', 'Billing seminar'], text: ['Du vergisst keine Ziffer mehr: 5 % mehr je Schein.', 'You no longer forget a code: 5% more per case.'], max: 5, cost: 25000, minutes: 10, effects: { sell: 0.05, buy: 0.04 } },
      { id: 'quality', icon: 'clipboard-check', name: ['Qualitätsmanagement', 'Quality management'], text: ['Weniger Pannen, bessere Qualität.', 'Fewer mishaps, better quality.'], max: 4, cost: 25000, minutes: 10, effects: { calm: 0.2, quality: 0.5 } },
      { id: 'dmp', icon: 'droplet', name: ['DMP-Schulung Diabetes', 'Diabetes programme course'], text: ['Bringt die DMP-Ziffern.', 'Brings the DMP codes.'], max: 1, cost: 70000, minutes: 20, effects: {} },
      { id: 'skin', icon: 'zoom-in', name: ['Kurs Hautkrebs-Screening', 'Skin screening course'], text: ['Bringt Ziffer 01745.', 'Brings code 01745.'], max: 1, cost: 110000, minutes: 30, effects: {} },
      { id: 'psycho', icon: 'messages', name: ['Psychosomatische Grundversorgung', 'Basic psychosomatic care'], text: ['Bringt die Ziffern 35100 und 35110.', 'Brings codes 35100 and 35110.'], max: 1, cost: 250000, minutes: 60, effects: {} },
      { id: 'teach', icon: 'school', name: ['Weiterbildungsbefugnis', 'Licence to train doctors'], text: ['Erst damit darfst du Ärzt:innen in Weiterbildung anstellen.', 'Only with it may you employ doctors in training.'], max: 1, cost: 200000, minutes: 60, effects: {} },
      { id: 'sono', icon: 'device-heart-monitor', name: ['Ultraschall-Kurs Abdomen', 'Abdominal ultrasound course'], text: ['Bringt Ziffer 33042, wenn auch das Gerät da ist.', 'Brings code 33042 once you have the machine, too.'], max: 1, cost: 400000, minutes: 90, effects: {} },
      { id: 'palliative', icon: 'heart-handshake', name: ['Zusatzweiterbildung Palliativmedizin', 'Palliative medicine training'], text: ['Bringt mit einer VERAH die Ziffern 03370 bis 03373.', 'With a VERAH nurse, brings codes 03370 to 03373.'], max: 1, cost: 1200000, minutes: 240, effects: {} },
    ],

    staff: [
      { id: 'mfa', icon: 'nurse', name: ['MFA', 'Medical assistant'], text: ['Blut abnehmen, verbinden, Sprechstunden abschließen: Du musst nichts mehr beenden, alles geht 5 % schneller, und in jede Sprechstunde passen 10 % mehr Patienten.', 'Takes blood, dresses wounds, finishes surgeries: you need not close them any more, all runs 5% faster, and every surgery has room for 10% more patients.'], cost: 40000, minutes: 15, wage: 40, max: 4, does: ['collect'], effects: { speed: 0.05, size: 0.1, gather: 0.1, quality: 0.5 } },
      { id: 'phone', icon: 'headset', name: ['Telefonist:in', 'Telephonist'], text: ['Nimmt Anrufe an, während du behandelst.', 'Takes calls while you treat patients.'], cost: 50000, minutes: 15, wage: 30, max: 1, effects: { auto: 0.15 } },
      { id: 'billing', icon: 'receipt-euro', name: ['Abrechnungskraft', 'Billing clerk'], text: ['Rechnet bei Rückstau alle freien Fälle ab. Holt 10 % weniger heraus als du und hebt Fälle für den Zirkel auf.', 'Clears all unreserved cases when the backlog fills up. Gets 10% less than you and keeps cases for the circle.'], cost: 150000, minutes: 30, wage: 50, max: 1, needs: { stage: 1 }, does: ['sell'], effects: {} },
      { id: 'manager', icon: 'shopping-cart', name: ['Praxismanager:in', 'Practice manager'], text: ['Bestellt nach, was für die nächste Sprechstunde fehlt.', 'Orders what the next surgery lacks.'], cost: 100000, minutes: 30, wage: 30, max: 1, needs: { stage: 1 }, does: ['buy'], effects: { buy: 0.05 } },
      { id: 'verah', icon: 'first-aid-kit', name: ['VERAH', 'VERAH practice nurse'], text: ['Eine MFA mit Fortbildung samt NäPa. Macht Hausbesuche und bringt damit Ziffer 03062. In jede Sprechstunde passen 10 % mehr Patienten.', 'A medical assistant with extra training. Does home visits, which brings code 03062. Every surgery has room for 10% more patients.'], from: 'mfa', cost: 150000, minutes: 60, wage: 60, max: 2, effects: { speed: 0.03, size: 0.1, quality: 1 } },
      { id: 'trainee', icon: 'school', name: ['Ärzt:in in Weiterbildung', 'Doctor in training'], text: ['Übernimmt ein Zimmer. Beantrage zuerst die Förderung, sonst wird es teuer.', 'Takes over a room. Apply for the funding first, or it gets expensive.'], cost: 600000, minutes: 30, wage: 240, max: 2, needs: { skills: { teach: 1 } }, grant: { minutes: 45, share: 0.25 }, grows: { into: 'doctor', batches: 25 }, effects: { hands: 1 } },
      { id: 'doctor', icon: 'stethoscope', name: ['Angestellte Fachärzt:in', 'Employed GP'], text: ['Versorgt zwei Zimmer, beginnt Sprechstunden selbst und kann einen Standort leiten. Auch deine Weiterbildungs-Ärzt:innen werden das einmal.', 'Runs two rooms, starts surgeries without you and can head a branch. Your doctors in training will get there, too.'], cost: 3000000, minutes: 120, wage: 320, max: 4, does: ['start'], effects: { hands: 2, quality: 0.5 } },
      { id: 'optimizer', icon: 'clipboard-check', name: ['Qualitätsmanager:in', 'Quality manager'], text: ['Verbessert nach je drei Sprechstunden derselben Art einen Regler für künftige automatische Sprechstunden.', 'Adjusts one setting for future automatic surgeries every three surgeries of the same type.'], cost: 600000, minutes: 60, wage: 60, max: 1, needs: { stage: 2 }, does: ['optimize'], effects: {} },
    ],

    groups: [{ id: 'care', name: ['Versorgung & Verträge', 'Care & contracts'] }, { id: 'it', name: ['IT & Automatisierung', 'IT & automation'] }, { id: 'device', name: ['Geräte', 'Equipment'] }, { id: 'site', name: ['Weitere Standorte', 'More branches'] }],
    extras: [
      { id: 'kim', group: 'care', icon: 'mail', name: ['KIM · eArztbriefe', 'KIM · electronic letters'],
        text: ['KIM spart im Spiel 3 % Zeit. Je fünf reguläre Fälle bringt ein versandter oder empfangener eArztbrief 2 € Spielvergütung. Die KIM-Adresse allein bringt kein Honorar.', 'KIM saves 3% of time in the game. Every five regular cases, sending or receiving an electronic letter earns €2 in game currency. The address alone earns no fee.'],
        cost: 40000, stage: 0, effects: { speed: 0.03 }, service: { every: 5, fee: 200 } },
      { id: 'referral', group: 'care', icon: 'phone', name: ['Hausarztvermittlung', 'GP referrals'],
        text: ['Bei ärztlich festgestellter Dringlichkeit vermittelt deine MFA einen Facharzttermin. Im Spiel gelingt das je zehn reguläre Akutfälle und bringt 15 € und 1 Ruf.', 'When a doctor identifies an urgent need, your assistant arranges a specialist appointment. In the game this happens every ten regular walk-in cases and earns €15 and 1 fame.'],
        cost: 90000, stage: 1, needs: { staff: { mfa: 1 } }, effects: {}, service: { product: 'acute', every: 10, fee: 1500, fame: 1 } },
      { id: 'hzv', group: 'care', icon: 'users', name: ['Hausarztvertrag (HZV)', 'GP-centred care (HZV)'],
        text: ['Im Spiel entscheidet sich jeder fünfte Akutpatient freiwillig für die HZV. Statt regulärer Abrechnung gibt es im Spiel 10 € sofort und je 5 € an den nächsten zwei Tagen. Aktive Verträge erhöhen den Zulauf.', 'In the game, one in five walk-in patients opts into HZV. In place of regular billing, the game pays €10 now and €5 on each of the next two days. Active contracts increase arrivals.'],
        cost: 180000, stage: 1, effects: {}, service: { product: 'acute', every: 5, fee: 1000, renewal: 500, returnRate: 0.05 } },
      { id: 'booking', group: 'it', icon: 'calendar-plus', name: ['Online-Terminbuchung', 'Online booking'], text: ['20 % Automatisierung: Termine kommen auch nachts.', '20% automation: appointments come in at night, too.'], cost: 90000, stage: 0, effects: { auto: 0.2 } },
      { id: 'backup', group: 'it', icon: 'database', name: ['IT-Wartung mit Datensicherung', 'IT support with backups'], text: ['Der Kartenleser fällt nicht mehr mitten in der Sprechstunde aus.', 'The card reader no longer fails in the middle of a surgery.'], cost: 150000, stage: 1, effects: { protect: 1 } },
      { id: 'checkin', group: 'it', icon: 'device-tablet', name: ['Selbst-Anmeldung am Tablet', 'Self check-in on a tablet'], text: ['10 % Automatisierung, Sprechstunden gehen 5 % schneller.', '10% automation, surgeries run 5% faster.'], cost: 300000, stage: 1, effects: { auto: 0.1, speed: 0.05 } },
      { id: 'aiphone', group: 'it', icon: 'robot', name: ['KI-Telefonagent', 'AI phone agent'], text: ['40 % Automatisierung: hebt immer ab und bucht direkt in den Kalender.', '40% automation: always answers and books straight into the calendar.'], cost: 900000, stage: 1, needs: { extras: ['booking'] }, effects: { auto: 0.4 } },
      { id: 'workflow', group: 'it', icon: 'settings-automation', name: ['Rezept- und Befund-Automatik', 'Automatic prescriptions and results'], text: ['15 % Automatisierung, 10 % schneller, 1 Punkt mehr Qualität.', '15% automation, 10% faster, 1 more point of quality.'], cost: 3000000, stage: 2, effects: { auto: 0.15, speed: 0.1, quality: 1 } },
      { id: 'lab', group: 'device', icon: 'microscope', name: ['Labor und EKG', 'Lab and ECG'], text: ['Bringt den Gesundheits-Check, Ziffer 01732.', 'Brings the health check, code 01732.'], cost: 50000, stage: 0, effects: {} },
      { id: 'ultrasound', group: 'device', icon: 'device-heart-monitor', name: ['Ultraschallgerät', 'Ultrasound machine'], text: ['Nötig für Ziffer 33042.', 'Needed for code 33042.'], cost: 700000, stage: 1, effects: {} },
      { id: 'village', group: 'site', icon: 'building-cottage', name: ['Zweigpraxis im Nachbardorf', 'Branch in the next village'], text: ['1 Zimmer mehr und 20 % mehr Nachfrage.', '1 more room and 20% more demand.'], cost: 2500000, stage: 2, rep: 150, needs: { staff: { doctor: 1 } }, effects: { rooms: 1, reach: 0.2 } },
      { id: 'station', group: 'site', icon: 'train', name: ['Praxis am Bahnhof', 'Practice at the station'], text: ['2 Zimmer mehr und 30 % mehr Nachfrage.', '2 more rooms and 30% more demand.'], cost: 6000000, stage: 2, rep: 300, needs: { staff: { doctor: 2 } }, effects: { rooms: 2, reach: 0.3 } },
      { id: 'island', group: 'site', icon: 'sailboat', name: ['Inselpraxis', 'Island practice'], text: ['2 Zimmer mehr, 30 % mehr Nachfrage und Seeluft.', '2 more rooms, 30% more demand and sea air.'], cost: 15000000, stage: 3, rep: 600, needs: { staff: { doctor: 3 } }, effects: { rooms: 2, reach: 0.3 } },
    ],
    stages: [
      { id: 'single', icon: 'door', name: ['Einzimmerpraxis', 'One-room practice'], text: ['Über der Bäckerei. Es riecht nach Brötchen und Desinfektion.', 'Above the bakery. It smells of rolls and disinfectant.'], slots: 1, size: 20, market: 60, prize: 1, cost: 0, rep: 0 },
      { id: 'house', icon: 'home', name: ['Praxis im Altbau', 'Practice in an old house'], text: ['Drei Behandlungszimmer und ein richtiges Wartezimmer.', 'Three treatment rooms and a proper waiting room.'], slots: 3, size: 25, market: 90, prize: 4, cost: 180000, rep: 10 },
      { id: 'center', icon: 'building', name: ['Etage im Ärztehaus', 'Floor in a medical building'], text: ['Fünf Behandlungszimmer, Aufzug und Parkplätze.', 'Five treatment rooms, a lift and parking spaces.'], slots: 5, size: 35, market: 180, prize: 15, cost: 2000000, rep: 70 },
      { id: 'campus', icon: 'building-hospital', name: ['Eigenes Gesundheitszentrum', 'Your own health centre'], text: ['Sieben Behandlungszimmer und dein Name über der Tür.', 'Seven treatment rooms and your name above the door.'], slots: 7, size: 50, market: 400, prize: 50, cost: 15000000, rep: 350 },
    ],

    rivals: [
      { id: 'google', name: ['Dr. Google', 'Dr Google'], text: ['Immer erreichbar, Diagnose immer dramatisch.', 'Always available, diagnosis always dramatic.'], rep: 20, skill: 50,
        takeover: { cost: 800000, text: ['Verlinkt nur noch auf dich: 10 % mehr Nachfrage.', 'Links only to you from now on: 10% more demand.'], effects: { reach: 0.1 } } },
      { id: 'fax', name: ['Praxis Dr. Faxmann', 'Dr Faxman’s Practice'], text: ['Befunde kommen per Fax. Wenn Papier drin ist.', 'Results arrive by fax. If there is paper in it.'], rep: 90, skill: 62,
        takeover: { cost: 2500000, text: ['Das Faxgerät darf bleiben, die Ziffern auch: 5 % mehr je Schein.', 'The fax may stay, and so may the codes: 5% more per case.'], effects: { sell: 0.05 } } },
      { id: 'twins', name: ['Gemeinschaftspraxis Pfeifer & Pfeifer', 'Whistler & Whistler'], text: ['Zwillinge. Niemand weiß, wer gerade Dienst hat.', 'Twins. Nobody knows who is on duty.'], rep: 350, skill: 75,
        takeover: { cost: 8000000, text: ['Beide bleiben samt Räumen: 2 Zimmer mehr, gleich besetzt.', 'Both stay, rooms included: 2 more rooms, already staffed.'], effects: { rooms: 2, hands: 2 } } },
      { id: 'chain', name: ['MediMax MVZ-Kette', 'MediMax clinic chain'], text: ['Gehört einem Fonds, der auch Parkhäuser hat.', 'Owned by a fund that also has car parks.'], rep: 1100, skill: 82,
        takeover: { cost: 40000000, text: ['Du kaufst den Fonds aus: 30 % mehr Nachfrage.', 'You buy out the fund: 30% more demand.'], effects: { reach: 0.3 } } },
    ],
    contest: { units: 6, money: [30000, 15000, 7500], rep: [15, 8, 4] },

    // One a day; the numbers are factors on that day
    events: [
      { id: 'flu', icon: 'virus', name: ['Grippewelle', 'Flu season'], text: ['Alle husten, niemand denkt an Vorsorge.', 'Everybody coughs, nobody thinks of check-ups.'], demand: { acute: 1.4, checkup: 0.7 }, gather: 1.3 },
      { id: 'sunny', icon: 'sun', name: ['Der erste Sonnentag', 'First sunny day'], text: ['Plötzlich sorgen sich alle um ihre Haut.', 'Suddenly everybody worries about their skin.'], demand: { skin: 1.5, acute: 0.9 } },
      { id: 'pollen', icon: 'flower', name: ['Pollenflug', 'Pollen everywhere'], text: ['Die Birken blühen, die Taschentücher gehen aus.', 'The birches are in bloom, the tissues are running out.'], demand: { acute: 1.25 }, gather: 1.2 },
      { id: 'sugar', icon: 'droplet', name: ['Aktionstag Diabetes', 'Diabetes awareness day'], text: ['Auf dem Marktplatz wird gemessen, danach kommen alle zu dir.', 'They test on the market square and then come to you.'], demand: { dmp: 1.4, checkup: 1.25 } },
      { id: 'shortage', icon: 'truck-delivery', name: ['Lieferengpass', 'Supply shortage'], text: ['Handschuhe sind gerade Gold wert.', 'Gloves are worth their weight in gold.'], price: { supplies: 1.5 } },
      { id: 'offer', icon: 'discount', name: ['Rabattwoche beim Großhändler', 'Sale at the wholesaler'], text: ['Jetzt den Schrank füllen.', 'Time to fill the cupboard.'], price: { supplies: 0.6 } },
      { id: 'feast', icon: 'cookie', name: ['Nach den Feiertagen', 'After the holidays'], text: ['Die Bäuche drücken, die Vorsätze auch.', 'Stomachs ache, and so do the resolutions.'], demand: { sono: 1.4, acute: 1.15, checkup: 1.2 } },
      { id: 'soul', icon: 'news', name: ['Zeitungsserie über Stress', 'Newspaper series on stress'], text: ['Viele merken erst beim Lesen, dass sie gemeint sind.', 'Many only notice while reading that it is about them.'], demand: { psycho: 1.4, palliative: 1.15 } },
      { id: 'snow', icon: 'snowflake', name: ['Glatteis', 'Black ice'], text: ['Wer kann, bleibt daheim und lässt dich kommen.', 'Whoever can stays at home and asks you to come.'], demand: { visits: 1.5, acute: 1.1 }, gather: 0.8 },
    ],
    jobs: [
      { id: 'cookies', icon: 'cookie', name: ['Keksfabrik Krümel', 'Crumb biscuit factory'], text: ['Betriebsarzt-Tag. Bezahlt wird nicht in Keksen.', 'Company health day. They do not pay in biscuits.'], products: ['acute', 'checkup', 'skin'] },
      { id: 'club', icon: 'ball-football', name: ['Sportverein', 'Sports club'], text: ['Sporttauglich sind alle, sagen sie selbst.', 'They are all fit for sport, or so they say.'], products: ['acute', 'checkup', 'sono', 'sports'] },
      { id: 'school', icon: 'school', name: ['Lehrerzimmer der Gesamtschule', 'Staff room of the comprehensive school'], text: ['Kurz vor den Zeugnissen wird es eng.', 'Things get tight just before the reports.'], products: ['acute', 'psycho'] },
      { id: 'home', icon: 'armchair', name: ['Seniorenheim Abendsonne', 'Evening Sun retirement home'], text: ['Es gibt Kaffee, Kuchen und viele Geschichten.', 'There is coffee, cake and many a story.'], products: ['visits', 'dmp', 'palliative'] },
      { id: 'pool', icon: 'pool', name: ['Team vom Freibad', 'Outdoor pool team'], text: ['Den ganzen Sommer in der Sonne, da schaut man besser nach.', 'All summer in the sun, so better have a look.'], products: ['skin', 'checkup'] },
      { id: 'bus', icon: 'bus', name: ['Busbetriebe', 'Bus company'], text: ['Langes Sitzen, kurze Pausen.', 'Long hours sitting, short breaks.'], products: ['dmp', 'checkup', 'sono', 'psycho', 'acute', 'travel'] },
    ],
    regulars: [
      { id: 'commuters', icon: 'train', name: ['Pendler', 'Commuters'], text: ['Ihr Zug geht gleich: weniger Zeit je Patient.', 'Their train leaves soon: less time per patient.'], products: ['acute', 'checkup', 'skin'], wish: { param: 'time', dir: -1 }, stage: 0 },
      { id: 'families', icon: 'friends', name: ['Familien aus dem Neubaugebiet', 'Families from the new estate'], text: ['Haben viele Fragen: mehr Gespräch.', 'Have many questions: more conversation.'], products: ['acute', 'checkup', 'psycho'], wish: { param: 'talk', dir: 1 }, stage: 1 },
      { id: 'seniors', icon: 'walk', name: ['Seniorenkreis', 'Senior citizens’ circle'], text: ['Bringen Zeit mit und erwarten sie auch: mehr Zeit je Patient.', 'Bring time along and expect it, too: more time per patient.'], products: ['dmp', 'visits', 'checkup'], wish: { param: 'time', dir: 1 }, stage: 1 },
      { id: 'runners', icon: 'run', name: ['Lauftreff', 'Running group'], text: ['Wollen es genau wissen: mehr Untersuchung.', 'Want to know precisely: more examination.'], products: ['acute', 'dmp', 'psycho'], wish: { param: 'exam', dir: 1 }, stage: 2 },
    ],
    duels: { money: 15000, rep: 8, wins: 3, hours: 12 },

    ranks: [
      { rep: 0, name: ['Frisch niedergelassen', 'Newly settled'] }, { rep: 8, name: ['Dorfgespräch', 'Talk of the village'] }, { rep: 40, name: ['Hausärzt:in', 'Family doctor'] }, { rep: 120, name: ['Vertrauensperson', 'Trusted by all'] },
      { rep: 350, name: ['Lehrpraxis', 'Teaching practice'] }, { rep: 800, name: ['Institution', 'Institution'] }, { rep: 1500, name: ['Legende im Kittel', 'Legend in a white coat'] },
    ],
    goals: [
      { stat: 'batches', n: 1, money: 10000, text: ['Halte deine erste Sprechstunde.', 'Hold your first surgery.'] },
      { stat: 'sold', n: 20, money: 10000, text: ['Rechne 20 Behandlungen ab.', 'Bill 20 treatments.'] },
      { stat: 'hired:mfa', n: 1, money: 15000, text: ['Stell deine erste MFA ein.', 'Hire your first medical assistant.'] },
      { stat: 'group:device', n: 1, money: 15000, text: ['Schaff Labor und EKG an.', 'Get a lab and an ECG.'] },
      { stat: 'auto', n: 20, money: 25000, text: ['Erreiche 20 % Automatisierung.', 'Reach 20% automation.'] },
      { stat: 'quality', n: 80, money: 30000, text: ['Erreiche 80 Punkte Qualität.', 'Reach 80 points of quality.'] },
      { stat: 'stage', n: 1, money: 60000, text: ['Zieh in den Altbau um.', 'Move into the old house.'] },
      { stat: 'contests', n: 1, money: 60000, text: ['Stell Fälle im Qualitätszirkel vor.', 'Present cases to the quality circle.'] },
      { stat: 'hired:verah', n: 1, money: 100000, text: ['Bilde eine MFA zur VERAH fort.', 'Train a medical assistant to become a VERAH nurse.'] },
      { stat: 'stage', n: 2, money: 400000, text: ['Zieh ins Ärztehaus.', 'Move into the medical building.'] },
      { stat: 'hired:trainee', n: 1, money: 200000, text: ['Hol die Förderung und stell eine Ärzt:in in Weiterbildung ein.', 'Get the funding and hire a doctor in training.'] },
      { stat: 'auto', n: 75, money: 300000, text: ['Erreiche 75 % Automatisierung.', 'Reach 75% automation.'] },
      { stat: 'group:site', n: 1, money: 600000, text: ['Eröffne einen zweiten Standort.', 'Open a second branch.'] },
      { stat: 'stage', n: 3, money: 2000000, text: ['Bau dein eigenes Gesundheitszentrum.', 'Build your own health centre.'] },
      { stat: 'group:site', n: 3, money: 5000000, text: ['Betreibe alle drei Zweigstandorte.', 'Run all three branches.'] },
      { stat: 'hired:billing', n: 1, money: 100000, text: ['Stell eine Abrechnungskraft ein.', 'Hire a billing clerk.'] },
      { stat: 'jobs', n: 3, money: 1000000, text: ['Erledige drei Aufträge.', 'Complete three orders.'] },
      { stat: 'duels', n: 1, money: 1000000, text: ['Gewinne ein Duell gegen eine andere Praxis.', 'Win a duel against another practice.'] },
      { stat: 'loyal', n: 3, money: 2000000, text: ['Bring eine Gruppe Stammpatienten auf Treuestufe 3.', 'Bring a group of regular patients to loyalty level 3.'] },
      { stat: 'owned', n: 1, money: 3000000, text: ['Übernimm eine andere Praxis.', 'Take over another practice.'] },
      { stat: 'owned', n: 4, money: 15000000, text: ['Übernimm alle vier.', 'Take over all four.'] },
    ],

    icons: { gather: { icon: 'phone' }, make: { icon: 'stethoscope' }, market: { icon: 'receipt-euro' }, team: { icon: 'users' }, grow: { icon: 'building-hospital' }, contest: { icon: 'award' } },
    text: {
      de: {
        'ty.gather': 'Termine', 'ty.make': 'Praxis', 'ty.market': 'Abrechnen', 'ty.grow': 'Ausbau', 'ty.contest': 'Zirkel',
        'ty.idle': 'Gerade ist nichts los. Hol dir Patienten oder halte Sprechstunde.', 'ty.gatherH': 'Patienten gewinnen', 'ty.gatherIntro': 'Patienten kommen von Anfang an. Ruf, Personal und IT erhöhen den Zulauf.', 'ty.tourBusy': 'Du bist gerade beschäftigt.', 'ty.back': 'fertig in {time}',
        'ty.makeH': 'Behandlungszimmer', 'ty.recipeH': 'Neue Sprechstunde', 'ty.start': 'Sprechstunde beginnen', 'ty.collect': 'Abschließen', 'ty.collectEarly': 'Jetzt schon Schluss machen',
        'ty.running': 'läuft noch {time}', 'ty.ready': 'alle behandelt', 'ty.empty': 'Zimmer frei', 'ty.full': 'Kein Zimmer frei, das besetzt werden kann.',
        'ty.earlyWarn': 'Zu früh: etwa {n} Patienten gehen unbehandelt nach Hause, die anderen sind verärgert.', 'ty.restHint': 'Kann warten – in Ruhe nachdokumentiert wird die Qualität etwas besser.', 'ty.notYet': 'Schluss machen geht frühestens in {time}.',
        'ty.units': '{n} Patienten', 'ty.slots': 'Zimmer: {n}, je {size} Patienten', 'ty.slotsHands': 'Zimmer: {rooms}, besetzbar mit deinem Team: {n}, je {size} Patienten', 'ty.never': 'Noch nie gemacht – probier es aus. Danach sagen dir die Bewertungen, was nicht passt.', 'ty.takes': 'Dauert {time} für {units}.',
        'ty.taster': 'Bewertungen', 'ty.tasterFine': 'Alle zufrieden – daran gibt es nichts zu verbessern.', 'ty.kinds': 'Sprechstunde wählen',
        'ty.best': 'Beste Einstellung laden ({q} Punkte)', 'ty.inStock': 'Gerade da: {n}', 'ty.have': 'da: {n}',
        'ty.stockH': 'Offene Abrechnung', 'ty.stockEmpty': 'Nichts abzurechnen. Halte eine Sprechstunde!', 'ty.sellFor': 'Abrechnen:', 'ty.sellLabel': '{what} abrechnen: {n} für {money}', 'ty.materialsH': 'Praxisbedarf & Wartezimmer',
        'ty.demandHigh': 'heute gut bezahlt', 'ty.demandLow': 'heute schlecht bezahlt', 'ty.demandOk': 'normal bezahlt', 'ty.flooded': 'Plausibilitätsprüfung: Von dieser Ziffer kam viel auf einmal, es gibt weniger. Warte ein paar Stunden.',
        'ty.stageH': 'Deine Praxis', 'ty.skillsH': 'Zusatzqualifikationen', 'ty.teamIntro': 'Löhne gehen von jeder abgerechneten Behandlung ab, zurzeit {money}. Ist nichts zu tun, kosten sie nichts.', 'ty.wage': 'Lohn {money} je Behandlung',
        'ty.crowded': 'Dafür fehlt ein freies Zimmer. Zieh um oder eröffne einen Standort.', 'ty.autoText': 'Zulauf pro Stunde: {n}, bis {max} warten. Bedarf pro Stunde bei voller Belegung ({plan}): {need}.', 'ty.learnBusy': 'Immer nur ein Kurs zur Zeit.',
        'ty.planNext': 'Nächste Sprechstunde', 'ty.planNone': 'Noch keine Auswahl freigeschaltet.', 'ty.stockFull': 'Zu viel ist noch nicht abgerechnet, deshalb beginnt dein Team gerade keine neue Sprechstunde. Rechne etwas ab oder biete Verschiedenes an.', 'ty.did.started': 'Sprechstunden begonnen: {n}', 'ty.did.made': '{units} behandelt', 'ty.did.sold': '{units} abgerechnet für {money}',
        'ty.contestIntro': 'Jeden Tag bespricht der Qualitätszirkel ein Thema. Die nächsten Tage kennst du schon.', 'ty.enter': '{n} Fälle vorstellen', 'ty.enterLabel': '{n} Fälle vorstellen, Qualität {q}', 'ty.noEntry': 'Du brauchst {n} noch nicht abgerechnete Fälle: {name}.', 'ty.prize': 'Fördergeld: {a} · {b} · {c}',
        'ty.wishHigh.time': 'Der Zirkel wünscht sich mehr Zeit je Patient.', 'ty.wishLow.time': 'Der Zirkel wünscht sich zügigere Termine.', 'ty.wishHigh.exam': 'Der Zirkel wünscht sich gründlichere Untersuchungen.', 'ty.wishLow.exam': 'Der Zirkel wünscht sich weniger Apparatemedizin.',
        'ty.wishHigh.talk': 'Der Zirkel wünscht sich mehr Gespräch.', 'ty.wishLow.talk': 'Der Zirkel wünscht sich knappere Gespräche.', 'ty.wishHigh.docs': 'Der Zirkel wünscht sich genauere Dokumentation.', 'ty.wishLow.docs': 'Der Zirkel wünscht sich weniger Bürokratie.',
        'ty.log.start': 'Glückwunsch zur eigenen Praxis! Ein Zimmer, ein Stethoskop, und die ersten Patienten sitzen schon da.', 'ty.log.found': '{tour}: {found} gewonnen.', 'ty.log.trained': '{skill}: Stufe {level} bestanden.', 'ty.log.unlocked': 'Neu im Angebot: {product}.',
        'ty.log.collected': '{product}: {n} Patienten behandelt, Qualität {q}.', 'ty.log.lost': 'Zu früh Schluss gemacht: {n} Patienten sind gegangen.', 'ty.log.pests': 'Der Kartenleser streikte: {n} Behandlungen gingen verloren. IT-Wartung würde helfen.',
        'ty.log.sold': '{n} × {product} für {money} abgerechnet.', 'ty.log.contest': 'Qualitätszirkel {product}: Platz {place}, {money} Fördergeld.', 'ty.log.won': 'Du führst die beliebteste Praxis der Region! Du kannst einfach weitermachen.',
        'ty.resetQ': 'Praxis aufgeben und wieder über der Bäckerei anfangen? Geld, Team und Ausbau gehen verloren.',
        'ty.gatherFactor': 'Neue Patienten {f} %', 'ty.jobStock': 'Schon behandelt: {n} von {max}', 'ty.deliver': 'Abrechnen · {money}', 'ty.regularsH': 'Stammpatienten', 'ty.regularsIntro': 'Jede Gruppe kommt einmal am Tag und hat ihre eigenen Wünsche. Rechne passende Behandlungen für sie ab: Je zufriedener sie ist, desto treuer wird sie, kommt zahlreicher und bringt mehr. Treue geht nie verloren.',
        'ty.serveNone': 'Du brauchst offene Behandlungen: {what}.', 'ty.duelTaste': '{name} fordert dich heraus: Wer macht es besser bei {product}? Du legst {n} Fälle vor.', 'ty.duelRace': '{name} wettet, dass du es nicht schaffst, in {hours} Stunden {n} Patienten abzurechnen: {product}.', 'ty.raceSold': 'Abgerechnet: {n} von {max}', 'ty.duelNone': 'Du brauchst {n} noch nicht abgerechnete Fälle: {name}.',
        'ty.duelEnter': '{n} Fälle vorlegen', 'ty.duelEnterLabel': '{n} Fälle vorlegen, Qualität {q}', 'ty.log.job': 'Auftrag erledigt für {job}: {n} × {product}, {money}.', 'ty.log.served': '{group}: {n} × {product} für {money} abgerechnet.',
      },
      en: {
        'ty.gather': 'Bookings', 'ty.make': 'Surgery', 'ty.market': 'Billing', 'ty.grow': 'Expand', 'ty.contest': 'Circle',
        'ty.idle': 'Nothing is going on. Find patients or hold a surgery.', 'ty.gatherH': 'Find patients', 'ty.gatherIntro': 'Patients arrive from the start. Fame, staff and IT increase arrivals.', 'ty.tourBusy': 'You are busy right now.', 'ty.back': 'done in {time}',
        'ty.makeH': 'Treatment rooms', 'ty.recipeH': 'New surgery', 'ty.start': 'Start the surgery', 'ty.collect': 'Finish', 'ty.collectEarly': 'Close early',
        'ty.running': 'runs for another {time}', 'ty.ready': 'everyone treated', 'ty.empty': 'Room free', 'ty.full': 'No room is free that can be staffed.',
        'ty.earlyWarn': 'Too early: about {n} patients go home untreated and the others are annoyed.', 'ty.restHint': 'Can wait – finishing the records in peace makes quality a little better.', 'ty.notYet': 'You can close in {time} at the earliest.',
        'ty.units': '{n} patients', 'ty.slots': 'Rooms: {n}, {size} patients each', 'ty.slotsHands': 'Rooms: {rooms}, your team can staff: {n}, {size} patients each', 'ty.never': 'Never done – give it a try. Afterwards the reviews tell you what is off.', 'ty.takes': 'Takes {time} for {units}.',
        'ty.taster': 'Reviews', 'ty.tasterFine': 'Everyone is happy – nothing to improve.', 'ty.kinds': 'Choose a surgery',
        'ty.best': 'Load best settings ({q} points)', 'ty.inStock': 'Here now: {n}', 'ty.have': 'here: {n}',
        'ty.stockH': 'Open bills', 'ty.stockEmpty': 'Nothing to bill. Hold a surgery!', 'ty.sellFor': 'Bill:', 'ty.sellLabel': 'Bill {what}: {n} for {money}', 'ty.materialsH': 'Supplies & waiting room',
        'ty.demandHigh': 'well paid today', 'ty.demandLow': 'badly paid today', 'ty.demandOk': 'normal pay', 'ty.flooded': 'Plausibility check: a lot of this code at once, so it pays less. Wait a few hours.',
        'ty.stageH': 'Your practice', 'ty.skillsH': 'Extra qualifications', 'ty.teamIntro': 'Wages come off every treatment billed, at the moment {money}. While there is nothing to do they cost nothing.', 'ty.wage': 'wage {money} per treatment',
        'ty.crowded': 'There is no free room for that. Move or open a branch.', 'ty.autoText': 'Arrivals per hour: {n}, until {max} are waiting. Hourly need with all rooms in use ({plan}): {need}.', 'ty.learnBusy': 'Only one course at a time.',
        'ty.planNext': 'Next surgery', 'ty.planNone': 'No options unlocked yet.', 'ty.stockFull': 'Too much is still unbilled, so your team starts no new surgery at the moment. Bill something or offer different kinds.', 'ty.did.started': 'surgeries started: {n}', 'ty.did.made': '{units} treated', 'ty.did.sold': '{units} billed for {money}',
        'ty.contestIntro': 'Every day the quality circle discusses one topic. You already know the next days.', 'ty.enter': 'Present {n} cases', 'ty.enterLabel': 'Present {n} cases, quality {q}', 'ty.noEntry': 'You need {n} cases not billed yet: {name}.', 'ty.prize': 'Grant: {a} · {b} · {c}',
        'ty.wishHigh.time': 'The circle wants more time per patient.', 'ty.wishLow.time': 'The circle wants quicker appointments.', 'ty.wishHigh.exam': 'The circle wants more thorough examinations.', 'ty.wishLow.exam': 'The circle wants less high-tech medicine.',
        'ty.wishHigh.talk': 'The circle wants more conversation.', 'ty.wishLow.talk': 'The circle wants briefer conversations.', 'ty.wishHigh.docs': 'The circle wants more precise records.', 'ty.wishLow.docs': 'The circle wants less bureaucracy.',
        'ty.log.start': 'Congratulations on your own practice! One room, one stethoscope, and the first patients are already waiting.', 'ty.log.found': '{tour}: gained {found}.', 'ty.log.trained': '{skill}: level {level} passed.', 'ty.log.unlocked': 'New on offer: {product}.',
        'ty.log.collected': '{product}: {n} patients treated, quality {q}.', 'ty.log.lost': 'Closed too early: {n} patients left.', 'ty.log.pests': 'The card reader went on strike: {n} treatments were lost. IT support would help.',
        'ty.log.sold': 'Billed {n} × {product} for {money}.', 'ty.log.contest': 'Quality circle {product}: place {place}, {money} grant.', 'ty.log.won': 'You run the most popular practice in the region! Just carry on if you like.',
        'ty.resetQ': 'Give up the practice and start again above the bakery? Money, team and buildings will be lost.',
        'ty.gatherFactor': 'New patients {f}%', 'ty.jobStock': 'Treated so far: {n} of {max}', 'ty.deliver': 'Bill · {money}', 'ty.regularsH': 'Regular patients', 'ty.regularsIntro': 'Each group comes once a day and has wishes of its own. Bill suitable treatments for them: the happier they are, the more loyal they get, come in greater numbers and bring in more. Loyalty is never lost.',
        'ty.serveNone': 'You need unbilled treatments: {what}.', 'ty.duelTaste': '{name} challenges you: who is better at {product}? You present {n} cases.', 'ty.duelRace': '{name} bets that you cannot bill {n} patients within {hours} hours: {product}.', 'ty.raceSold': 'Billed: {n} of {max}', 'ty.duelNone': 'You need {n} cases not billed yet: {name}.',
        'ty.duelEnter': 'Present {n} cases', 'ty.duelEnterLabel': 'Present {n} cases, quality {q}', 'ty.log.job': 'Order completed for {job}: {n} × {product}, {money}.', 'ty.log.served': '{group}: billed {n} × {product} for {money}.',
      },
    },
    agent: { product: 'kind of surgery', batch: 'surgery session', unit: 'treated patient', tour: 'round to gain patients' },
  };

  /* ---------- Picture above the overview, 320 × 130: the building of the stage, own drawing ----------
     One window per treatment room of the stage (lit while a surgery runs), a small house per branch, a dish on the
     roof with the AI phone agent. */
  const pane = (x, y, on) => `<g transform="translate(${x} ${y})"><rect width="26" height="22" rx="2" fill="${on ? '#ffe08a' : '#8fb7c9'}" stroke="#fff" stroke-width="3"/><path d="M13 0v22" stroke="#fff" stroke-width="2"/>${on ? '<path d="M5 22v-5q0-4 4-4t4 4v5z" fill="#2f6f6f"/><circle cx="9" cy="9" r="3" fill="#2f6f6f"/>' : ''}</g>`;
  const sign = (x, y) => `<g transform="translate(${x} ${y})"><rect width="18" height="18" rx="3" fill="#fff"/><path d="M9 4v10M4 9h10" stroke="#c0392b" stroke-width="4"/></g>`;
  const doorAt = (x, h) => `<rect x="${x}" y="${112 - h}" width="18" height="${h}" rx="2" fill="#0b6e6e"/><circle cx="${x + 14}" cy="${113 - h / 2}" r="1.5" fill="#fff"/>`;
  const outside = '<rect width="320" height="130" fill="#cfeaf5"/><circle cx="26" cy="22" r="11" fill="#ffd257"/><path d="M0 94q70-26 150-10t170-8v54H0z" fill="#a5d08a"/><rect y="112" width="320" height="18" fill="#c3c9cf"/>';
  const HOUSES = [
    { body: '<path d="M106 34h108v78H106z" fill="#f0d9b5"/><path d="M98 38l62-26 62 26z" fill="#a5523c"/><rect x="114" y="82" width="58" height="30" rx="2" fill="#7b4a2a"/><path d="M110 82h66l-5-9h-56z" fill="#e8a33d"/><ellipse cx="143" cy="98" rx="14" ry="6" fill="#e2b06a"/><path d="M137 95l3 5M143 94l3 5" stroke="#a8702f" stroke-width="2"/>', door: [186, 28], sign: [186, 44], windows: [[130, 46]], roof: [160, 14] },
    { body: '<path d="M84 40h152v72H84z" fill="#e7c9c0"/><path d="M74 44l26-28h120l26 28z" fill="#6b4a4a"/><path d="M84 76h152" stroke="#cfa79b" stroke-width="3"/>', door: [151, 32], sign: [151, 52], windows: [[96, 48], [198, 48], [96, 84]], roof: [120, 16] },
    { body: '<path d="M62 18h196v94H62z" fill="#dfe7ec"/><path d="M58 18h204" stroke="#5d7685" stroke-width="7"/><path d="M62 64h196" stroke="#b9c8d1" stroke-width="3"/>', door: [151, 34], sign: [151, 34], windows: [[80, 32], [214, 32], [80, 76], [214, 76], [116, 76]], roof: [100, 15] },
    { body: '<path d="M30 26h260v86H30z" fill="#e9f3f3"/><path d="M118 10h84v102h-84z" fill="#cfe6e4"/><path d="M26 26h92M202 26h92M114 10h92" stroke="#0b6e6e" stroke-width="7"/>', door: [151, 36], sign: [151, 24], windows: [[44, 38], [80, 38], [214, 38], [250, 38], [44, 78], [80, 78], [232, 78]], roof: [60, 23] },
  ];
  const branch = x => `<g transform="translate(${x} 113)"><path d="M0 0v-15h22V0z" fill="#f7efe0" stroke="#8a7a66"/><path d="M-3-14l14-10 14 10z" fill="#0b6e6e"/><path d="M11-11v7M7.5-7.5h7" stroke="#c0392b" stroke-width="2"/></g>`;
  theme.scene = info => {
    const h = HOUSES[info.stage], sites = theme.extras.filter(x => x.group === 'site' && info.extras.includes(x.id)).length;
    return outside + h.body + h.windows.map(([x, y], i) => pane(x, y, i < info.working)).join('') + doorAt(...h.door) + sign(...h.sign)
      + (info.extras.includes('aiphone') ? `<g transform="translate(${h.roof.join(' ')})" stroke="#44555f" stroke-width="2" fill="none"><path d="M0 0v-9"/><path class="ty-steam" d="M-5-10a6 6 0 0 1 10 0M-2-7a3 3 0 0 1 4 0"/></g>` : '')
      + [4, 292, 32].slice(0, sites).map(branch).join('');
  };

  root.PracticeTheme = theme;
})(typeof window !== 'undefined' ? window : self);
