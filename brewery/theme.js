/* Theme "Hobbybrauerei" for the build-up game in assets/shared/tycoon.js (rules) and tycoon-ui.js (screens):
   everything about beer – materials, recipe, styles, training, stages, rivals, words and the picture. The fields are
   described in tycoon.js; how to make another game from this file: README.md. Texts are pairs [German, English]. */
(function (root) {
  'use strict';

  const theme = {
    start: { money: 800, materials: { malt: 2200, hops: 45, yeast: 12, bottle: 8 } },
    materials: [
      { id: 'bottle', icon: 'bottle', name: ['Leerflaschen', 'Empty bottles'], lot: 10, price: 150, sell: true },
      { id: 'malt', icon: 'wheat', name: ['Malz', 'Malt'], unit: ['kg', 'kg'], div: 1000, digits: 1, lot: 1000, price: 160 },
      { id: 'hops', icon: 'leaf', name: ['Hopfen', 'Hops'], unit: ['g', 'g'], lot: 25, price: 110 },
      { id: 'yeast', icon: 'flask', name: ['Hefe', 'Yeast'], unit: ['g', 'g'], lot: 10, price: 90 },
    ],
    pack: 'bottle',
    stream: { material: 'bottle', perHour: 1 },

    tours: [
      { id: 'park', icon: 'trees', name: ['Runde durch den Park', 'Round through the park'], minutes: 5, finds: { bottle: [9, 14] } },
      { id: 'street', icon: 'walk', name: ['Nachbarn abklappern', 'Ask the neighbours'], minutes: 30, finds: { bottle: [32, 44] } },
      { id: 'match', icon: 'ball-football', name: ['Beim Fußballspiel', 'At the football match'], minutes: 120, finds: { bottle: [85, 115] } },
      { id: 'festival', icon: 'music', name: ['Beim Open-Air-Festival', 'At the open-air festival'], minutes: 480, finds: { bottle: [220, 300] } },
    ],

    // per half-litre bottle: g/l × 0.5
    params: [
      { id: 'malt', name: ['Malz', 'Malt'], unit: ['g/l', 'g/l'], min: 140, max: 320, step: 5, start: 220, material: 'malt', per: 0.5,
        low: ['dünn und wässrig', 'thin and watery'], high: ['schwer und klebrig', 'heavy and sticky'] },
      { id: 'hops', name: ['Hopfen', 'Hops'], unit: ['g/l', 'g/l'], min: 0.5, max: 8, step: 0.5, start: 4, material: 'hops', per: 0.5,
        low: ['es fehlt an Hopfen', 'it lacks hops'], high: ['zu bitter', 'too bitter'] },
      { id: 'yeast', name: ['Hefe', 'Yeast'], unit: ['g/l', 'g/l'], min: 0.2, max: 2, step: 0.1, start: 1, material: 'yeast', per: 0.5,
        low: ['träge vergoren, kaum Schaum', 'sluggish, hardly any foam'], high: ['schmeckt hefig', 'tastes of yeast'] },
      { id: 'temp', name: ['Gärtemperatur', 'Fermentation temperature'], unit: ['°C', '°C'], min: 6, max: 26, step: 1, start: 16,
        low: ['zu kalt vergoren, unfertig', 'fermented too cold, unfinished'], high: ['zu warm vergoren, schmeckt nach Klebstoff', 'fermented too warm, tastes of glue'] },
    ],
    products: [
      { id: 'wheat', icon: 'beer', name: ['Weizen', 'Wheat beer'], text: ['Fruchtig und trüb, wenig Hopfen, mag es warm.', 'Fruity and cloudy, few hops, likes it warm.'],
        minutes: 10, price: 120, level: 0, ideal: { malt: [200, 14, 22], hops: [1.5, 0.7, 22], yeast: [1.2, 0.2, 20], temp: [21, 2, 26] } },
      { id: 'lager', icon: 'beer', name: ['Helles', 'Pale lager'], text: ['Mild und malzig, vergoren wird kühl.', 'Mild and malty, fermented cool.'],
        minutes: 40, price: 165, level: 1, ideal: { malt: [190, 11, 24], hops: [2, 0.7, 20], yeast: [1.5, 0.2, 18], temp: [11, 1.6, 28] } },
      { id: 'paleale', icon: 'beer', name: ['Pale Ale', 'Pale ale'], text: ['Der Hopfen spielt die Hauptrolle.', 'Hops play the leading part.'],
        minutes: 90, price: 210, level: 2, ideal: { malt: [225, 11, 20], hops: [6, 0.8, 30], yeast: [0.9, 0.15, 16], temp: [19, 1.4, 24] } },
      { id: 'pils', icon: 'beer', name: ['Pils', 'Pilsner'], text: ['Schlank und herb – kleine Fehler schmeckt man sofort.', 'Lean and bitter – you taste every little mistake.'],
        minutes: 180, price: 260, level: 3, ideal: { malt: [185, 8, 22], hops: [4.5, 0.6, 24], yeast: [1.6, 0.15, 16], temp: [9, 1, 28] } },
      { id: 'bock', icon: 'beer', name: ['Doppelbock', 'Doppelbock'], text: ['Kräftig, dunkel, viel Malz und viel Geduld.', 'Strong, dark, lots of malt and lots of patience.'],
        minutes: 360, price: 340, level: 4, ideal: { malt: [295, 9, 30], hops: [3, 0.6, 18], yeast: [1.8, 0.15, 16], temp: [8, 1, 26] } },
    ],

    craft: 'craft',
    skills: [
      { id: 'craft', icon: 'book', name: ['Braukunde', 'Brewing lore'], text: ['Jede Stufe bringt dir ein neues Bier bei.', 'Every level teaches you a new beer.'], max: 4, cost: 2000, minutes: 15, effects: { quality: 0.5 } },
      { id: 'clean', icon: 'wash', name: ['Hygiene', 'Hygiene'], text: ['Weniger Pech beim Brauen, bessere Qualität.', 'Less bad luck when brewing, better quality.'], max: 4, cost: 1500, minutes: 10, effects: { calm: 0.2, quality: 0.5 } },
      { id: 'trade', icon: 'coins', name: ['Handeln', 'Bargaining'], text: ['Teurer verkaufen, billiger einkaufen.', 'Sell for more, buy for less.'], max: 5, cost: 1500, minutes: 10, effects: { sell: 0.05, buy: 0.04 } },
      { id: 'collect', icon: 'recycle', name: ['Leergut-Blick', 'Eye for empties'], text: ['Du findest auf jeder Runde mehr Flaschen.', 'You find more bottles on every round.'], max: 5, cost: 1000, minutes: 10, effects: { gather: 0.25 } },
    ],
    staff: [
      { id: 'helper', icon: 'recycle', name: ['Aushilfe', 'Helper'], text: ['Sammelt laufend Leergut, damit du nicht mehr los musst.', 'Keeps collecting empties, so you need not go out any more.'], cost: 4000, minutes: 10, wage: 3, max: 2, needs: { stage: 1 }, effects: { auto: 0.5 } },
      { id: 'cellar', icon: 'bottle', name: ['Kellermeister:in', 'Cellar master'], text: ['Füllt jeden fertigen Sud von allein ab.', 'Bottles every finished batch without being asked.'], cost: 8000, minutes: 20, wage: 5, max: 1, needs: { stage: 1 }, does: ['collect'], effects: {} },
      { id: 'buyer', icon: 'shopping-cart', name: ['Einkäufer:in', 'Purchaser'], text: ['Kauft nach, was für den nächsten Sud fehlt.', 'Buys what the next batch lacks.'], cost: 12000, minutes: 20, wage: 4, max: 1, needs: { stage: 1 }, does: ['buy'], effects: { buy: 0.05 } },
      { id: 'trainee', icon: 'school', name: ['Azubi', 'Apprentice'], text: ['Packt mit an. Beantrage zuerst die Förderung, dann kostet die Ausbildung nur ein Viertel.', 'Lends a hand. Apply for the funding first, then the training costs only a quarter.'], cost: 60000, minutes: 30, wage: 6, max: 1, needs: { stage: 1, skills: { craft: 1 } }, grant: { minutes: 45, share: 0.25 }, grows: { into: 'brewer', batches: 15 }, effects: { speed: 0.03 } },
      { id: 'brewer', icon: 'chef-hat', name: ['Braumeister:in', 'Master brewer'], text: ['Setzt freie Kessel neu an, nach deinem besten Rezept.', 'Refills free kettles from your best recipe.'], cost: 90000, minutes: 60, wage: 10, max: 1, needs: { stage: 2 }, does: ['start'], effects: { quality: 1 } },
      { id: 'qa', icon: 'clipboard-check', name: ['Qualitätssicherung', 'Quality control'], text: ['Weniger Pannen, 1 Punkt mehr Qualität.', 'Fewer mishaps, 1 more point of quality.'], cost: 40000, minutes: 40, wage: 5, max: 1, needs: { stage: 2 }, effects: { calm: 0.15, quality: 1 } },
      { id: 'seller', icon: 'building-store', name: ['Verkäufer:in', 'Salesperson'], text: ['Verkauft, bis der Preis nachgibt. Holt 10 % weniger heraus als du und hebt Flaschen für Wettbewerbe auf.', 'Sells until the price gives way. Gets 10% less than you and keeps bottles for contests.'], cost: 60000, minutes: 40, wage: 6, max: 1, needs: { stage: 2 }, does: ['sell'], effects: {} },
      { id: 'optimizer', icon: 'clipboard-check', name: ['Brautechnolog:in', 'Brewing technologist'], text: ['Verbessert nach je drei Suden derselben Sorte einen Regler für künftige automatische Sude.', 'Adjusts one setting for future automatic batches every three batches of the same beer.'], cost: 120000, minutes: 60, wage: 8, max: 1, needs: { stage: 2 }, does: ['optimize'], effects: {} },
    ],
    extras: [
      { id: 'cart', icon: 'garden-cart', name: ['Bollerwagen', 'Handcart'], text: ['30 % mehr Leergut pro Runde.', '30% more empties per round.'], cost: 2500, stage: 0, effects: { gather: 0.3 } },
      { id: 'cat', icon: 'cat', name: ['Brauereikatze', 'Brewery cat'], text: ['Hält die Mäuse vom Malz fern.', 'Keeps the mice away from the malt.'], cost: 4000, stage: 1, effects: { protect: 1 } },
      { id: 'labels', icon: 'tag', name: ['Eigene Etiketten', 'Own labels'], text: ['10 % mehr Geld für jede Flasche.', '10% more money for every bottle.'], cost: 9000, stage: 1, effects: { sell: 0.1 } },
      { id: 'cooling', icon: 'snowflake', name: ['Kühlanlage', 'Cooling system'], text: ['Jeder Sud ist 15 % schneller fertig.', 'Every batch is ready 15% sooner.'], cost: 40000, stage: 2, effects: { speed: 0.15 } },
      { id: 'copper', icon: 'sparkles', name: ['Kupferkessel', 'Copper kettle'], text: ['Alle Biere werden 3 Punkte besser.', 'All beers get 3 points better.'], cost: 120000, stage: 2, effects: { quality: 3 } },
    ],
    stages: [
      { id: 'kitchen', icon: 'home', name: ['Küche', 'Kitchen'], text: ['Ein Einkochtopf auf dem Herd.', 'A preserving pot on the stove.'], slots: 1, size: 20, market: 40, prize: 1, cost: 0, rep: 0 },
      { id: 'garage', icon: 'car-garage', name: ['Garage', 'Garage'], text: ['Zwei Kessel, das Auto parkt draußen.', 'Two kettles, the car parks outside.'], slots: 2, size: 40, market: 100, prize: 4, cost: 9000, rep: 10 },
      { id: 'barn', icon: 'building-cottage', name: ['Scheune', 'Barn'], text: ['Drei große Bottiche und ein Hofverkauf.', 'Three big vats and a farm shop.'], slots: 3, size: 100, market: 300, prize: 15, cost: 100000, rep: 80 },
      { id: 'brewhouse', icon: 'building-factory-2', name: ['Brauhaus', 'Brewhouse'], text: ['Vier Tanks, Schornstein und Biergarten.', 'Four tanks, a chimney and a beer garden.'], slots: 4, size: 250, market: 800, prize: 60, cost: 700000, rep: 400 },
    ],

    rivals: [
      { id: 'uwe', name: ['Uwes Kellerbräu', 'Uwe’s Cellar Brew'], text: ['Braut nach Gefühl. Meist ist es das falsche.', 'Brews by feel. Usually the wrong one.'], rep: 20, skill: 52,
        takeover: { cost: 60000, text: ['Uwes Keller gehört dazu: 1 Kessel mehr.', 'Uwe’s cellar joins you: 1 more kettle.'], effects: { rooms: 1 } } },
      { id: 'hip', name: ['Bart & Hopfen', 'Beard & Hops'], text: ['Alles mit Mango, Preise wie beim Juwelier.', 'Mango in everything, priced like jewellery.'], rep: 90, skill: 64,
        takeover: { cost: 250000, text: ['Die Etiketten bleiben: 5 % mehr Geld für jede Flasche.', 'You keep the labels: 5% more money for every bottle.'], effects: { sell: 0.05 } } },
      { id: 'nuns', name: ['Klosterbräu St. Hopfgunde', 'St Hopfgunde Abbey'], text: ['Schwester Agathe schmeckt jeden Fehler.', 'Sister Agathe tastes every mistake.'], rep: 350, skill: 76,
        takeover: { cost: 800000, text: ['Schwester Agathe kostet mit: 2 Punkte mehr Qualität.', 'Sister Agathe tastes along: 2 more points of quality.'], effects: { quality: 2 } } },
      { id: 'big', name: ['Goldkrone AG', 'Goldkrone plc'], text: ['Zwölf Anwälte, ein Braumeister.', 'Twelve lawyers, one brewmaster.'], rep: 1000, skill: 82,
        takeover: { cost: 3000000, text: ['Lastwagen und Regalplätze: 30 % mehr Nachfrage.', 'Lorries and shelf space: 30% more demand.'], effects: { reach: 0.3 } } },
    ],
    contest: { units: 6, money: [2000, 1000, 500], rep: [15, 8, 4] },

    // One a day; the numbers are factors on that day
    events: [
      { id: 'heat', icon: 'sun', name: ['Hitzewelle', 'Heatwave'], text: ['Alle wollen etwas Leichtes und Kaltes.', 'Everybody wants something light and cold.'], demand: { wheat: 1.4, lager: 1.3, bock: 0.7 } },
      { id: 'football', icon: 'ball-football', name: ['Großer Fußballabend', 'Big football night'], text: ['Die ganze Stadt schaut zu, danach stehen überall Flaschen.', 'The whole town is watching and leaves bottles everywhere.'], demand: { lager: 1.3, pils: 1.4 }, gather: 1.4 },
      { id: 'rain', icon: 'cloud-rain', name: ['Dauerregen', 'Endless rain'], text: ['Zeit für etwas Kräftiges am Ofen.', 'Time for something strong by the stove.'], demand: { wheat: 0.8, bock: 1.4 }, gather: 0.8 },
      { id: 'harvest', icon: 'wheat', name: ['Gute Gerstenernte', 'Good barley harvest'], text: ['Der Mälzer weiß nicht, wohin damit.', 'The maltster is running out of space.'], price: { malt: 0.6 } },
      { id: 'hops', icon: 'leaf', name: ['Hopfen ist knapp', 'Hops are scarce'], text: ['Herbes Bier wird teurer – beim Einkauf wie am Tresen.', 'Bitter beer gets dearer, to brew and to drink.'], demand: { paleale: 1.3, pils: 1.2 }, price: { hops: 1.6 } },
      { id: 'fair', icon: 'confetti', name: ['Stadtfest', 'Town fair'], text: ['Alle Straßen voll, alle Kehlen trocken.', 'Crowded streets, dry throats.'], demand: { wheat: 1.25, lager: 1.25, paleale: 1.25, pils: 1.25, bock: 1.25 }, gather: 1.5 },
      { id: 'report', icon: 'device-tv', name: ['Fernsehbericht über Craft-Bier', 'Craft beer on television'], text: ['Plötzlich reden alle über Hopfenaromen.', 'Suddenly everybody talks about hop aromas.'], demand: { paleale: 1.5, lager: 0.9 } },
      { id: 'bottles', icon: 'bottle', name: ['Flaschenmangel', 'Bottle shortage'], text: ['Die Großen kaufen das Leergut weg. Übrige Flaschen bringen gutes Geld.', 'The big ones buy up all the empties. Spare bottles fetch good money.'], price: { bottle: 1.5 } },
    ],
    jobs: [
      { id: 'fire', icon: 'firetruck', name: ['Freiwillige Feuerwehr', 'Volunteer fire brigade'], text: ['Nach der Übung muss auch der innere Brand gelöscht werden.', 'After the drill there is one more fire to put out.'] },
      { id: 'wedding', icon: 'heart', name: ['Hochzeit im Gemeindehaus', 'Wedding at the parish hall'], text: ['Der Wein ist nur für die Schwiegermutter.', 'The wine is only for the mother-in-law.'] },
      { id: 'garden', icon: 'plant-2', name: ['Kleingartenverein', 'Allotment club'], text: ['Die Hecken sind auf den Zentimeter gleich, der Durst auch.', 'The hedges are all the same height, and so is the thirst.'], products: ['wheat', 'lager'] },
      { id: 'bowling', icon: 'bowling', name: ['Kegelclub „Alle Neune“', 'Bowling club “All Nine”'], text: ['Ohne Bier trifft hier niemand etwas. Mit auch nicht.', 'Nobody hits a thing here without beer. Nor with it.'], products: ['lager', 'pils'] },
      { id: 'choir', icon: 'music', name: ['Männerchor', 'Men’s choir'], text: ['Die Stimmen müssen geölt werden.', 'Voices need oiling.'], products: ['wheat', 'pils', 'bock'] },
      { id: 'startup', icon: 'rocket', name: ['Start-up im Hinterhof', 'Start-up in the backyard'], text: ['Es gibt keinen Umsatz, aber einen Kühlschrank.', 'No revenue, but a fridge.'], products: ['paleale', 'wheat'] },
    ],
    regulars: [
      { id: 'beergarden', icon: 'umbrella', name: ['Biergarten am Fluss', 'Riverside beer garden'], text: ['Mag es schlank, mit etwas weniger Malz.', 'Likes it lean, with a little less malt.'], products: ['wheat', 'lager'], wish: { param: 'malt', dir: -1 }, stage: 0 },
      { id: 'table', icon: 'cards', name: ['Stammtisch im Ochsen', 'Regulars’ table at the Ox'], text: ['Mag es kräftig, mit mehr Malz.', 'Likes it hearty, with more malt.'], products: ['lager', 'pils', 'bock'], wish: { param: 'malt', dir: 1 }, stage: 1 },
      { id: 'craftbar', icon: 'beer', name: ['Craft-Bar „Dolde“', 'Craft bar “The Cone”'], text: ['Mehr Hopfen. Noch mehr Hopfen.', 'More hops. Even more hops.'], products: ['wheat', 'paleale', 'pils'], wish: { param: 'hops', dir: 1 }, stage: 1 },
      { id: 'restaurant', icon: 'tools-kitchen-2', name: ['Restaurant „Zur Linde“', 'Linden Tree restaurant'], text: ['Das Bier soll klar im Glas stehen: weniger Hefe.', 'The beer must be clear in the glass: less yeast.'], products: ['lager', 'pils', 'bock'], wish: { param: 'yeast', dir: -1 }, stage: 2 },
    ],
    duels: { money: 1000, rep: 8, wins: 3, hours: 12 },

    ranks: [
      { rep: 0, name: ['Topfgucker', 'Pot watcher'] },
      { rep: 5, name: ['Küchenbrauer:in', 'Kitchen brewer'] },
      { rep: 25, name: ['Hobbybrauer:in', 'Home brewer'] },
      { rep: 100, name: ['Geheimtipp', 'Insider tip'] },
      { rep: 300, name: ['Lokalgröße', 'Local hero'] },
      { rep: 700, name: ['Braumeister:in', 'Master brewer'] },
      { rep: 1500, name: ['Bierlegende', 'Beer legend'] },
    ],
    goals: [
      { stat: 'tours', n: 1, money: 200, text: ['Sammle auf einer Runde leere Flaschen.', 'Collect empty bottles on a round.'] },
      { stat: 'batches', n: 1, money: 300, text: ['Braue dein erstes Bier und fülle es ab.', 'Brew your first beer and bottle it.'] },
      { stat: 'sold', n: 20, money: 500, text: ['Verkaufe 20 Flaschen Bier.', 'Sell 20 bottles of beer.'] },
      { stat: 'skills', n: 1, money: 500, text: ['Schließe eine Weiterbildung ab.', 'Finish a training course.'] },
      { stat: 'quality', n: 80, money: 1000, text: ['Braue ein Bier mit mindestens 80 Punkten.', 'Brew a beer with at least 80 points.'] },
      { stat: 'contests', n: 1, money: 1000, text: ['Nimm an einem Wettbewerb teil.', 'Enter a contest.'] },
      { stat: 'stage', n: 1, money: 2500, text: ['Zieh aus der Küche in die Garage.', 'Move from the kitchen to the garage.'] },
      { stat: 'extras', n: 2, money: 4000, text: ['Schaffe zwei Extras an.', 'Get two extras.'] },
      { stat: 'wins', n: 1, money: 5000, text: ['Gewinne einen Wettbewerb.', 'Win a contest.'] },
      { stat: 'sold', n: 1000, money: 10000, text: ['Verkaufe insgesamt 1000 Flaschen.', 'Sell 1000 bottles in total.'] },
      { stat: 'stage', n: 2, money: 20000, text: ['Baue die Scheune zur Brauerei um.', 'Turn the barn into a brewery.'] },
      { stat: 'quality', n: 95, money: 30000, text: ['Braue ein Bier mit mindestens 95 Punkten.', 'Brew a beer with at least 95 points.'] },
      { stat: 'stage', n: 3, money: 100000, text: ['Eröffne dein eigenes Brauhaus.', 'Open your own brewhouse.'] },
      { stat: 'hired:brewer', n: 1, money: 100000, text: ['Hol dir eine Braumeister:in ins Team.', 'Get a master brewer for your team.'] },
      { stat: 'staff', n: 6, money: 200000, text: ['Beschäftige sechs Leute.', 'Employ six people.'] },
      { stat: 'jobs', n: 3, money: 100000, text: ['Liefere drei Aufträge aus.', 'Deliver three orders.'] },
      { stat: 'duels', n: 1, money: 100000, text: ['Gewinne ein Duell gegen eine andere Brauerei.', 'Win a duel against another brewery.'] },
      { stat: 'loyal', n: 3, money: 200000, text: ['Bring eine Stammkundschaft auf Treuestufe 3.', 'Bring a group of regulars to loyalty level 3.'] },
      { stat: 'owned', n: 1, money: 300000, text: ['Übernimm eine andere Brauerei.', 'Take over another brewery.'] },
      { stat: 'owned', n: 4, money: 1500000, text: ['Übernimm alle vier Brauereien.', 'Take over all four breweries.'] },
    ],

    // Icons of the areas and of a finished product
    icons: { gather: { icon: 'recycle' }, make: { icon: 'cooker' }, market: { icon: 'building-store' }, team: { icon: 'users' }, grow: { icon: 'hammer' }, contest: { icon: 'trophy' } },
    // Words of the screens (keys in tycoon-ui.js); {n}, {name} … are filled in there
    text: {
      de: {
        'ty.gather': 'Leergut', 'ty.make': 'Brauen', 'ty.market': 'Markt', 'ty.grow': 'Ausbau', 'ty.contest': 'Wettbewerb',
        'ty.gatherH': 'Leergut sammeln', 'ty.gatherIntro': 'Leere Flaschen brauchst du zum Abfüllen. Was übrig ist, kaufen sie dir am Markt ab.',
        'ty.makeH': 'Sudkessel', 'ty.recipeH': 'Neuer Sud', 'ty.start': 'Sud ansetzen', 'ty.collect': 'Abfüllen', 'ty.collectEarly': 'Jetzt schon abfüllen',
        'ty.running': 'gärt noch {time}', 'ty.ready': 'fertig vergoren', 'ty.empty': 'Kessel frei', 'ty.full': 'Alle Kessel sind belegt.',
        'ty.earlyWarn': 'Zu früh: etwa {n} Flaschen platzen, und es schmeckt unfertig.', 'ty.restHint': 'Darf ruhig stehen bleiben – Reife macht das Bier etwas besser.',
        'ty.notYet': 'Abfüllen geht frühestens in {time}.', 'ty.units': '{n} Flaschen', 'ty.needPack': 'Es fehlen {n} leere Flaschen.',
        'ty.stockH': 'Bierlager', 'ty.stockEmpty': 'Noch kein Bier im Lager. Setz einen Sud an!', 'ty.levelLock': 'Ab Braukunde Stufe {n}',
        'ty.idle': 'Gerade läuft nichts. Sammle Leergut oder setz einen Sud an.', 'ty.never': 'Noch nie gebraut – probier es aus. Danach verrät dir die Verkostung, was nicht passt.',
        'ty.taster': 'Verkostung', 'ty.tasterFine': 'Rund und stimmig – daran gibt es nichts zu meckern.', 'ty.materialsH': 'Zutaten & Flaschen',
        'ty.slots': 'Kessel: {n}, je {size} Flaschen', 'ty.contestIntro': 'Jeden Tag ein Wettbewerb. Die nächsten Tage kennst du schon – braue passend zum Wunsch der Jury.',
        'ty.wishHigh.malt': 'Die Jury mag es kräftiger, mit mehr Malz.', 'ty.wishLow.malt': 'Die Jury mag es schlanker, mit weniger Malz.',
        'ty.wishHigh.hops': 'Die Jury mag es herber, mit mehr Hopfen.', 'ty.wishLow.hops': 'Die Jury mag es milder, mit weniger Hopfen.',
        'ty.wishHigh.yeast': 'Die Jury mag es hefiger, mit mehr Hefe.', 'ty.wishLow.yeast': 'Die Jury mag es klarer, mit weniger Hefe.',
        'ty.wishHigh.temp': 'Die Jury mag es fruchtiger, also wärmer vergoren.', 'ty.wishLow.temp': 'Die Jury mag es sauberer, also kühler vergoren.',
        'ty.teamIntro': 'Löhne gehen von jeder verkauften Flasche ab, zurzeit {money}. Ohne Verkauf kostet dein Team nichts.', 'ty.wage': 'Lohn {money} je Flasche',
        'ty.autoH': 'Leergut von allein: {n} %', 'ty.autoText': 'Etwa {n} je Stunde bringt deine Aushilfe, bis {max} da sind.', 'ty.planNext': 'Nächster Sud', 'ty.planNone': 'Brau zuerst selbst etwas. Dein Team arbeitet nach deinem besten Rezept.',
        'ty.stockFull': 'Das Bierlager ist voll, deshalb setzt dein Team gerade nichts Neues an. Verkauf etwas oder braue verschiedene Sorten.', 'ty.did.started': 'Sude angesetzt: {n}', 'ty.did.made': '{units} abgefüllt',
        'ty.enter': '{n} Flaschen einreichen', 'ty.noEntry': 'Du brauchst {n} Flaschen {name} aus einem Sud.',
        'ty.log.start': 'Oma hat dir ihren Einkochtopf vermacht. Dazu Zutaten für einen ersten Sud – mach was draus!',
        'ty.log.lost': 'Zu früh abgefüllt: {n} Flaschen sind geplatzt.', 'ty.log.pests': 'Mäuse waren am Malz: {n} Flaschen weniger. Eine Katze würde helfen.',
        'ty.log.collected': '{n} Flaschen {product} abgefüllt, Qualität {q}.', 'ty.log.sold': '{n} Flaschen {product} für {money} verkauft.',
        'ty.log.won': 'Dein Brauhaus ist die Nummer 1 der Stadt! Du kannst einfach weiterbrauen.',
        'ty.resetQ': 'Brauerei aufgeben und wieder mit Omas Einkochtopf anfangen? Geld, Bier und Ausbau gehen verloren.',
        'ty.sceneBusy': 'Kessel in Betrieb: {n}',
        'ty.gatherFactor': 'Leergut auf Runden {f} %', 'ty.regularsIntro': 'Jede Gruppe nimmt einmal am Tag Bier ab und hat ihren eigenen Geschmack. Je besser es ihr schmeckt, desto treuer wird sie: Sie nimmt mehr und zahlt mehr. Treue geht nie verloren.',
        'ty.duelTaste': '{name} fordert dich heraus: Wer braut die Sorte {product} besser? Du reichst {n} Flaschen ein.', 'ty.duelEnter': '{n} Flaschen einreichen', 'ty.duelEnterLabel': '{n} Flaschen einreichen, Qualität {q}', 'ty.duelNone': 'Du brauchst {n} Flaschen {name} aus einem Sud.', 'ty.duelRace': '{name} wettet, dass du es nicht schaffst, in {hours} Stunden {n} Flaschen {product} zu verkaufen.',
      },
      en: {
        'ty.gather': 'Empties', 'ty.make': 'Brew', 'ty.market': 'Market', 'ty.grow': 'Expand', 'ty.contest': 'Contest',
        'ty.gatherH': 'Collect empties', 'ty.gatherIntro': 'You need empty bottles for bottling. The market buys what is left over.',
        'ty.makeH': 'Kettles', 'ty.recipeH': 'New batch', 'ty.start': 'Start brewing', 'ty.collect': 'Bottle it', 'ty.collectEarly': 'Bottle it already',
        'ty.running': 'ferments for another {time}', 'ty.ready': 'fermentation finished', 'ty.empty': 'Kettle free', 'ty.full': 'All kettles are in use.',
        'ty.earlyWarn': 'Too early: about {n} bottles will burst and it tastes unfinished.', 'ty.restHint': 'Feel free to leave it – resting makes the beer a little better.',
        'ty.notYet': 'You can bottle it in {time} at the earliest.', 'ty.units': '{n} bottles', 'ty.needPack': '{n} empty bottles are missing.',
        'ty.stockH': 'Beer store', 'ty.stockEmpty': 'No beer in store yet. Start a batch!', 'ty.levelLock': 'From brewing lore level {n}',
        'ty.idle': 'Nothing is running. Collect empties or start a batch.', 'ty.never': 'Never brewed – give it a try. Afterwards the tasting tells you what is off.',
        'ty.taster': 'Tasting', 'ty.tasterFine': 'Round and balanced – nothing to complain about.', 'ty.materialsH': 'Ingredients & bottles',
        'ty.slots': 'Kettles: {n}, {size} bottles each', 'ty.contestIntro': 'One contest every day. You already know the next days – brew what the jury wants.',
        'ty.wishHigh.malt': 'The jury likes it stronger, with more malt.', 'ty.wishLow.malt': 'The jury likes it leaner, with less malt.',
        'ty.wishHigh.hops': 'The jury likes it more bitter, with more hops.', 'ty.wishLow.hops': 'The jury likes it milder, with fewer hops.',
        'ty.wishHigh.yeast': 'The jury likes it yeastier, with more yeast.', 'ty.wishLow.yeast': 'The jury likes it clearer, with less yeast.',
        'ty.wishHigh.temp': 'The jury likes it fruitier, so fermented warmer.', 'ty.wishLow.temp': 'The jury likes it cleaner, so fermented cooler.',
        'ty.teamIntro': 'Wages come off every bottle sold, at the moment {money}. Without sales your team costs nothing.', 'ty.wage': 'wage {money} per bottle',
        'ty.autoH': 'Empties by themselves: {n}%', 'ty.autoText': 'Your helper brings about {n} an hour, until {max} are there.', 'ty.planNext': 'Next batch', 'ty.planNone': 'Brew something yourself first. Your team works from your best recipe.',
        'ty.stockFull': 'The beer store is full, so your team starts nothing new at the moment. Sell something or brew different beers.', 'ty.did.started': 'batches started: {n}', 'ty.did.made': '{units} filled',
        'ty.enter': 'Enter {n} bottles', 'ty.noEntry': 'You need {n} bottles of {name} from one batch.',
        'ty.log.start': 'Grandma left you her preserving pot, plus ingredients for a first batch – make something of it!',
        'ty.log.lost': 'Bottled too early: {n} bottles burst.', 'ty.log.pests': 'Mice got at the malt: {n} bottles fewer. A cat would help.',
        'ty.log.collected': 'Bottled {n} bottles of {product}, quality {q}.', 'ty.log.sold': 'Sold {n} bottles of {product} for {money}.',
        'ty.log.won': 'Your brewhouse is number 1 in town! Just keep brewing if you like.',
        'ty.resetQ': 'Give up the brewery and start again with Grandma’s preserving pot? Money, beer and buildings will be lost.',
        'ty.sceneBusy': 'kettles in use: {n}',
        'ty.gatherFactor': 'Empties on rounds {f}%', 'ty.regularsIntro': 'Each group takes beer once a day and has a taste of its own. The more they like it, the more loyal they get: they take more and pay more. Loyalty is never lost.',
        'ty.duelTaste': '{name} challenges you: who has the better {product}? You enter {n} bottles.', 'ty.duelEnter': 'Enter {n} bottles', 'ty.duelEnterLabel': 'Enter {n} bottles, quality {q}', 'ty.duelNone': 'You need {n} bottles of {name} from one batch.', 'ty.duelRace': '{name} bets that you cannot sell {n} bottles of {product} within {hours} hours.',
      },
    },
    // What AI agents read about the game (English)
    agent: { product: 'beer style', batch: 'batch of beer', unit: 'half-litre bottle', tour: 'round to collect empty bottles' },
  };

  /* ---------- Picture above the overview: the current place, 320 × 130 ----------
     info: { stage, slots, working, ready, extras: [ids] } – kettles bubble while they work. Decoration, own drawing. */
  const kettle = (x, y, s, on, copper) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-15 0v-24h30V0q0 4-4 4h-22q-4 0-4-4z" fill="${copper ? '#c8753a' : '#9fb0bf'}"/><path d="M-15-24q0-9 15-9t15 9z" fill="${copper ? '#e09a5e' : '#c3d0da'}"/>
    <path d="M-10-20v18" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/><rect x="-3" y="-38" width="6" height="6" rx="1" fill="#6b7a88"/>
    <circle cx="6" cy="-12" r="4.5" fill="#fff"/><path d="M6-12l${on ? '2.5-2' : '-2.5-2'}" stroke="#b3261e" stroke-width="1.4"/>
    ${on ? '<g class="ty-steam" fill="#fff" fill-opacity=".85"><circle cx="-2" cy="-43" r="4"/><circle cx="4" cy="-50" r="5.5"/><circle cx="-3" cy="-59" r="4"/></g>' : ''}</g>`;
  const crate = (x, y) => `<g transform="translate(${x} ${y})"><path d="M4-10v-8M11-10v-8M18-10v-8" stroke="#6b4214" stroke-width="5" stroke-linecap="round"/><rect width="22" height="12" y="-12" rx="1.5" fill="#d08a1f"/><path d="M4-6h14" stroke="#8a5a00" stroke-width="3"/></g>`;
  const cat = (x, y) => `<g transform="translate(${x} ${y})" fill="#4a3b32"><ellipse cx="0" cy="-7" rx="8" ry="7"/><circle cx="7" cy="-15" r="5.5"/><path d="M2-18l1-6 4 3zM8-20l4-3 .5 6z"/><path d="M-7-4q-9 0-8-9" stroke="#4a3b32" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="6" cy="-16" r="1" fill="#ffd257"/><circle cx="10" cy="-16" r="1" fill="#ffd257"/></g>`;
  const cart = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0-14h26v9H0z" fill="#a8642a"/><path d="M26-10l12-8" stroke="#5d6b7c" stroke-width="2.5" stroke-linecap="round"/><g fill="#2f3a48"><circle cx="6" cy="-4" r="4"/><circle cx="20" cy="-4" r="4"/></g></g>`;
  const windowAt = (x, y, w, h) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="2" fill="#bfe3f7" stroke="#fff" stroke-width="3"/><path d="M${w / 2} 0v${h}M0 ${h / 2}h${w}" stroke="#fff" stroke-width="2"/></g>`;
  const outside = '<rect width="320" height="130" fill="#bfe3f7"/><circle cx="286" cy="22" r="11" fill="#ffd257"/><path d="M0 92q60-26 130-8t190-10v56H0z" fill="#9ccc7a"/><rect y="106" width="320" height="24" fill="#c9b48f"/>';
  const PLACES = [
    () => `<rect width="320" height="130" fill="#f3e2bd"/><path d="M0 60h320v46H0z" fill="#e6cf9f"/><path d="M0 60h320M40 60v46M80 60v46M120 60v46M160 60v46M200 60v46M240 60v46M280 60v46M0 83h320" stroke="#f3e2bd" stroke-width="2"/>
      ${windowAt(30, 12, 56, 38)}<path d="M212 34h84" stroke="#a8642a" stroke-width="5"/><g fill="#d08a1f"><rect x="222" y="14" width="13" height="18" rx="2"/><rect x="242" y="18" width="13" height="14" rx="2" fill="#7a9a4f"/><rect x="262" y="12" width="13" height="20" rx="2" fill="#c2574a"/></g>
      <rect y="106" width="320" height="24" fill="#b98a55"/><rect x="118" y="78" width="84" height="44" rx="3" fill="#eef2f6"/><rect x="128" y="92" width="64" height="24" rx="3" fill="#33414f"/><path d="M130 85h8M146 85h8M162 85h8M178 85h8" stroke="#5d6b7c" stroke-width="4" stroke-linecap="round"/>`,
    () => `${outside}<path d="M52 44L160 16l108 28v72H52z" fill="#dfe5ea"/><path d="M42 48L160 14l118 34" fill="none" stroke="#7b4a3a" stroke-width="8" stroke-linejoin="round"/><rect x="82" y="56" width="156" height="60" fill="#4b5662"/><path d="M82 60h156M82 66h156" stroke="#aeb9c4" stroke-width="3"/>`,
    () => `${outside}<path d="M34 58L78 22h164l44 36v58H34z" fill="#a5432f"/><path d="M26 62L74 18h172l48 44" fill="none" stroke="#6d2a1d" stroke-width="8" stroke-linejoin="round"/><path d="M60 62h200v54H60z" fill="#4a2a20"/><path d="M60 62l-22 54M260 62l22 54" stroke="#f6eadb" stroke-width="4"/>${windowAt(148, 28, 24, 20)}`,
    () => `${outside}<rect x="252" y="8" width="18" height="70" fill="#8d4a34"/><g class="ty-steam" fill="#fff" fill-opacity=".8"><circle cx="264" cy="4" r="6"/></g><path d="M22 40h276v76H22z" fill="#b8654a"/><path d="M14 42L52 16h216l38 26z" fill="#5a3a30"/><path d="M40 52h240v64H40z" fill="#3a4652"/><path d="M120 52v64M200 52v64" stroke="#b8654a" stroke-width="5"/>
      <rect x="112" y="24" width="96" height="15" rx="3" fill="#f0b84a"/><path d="M124 31.5h72" stroke="#8a5a00" stroke-width="3" stroke-dasharray="9 4"/>`,
  ];
  // Where the kettles stand per stage: [x, y, size]
  const SPOTS = [[[160, 78, 0.85]], [[122, 110, 1.1], [198, 110, 1.1]], [[96, 110, 1.2], [160, 110, 1.2], [224, 110, 1.2]], [[74, 110, 1.3], [130, 110, 1.3], [187, 110, 1.3], [244, 110, 1.3]]];
  theme.scene = info => {
    const spots = SPOTS[info.stage];
    return PLACES[info.stage]() + spots.map(([x, y, s], i) => kettle(x, y, s, i < info.working, info.extras.includes('copper'))).join('')
      + (info.lots ? crate(info.stage ? 6 : 214, 126) : '') + (info.lots > 2 ? crate(info.stage ? 8 : 238, info.stage ? 113 : 126) : '')
      + (info.extras.includes('cat') ? cat(292, 126) : '') + (info.extras.includes('cart') ? cart(36, 127) : '');
  };

  root.BreweryTheme = theme;
})(typeof window !== 'undefined' ? window : self);
