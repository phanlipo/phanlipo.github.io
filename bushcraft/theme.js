// Bushcraft camp for the shared tycoon engine.


(function (root) {
  'use strict';

  const theme = {
    start: { money: 800, materials: { wood: 4400, cord: 90, wax: 24, bark: 8 } },
    materials: [
      { id: 'bark', icon: 'leaf', name: ['Rinde', 'Bark'], lot: 10, price: 150, sell: true },
      { id: 'wood', icon: 'trees', name: ['Holz', 'Wood'], unit: ['kg', 'kg'], div: 1000, digits: 1, lot: 2000, price: 160 },
      { id: 'cord', icon: 'recycle', name: ['Schnur', 'Cord'], unit: ['g', 'g'], lot: 50, price: 110 },
      { id: 'wax', icon: 'flask', name: ['Wachs', 'Wax'], unit: ['g', 'g'], lot: 20, price: 90 },
    ],
    pack: 'bark',
    stream: { material: 'bark', perHour: 1 },

    tours: [
      { id: 'edge', icon: 'trees', name: ['Waldrand', 'Forest edge'], minutes: 5, finds: { bark: [12, 16] } },
      { id: 'creek', icon: 'walk', name: ['Bachufer', 'Creek bank'], minutes: 30, finds: { bark: [32, 44], wood: [300, 500] } },
      { id: 'windfall', icon: 'trees', name: ['Windbruch', 'Windfall'], minutes: 120, finds: { bark: [85, 115], wood: [900, 1500] } },
      { id: 'pass', icon: 'walk', name: ['Passwanderung', 'Mountain pass'], minutes: 480, finds: { bark: [220, 300], wax: [10, 20], cord: [25, 50] } },
    ],


    params: [
      { id: 'wood', name: ['Holz', 'Wood'], unit: ['g', 'g'], min: 140, max: 320, step: 5, start: 220, material: 'wood', per: 1,
        low: ['zu wenig Holz', 'too little wood'], high: ['zu schwer', 'too heavy'] },

      { id: 'cord', name: ['Schnur', 'Cord'], unit: ['g', 'g'], min: 0.5, max: 8, step: 0.5, start: 4, material: 'cord', per: 1,
        low: ['Bindung zu locker', 'binding too loose'], high: ['zu viel Schnur', 'too much cord'] },

      { id: 'wax', name: ['Wachs', 'Wax'], unit: ['g', 'g'], min: 0.2, max: 2, step: 0.1, start: 1, material: 'wax', per: 1,
        low: ['zieht Feuchtigkeit', 'absorbs moisture'], high: ['klebrig', 'sticky'] },

      { id: 'drying', name: ['Trockenzeit', 'Drying time'], unit: ['h', 'h'], min: 6, max: 26, step: 1, start: 16,
        low: ['noch feucht', 'still damp'], high: ['spröde', 'brittle'] },

    ],
    products: [
      { id: 'tinder', icon: 'leaf', name: ['Zunderpäckchen', 'Tinder bundle'], text: ['Wenig Schnur, lange trocknen lassen.', 'Use little cord and dry slowly.'],
        minutes: 10, price: 120, level: 0, ideal: { wood: [200, 14, 22], cord: [1.5, 0.7, 22], wax: [1.2, 0.2, 20], drying: [21, 2, 26] } },
      { id: 'torch', icon: 'trees', name: ['Kienspanfackel', 'Pine torch'], text: ['Leichter Kern, viel Wachs.', 'Light core, plenty of wax.'],
        minutes: 40, price: 165, level: 1, ideal: { wood: [190, 11, 24], cord: [2, 0.7, 20], wax: [1.5, 0.2, 18], drying: [11, 1.6, 28] } },
      { id: 'drill', icon: 'hammer', name: ['Feuerbohrer', 'Bow drill'], text: ['Lange Schnur und wenig Wachs.', 'Long cord and little wax.'],
        minutes: 90, price: 210, level: 2, ideal: { wood: [225, 11, 20], cord: [6, 0.8, 30], wax: [0.9, 0.15, 16], drying: [19, 1.4, 24] } },
      { id: 'peg', icon: 'walk', name: ['Zelthering', 'Tent peg'], text: ['Leicht und kurz getrocknet.', 'Light and dried briefly.'],
        minutes: 180, price: 260, level: 3, ideal: { wood: [185, 8, 22], cord: [4.5, 0.6, 24], wax: [1.6, 0.15, 16], drying: [9, 1, 28] } },
      { id: 'mallet', icon: 'hammer', name: ['Lagerhammer', 'Camp mallet'], text: ['Schwerer Kopf mit dicker Wachsschicht.', 'Heavy head with a thick wax coating.'],
        minutes: 360, price: 340, level: 4, ideal: { wood: [295, 9, 30], cord: [3, 0.6, 18], wax: [1.8, 0.15, 16], drying: [8, 1, 26] } },
    ],

    craft: 'craft',
    skills: [
      { id: 'craft', icon: 'book', name: ['Bushcraft', 'Bushcraft'], text: ['Lerne pro Stufe einen neuen Bauplan.', 'Learn a new design per level.'], max: 4, cost: 2000, minutes: 15, effects: { quality: 0.5 } },
      { id: 'clean', icon: 'hammer', name: ['Werkzeugpflege', 'Tool care'], text: ['Weniger Pannen, bessere Qualität.', 'Fewer mishaps, better quality.'], max: 4, cost: 1500, minutes: 10, effects: { calm: 0.2, quality: 0.5 } },
      { id: 'trade', icon: 'coins', name: ['Handeln', 'Bargaining'], text: ['Teurer verkaufen, billiger einkaufen.', 'Sell for more, buy for less.'], max: 5, cost: 1500, minutes: 10, effects: { sell: 0.05, buy: 0.04 } },
      { id: 'collect', icon: 'trees', name: ['Spurensuche', 'Tracking'], text: ['Mehr Funde pro Tour.', 'Find more on each trip.'], max: 5, cost: 1000, minutes: 10, effects: { gather: 0.25 } },
    ],
    staff: [
      { id: 'helper', icon: 'leaf', name: ['Sammler:in', 'Gatherer'], text: ['Bringt laufend Rinde.', 'Brings bark regularly.'], cost: 4000, minutes: 10, wage: 3, max: 2, needs: { stage: 1 }, effects: { auto: 0.5 } },
      { id: 'keeper', icon: 'clipboard-check', name: ['Lagerwart:in', 'Storekeeper'], text: ['Verpackt fertige Ausrüstung.', 'Packs finished gear.'], cost: 8000, minutes: 20, wage: 5, max: 1, needs: { stage: 1 }, does: ['collect'], effects: {} },
      { id: 'buyer', icon: 'shopping-cart', name: ['Einkauf', 'Buyer'], text: ['Besorgt fehlendes Material.', 'Buys missing supplies.'], cost: 12000, minutes: 20, wage: 4, max: 1, needs: { stage: 1 }, does: ['buy'], effects: { buy: 0.05 } },
      { id: 'trainee', icon: 'school', name: ['Azubi', 'Apprentice'], text: ['Packt mit an. Beantrage zuerst die Förderung, dann kostet die Ausbildung nur ein Viertel.', 'Lends a hand. Apply for the funding first, then the training costs only a quarter.'], cost: 60000, minutes: 30, wage: 6, max: 1, needs: { stage: 1, skills: { craft: 1 } }, grant: { minutes: 45, share: 0.25 }, grows: { into: 'lead', batches: 15 }, effects: { speed: 0.03 } },
      { id: 'lead', icon: 'hammer', name: ['Werkstattleitung', 'Workshop lead'], text: ['Nutzt freie Werkbänke und deine besten Entwürfe.', 'Uses idle benches and your best designs.'], cost: 90000, minutes: 60, wage: 10, max: 1, needs: { stage: 2 }, does: ['start'], effects: { quality: 1 } },
      { id: 'qa', icon: 'clipboard-check', name: ['Qualitätssicherung', 'Quality control'], text: ['Weniger Pannen, 1 Punkt mehr Qualität.', 'Fewer mishaps, 1 more point of quality.'], cost: 40000, minutes: 40, wage: 5, max: 1, needs: { stage: 2 }, effects: { calm: 0.15, quality: 1 } },
      { id: 'seller', icon: 'building-store', name: ['Verkauf', 'Vendor'], text: ['Verkauft bei vollem Lager mit 10 % Abschlag und reserviert Ware für Wettbewerbe.', 'Sells when storage fills up at a 10% discount and reserves contest entries.'], cost: 60000, minutes: 40, wage: 6, max: 1, needs: { stage: 2 }, does: ['sell'], effects: {} },
      { id: 'optimizer', icon: 'clipboard-check', name: ['Tüftler:in', 'Inventor'], text: ['Verbessert alle drei Serien eines Produkts eine Einstellung.', 'Improves one setting every three batches of a product.'], cost: 120000, minutes: 60, wage: 8, max: 1, needs: { stage: 2 }, does: ['optimize'], effects: {} },
      { id: 'guide', icon: 'school', name: ['Wildnislehrer:in', 'Wilderness instructor'], text: ['Leitet Survival-Kurse und verbessert die Qualität um 2 Punkte.', 'Runs survival courses and improves quality by 2 points.'], cost: 45000, minutes: 45, wage: 4, max: 1, needs: { stage: 1, skills: { craft: 1 } }, effects: { quality: 2 } },
    ],
    extras: [
      { id: 'cart', icon: 'garden-cart', name: ['Handwagen', 'Handcart'], text: ['30 % mehr Funde.', '30% more finds.'], cost: 2500, stage: 0, effects: { gather: 0.3 } },
      { id: 'cat', icon: 'cat', name: ['Lagerkatze', 'Camp cat'], text: ['Schützt Vorräte vor Mäusen.', 'Guards supplies against mice.'], cost: 4000, stage: 1, effects: { protect: 1 } },
      { id: 'labels', icon: 'tag', name: ['Brandstempel', 'Branding iron'], text: ['10 % mehr Erlös.', '10% more revenue.'], cost: 9000, stage: 1, effects: { sell: 0.1 } },
      { id: 'loft', icon: 'sun', name: ['Trockenboden', 'Drying loft'], text: ['15 % schneller fertig.', 'Finish 15% sooner.'], cost: 40000, stage: 2, effects: { speed: 0.15 } },
      { id: 'tools', icon: 'sparkles', name: ['Profiwerkzeug', 'Precision tools'], text: ['3 Punkte mehr Qualität.', '3 extra quality points.'], cost: 120000, stage: 2, effects: { quality: 3 } },
      { id: 'courses', icon: 'school', name: ['Survival-Kurse', 'Survival courses'],
        text: ['Je zehn regulär am Markt verkaufte Stücke bringen eine Kursbuchung und 4 € extra.', 'Every ten regular market sales bring one course booking and an extra €4.'],
        cost: 60000, stage: 1, needs: { staff: { guide: 1 } }, effects: {}, service: { every: 10, fee: 400 } },
      { id: 'rental', icon: 'hammer', name: ['Ausrüstungsverleih', 'Gear rental'],
        text: ['Jeder fünfte Feuerbohrer am Markt geht in den Verleih. Du erhältst 2 € sofort und an den nächsten zwei Tagen je 1 €.', 'Every fifth bow drill at the market is rented out. Earn €2 now and €1 on each of the next two days.'],
        cost: 85000, stage: 2, needs: { skills: { craft: 2 } }, effects: {}, service: { product: 'drill', every: 5, fee: 200, renewal: 100 } },
    ],
    stages: [
      { id: 'bivouac', icon: 'trees', name: ['Biwak', 'Bivouac'], text: ['Ein Baumstumpf als Werkbank.', 'A stump for a workbench.'], slots: 1, size: 20, market: 40, prize: 1, cost: 0, rep: 0 },
      { id: 'campsite', icon: 'trees', name: ['Zeltplatz', 'Campsite'], text: ['Zwei Werkbänke unter einer Plane.', 'Two benches under a tarp.'], slots: 2, size: 40, market: 100, prize: 4, cost: 9000, rep: 10 },
      { id: 'cabin', icon: 'building-cottage', name: ['Waldhütte', 'Woodland cabin'], text: ['Drei Arbeitsplätze am See.', 'Three workstations by the lake.'], slots: 3, size: 100, market: 300, prize: 15, cost: 100000, rep: 80 },
      { id: 'camp', icon: 'home', name: ['Survival-Camp', 'Survival camp'], text: ['Vier Werkbänke und ein Schulungsplatz.', 'Four benches and a training ground.'], slots: 4, size: 250, market: 800, prize: 60, cost: 700000, rep: 400 },
      { id: 'school', icon: 'school', name: ['Wildnisschule', 'Wilderness school'], text: ['Fünf Werkbänke und ein eigenes Kursgelände am See.', 'Five workbenches and a lakeside training ground.'],
        slots: 5, size: 400, market: 1400, prize: 90, cost: 1800000, rep: 900, needs: { staff: { guide: 1, lead: 1 }, extras: ['courses'] } },
    ],

    rivals: [
      { id: 'uwe', name: ['Fuchsweg', 'Fox Trail'], text: ['Schnitzt am liebsten bei Mondlicht.', 'Carves by moonlight.'], rep: 20, skill: 52,
        takeover: { cost: 60000, text: ['Eine Werkbank mehr.', 'One extra bench.'], effects: { rooms: 1 } } },
      { id: 'hip', name: ['Nordgrat', 'North Ridge'], text: ['Ausrüstung für Gipfeltouren.', 'Gear for summit trips.'], rep: 90, skill: 64,
        takeover: { cost: 250000, text: ['5 % mehr Erlös.', '5% more revenue.'], effects: { sell: 0.05 } } },
      { id: 'nuns', name: ['Birkenhof', 'Birch Lodge'], text: ['Prüft jede Bindung einzeln.', 'Checks every binding.'], rep: 350, skill: 76,
        takeover: { cost: 800000, text: ['2 Punkte mehr Qualität.', '2 extra quality points.'], effects: { quality: 2 } } },
      { id: 'big', name: ['Wildland', 'Wildland'], text: ['Beliefert sämtliche Nationalparks.', 'Supplies all national parks.'], rep: 1000, skill: 82,
        takeover: { cost: 3000000, text: ['30 % mehr Nachfrage.', '30% more demand.'], effects: { reach: 0.3 } } },
    ],
    contest: { units: 6, money: [2000, 1000, 500], rep: [15, 8, 4] },

    // One a day; the numbers are factors on that day
    events: [
      { id: 'heat', icon: 'sun', name: ['Sommerferien', 'Summer break'], text: ['Die Zeltplätze sind voll.', 'Campsites are full.'], demand: { tinder: 1.4, torch: 1.3, mallet: 0.7 } },
      { id: 'hike', icon: 'walk', name: ['Nachtwanderung', 'Night hike'], text: ['Viele Fackeln und reichlich Funde.', 'Torches sell well and finds abound.'], demand: { torch: 1.3, peg: 1.4 }, gather: 1.4 },
      { id: 'rain', icon: 'cloud-rain', name: ['Dauerregen', 'Persistent rain'], text: ['Der Lagerbau stockt im Schlamm.', 'Camp construction stalls in the mud.'], demand: { tinder: 0.8, mallet: 1.4 }, gather: 0.8 },
      { id: 'harvest', icon: 'trees', name: ['Holzauktion', 'Timber auction'], text: ['Holz ist günstig.', 'Cheap wood today.'], price: { wood: 0.6 } },
      { id: 'cord', icon: 'leaf', name: ['Schnur ist knapp', 'Cord shortage'], text: ['Die letzten Rollen sind begehrt.', 'Everyone wants the last spools.'], demand: { drill: 1.3, peg: 1.2 }, price: { cord: 1.6 } },
      { id: 'fair', icon: 'confetti', name: ['Zeltlager', 'Scout camp'], text: ['Viele Gäste helfen beim Sammeln.', 'Guests help gather supplies.'], demand: { tinder: 1.25, torch: 1.25, drill: 1.25, peg: 1.25, mallet: 1.25 }, gather: 1.5 },
      { id: 'report', icon: 'device-tv', name: ['Survival-Serie', 'Survival show'], text: ['Alle wollen Feuerbohrer.', 'Everyone wants bow drills.'], demand: { drill: 1.5, torch: 0.9 } },
      { id: 'wraps', icon: 'leaf', name: ['Rindenmangel', 'Bark shortage'], text: ['Verpackungen werden teuer.', 'Wrappers cost more.'], price: { bark: 1.5 } },
    ],
    jobs: [
      { id: 'fire', icon: 'firetruck', name: ['Jugendfeuerwehr', 'Junior firefighters'], text: ['Heute ist Übungstag.', 'Training day.'] },
      { id: 'wedding', icon: 'heart', name: ['Waldhochzeit', 'Forest wedding'], text: ['Die Gäste übernachten draußen.', 'Guests sleep outdoors.'] },
      { id: 'garden', icon: 'plant-2', name: ['Waldschule', 'Forest school'], text: ['Unterricht am Lagerfeuer.', 'Class around the campfire.'], products: ['tinder', 'torch'] },
      { id: 'walkers', icon: 'walk', name: ['Wandergruppe', 'Hikers'], text: ['Start vor Sonnenaufgang.', 'Leaving before sunrise.'], products: ['torch', 'peg'] },
      { id: 'choir', icon: 'music', name: ['Waldfestival', 'Forest pass'], text: ['Eine Bühne im Grünen.', 'An outdoor stage.'], products: ['tinder', 'peg', 'mallet'] },
      { id: 'startup', icon: 'trees', name: ['Pfadfinder', 'Scouts'], text: ['Feuer machen ohne Streichholz.', 'Making fire without matches.'], products: ['drill', 'tinder'] },
      { id: 'expedition', icon: 'walk', name: ['Expeditionspartnerschaft', 'Expedition partnership'], text: ['Doppelte Bestellmenge für die Bergtour. Die Lieferung bringt 15 Ruf extra.', 'Double quantities for a mountain trip. Deliver for 15 extra fame.'],
        products: ['drill', 'peg', 'mallet'], needs: { stage: 2 }, amountFactor: 2, fame: 15 },
    ],
    regulars: [
      { id: 'hikers', icon: 'umbrella', name: ['Fernwanderer', 'Thru-hikers'], text: ['Weniger Holz spart Gewicht.', 'Less wood saves weight.'], products: ['tinder', 'torch'], wish: { param: 'wood', dir: -1 }, stage: 0 },
      { id: 'table', icon: 'cards', name: ['Hüttenverein', 'Cabin club'], text: ['Bevorzugt mehr Holz.', 'Prefers more wood.'], products: ['torch', 'peg', 'mallet'], wish: { param: 'wood', dir: 1 }, stage: 1 },
      { id: 'craftbar', icon: 'leaf', name: ['Knotenschule', 'Knot school'], text: ['Braucht extra Schnur.', 'Needs extra cord.'], products: ['tinder', 'drill', 'peg'], wish: { param: 'cord', dir: 1 }, stage: 1 },
      { id: 'restaurant', icon: 'tools-kitchen-2', name: ['Wildnisküche', 'Camp kitchen'], text: ['Bevorzugt weniger Wachs.', 'Prefers less wax.'], products: ['torch', 'peg', 'mallet'], wish: { param: 'wax', dir: -1 }, stage: 2 },
      { id: 'club', icon: 'trees', name: ['Outdoor-Verein', 'Outdoor club'], text: ['Für Regentouren bitte mehr Wachs.', 'Extra wax for rainy hikes, please.'], products: ['tinder', 'torch', 'drill'], wish: { param: 'wax', dir: 1 }, stage: 1 },
    ],
    duels: { money: 1000, rep: 8, wins: 3, hours: 12 },

    ranks: [
      { rep: 0, name: ['Neuling', 'Newcomer'] },
      { rep: 5, name: ['Waldläufer:in', 'Ranger'] },
      { rep: 25, name: ['Fährtenleser:in', 'Tracker'] },
      { rep: 100, name: ['Geheimtipp', 'Insider tip'] },
      { rep: 300, name: ['Lokalgröße', 'Local hero'] },
      { rep: 700, name: ['Wildnisprofi', 'Wilderness expert'] },
      { rep: 1500, name: ['Outdoor-Legende', 'Outdoor legend'] },
    ],
    goals: [
      { stat: 'tours', n: 1, money: 200, text: ['Sammle Rinde.', 'Gather bark.'] },
      { stat: 'batches', n: 1, money: 300, text: ['Stelle deine erste Serie fertig.', 'Complete your first batch.'] },
      { stat: 'sold', n: 20, money: 500, text: ['Verkaufe 20 Stück.', 'Sell 20 items.'] },
      { stat: 'skills', n: 1, money: 500, text: ['Schließe eine Weiterbildung ab.', 'Finish a training course.'] },
      { stat: 'quality', n: 80, money: 1000, text: ['Erreiche 80 Punkte Qualität.', 'Reach quality 80.'] },
      { stat: 'contests', n: 1, money: 1000, text: ['Nimm an einem Wettbewerb teil.', 'Enter a contest.'] },
      { stat: 'stage', n: 1, money: 2500, text: ['Baue einen Zeltplatz.', 'Build a campsite.'] },
      { stat: 'extras', n: 2, money: 4000, text: ['Schaffe zwei Extras an.', 'Get two extras.'] },
      { stat: 'wins', n: 1, money: 5000, text: ['Gewinne einen Wettbewerb.', 'Win a contest.'] },
      { stat: 'sold', n: 1000, money: 10000, text: ['Verkaufe 1000 Stück.', 'Sell 1000 items.'] },
      { stat: 'stage', n: 2, money: 20000, text: ['Baue eine Waldhütte.', 'Build a woodland cabin.'] },
      { stat: 'quality', n: 95, money: 30000, text: ['Erreiche 95 Punkte Qualität.', 'Reach quality 95.'] },
      { stat: 'stage', n: 3, money: 100000, text: ['Eröffne dein Survival-Camp.', 'Open your survival camp.'] },
      { stat: 'hired:lead', n: 1, money: 100000, text: ['Stelle eine Werkstattleitung ein.', 'Hire a workshop lead.'] },
      { stat: 'staff', n: 6, money: 200000, text: ['Beschäftige sechs Leute.', 'Employ six people.'] },
      { stat: 'jobs', n: 3, money: 100000, text: ['Liefere drei Aufträge aus.', 'Deliver three orders.'] },
      { stat: 'duels', n: 1, money: 100000, text: ['Gewinne ein Duell.', 'Win a duel.'] },
      { stat: 'loyal', n: 3, money: 200000, text: ['Bring eine Stammkundschaft auf Treuestufe 3.', 'Bring a group of regulars to loyalty level 3.'] },
      { stat: 'owned', n: 1, money: 300000, text: ['Übernimm ein Camp.', 'Take over a camp.'] },
      { stat: 'owned', n: 4, money: 1500000, text: ['Übernimm alle vier Camps.', 'Take over all four camps.'] },
      { stat: 'stage', n: 4, money: 500000, text: ['Eröffne die Wildnisschule.', 'Open the wilderness school.'] },
    ],

    // Icons of the areas and of a finished product
    icons: { gather: { icon: 'trees' }, make: { icon: 'hammer' }, market: { icon: 'building-store' }, team: { icon: 'users' }, grow: { icon: 'hammer' }, contest: { icon: 'trophy' } },
    agent: { product: 'gear type', batch: 'batch of gear', unit: 'item', tour: 'trip to gather bark and supplies' },
    text: { de: {}, en: {} },
  };

  function label(key, de, en) {
    theme.text.de['ty.' + key] = de;
    theme.text.en['ty.' + key] = en;
  }
  for (const p of theme.params) {
    label('wishHigh.' + p.id, 'Die Jury wünscht mehr ' + p.name[0] + '.', 'The judges want more ' + p.name[1].toLowerCase() + '.');
    label('wishLow.' + p.id, 'Die Jury wünscht weniger ' + p.name[0] + '.', 'The judges want less ' + p.name[1].toLowerCase() + '.');
  }
  label('service', '{name} · Insgesamt {n} · Noch {left} Stück bis zur nächsten Buchung', '{name} · Total {n} · {left} items until the next booking');
  label('make', 'Werkbank', 'Workbench');
  label('recipeH', 'Bauplan', 'Design');
  label('start', 'Herstellen', 'Craft');
  label('kinds', 'Ausrüstung wählen', 'Choose gear');
  label('levelLock', 'Ab Bushcraft-Stufe {n}', 'Requires bushcraft level {n}');
  label('taster', 'Praxistest', 'Field test');
  label('gatherIntro', 'Zum Verpacken brauchst du pro Stück eine Rinde. Überschüsse kannst du verkaufen.', 'Gather one bark wrapper per item. Sell any surplus.');
  label('needPack', 'Dir fehlen {n} Stück Rinde.', 'You need {n} more bark wrappers.');
  label('log.start', 'Dein Biwak steht. Sammle am Waldrand Rinde und fertige parallel Zunderpäckchen.', 'Your bivouac is ready. Gather bark at the forest edge while crafting tinder bundles.');

  theme.scene = ({ stage, working, lots }) => {
    const pine = (x, y, scale) => `<path transform="translate(${x} ${y}) scale(${scale})" d="M-2 0v-10h-16l10-17h-6l10-17h-5l9-23 10 23H5l10 17H9l10 17H2V0Z"/>`;
    const tent = '<path fill="#d47a39" d="M0 0l26-38h38L91 0Z"/><path fill="#ffc76c" d="M0 0l26-38L52 0Z"/><path fill="#493631" d="M14 0l12-30L39 0Z"/>';
    const cabin = '<path fill="#965333" d="M5 0v-33l26-20 27 20V0Z"/><path fill="#683d30" d="M58 0v-33h33V0Z"/><path fill="#233e3d" d="M-4-29l35-29h37l31 29H56L31-49 5-29Z"/><path fill="#392f2a" d="M21 0v-25h17V0Z"/><path fill="#ffce71" d="M68-23h13v13H68Z"/>';
    return `<rect width="320" height="130" fill="#ffdb9a"/>
      <circle cx="206" cy="33" r="21" fill="#fff5c9"/>
      <path fill="#958b82" d="M0 63L69 9l42 34 37-27 82 48 52-45 38 25v38H0Z"/>
      <path fill="#fff1d2" d="M43 29L69 9l28 23-22-9-5 5-7-7ZM128 31l20-15 28 17-28-8Z"/>
      <path fill="#52766b" d="M0 27Q120 44 175 72Q242 37 320 30v52H0Z"/>
      <path fill="#89b7aa" d="M0 73h320v57H0Z"/><path stroke="#ffdfa1" d="M184 78h34m-16 5h25m-41 5h29"/>
      <path fill="#848145" d="M0 69Q182 109 320 87v43H0Z"/>
      <g fill="#285447">${pine(55,91,1.1)}${pine(260,90,.9)}${pine(286,96,1.3)}</g>
      <g fill="#153d35">${pine(12,115,1.65)}${pine(37,105,.9)}${pine(311,123,1.8)}</g>
      <g transform="translate(63 96)">${stage >= 2 ? cabin : tent}</g>
      ${stage % 2 ? '<g transform="translate(220 97) scale(.7)">'+tent+'</g>' : ''}
      ${stage === 4 ? `<g transform="translate(217 101) scale(.8)">${tent}</g>
        <path stroke="#543e2a" stroke-width="3" d="M190 99V69m20 0v30"/>
        <rect x="184" y="67" width="32" height="22" rx="2" fill="#204839" stroke="#e0b471" stroke-width="3"/>
        <path stroke="#fff1d2" fill="none" d="M188 83l8-10 5 7 4-5 7 8Z"/>` : ''}
      <ellipse cx="176" cy="114" rx="33" ry="6" fill="#584632"/>
      <path fill="#ff7825" d="M164 114q-8-10 4-21l2 8 8-24q12 19 10 37Z"/><path fill="#ffe684" d="M169 114l9-17 6 17Z"/>
      ${Array.from({ length: stage+1 }, (_, i) => `<g transform="translate(${39+23*i} 111)"><rect width="21" height="13" fill="#704630"/><ellipse cx="10" rx="11" ry="4" fill="#e7ac60"/>${i < working ? '<path stroke="#353636" stroke-width="4" d="M8 0l10-15m-7 0 11 6"/>' : ''}</g>`).join('')}
      ${lots ? '<path fill="#a1522b" stroke="#f4ba73" stroke-width="2" d="M230 105h31v18h-31zm0 0 31 18m0-18-31 18"/>' : ''}`;
  };

  root.BushcraftTheme = theme;
})(typeof window !== 'undefined' ? window : self);
