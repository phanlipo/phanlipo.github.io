// Quiz-Leiter: questions, points ladder and game rules (no DOM). A game is a plain object (stored as is):
//   { step, qid, order: [4], hidden: [i, …], tried: [i, …], jokers: { cut, swap, retry }, armed, used: [qid, …],
//     phase: 'ask' | 'right' | 'over', result: null | { kind: 'won' | 'lost' | 'stopped', points, pick } }
// step: 0–14, the question being played. order[i] = index into the question's answers for button i;
//   answers[0] is always the right one, so the right button is order.indexOf(0).
// hidden: buttons removed by the joker "two away"; tried: wrong buttons tapped while "second try" was armed.
// jokers: true = still available. armed: "second try" is on for the current question.
// Questions are bilingual, so a game keeps going when the language changes.
(function (root) {
  'use strict';
  // Points for questions 1–15; after questions 5 and 10 the points are safe
  const LADDER = [50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000, 15000, 25000, 50000, 75000, 100000];
  const SAFE = [4, 9];
  const STEPS = LADDER.length;
  const LEVELS = 5; // difficulty 1–5, three questions each
  const JOKERS = ['cut', 'swap', 'retry'];
  const level = step => Math.floor(step / 3) + 1;

  // [id, difficulty, 'Frage|richtig|falsch|falsch|falsch', 'Question|right|wrong|wrong|wrong']
  const RAW = [
    ['spider-legs', 1, 'Wie viele Beine hat eine Spinne?|8|6|10|4', 'How many legs does a spider have?|8|6|10|4'],
    ['blue-yellow', 1, 'Welche Farbe entsteht, wenn man Blau und Gelb mischt?|Grün|Lila|Orange|Braun', 'Which colour do you get when you mix blue and yellow?|Green|Purple|Orange|Brown'],
    ['week-days', 1, 'Wie viele Tage hat eine Woche?|7|5|6|8', 'How many days are there in a week?|7|5|6|8'],
    ['home-planet', 1, 'Auf welchem Planeten leben wir?|Erde|Mars|Venus|Jupiter', 'Which planet do we live on?|Earth|Mars|Venus|Jupiter'],
    ['hour-minutes', 1, 'Wie viele Minuten hat eine Stunde?|60|100|30|90', 'How many minutes are there in an hour?|60|100|30|90'],
    ['yellow-fruit', 1, 'Welches Obst ist gelb und krumm?|Banane|Apfel|Kirsche|Pflaume', 'Which fruit is yellow and curved?|Banana|Apple|Cherry|Plum'],
    ['moo', 1, 'Welches Tier macht „Muh“?|Kuh|Schaf|Hund|Ente', 'Which animal says “moo”?|Cow|Sheep|Dog|Duck'],
    ['germany-continent', 1, 'Auf welchem Kontinent liegt Deutschland?|Europa|Asien|Afrika|Südamerika', 'On which continent is Germany?|Europe|Asia|Africa|South America'],
    ['opposite-hot', 1, 'Was ist das Gegenteil von „heiß“?|kalt|nass|laut|hell', 'What is the opposite of “hot”?|cold|wet|loud|bright'],
    ['triangle-sides', 1, 'Wie viele Seiten hat ein Dreieck?|3|4|5|6', 'How many sides does a triangle have?|3|4|5|6'],
    ['after-summer', 1, 'Welche Jahreszeit kommt nach dem Sommer?|Herbst|Winter|Frühling|Sommer', 'Which season comes after summer?|Autumn|Winter|Spring|Summer'],
    ['fish-breathe', 1, 'Womit atmen Fische?|Kiemen|Lungen|Flossen|Schuppen', 'What do fish breathe with?|Gills|Lungs|Fins|Scales'],
    ['green-light', 1, 'Welche Farbe zeigt die Ampel, wenn man fahren darf?|Grün|Rot|Gelb|Blau', 'Which colour does the traffic light show when you may go?|Green|Red|Yellow|Blue'],
    ['year-months', 1, 'Wie viele Monate hat ein Jahr?|12|10|11|13', 'How many months are there in a year?|12|10|11|13'],
    ['flying-bird', 1, 'Welcher dieser Vögel kann fliegen?|Adler|Pinguin|Strauß|Emu', 'Which of these birds can fly?|Eagle|Penguin|Ostrich|Emu'],
    ['seven-five', 1, 'Was ist 7 + 5?|12|11|13|14', 'What is 7 + 5?|12|11|13|14'],
    ['piano-keys', 1, 'Welches Instrument hat schwarze und weiße Tasten?|Klavier|Gitarre|Trompete|Trommel', 'Which instrument has black and white keys?|Piano|Guitar|Trumpet|Drum'],
    ['ball-shape', 1, 'Welche Form hat ein Ball?|Kugel|Würfel|Pyramide|Zylinder', 'What shape is a ball?|Sphere|Cube|Pyramid|Cylinder'],
    ['day-hours', 1, 'Wie viele Stunden hat ein Tag?|24|12|20|48', 'How many hours are there in a day?|24|12|20|48'],
    ['bee-makes', 1, 'Was stellen Bienen her?|Honig|Milch|Seide|Wachsmalstifte', 'What do bees make?|Honey|Milk|Silk|Crayons'],

    ['capital-france', 2, 'Wie heißt die Hauptstadt von Frankreich?|Paris|Lyon|Marseille|Nizza', 'What is the capital of France?|Paris|Lyon|Marseille|Nice'],
    ['closest-planet', 2, 'Welcher Planet ist der Sonne am nächsten?|Merkur|Venus|Mars|Erde', 'Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth'],
    ['football-players', 2, 'Wie viele Spieler einer Mannschaft stehen beim Fußball auf dem Feld?|11|9|10|12', 'How many players of one team are on the pitch in football (soccer)?|11|9|10|12'],
    ['largest-animal', 2, 'Welches ist das größte Tier der Welt?|Blauwal|Afrikanischer Elefant|Giraffe|Weißer Hai', 'What is the largest animal in the world?|Blue whale|African elephant|Giraffe|Great white shark'],
    ['pizza-country', 2, 'Aus welchem Land stammt die Pizza?|Italien|Griechenland|Spanien|USA', 'Which country does pizza come from?|Italy|Greece|Spain|USA'],
    ['right-angle', 2, 'Wie viel Grad hat ein rechter Winkel?|90|45|180|60', 'How many degrees are in a right angle?|90|45|180|60'],
    ['breathe-gas', 2, 'Welches Gas braucht unser Körper zum Atmen?|Sauerstoff|Kohlendioxid|Helium|Wasserstoff', 'Which gas does our body need to breathe?|Oxygen|Carbon dioxide|Helium|Hydrogen'],
    ['largest-ocean', 2, 'Welcher Ozean ist der größte?|Pazifik|Atlantik|Indischer Ozean|Arktischer Ozean', 'Which ocean is the largest?|Pacific|Atlantic|Indian Ocean|Arctic Ocean'],
    ['pump-blood', 2, 'Welches Organ pumpt das Blut durch den Körper?|Herz|Lunge|Leber|Niere', 'Which organ pumps blood through the body?|Heart|Lung|Liver|Kidney'],
    ['mona-lisa', 2, 'Wer malte die Mona Lisa?|Leonardo da Vinci|Michelangelo|Raffael|Rembrandt', 'Who painted the Mona Lisa?|Leonardo da Vinci|Michelangelo|Raphael|Rembrandt'],
    ['colosseum', 2, 'In welcher Stadt steht das Kolosseum?|Rom|Athen|Madrid|Istanbul', 'In which city is the Colosseum?|Rome|Athens|Madrid|Istanbul'],
    ['twelve-twelve', 2, 'Was ist 12 × 12?|144|124|132|148', 'What is 12 × 12?|144|124|132|148'],
    ['guitar-strings', 2, 'Wie viele Saiten hat eine gewöhnliche Gitarre?|6|4|5|8', 'How many strings does a standard guitar have?|6|4|5|8'],
    ['brazil-language', 2, 'Welche Sprache spricht man in Brasilien?|Portugiesisch|Spanisch|Französisch|Englisch', 'Which language is spoken in Brazil?|Portuguese|Spanish|French|English'],
    ['mammal', 2, 'Welches dieser Tiere ist ein Säugetier?|Delfin|Hai|Thunfisch|Forelle', 'Which of these animals is a mammal?|Dolphin|Shark|Tuna|Trout'],
    ['thermometer', 2, 'Was misst ein Thermometer?|Temperatur|Luftdruck|Windgeschwindigkeit|Luftfeuchtigkeit', 'What does a thermometer measure?|Temperature|Air pressure|Wind speed|Humidity'],
    ['metre-cm', 2, 'Wie viele Zentimeter hat ein Meter?|100|10|1000|60', 'How many centimetres are in a metre?|100|10|1000|60'],
    ['boot-country', 2, 'Welches Land hat ungefähr die Form eines Stiefels?|Italien|Griechenland|Spanien|Portugal', 'Which country is roughly shaped like a boot?|Italy|Greece|Spain|Portugal'],
    ['insect-legs', 2, 'Wie viele Beine hat ein Insekt?|6|8|4|10', 'How many legs does an insect have?|6|8|4|10'],
    ['h2o', 2, 'Wofür steht die Formel H₂O?|Wasser|Salz|Sauerstoff|Zucker', 'What does the formula H₂O stand for?|Water|Salt|Oxygen|Sugar'],
    ['fastest-land', 2, 'Welches ist das schnellste Landtier?|Gepard|Löwe|Pferd|Strauß', 'What is the fastest land animal?|Cheetah|Lion|Horse|Ostrich'],

    ['bones', 3, 'Wie viele Knochen hat ein erwachsener Mensch?|206|186|226|306', 'How many bones does an adult human have?|206|186|226|306'],
    ['gold-symbol', 3, 'Welches chemische Zeichen hat Gold?|Au|Ag|Go|Gd', 'What is the chemical symbol for gold?|Au|Ag|Go|Gd'],
    ['berlin-wall', 3, 'In welchem Jahr fiel die Berliner Mauer?|1989|1991|1987|1990', 'In which year did the Berlin Wall fall?|1989|1991|1987|1990'],
    ['red-planet', 3, 'Welcher Planet wird „der Rote Planet“ genannt?|Mars|Jupiter|Venus|Saturn', 'Which planet is called “the Red Planet”?|Mars|Jupiter|Venus|Saturn'],
    ['romeo-juliet', 3, 'Wer schrieb „Romeo und Julia“?|William Shakespeare|Charles Dickens|Johann Wolfgang von Goethe|Molière', 'Who wrote “Romeo and Juliet”?|William Shakespeare|Charles Dickens|Johann Wolfgang von Goethe|Molière'],
    ['liquid-metal', 3, 'Welches Metall ist bei Zimmertemperatur flüssig?|Quecksilber|Blei|Zinn|Aluminium', 'Which metal is liquid at room temperature?|Mercury|Lead|Tin|Aluminium'],
    ['green-leaves', 3, 'Welcher Farbstoff macht Blätter grün?|Chlorophyll|Carotin|Hämoglobin|Melanin', 'Which pigment makes leaves green?|Chlorophyll|Carotene|Haemoglobin|Melanin'],
    ['planets', 3, 'Wie viele Planeten hat unser Sonnensystem?|8|9|7|10', 'How many planets are there in our solar system?|8|9|7|10'],
    ['vienna-river', 3, 'Welcher Fluss fließt durch Wien?|Donau|Rhein|Elbe|Moldau', 'Which river flows through Vienna?|Danube|Rhine|Elbe|Vltava'],
    ['sqrt-81', 3, 'Was ist die Quadratwurzel aus 81?|9|8|7|11', 'What is the square root of 81?|9|8|7|11'],
    ['chess-pieces', 3, 'Mit wie vielen Figuren beginnt jede Seite beim Schach?|16|12|14|18', 'How many pieces does each side start with in chess?|16|12|14|18'],
    ['largest-continent', 3, 'Welcher Kontinent ist der größte?|Asien|Afrika|Nordamerika|Antarktika', 'Which continent is the largest?|Asia|Africa|North America|Antarctica'],
    ['six-corners', 3, 'Wie nennt man ein Vieleck mit sechs Ecken?|Hexagon|Pentagon|Oktogon|Heptagon', 'What is a polygon with six corners called?|Hexagon|Pentagon|Octagon|Heptagon'],
    ['sun-vitamin', 3, 'Welches Vitamin bildet der Körper mithilfe von Sonnenlicht?|Vitamin D|Vitamin C|Vitamin A|Vitamin B12', 'Which vitamin does the body make with the help of sunlight?|Vitamin D|Vitamin C|Vitamin A|Vitamin B12'],
    ['boiling-point', 3, 'Bei wie viel Grad Celsius kocht Wasser auf Meereshöhe?|100|90|80|120', 'At how many degrees Celsius does water boil at sea level?|100|90|80|120'],
    ['bonn-composer', 3, 'Welcher Komponist wurde in Bonn geboren?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Johann Sebastian Bach|Johannes Brahms', 'Which composer was born in Bonn?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Johann Sebastian Bach|Johannes Brahms'],
    ['largest-organ', 3, 'Welches ist das größte Organ des Menschen?|Haut|Leber|Lunge|Gehirn', 'What is the largest organ of the human body?|Skin|Liver|Lung|Brain'],
    ['capital-spain', 3, 'Wie heißt die Hauptstadt von Spanien?|Madrid|Barcelona|Sevilla|Valencia', 'What is the capital of Spain?|Madrid|Barcelona|Seville|Valencia'],
    ['volleyball', 3, 'Wie viele Spieler einer Mannschaft stehen beim Hallenvolleyball auf dem Feld?|6|5|7|8', 'How many players of one team are on the court in indoor volleyball?|6|5|7|8'],
    ['chessboard', 3, 'Wie viele Felder hat ein Schachbrett?|64|36|81|100', 'How many squares does a chessboard have?|64|36|81|100'],
    ['relativity', 3, 'Wer entwickelte die Relativitätstheorie?|Albert Einstein|Isaac Newton|Niels Bohr|Max Planck', 'Who developed the theory of relativity?|Albert Einstein|Isaac Newton|Niels Bohr|Max Planck'],
    ['cube-corners', 3, 'Wie viele Ecken hat ein Würfel?|8|6|12|4', 'How many corners does a cube have?|8|6|12|4'],

    ['capital-australia', 4, 'Wie heißt die Hauptstadt von Australien?|Canberra|Sydney|Melbourne|Perth', 'What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth'],
    ['element-one', 4, 'Welches chemische Element hat die Ordnungszahl 1?|Wasserstoff|Helium|Sauerstoff|Kohlenstoff', 'Which chemical element has the atomic number 1?|Hydrogen|Helium|Oxygen|Carbon'],
    ['moon-landing', 4, 'In welchem Jahr betraten zum ersten Mal Menschen den Mond?|1969|1965|1972|1959', 'In which year did people first walk on the Moon?|1969|1965|1972|1959'],
    ['longest-river-europe', 4, 'Welches ist der längste Fluss Europas?|Wolga|Donau|Rhein|Dnepr', 'What is the longest river in Europe?|Volga|Danube|Rhine|Dnieper'],
    ['longest-bone', 4, 'Welches ist der längste Knochen des Menschen?|Oberschenkelknochen|Schienbein|Oberarmknochen|Wadenbein', 'What is the longest bone in the human body?|Femur|Tibia|Humerus|Fibula'],
    ['capital-canada', 4, 'Wie heißt die Hauptstadt von Kanada?|Ottawa|Toronto|Vancouver|Montreal', 'What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal'],
    ['ear-painter', 4, 'Welcher Maler schnitt sich einen Teil seines Ohrs ab?|Vincent van Gogh|Paul Gauguin|Claude Monet|Pablo Picasso', 'Which painter cut off part of his own ear?|Vincent van Gogh|Paul Gauguin|Claude Monet|Pablo Picasso'],
    ['teeth', 4, 'Wie viele Zähne hat ein Erwachsener mit allen Weisheitszähnen?|32|28|30|36', 'How many teeth does an adult have with all wisdom teeth?|32|28|30|36'],
    ['three-hearts', 4, 'Welches Tier hat drei Herzen?|Krake|Hai|Seestern|Qualle', 'Which animal has three hearts?|Octopus|Shark|Starfish|Jellyfish'],
    ['tango', 4, 'Aus welchem Land stammt der Tango?|Argentinien|Spanien|Brasilien|Kuba', 'Which country does the tango come from?|Argentina|Spain|Brazil|Cuba'],
    ['smallest-prime', 4, 'Welches ist die kleinste Primzahl?|2|1|3|0', 'What is the smallest prime number?|2|1|3|0'],
    ['ohm', 4, 'In welcher Einheit misst man den elektrischen Widerstand?|Ohm|Volt|Ampere|Watt', 'In which unit is electrical resistance measured?|Ohm|Volt|Ampere|Watt'],
    ['machu-picchu', 4, 'In welchem Land liegt Machu Picchu?|Peru|Bolivien|Chile|Mexiko', 'In which country is Machu Picchu?|Peru|Bolivia|Chile|Mexico'],
    ['africa-mountain', 4, 'Wie heißt der höchste Berg Afrikas?|Kilimandscharo|Mount Kenya|Mount Elgon|Ras Daschen', 'What is the highest mountain in Africa?|Kilimanjaro|Mount Kenya|Mount Elgon|Ras Dashen'],
    ['magic-flute', 4, 'Wer komponierte „Die Zauberflöte“?|Wolfgang Amadeus Mozart|Ludwig van Beethoven|Richard Wagner|Giuseppe Verdi', 'Who composed “The Magic Flute”?|Wolfgang Amadeus Mozart|Ludwig van Beethoven|Richard Wagner|Giuseppe Verdi'],
    ['violin-strings', 4, 'Wie viele Saiten hat eine Geige?|4|5|6|3', 'How many strings does a violin have?|4|5|6|3'],
    ['air-gas', 4, 'Welches Gas macht den größten Teil der Luft aus?|Stickstoff|Sauerstoff|Kohlendioxid|Argon', 'Which gas makes up most of the air?|Nitrogen|Oxygen|Carbon dioxide|Argon'],
    ['capital-turkey', 4, 'Wie heißt die Hauptstadt der Türkei?|Ankara|Istanbul|Izmir|Antalya', 'What is the capital of Turkey?|Ankara|Istanbul|Izmir|Antalya'],
    ['smallest-country', 4, 'Welches ist das kleinste Land der Welt?|Vatikanstadt|Monaco|San Marino|Liechtenstein', 'What is the smallest country in the world?|Vatican City|Monaco|San Marino|Liechtenstein'],
    ['penicillin', 4, 'Wer entdeckte das Penicillin?|Alexander Fleming|Louis Pasteur|Robert Koch|Marie Curie', 'Who discovered penicillin?|Alexander Fleming|Louis Pasteur|Robert Koch|Marie Curie'],
    ['insulin', 4, 'Welches Organ bildet Insulin?|Bauchspeicheldrüse|Leber|Milz|Niere', 'Which organ produces insulin?|Pancreas|Liver|Spleen|Kidney'],
    ['norse-god', 4, 'Wer ist der Göttervater der nordischen Mythologie?|Odin|Thor|Loki|Freyr', 'Who is the father of the gods in Norse mythology?|Odin|Thor|Loki|Freyr'],

    ['symbol-w', 5, 'Welches Element hat das chemische Zeichen W?|Wolfram|Vanadium|Bismut|Xenon', 'Which element has the chemical symbol W?|Tungsten|Vanadium|Bismuth|Xenon'],
    ['capital-mongolia', 5, 'Wie heißt die Hauptstadt der Mongolei?|Ulan Bator|Astana|Bischkek|Taschkent', 'What is the capital of Mongolia?|Ulaanbaatar|Astana|Bishkek|Tashkent'],
    ['the-trial', 5, 'Wer schrieb den Roman „Der Process“?|Franz Kafka|Thomas Mann|Hermann Hesse|Robert Musil', 'Who wrote the novel “The Trial”?|Franz Kafka|Thomas Mann|Hermann Hesse|Robert Musil'],
    ['backwards-planet', 5, 'Welcher Planet dreht sich andersherum um seine Achse als die Erde?|Venus|Mars|Merkur|Jupiter', 'Which planet spins about its axis the opposite way to Earth?|Venus|Mars|Mercury|Jupiter'],
    ['giraffe-neck', 5, 'Wie viele Halswirbel hat eine Giraffe?|7|12|18|24', 'How many neck vertebrae does a giraffe have?|7|12|18|24'],
    ['gutenberg', 5, 'In welchem Jahrhundert druckte Gutenberg mit beweglichen Lettern?|15. Jahrhundert|14. Jahrhundert|16. Jahrhundert|13. Jahrhundert', 'In which century did Gutenberg print with movable type?|15th century|14th century|16th century|13th century'],
    ['becquerel', 5, 'Was misst die Einheit Becquerel?|Radioaktivität|Lichtstärke|Schalldruck|Magnetische Flussdichte', 'What does the unit becquerel measure?|Radioactivity|Luminous intensity|Sound pressure|Magnetic flux density'],
    ['time-zones', 5, 'Welches Land hat mit seinen Überseegebieten die meisten Zeitzonen?|Frankreich|Russland|USA|China', 'Which country, counting its overseas territories, has the most time zones?|France|Russia|USA|China'],
    ['deepest-trench', 5, 'In welchem Graben liegt die tiefste Stelle der Weltmeere?|Marianengraben|Tongagraben|Kurilengraben|Puerto-Rico-Graben', 'In which trench is the deepest point of the oceans?|Mariana Trench|Tonga Trench|Kuril Trench|Puerto Rico Trench'],
    ['roman-1990', 5, 'Welche Zahl schreibt man in römischen Ziffern als MCMXC?|1990|1940|1890|2010', 'Which number is written as MCMXC in Roman numerals?|1990|1940|1890|2010'],
    ['japan-capital', 5, 'Welche Stadt war vor Tokio die Hauptstadt Japans?|Kyōto|Osaka|Nara|Kamakura', 'Which city was the capital of Japan before Tokyo?|Kyoto|Osaka|Nara|Kamakura'],
    ['uncertainty', 5, 'Wer formulierte die Unschärferelation?|Werner Heisenberg|Erwin Schrödinger|Max Born|Wolfgang Pauli', 'Who formulated the uncertainty principle?|Werner Heisenberg|Erwin Schrödinger|Max Born|Wolfgang Pauli'],
    ['capital-nz', 5, 'Wie heißt die Hauptstadt von Neuseeland?|Wellington|Auckland|Christchurch|Queenstown', 'What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown'],
    ['chess-origin', 5, 'In welchem Land entstand der Vorläufer des Schachspiels?|Indien|China|Griechenland|Ägypten', 'In which country did the forerunner of chess come about?|India|China|Greece|Egypt'],
    ['day-seconds', 5, 'Wie viele Sekunden hat ein Tag?|86.400|36.000|43.200|604.800', 'How many seconds are there in a day?|86,400|36,000|43,200|604,800'],
    ['neon', 5, 'Welches Edelgas leuchtet in Leuchtröhren rot-orange?|Neon|Argon|Xenon|Krypton', 'Which noble gas glows red-orange in lighted signs?|Neon|Argon|Xenon|Krypton'],
    ['womens-vote', 5, 'Welches Land führte als erstes landesweit das Frauenwahlrecht ein?|Neuseeland|Finnland|USA|Großbritannien', 'Which country was the first to give women the vote nationwide?|New Zealand|Finland|USA|United Kingdom'],
    ['golden-ratio', 5, 'Wie heißt das Verhältnis von etwa 1,618?|Goldener Schnitt|Eulersche Zahl|Kreiszahl|Feigenbaum-Konstante', 'What is the ratio of about 1.618 called?|Golden ratio|Euler’s number|Pi|Feigenbaum constant'],
  ];
  const QUESTIONS = RAW.map(([id, lvl, de, en]) => {
    const [dq, ...da] = de.split('|'), [eq, ...ea] = en.split('|');
    return { id, level: lvl, de: { q: dq, a: da }, en: { q: eq, a: ea } };
  });
  const BY_ID = new Map(QUESTIONS.map(q => [q.id, q]));

  const shuffle = (list, rand) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // A question of the level, not in avoid (falls back to all of the level, but never one in hard)
  function pick(lvl, avoid, hard, rand = Math.random) {
    const all = QUESTIONS.filter(q => q.level === lvl && !hard.includes(q.id));
    const fresh = all.filter(q => !avoid.includes(q.id));
    const from = fresh.length ? fresh : all;
    if (!from.length) throw new Error('no question');
    return from[Math.floor(rand() * from.length)].id;
  }
  function ask(g, recent, rand) {
    g.qid = pick(level(g.step), [...recent, ...g.used], g.used, rand);
    g.used.push(g.qid);
    g.order = shuffle([0, 1, 2, 3], rand);
    g.hidden = []; g.tried = [];
  }
  function create(recent = [], rand = Math.random) {
    const g = { step: 0, qid: '', order: [], hidden: [], tried: [], jokers: { cut: true, swap: true, retry: true }, armed: false, used: [], phase: 'ask', result: null };
    ask(g, recent, rand);
    return g;
  }
  const question = g => BY_ID.get(g.qid);
  const rightButton = g => g.order.indexOf(0);
  // Points that are safe at a step (the last safe level already passed)
  const safePoints = step => { let p = 0; for (const s of SAFE) if (s < step) p = LADDER[s]; return p; };
  const banked = step => (step > 0 ? LADDER[step - 1] : 0);
  // Buttons that can still be chosen
  const open = g => [0, 1, 2, 3].filter(i => !g.hidden.includes(i) && !g.tried.includes(i));

  // Answers with button i. Returns 'right', 'won', 'retry' (wrong, second try used) or 'lost'.
  function answer(g, i) {
    if (g.phase !== 'ask') throw new Error(g.phase === 'over' ? 'over' : 'answered');
    if (!Number.isInteger(i) || i < 0 || i > 3 || g.hidden.includes(i) || g.tried.includes(i)) throw new Error('closed');
    if (g.order[i] === 0) {
      g.armed = false;
      if (g.step === STEPS - 1) { g.phase = 'over'; g.result = { kind: 'won', points: LADDER[STEPS - 1], pick: i }; return 'won'; }
      g.phase = 'right'; g.result = { kind: 'right', points: LADDER[g.step], pick: i };
      return 'right';
    }
    if (g.armed) { g.armed = false; g.tried.push(i); return 'retry'; }
    g.phase = 'over'; g.result = { kind: 'lost', points: safePoints(g.step), pick: i };
    return 'lost';
  }
  function next(g, recent = [], rand = Math.random) {
    if (g.phase !== 'right') throw new Error('not-right');
    g.step++; g.phase = 'ask'; g.result = null;
    ask(g, recent, rand);
  }
  // Takes the points of the last right answer and ends the game
  function stop(g) {
    if (g.phase !== 'ask') throw new Error(g.phase === 'over' ? 'over' : 'answered');
    g.phase = 'over'; g.armed = false; g.result = { kind: 'stopped', points: banked(g.step), pick: -1 };
  }
  function joker(g, kind, recent = [], rand = Math.random) {
    if (!JOKERS.includes(kind)) throw new Error('unknown');
    if (g.phase !== 'ask') throw new Error(g.phase === 'over' ? 'over' : 'answered');
    if (!g.jokers[kind]) throw new Error('used');
    if (kind === 'cut') {
      const wrong = [0, 1, 2, 3].filter(i => g.order[i] !== 0 && !g.tried.includes(i));
      if (wrong.length < 2) throw new Error('pointless');
      g.hidden = shuffle(wrong, rand).slice(0, 2).sort();
    } else if (kind === 'swap') {
      ask(g, recent, rand);
    } else g.armed = true;
    g.jokers[kind] = false;
  }
  // Checks a stored game; null if it does not fit (e.g. a question that no longer exists)
  function sane(s) {
    if (!s || typeof s !== 'object' || !BY_ID.has(s.qid)) return null;
    const step = s.step;
    if (!Number.isInteger(step) || step < 0 || step >= STEPS || BY_ID.get(s.qid).level !== level(step)) return null;
    const order = s.order;
    if (!Array.isArray(order) || order.length !== 4 || [...order].sort().join() !== '0,1,2,3') return null;
    const btns = a => Array.isArray(a) && a.every(i => Number.isInteger(i) && i >= 0 && i < 4) && new Set(a).size === a.length && !a.includes(order.indexOf(0));
    const hidden = btns(s.hidden) && s.hidden.length <= 2 ? s.hidden : [];
    const tried = btns(s.tried) && s.tried.length <= 1 && !s.tried.some(i => hidden.includes(i)) ? s.tried : [];
    const jokers = {};
    for (const k of JOKERS) jokers[k] = !(s.jokers && s.jokers[k] === false);
    const used = Array.isArray(s.used) ? s.used.filter(id => BY_ID.has(id)) : [];
    if (!used.includes(s.qid)) used.push(s.qid);
    const g = { step, qid: s.qid, order: [...order], hidden: [...hidden], tried: [...tried], jokers, armed: s.armed === true && !jokers.retry, used, phase: 'ask', result: null };
    if (hidden.length) g.jokers.cut = false;
    if (tried.length) g.jokers.retry = false;
    const r = s.result;
    if ((s.phase === 'right' || s.phase === 'over') && r && typeof r === 'object') {
      const pick = Number.isInteger(r.pick) && r.pick >= -1 && r.pick < 4 ? r.pick : -1;
      const right = pick >= 0 && order[pick] === 0;
      if (s.phase === 'right' && right && step < STEPS - 1) { g.phase = 'right'; g.result = { kind: 'right', points: LADDER[step], pick }; }
      else if (s.phase === 'over' && r.kind === 'won' && right && step === STEPS - 1) { g.phase = 'over'; g.result = { kind: 'won', points: LADDER[step], pick }; }
      else if (s.phase === 'over' && r.kind === 'lost' && pick >= 0 && !right) { g.phase = 'over'; g.result = { kind: 'lost', points: safePoints(step), pick }; }
      else if (s.phase === 'over' && r.kind === 'stopped') { g.phase = 'over'; g.result = { kind: 'stopped', points: banked(step), pick: -1 }; }
      if (g.phase !== 'ask') g.armed = false;
    }
    return g;
  }

  root.QuizLadder = { LADDER, SAFE, STEPS, LEVELS, JOKERS, QUESTIONS, level, question, rightButton, safePoints, banked, open, create, answer, next, stop, joker, sane, byId: id => BY_ID.get(id) };
})(typeof window !== 'undefined' ? window : globalThis);
