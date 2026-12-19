/* Recipes of the cookbook (German content, shown as lang="de").
   Each recipe: id (stable, used in favourites and links – never change), title, cat (key of CATS in index.html),
   kids (simple enough to cook together with children), time (minutes of work, roughly), yield { n, unit } (what the
   amounts are for; scaled with the servings buttons), pic (optional: picture in the list, a symbol of ingredients.svg –
   without it the title or the first special ingredient decides), ingredients and steps as plain lines.
   Ingredient lines: "<amount> <unit> <name>" – amount like 250, 1,5, 1 1/2, ½ or a range 2-3; unit optional
   (see UNITS in ingredients.js). A line ending in ":" is a group heading (Teig:, Füllung: …). The picture is
   chosen from the name (ingredients.js). Steps: one line per step; a line ending in ":" is a heading.
   Own recipes (added in the app) use exactly the same format. */
window.RECIPES = [
{
  id: 'zwiebelsuppe', title: 'Französische Zwiebelsuppe', cat: 'suppe', time: 50,
  yield: { n: 8, unit: 'Schalen' },
  ingredients: ['750 g Zwiebeln', '40 g Butter', '5 EL Olivenöl', '1 EL Mehl', '2 l Fleischbrühe', 'Salz', 'Pfeffer', '1 Baguette', '1 Zehe Knoblauch', '100 g Käse'],
  steps: [
    'Zwiebeln schälen und in Ringe schneiden.',
    'Butter und 1 EL Öl in einem Topf erhitzen, die Zwiebeln darin glasig dünsten.',
    'Mehl darüberstäuben und alles 3 Minuten weiterdünsten.',
    'Brühe angießen, salzen und pfeffern. Zugedeckt bei kleiner Hitze etwa 30 Minuten garen.',
    'Baguette in 16 Scheiben schneiden, mit 2 EL Öl beträufeln und in einer Pfanne von beiden Seiten goldbraun rösten.',
    'Knoblauch schälen, halbieren und die Brotscheiben damit einreiben. Käse reiben.',
    'Suppe auf 8 ofenfeste Schalen verteilen, je 2 Brotscheiben darauflegen.',
    'Mit Käse bestreuen, mit dem restlichen Öl beträufeln und unter dem heißen Grill überbacken.'
  ]
},
{
  id: 'nudelsalat', title: 'Mediterraner Nudelsalat', cat: 'salat', kids: true, time: 25,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['500 g Penne Rigate', '1 Glas getrocknete Tomaten in Öl', '1 Bund Basilikum', 'Salz', 'Pfeffer'],
  steps: [
    'Nudeln in Salzwasser bissfest kochen, abgießen und abkühlen lassen.',
    'Getrocknete Tomaten klein schneiden. Das Öl aus dem Glas aufheben!',
    'Basilikum hacken.',
    'Tomaten, Basilikum und das Öl mit den Nudeln mischen.',
    'Mit Salz und Pfeffer abschmecken und kalt stellen.',
    'Vor dem Servieren noch einmal umrühren.'
  ]
},
{
  id: 'rucolasalat', title: 'Bunter Rucolasalat', cat: 'salat', time: 15,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['1 Packung Rucola', '1 Avocado', '1 Packung Cherrytomaten', '8-10 getrocknete Tomaten', '150 g Schafskäse', '1 Packung Croutons', '1 Handvoll Pinienkerne oder Nüsse',
    'Dressing:', '4 EL Öl', '2 EL Balsamico', '2 EL lauwarme Gemüsebrühe', 'Salz', 'Pfeffer'],
  steps: [
    'Rucola waschen und trocken schleudern.',
    'Avocado würfeln, Cherrytomaten halbieren, getrocknete Tomaten in Streifen schneiden.',
    'Schafskäse zerbröseln und alles mit Croutons und Kernen in eine Schüssel geben.',
    'Zutaten fürs Dressing verrühren und über den Salat geben – gern auch die doppelte Menge.'
  ]
},
{
  id: 'curry-kohl', title: 'Curry-Kohl', cat: 'haupt', pic: 'cabbage', time: 35,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['1 Weißkohl', '250 g Gehacktes', '1 Becher Schmand', '1 Zwiebel', 'Brühe zum Kochen', 'Curry', 'Paprikapulver', 'Salz', 'Pfeffer'],
  steps: [
    'Kohl klein schneiden und 15 Minuten in Brühe köcheln lassen.',
    'Zwiebel klein schneiden und mit dem Hack anbraten. Kräftig würzen.',
    'Kohl abgießen, dabei ein wenig Brühe im Topf lassen.',
    'Hack, Schmand und Gewürze unter den Kohl mischen und kurz durchziehen lassen.'
  ]
},
{
  id: 'quinoa-buletten', title: 'Quinoa-Buletten', cat: 'haupt', time: 40,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['200 g Quinoa', '550 ml stilles Mineralwasser', 'Meersalz', '2 rote Zwiebeln', '1 Bund Petersilie', '2 TL Senf', '2 TL Johannisbrotkernmehl', '1 TL Paprikapulver (edelsüß)', 'Pfeffer', '3-4 EL Olivenöl'],
  steps: [
    'Quinoa in einem feinen Sieb kurz abbrausen.',
    'Mit dem Wasser und ½ TL Salz in einem kleinen Topf offen etwa 17 Minuten kochen, bis das Wasser weg ist.',
    'Inzwischen Zwiebeln schälen und fein hacken, Petersilie waschen und die Blätter hacken.',
    'Quinoa mit Senf, Johannisbrotkernmehl, Paprika, Zwiebeln und Petersilie zu einer festen Masse kneten. Kräftig salzen und pfeffern.',
    'Ist die Masse zu trocken, etwas Wasser dazugeben.',
    'Buletten formen und im heißen Öl von jeder Seite etwa 4 Minuten braten, bis sie etwas Farbe haben.',
    'Auf Küchenpapier abtropfen lassen.'
  ]
},
{
  id: 'crepes', title: 'Crêpes', cat: 'pfanne', kids: true, time: 20,
  yield: { n: 10, unit: 'Stück' },
  ingredients: ['250 g Mehl', '500 ml Milch', '4 Eier', '50 g Margarine oder Butter', '1 Pck. Vanillezucker', 'etwas Fett für die Pfanne'],
  steps: [
    'Margarine oder Butter schmelzen.',
    'Mehl, Milch, Eier, die geschmolzene Margarine und Vanillezucker zu einem glatten Teig verrühren.',
    'Eine Pfanne mit etwas Fett heiß werden lassen. Eine Kelle Teig hineingeben und die Pfanne schwenken, bis der Boden dünn bedeckt ist.',
    'Braten, bis der Rand goldbraun ist, wenden und kurz fertig braten. Eine extra Crêpe-Pfanne braucht es nicht.',
    'Mit Zucker, Zimt, Apfelmus oder Nuss-Nougat-Creme füllen und aufrollen.'
  ]
},
{
  id: 'pancakes', title: 'Pancakes', cat: 'pfanne', kids: true, time: 25,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['3 Eier', '1 Prise Salz', '1 EL Zucker', '2 Becher Milch', '4 EL Butter', '2 Becher Mehl', '1 TL Backpulver'],
  steps: [
    'Eier trennen. Eigelb mit Zucker und Salz schaumig schlagen.',
    'Butter schmelzen und mit Milch, Mehl und Backpulver unterrühren.',
    'Eiweiß steif schlagen und vorsichtig unterheben.',
    'Kleine Pancakes in einer heißen Pfanne von beiden Seiten goldbraun backen.'
  ]
},
{
  id: 'waffeln', title: 'Waffeln', cat: 'pfanne', pic: 'honey', kids: true, time: 30,
  yield: { n: 8, unit: 'Waffeln' },
  ingredients: ['250 g Mehl', '100 g Zucker', '125 g Butter oder Margarine', '3 Eier', '1 TL Backpulver', '1 Pck. Vanillezucker', '250 ml Milch'],
  steps: [
    'Weiche Butter, Zucker, Eier und Vanillezucker schaumig rühren.',
    'Mehl, Backpulver und Milch dazugeben und zu einem glatten Teig verrühren.',
    'Waffeleisen vorheizen und leicht einfetten.',
    'Je eine Kelle Teig hineingeben und goldbraun backen.'
  ]
},
{
  id: 'boxty', title: 'Boxty (irische Kartoffelpfannkuchen)', cat: 'pfanne', time: 60,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['500 g mehligkochende Kartoffeln', '2 Eier', '225 g Mehl', '1 1/2 TL Backpulver', '300 ml Buttermilch', 'Salz', 'Pfeffer', '80 g Butter'],
  steps: [
    'Zwei Drittel der Kartoffeln waschen und etwa 30 Minuten kochen. Abgießen, abschrecken, pellen und durch die Kartoffelpresse drücken.',
    'Die übrigen Kartoffeln schälen, fein reiben und in einem Küchentuch gut ausdrücken.',
    'Eier trennen. Eigelb mit Mehl, Backpulver, beiden Kartoffelsorten und der Buttermilch verrühren, salzen und pfeffern.',
    'Eiweiß mit einer Prise Salz steif schlagen und unterheben.',
    'Etwas Butter in einer Pfanne schmelzen, eine Kelle Teig hineingeben.',
    'Bei mittlerer Hitze etwa 4 Minuten braten, wenden und weitere 4 Minuten goldbraun braten.',
    'Mit Butterflöckchen servieren.'
  ]
},
{
  id: 'roggenbroetchen', title: 'Roggenbrötchen', cat: 'brot', kids: true, time: 55,
  yield: { n: 12, unit: 'Brötchen' },
  ingredients: ['250 g Roggenmehl', '250 g Weizenmehl', '1 Pck. Backpulver', '1 TL Salz', '2 Eier', '500 g Quark', 'geröstete Sonnenblumenkerne'],
  steps: [
    'Ofen auf 180 °C vorheizen.',
    'Beide Mehlsorten mit Backpulver und Salz mischen.',
    'Eier und Quark dazugeben und alles gut verkneten.',
    'Mit nassen Händen kleine Brötchen formen und in Sonnenblumenkernen wälzen.',
    'Etwa 40 Minuten backen.'
  ]
},
{
  id: 'kartoffel-oliven-brot', title: 'Kartoffel-Oliven-Brot', cat: 'brot', time: 60,
  yield: { n: 1, unit: 'Blech' },
  ingredients: ['1 kg Mehl', '1 EL Salz', '1 EL Zucker', '2 Pck. Trockenhefe', '200 g Kartoffelpüreepulver', '1,25 l lauwarmes Wasser', '1 Glas grüne und schwarze Oliven', '1 Glas getrocknete Tomaten', '1 Hirtenkäse', 'Olivenöl zum Bestreichen', 'Oregano, Thymian, Basilikum, Rosmarin'],
  steps: [
    'Mehl, Salz, Zucker, Hefe, Püreepulver und Wasser mit den Knethaken verrühren. Zugedeckt über Nacht in den Kühlschrank stellen.',
    'Am nächsten Tag den Teig auf einem Backblech ausbreiten.',
    'Oliven und Tomaten klein schneiden, Käse würfeln, alles verteilen und tief in den Teig drücken. Wer mag, nimmt noch scharfe Peperoni dazu.',
    'Mit Olivenöl bestreichen und mit den Kräutern bestreuen.',
    'Bei 200 °C Umluft 15 Minuten backen, dann bei 175 °C noch etwa 25 Minuten.'
  ]
},
{
  id: 'hefezopf', title: 'Hefezopf', cat: 'brot', pic: 'bread', kids: true, time: 60,
  yield: { n: 1, unit: 'Zopf' },
  ingredients: ['1 kg Weizenmehl', '500 ml lauwarme Milch', '100 g Zucker', '1 Würfel frische Hefe', '150 g weiche Butter', '2 TL Salz', '2 Eier', 'Zum Bestreichen:', '1 Ei', '1 Prise Zucker', '1 Prise Salz'],
  steps: [
    'Mehl in eine große Schüssel sieben.',
    'Milch leicht erwärmen, Zucker und zerbröckelte Hefe darin verrühren, bis sich die Hefe aufgelöst hat.',
    'Die Eier dazugeben und gut verquirlen.',
    'Die Flüssigkeit auf einmal zum Mehl gießen, Butter und Salz dazu und sofort kräftig kneten – einen Vorteig braucht es nicht.',
    'So lange kneten, bis der Teig glatt und elastisch ist: von Hand etwa 10 Minuten, mit der Küchenmaschine kürzer.',
    'Mit einem feuchten Tuch abdecken und gehen lassen, bis er doppelt so groß ist (bis zu 2 Stunden).',
    'Auf der bemehlten Arbeitsfläche noch einmal durchkneten, in drei Stränge teilen und zu einem Zopf flechten.',
    'Den Zopf schräg auf ein Blech mit Backpapier legen.',
    'Das Ei mit je einer Prise Zucker und Salz sehr gut verquirlen und den Zopf damit bestreichen – so wird er beim Backen nicht zu dunkel.',
    'Noch einmal 30 Minuten gehen lassen. Inzwischen den Ofen auf 160 °C Umluft (oder 180 °C Ober-/Unterhitze) vorheizen.',
    'Auf mittlerer Schiene 30–35 Minuten backen, bis er karamellbraun ist.',
    'Klopftest: Klingt es hohl, wenn man von unten gegen den Zopf klopft, ist er fertig.'
  ]
},
{
  id: 'biertreber-brot', title: 'Biertreber-Brot', cat: 'brot', pic: 'oats', time: 30,
  yield: { n: 1, unit: 'Brot' },
  ingredients: ['250 g frischer Biertreber', '500 g Weizenmehl', '250 ml Bier', '7 g Trockenhefe', '3 TL Salz', 'Fett für die Form'],
  steps: [
    'Treber ist das ausgelaugte Malz, das beim Bierbrauen im Sieb übrig bleibt. Er sollte frisch und noch feucht sein – übrigen Treber kann man portionsweise einfrieren.',
    'Bier leicht erwärmen (lauwarm, nicht heiß) und die Hefe darin verrühren.',
    'Mehl, Salz und Treber in eine Schüssel geben, das Bier dazugießen und alles etwa 10 Minuten gut durchkneten. Klebt der Teig sehr, noch etwas Mehl dazugeben.',
    'Den Teig mit einem Tuch abdecken und etwa 1 Stunde an einem warmen Ort gehen lassen.',
    'Ofen auf 220 °C vorheizen und eine Kastenform einfetten.',
    'Den Teig kurz durchkneten, in die Form geben und backen, bis die Kruste goldbraun ist (etwa 45 Minuten).',
    'Klopftest: Klingt es hohl, wenn man von unten gegen das Brot klopft, ist es fertig. Auf einem Gitter abkühlen lassen.'
  ]
},
{
  id: 'treber-broetchen', title: 'Treber-Brötchen', cat: 'brot', kids: true, time: 30,
  yield: { n: 8, unit: 'Brötchen' },
  ingredients: ['100 g frischer Biertreber', '300 g Weizenmehl', '200 ml Milch', '30 g Butter', '1 Pck. Trockenhefe', '1 Prise Salz'],
  steps: [
    'Milch lauwarm erwärmen, die Butter darin schmelzen lassen und die Hefe einrühren.',
    'Mehl, Salz und Treber in einer Schüssel mischen, die Milch dazugießen und alles gut durchkneten, bis ein glatter Teig entsteht.',
    'Mit einem Tuch abdecken und etwa 1 Stunde gehen lassen.',
    'Ofen auf 225 °C vorheizen.',
    'Den Teig in 8 Stücke teilen, mit bemehlten Händen zu Brötchen formen und auf ein Blech mit Backpapier setzen. Wer mag, schneidet sie oben kreuzweise ein.',
    'Etwa 15 Minuten backen, bis sie goldbraun sind.'
  ]
},
{
  id: 'chatschapuri', title: 'Chatschapuri (georgisches Käsebrot)', cat: 'brot', kids: true, time: 60,
  yield: { n: 5, unit: 'Fladen' },
  ingredients: ['Teig:', '1 kg Mehl', '1 Würfel Hefe', '1 TL Salz', '1 EL Zucker', '2 EL Kefir', '1 TL Margarine', '500 ml lauwarmes Wasser',
    'Füllung:', '600 g Sauermilchkäse', '200 g russischer Käse', '½ TL Salz', '1 Ei',
    'Zum Bestreichen:', 'Butter'],
  steps: [
    'Teig:',
    'Hefe und Zucker im lauwarmen Wasser auflösen und ein paar Minuten stehen lassen.',
    'Mehl und Salz in eine große Schüssel geben, Hefewasser, Kefir und Margarine dazu und alles etwa 10 Minuten zu einem weichen, glatten Teig kneten.',
    'Zugedeckt etwa 1 Stunde gehen lassen, bis er deutlich größer ist.',
    'Füllung:',
    'Beide Käsesorten fein reiben oder zerbröseln und mit Ei und Salz zu einer Masse kneten.',
    'Formen und backen:',
    'Ofen auf die höchste Temperatur vorheizen (meist 250 °C).',
    'Teig und Füllung jeweils in 5 Portionen teilen.',
    'Jede Teigportion rund ausrollen (etwa 25 cm), eine Kugel Füllung in die Mitte legen, den Rand rundherum zur Mitte hochziehen und gut zusammendrücken.',
    'Den Fladen umdrehen und vorsichtig flach drücken oder ausrollen, bis er etwa 1 cm dick ist. Mit der Gabel ein paar Mal einstechen.',
    'Auf einem Blech mit Backpapier 10–15 Minuten backen, bis er goldbraun ist.',
    'Sofort mit Butter bestreichen und warm in Stücke schneiden.'
  ]
},
{
  id: 'schokobrot', title: 'Schokobrot', cat: 'brot', kids: true, time: 45,
  yield: { n: 1, unit: 'Brot' },
  ingredients: ['450 g Mehl', '1/2 TL Salz', '2 EL Butter', '2 EL Zucker', '2 TL Trockenhefe', '2 EL Kakaopulver', '300 ml lauwarmes Wasser', '100 g gehackte Zartbitterschokolade', 'Butter zum Bestreichen'],
  steps: [
    'Mehl und Salz in eine Schüssel geben, die Butter in kleinen Stücken hineinschneiden.',
    'Zucker, Hefe und Kakao unterrühren.',
    'Nach und nach das Wasser dazugießen, erst mit einem Löffel rühren, dann 10 Minuten kneten.',
    'Die Schokolade einkneten und den Teig 1–2 Stunden gehen lassen.',
    'Ofen auf 220 °C vorheizen. 10 Minuten backen, dann auf 190 °C herunterschalten und noch 20 Minuten backen.',
    'Mit geschmolzener Butter bestreichen und in einem Tuch abkühlen lassen.'
  ]
},
{
  id: 'schinken-pilz-sosse', title: 'Schinken-Pilz-Soße', cat: 'sosse', time: 20,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['2 Packungen gekochter Schinken', '2 Zwiebeln', '2 Dosen Champignons', '1 Packung Schmelzkäse', '1/4 l Milch', '4 Zehen Knoblauch', 'Salz', 'Pfeffer'],
  steps: [
    'Zwiebeln schälen, klein schneiden und glasig braten.',
    'Schinken klein schneiden und mit den Pilzen kurz mitbraten.',
    'Nach ein paar Minuten so viel Milch dazugießen, dass alles bedeckt ist, und den Schmelzkäse einrühren.',
    'Mit Salz, Pfeffer und gepresstem Knoblauch würzen und etwa 5 Minuten bei kleiner Hitze köcheln lassen.',
    'Passt gut zu Nudeln.'
  ]
},
{
  id: 'potato-wedges', title: 'Potato Wedges', cat: 'beilage', kids: true, time: 45,
  yield: { n: 4, unit: 'Portionen' },
  ingredients: ['1 kg Kartoffeln', 'Pflanzenöl', 'Salz'],
  steps: [
    'Ofen auf 200 °C vorheizen.',
    'Kartoffeln waschen, abtrocknen und in Viertel oder Achtel schneiden.',
    'Die Spalten in einer Schüssel mit reichlich Öl mischen.',
    'Auf Backbleche verteilen und backen, dabei alle 10 Minuten wenden.',
    'Wenn sie schön knusprig sind, in eine Schüssel geben und erst jetzt salzen.'
  ]
},
{
  id: 'schoko-frucht-kuchen', title: 'Schoko-Frucht-Kuchen', cat: 'kuchen', kids: true, time: 50,
  yield: { n: 1, unit: 'Form' },
  ingredients: ['1 Stück Butter (250 g)', '2 Tassen Rohrohrzucker', '2-3 Eier', '500 g Buttermilch oder Naturjoghurt', '1 TL Backpulver', '3 Tassen Mehl', '1 Tasse Kakao', 'Früchte: Äpfel, Kirschen oder Brombeeren', 'Puderzucker'],
  steps: [
    'Ofen auf 160 °C vorheizen.',
    'Butter und Zucker cremig schlagen, dann die Eier unterrühren.',
    'Buttermilch, Backpulver, Mehl und Kakao dazugeben und alles verrühren.',
    'Den Teig in eine eckige Auflaufform füllen und die Früchte darauf verteilen oder hineindrücken.',
    'Etwa 35 Minuten backen.',
    'Abkühlen lassen und mit Puderzucker bestäuben.'
  ]
},
{
  id: 'apfelkuchen', title: 'Gedeckter Apfelkuchen', cat: 'kuchen', time: 90,
  yield: { n: 1, unit: 'Form' },
  ingredients: ['Teig:', '450 g Mehl', '150 g Zucker', '190 g Margarine', '3 Eier', '1 1/2 TL Backpulver', '1 1/2 Pck. Vanillezucker',
    'Füllung:', '1-1,5 kg Äpfel', 'Zucker', 'Zimt', '1 Handvoll Rosinen',
    'Zuckerguss:', '125 g Puderzucker', '1-2 EL Wasser'],
  steps: [
    'Alle Zutaten für den Teig zu einem Mürbeteig verkneten und etwa 30 Minuten kalt stellen.',
    'Äpfel schälen, entkernen und klein schneiden.',
    'Mit Zucker, Zimt und Rosinen in einem Topf kurz andünsten.',
    'Ofen auf 160 °C vorheizen. Zwei Drittel des Teigs in eine gefettete Form drücken, dabei einen Rand hochziehen.',
    'Die Füllung daraufgeben. Das letzte Drittel ausrollen und als Deckel darüberlegen.',
    'Etwa 40 Minuten backen.',
    'Puderzucker mit Wasser verrühren und den Guss auf dem Kuchen verstreichen.'
  ]
},
{
  id: 'double-chocolate-cookies', title: 'Double Chocolate Chip Cookies', cat: 'kekse', pic: 'chocolate', kids: true, time: 40,
  yield: { n: 30, unit: 'Cookies' },
  ingredients: ['300 g Mehl', '100 g Kakao', '1 TL Natron', '1 TL Salz', '250 g weiche Butter', '250 g Zucker', '1 EL Zuckerrübensirup', '1 TL Bourbon-Vanillezucker', '2 Eier', '150 g Vollmilchschokolade', '150 g Zartbitterschokolade'],
  steps: [
    'Ofen auf 190 °C vorheizen.',
    'Mehl, Kakao, Natron und Salz mischen und beiseitestellen.',
    'Butter, Zucker und Sirup mit der Küchenmaschine etwa 3 Minuten fluffig schlagen.',
    'Vanillezucker und Eier dazugeben und weitere 3 Minuten schlagen.',
    'Die Mehlmischung vorsichtig unterheben.',
    'Schokolade grob hacken und ebenfalls unterheben.',
    'Mit einem Löffel kleine Häufchen auf ein Blech mit Backpapier setzen.',
    'Je nach Größe 10–13 Minuten backen, kurz abkühlen lassen und dann auf ein Gitter setzen.'
  ]
},
{
  id: 'vanilleschiffchen', title: 'Vanilleschiffchen', cat: 'kekse', kids: true, time: 60,
  yield: { n: 2, unit: 'Bleche' },
  ingredients: ['250 g Mehl', '50 g gemahlene Mandeln', '75 g Zucker', '1 Vanilleschote', '1 Prise Salz', '180 g Butter',
    'Zum Bestreuen:', '2 EL Puderzucker', '1 Pck. Vanillezucker'],
  steps: [
    'Vanilleschote aufschneiden und das Mark herauskratzen.',
    'Mehl, Mandeln, Zucker, Vanillemark, Salz und Butter zu einem Mürbeteig kneten.',
    'Zur Kugel formen, in Folie wickeln und 30 Minuten in den Kühlschrank legen.',
    'Auf der leicht bemehlten Arbeitsfläche Rollen von etwa 3 cm Durchmesser formen, wieder einwickeln und noch einmal 30 Minuten kühlen.',
    'Die Rollen in 1 cm dicke Scheiben schneiden, zu Kugeln rollen und mit zwei Fingern zu Schiffchen eindrücken. Oder den Teig 5 mm dick ausrollen und Schiffchen ausstechen.',
    'Auf ein Blech mit Backpapier setzen und bei 200 °C 10–12 Minuten backen.',
    'Puderzucker und Vanillezucker mischen und die noch warmen Schiffchen damit bestreuen. Auf dem Blech abkühlen lassen.'
  ]
},
{
  id: 'haferflocken-kekse', title: 'Haferflocken-Kekse', cat: 'kekse', kids: true, time: 30,
  yield: { n: 1, unit: 'Blech' },
  ingredients: ['100 g Haferflocken', '50 g Halbfettmargarine', '50 g Butter', '100 g Zucker', '1 Messerspitze Zimt', '1 Ei', '2 EL Mehl', '1/2 TL Backpulver'],
  steps: [
    'Ofen auf 180 °C vorheizen.',
    'Margarine und Butter schmelzen und mit dem Zucker aufschlagen.',
    'Haferflocken, Zimt, Mehl und Backpulver mit einem Löffel einrühren.',
    'Zum Schluss das Ei einrühren.',
    'Kleine Häufchen mit viel Abstand auf ein Blech mit Backpapier setzen – die Kekse laufen stark auseinander.',
    '10 Minuten backen und gut auskühlen lassen.'
  ]
},
{
  id: 'bratapfelmarmelade', title: 'Bratapfelmarmelade', cat: 'marmelade', time: 40,
  yield: { n: 6, unit: 'Gläser' },
  ingredients: ['100 g Rosinen', '60 g gehackte Mandeln', '2 kg Äpfel', '6 EL Zitronensaft', '1 TL Zimt', '2 Vanilleschoten', '2 Pck. Gelierzucker 2:1'],
  steps: [
    'Rosinen über Nacht in Apfelsaft einlegen (für Erwachsene auch in Rotwein oder Rum).',
    'Mandeln ohne Fett in einer Pfanne anrösten.',
    'Äpfel schälen und würfeln. Vanilleschoten aufschneiden und das Mark herauskratzen.',
    'Äpfel mit Zitronensaft, Zimt und Vanille 5 Minuten dünsten.',
    'Rosinen, Mandeln und Gelierzucker dazugeben und etwa 4 Minuten sprudelnd kochen – die Marmelade soll stückig bleiben.',
    'Heiß in saubere Gläser füllen und sofort verschließen.'
  ]
},
{
  id: 'ipanema', title: 'Ipanema (alkoholfrei)', cat: 'getraenk', kids: true, time: 5,
  yield: { n: 1, unit: 'Glas' },
  ingredients: ['1 Limette', '3 TL brauner Zucker', 'Crushed Ice', 'Ginger Ale zum Auffüllen'],
  steps: [
    'Limette achteln und in ein Glas geben.',
    'Braunen Zucker darüberstreuen und die Limette mit einem Stößel andrücken.',
    'Das Glas mit Crushed Ice füllen.',
    'Mit Ginger Ale auffüllen und umrühren.'
  ]
},
{
  id: 'tomaten-rucola-smoothie', title: 'Tomaten-Rucola-Smoothie', cat: 'getraenk', time: 10,
  yield: { n: 2, unit: 'Gläser' },
  ingredients: ['5 Tomaten', '1 Handvoll Rucola', '2 EL Olivenöl', 'Basilikum, Oregano, Salbei, Liebstöckel', 'Salz', 'Pfeffer'],
  steps: [
    'Tomaten waschen und vierteln.',
    'Mit Rucola, Kräutern, Salz, Pfeffer und Olivenöl in den Mixer geben.',
    'Fein pürieren und kalt genießen.'
  ]
}
];
