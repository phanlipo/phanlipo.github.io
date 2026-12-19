/* English versions of the recipes in recipes.js, shown when the app is in English.
   Keyed by recipe id. Every list has exactly as many lines as the German one, in the same order and with headings
   (lines ending in ":") at the same places – ticks and scaling count lines (checked in tests/cookbook.spec.mjs).
   Units: g, kg, ml, l, tbsp, tsp, pack, pinch, cup, clove, bunch, jar, can, piece, cube, handful (see ingredients.js). */
window.RECIPES_EN = {
  'zwiebelsuppe': {
    title: 'French onion soup', unit: 'bowls',
    ingredients: ['750 g onions', '40 g butter', '5 tbsp olive oil', '1 tbsp flour', '2 l beef stock', 'salt', 'pepper', '1 baguette', '1 clove garlic', '100 g cheese'],
    steps: [
      'Peel the onions and cut them into rings.',
      'Heat the butter and 1 tbsp oil in a pot and soften the onions in it until glassy.',
      'Dust the flour over them and cook everything for 3 more minutes.',
      'Pour in the stock, add salt and pepper. Cover and cook on a low heat for about 30 minutes.',
      'Cut the baguette into 16 slices, drizzle with 2 tbsp oil and toast on both sides in a pan until golden.',
      'Peel the garlic, cut it in half and rub the bread slices with it. Grate the cheese.',
      'Share the soup between 8 ovenproof bowls and put 2 slices of bread on each.',
      'Sprinkle with cheese, drizzle with the rest of the oil and bake under the hot grill.'
    ]
  },
  'nudelsalat': {
    title: 'Mediterranean pasta salad', unit: 'servings',
    ingredients: ['500 g penne rigate', '1 jar sun-dried tomatoes in oil', '1 bunch basil', 'salt', 'pepper'],
    steps: [
      'Cook the pasta in salted water until al dente, drain and let it cool.',
      'Chop the dried tomatoes. Keep the oil from the jar!',
      'Chop the basil.',
      'Mix tomatoes, basil and the oil with the pasta.',
      'Season with salt and pepper and put it in the fridge.',
      'Stir once more before serving.'
    ]
  },
  'rucolasalat': {
    title: 'Colourful rocket salad', unit: 'servings',
    ingredients: ['1 pack rocket', '1 avocado', '1 pack cherry tomatoes', '8-10 sun-dried tomatoes', '150 g feta cheese', '1 pack croutons', '1 handful pine nuts or other nuts',
      'Dressing:', '4 tbsp oil', '2 tbsp balsamic vinegar', '2 tbsp lukewarm vegetable stock', 'salt', 'pepper'],
    steps: [
      'Wash the rocket and spin it dry.',
      'Dice the avocado, halve the cherry tomatoes, cut the dried tomatoes into strips.',
      'Crumble the feta and put everything in a bowl with the croutons and nuts.',
      'Stir the dressing together and pour it over the salad – double the amount is nice too.'
    ]
  },
  'curry-kohl': {
    title: 'Curry cabbage', unit: 'servings',
    ingredients: ['1 white cabbage', '250 g minced meat', '1 tub sour cream', '1 onion', 'stock for cooking', 'curry powder', 'paprika', 'salt', 'pepper'],
    steps: [
      'Cut the cabbage into small pieces and simmer it in stock for 15 minutes.',
      'Chop the onion and fry it with the mince. Season well.',
      'Drain the cabbage, leaving a little stock in the pot.',
      'Mix mince, sour cream and spices into the cabbage and let it stand for a moment.'
    ]
  },
  'quinoa-buletten': {
    title: 'Quinoa patties', unit: 'servings',
    ingredients: ['200 g quinoa', '550 ml still mineral water', 'sea salt', '2 red onions', '1 bunch parsley', '2 tsp mustard', '2 tsp locust bean gum', '1 tsp sweet paprika', 'pepper', '3-4 tbsp olive oil'],
    steps: [
      'Rinse the quinoa briefly in a fine sieve.',
      'Boil it uncovered with the water and ½ tsp salt in a small pot for about 17 minutes, until the water is gone.',
      'Meanwhile peel and finely chop the onions, wash the parsley and chop the leaves.',
      'Knead the quinoa with mustard, locust bean gum, paprika, onions and parsley into a firm mixture. Season well with salt and pepper.',
      'If the mixture is too dry, add a little water.',
      'Shape patties and fry them in hot oil for about 4 minutes on each side, until they have a little colour.',
      'Drain on kitchen paper.'
    ]
  },
  'crepes': {
    title: 'Crêpes', unit: 'pieces',
    ingredients: ['250 g flour', '500 ml milk', '4 eggs', '50 g margarine or butter', '1 pack vanilla sugar', 'a little fat for the pan'],
    steps: [
      'Melt the margarine or butter.',
      'Whisk flour, milk, eggs, the melted margarine and vanilla sugar into a smooth batter.',
      'Heat a pan with a little fat. Pour in a ladle of batter and swirl the pan until the bottom is thinly covered.',
      'Fry until the edge is golden brown, flip and fry briefly. You do not need a special crêpe pan.',
      'Fill with sugar, cinnamon, apple sauce or chocolate spread and roll up.'
    ]
  },
  'pancakes': {
    title: 'Pancakes', unit: 'servings',
    ingredients: ['3 eggs', '1 pinch salt', '1 tbsp sugar', '2 cups milk', '4 tbsp butter', '2 cups flour', '1 tsp baking powder'],
    steps: [
      'Separate the eggs. Beat the yolks with sugar and salt until fluffy.',
      'Melt the butter and stir it in with the milk, flour and baking powder.',
      'Whisk the egg whites until stiff and gently fold them in.',
      'Fry small pancakes in a hot pan until golden brown on both sides.'
    ]
  },
  'waffeln': {
    title: 'Waffles', unit: 'waffles',
    ingredients: ['250 g flour', '100 g sugar', '125 g butter or margarine', '3 eggs', '1 tsp baking powder', '1 pack vanilla sugar', '250 ml milk'],
    steps: [
      'Beat soft butter, sugar, eggs and vanilla sugar until fluffy.',
      'Add flour, baking powder and milk and stir into a smooth batter.',
      'Heat the waffle iron and grease it lightly.',
      'Pour in one ladle of batter at a time and bake until golden brown.'
    ]
  },
  'boxty': {
    title: 'Boxty (Irish potato pancakes)', unit: 'servings',
    ingredients: ['500 g floury potatoes', '2 eggs', '225 g flour', '1 1/2 tsp baking powder', '300 ml buttermilk', 'salt', 'pepper', '80 g butter'],
    steps: [
      'Wash two thirds of the potatoes and boil them for about 30 minutes. Drain, rinse with cold water, peel and press through a potato ricer.',
      'Peel the remaining potatoes, grate them finely and squeeze them out well in a tea towel.',
      'Separate the eggs. Stir the yolks with flour, baking powder, both kinds of potato and the buttermilk, add salt and pepper.',
      'Whisk the egg whites with a pinch of salt until stiff and fold them in.',
      'Melt a little butter in a pan and add a ladle of batter.',
      'Fry on a medium heat for about 4 minutes, flip and fry for another 4 minutes until golden brown.',
      'Serve with flakes of butter.'
    ]
  },
  'roggenbroetchen': {
    title: 'Rye rolls', unit: 'rolls',
    ingredients: ['250 g rye flour', '250 g wheat flour', '1 pack baking powder', '1 tsp salt', '2 eggs', '500 g quark', 'roasted sunflower seeds'],
    steps: [
      'Preheat the oven to 180 °C.',
      'Mix both kinds of flour with baking powder and salt.',
      'Add eggs and quark and knead everything well.',
      'Shape small rolls with wet hands and roll them in sunflower seeds.',
      'Bake for about 40 minutes.'
    ]
  },
  'kartoffel-oliven-brot': {
    title: 'Potato and olive bread', unit: 'tray',
    ingredients: ['1 kg flour', '1 tbsp salt', '1 tbsp sugar', '2 packs dried yeast', '200 g instant mashed potato powder', '1,25 l lukewarm water', '1 jar green and black olives', '1 jar sun-dried tomatoes', '1 piece feta cheese', 'olive oil for brushing', 'oregano, thyme, basil, rosemary'],
    steps: [
      'Mix flour, salt, sugar, yeast, potato powder and water with the dough hooks. Cover and leave in the fridge overnight.',
      'The next day spread the dough on a baking tray.',
      'Chop olives and tomatoes, dice the cheese, spread everything over the dough and press it in deeply. Add hot peppers if you like.',
      'Brush with olive oil and sprinkle with the herbs.',
      'Bake at 200 °C fan for 15 minutes, then at 175 °C for about 25 minutes more.'
    ]
  },
  'hefezopf': {
    title: 'Plaited sweet bread', unit: 'plait',
    ingredients: ['1 kg wheat flour', '500 ml lukewarm milk', '100 g sugar', '1 cube fresh yeast', '150 g soft butter', '2 tsp salt', '2 eggs', 'For brushing:', '1 egg', '1 pinch sugar', '1 pinch salt'],
    steps: [
      'Sift the flour into a large bowl.',
      'Warm the milk slightly and stir in sugar and crumbled yeast until the yeast has dissolved.',
      'Add the eggs and whisk well.',
      'Pour the liquid into the flour all at once, add butter and salt and knead hard straight away – no starter dough needed.',
      'Knead until the dough is smooth and elastic: about 10 minutes by hand, less with a stand mixer.',
      'Cover with a damp cloth and let it rise until it has doubled (up to 2 hours).',
      'Knead again on a floured surface, divide into three strands and plait them.',
      'Lay the plait diagonally on a tray with baking paper.',
      'Whisk the egg very well with a pinch each of sugar and salt and brush the plait with it – this way it does not get too dark in the oven.',
      'Let it rise for another 30 minutes. Meanwhile preheat the oven to 160 °C fan (or 180 °C top and bottom heat).',
      'Bake on the middle shelf for 30–35 minutes, until caramel brown.',
      'Knock test: if it sounds hollow when you knock on the bottom, it is done.'
    ]
  },
  'biertreber-brot': {
    title: 'Spent grain bread', unit: 'loaf',
    ingredients: ['250 g fresh spent grain', '500 g wheat flour', '250 ml beer', '7 g dried yeast', '3 tsp salt', 'fat for the tin'],
    steps: [
      'Spent grain is the used malt left in the sieve after brewing beer. It should be fresh and still moist – spare grain can be frozen in portions.',
      'Warm the beer slightly (lukewarm, not hot) and stir in the yeast.',
      'Put flour, salt and spent grain in a bowl, pour in the beer and knead everything well for about 10 minutes. If the dough is very sticky, add a little more flour.',
      'Cover the dough with a cloth and let it rise in a warm place for about 1 hour.',
      'Preheat the oven to 220 °C and grease a loaf tin.',
      'Knead the dough briefly, put it in the tin and bake until the crust is golden brown (about 45 minutes).',
      'Knock test: if it sounds hollow when you knock on the bottom, it is done. Let it cool on a rack.'
    ]
  },
  'treber-broetchen': {
    title: 'Spent grain rolls', unit: 'rolls',
    ingredients: ['100 g fresh spent grain', '300 g wheat flour', '200 ml milk', '30 g butter', '1 pack dried yeast', '1 pinch salt'],
    steps: [
      'Warm the milk until lukewarm, let the butter melt in it and stir in the yeast.',
      'Mix flour, salt and spent grain in a bowl, pour in the milk and knead well until the dough is smooth.',
      'Cover with a cloth and let it rise for about 1 hour.',
      'Preheat the oven to 225 °C.',
      'Divide the dough into 8 pieces, shape rolls with floured hands and put them on a tray with baking paper. Cut a cross on top if you like.',
      'Bake for about 15 minutes, until golden brown.'
    ]
  },
  'chatschapuri': {
    title: 'Khachapuri (Georgian cheese bread)', unit: 'flatbreads',
    ingredients: ['Dough:', '1 kg flour', '1 cube yeast', '1 tsp salt', '1 tbsp sugar', '2 tbsp kefir', '1 tsp margarine', '500 ml lukewarm water',
      'Filling:', '600 g sour milk cheese', '200 g Russian cheese', '½ tsp salt', '1 egg',
      'For brushing:', 'butter'],
    steps: [
      'Dough:',
      'Dissolve yeast and sugar in the lukewarm water and leave for a few minutes.',
      'Put flour and salt in a large bowl, add the yeast water, kefir and margarine and knead everything for about 10 minutes into a soft, smooth dough.',
      'Cover and let it rise for about 1 hour, until it is clearly bigger.',
      'Filling:',
      'Grate or crumble both cheeses finely and knead them with egg and salt into a paste.',
      'Shaping and baking:',
      'Preheat the oven to the highest temperature (usually 250 °C).',
      'Divide the dough and the filling into 5 portions each.',
      'Roll out each piece of dough into a circle (about 25 cm), put a ball of filling in the middle, pull the edge up all around to the middle and press it together well.',
      'Turn the flatbread over and gently press or roll it flat until it is about 1 cm thick. Prick it a few times with a fork.',
      'Bake on a tray with baking paper for 10–15 minutes, until golden brown.',
      'Brush with butter straight away and cut into pieces while warm.'
    ]
  },
  'schokobrot': {
    title: 'Chocolate bread', unit: 'loaf',
    ingredients: ['450 g flour', '1/2 tsp salt', '2 tbsp butter', '2 tbsp sugar', '2 tsp dried yeast', '2 tbsp cocoa powder', '300 ml lukewarm water', '100 g chopped dark chocolate', 'butter for brushing'],
    steps: [
      'Put flour and salt in a bowl and cut the butter into it in small pieces.',
      'Stir in sugar, yeast and cocoa.',
      'Gradually pour in the water, first stir with a spoon, then knead for 10 minutes.',
      'Knead in the chocolate and let the dough rise for 1–2 hours.',
      'Preheat the oven to 220 °C. Bake for 10 minutes, then turn down to 190 °C and bake for 20 minutes more.',
      'Brush with melted butter and let it cool wrapped in a cloth.'
    ]
  },
  'schinken-pilz-sosse': {
    title: 'Ham and mushroom sauce', unit: 'servings',
    ingredients: ['2 packs cooked ham', '2 onions', '2 cans mushrooms', '1 pack processed cheese', '1/4 l milk', '4 cloves garlic', 'salt', 'pepper'],
    steps: [
      'Peel the onions, chop them and fry until glassy.',
      'Cut the ham into small pieces and fry it briefly with the mushrooms.',
      'After a few minutes pour in enough milk to cover everything and stir in the processed cheese.',
      'Season with salt, pepper and pressed garlic and simmer on a low heat for about 5 minutes.',
      'Goes well with pasta.'
    ]
  },
  'potato-wedges': {
    title: 'Potato wedges', unit: 'servings',
    ingredients: ['1 kg potatoes', 'vegetable oil', 'salt'],
    steps: [
      'Preheat the oven to 200 °C.',
      'Wash and dry the potatoes and cut them into quarters or eighths.',
      'Mix the wedges with plenty of oil in a bowl.',
      'Spread them on baking trays and bake, turning them every 10 minutes.',
      'When they are nice and crispy, put them in a bowl and only now add salt.'
    ]
  },
  'schoko-frucht-kuchen': {
    title: 'Chocolate fruit cake', unit: 'tin',
    ingredients: ['1 piece butter (250 g)', '2 cups raw cane sugar', '2-3 eggs', '500 g buttermilk or plain yoghurt', '1 tsp baking powder', '3 cups flour', '1 cup cocoa', 'fruit: apples, cherries or blackberries', 'icing sugar'],
    steps: [
      'Preheat the oven to 160 °C.',
      'Beat butter and sugar until creamy, then stir in the eggs.',
      'Add buttermilk, baking powder, flour and cocoa and stir everything together.',
      'Pour the batter into a square baking dish and spread the fruit on top or press it in.',
      'Bake for about 35 minutes.',
      'Let it cool and dust with icing sugar.'
    ]
  },
  'apfelkuchen': {
    title: 'Covered apple pie', unit: 'tin',
    ingredients: ['Dough:', '450 g flour', '150 g sugar', '190 g margarine', '3 eggs', '1 1/2 tsp baking powder', '1 1/2 packs vanilla sugar',
      'Filling:', '1-1,5 kg apples', 'sugar', 'cinnamon', '1 handful raisins',
      'Icing:', '125 g icing sugar', '1-2 tbsp water'],
    steps: [
      'Knead all ingredients for the dough into a shortcrust pastry and chill for about 30 minutes.',
      'Peel the apples, remove the cores and cut them into small pieces.',
      'Soften them briefly in a pot with sugar, cinnamon and raisins.',
      'Preheat the oven to 160 °C. Press two thirds of the dough into a greased tin, pulling up an edge.',
      'Put the filling on top. Roll out the last third and lay it over as a lid.',
      'Bake for about 40 minutes.',
      'Stir icing sugar with water and spread the icing over the pie.'
    ]
  },
  'double-chocolate-cookies': {
    title: 'Double chocolate chip cookies', unit: 'cookies',
    ingredients: ['300 g flour', '100 g cocoa', '1 tsp baking soda', '1 tsp salt', '250 g soft butter', '250 g sugar', '1 tbsp sugar beet syrup', '1 tsp bourbon vanilla sugar', '2 eggs', '150 g milk chocolate', '150 g dark chocolate'],
    steps: [
      'Preheat the oven to 190 °C.',
      'Mix flour, cocoa, baking soda and salt and set aside.',
      'Beat butter, sugar and syrup in the stand mixer for about 3 minutes until fluffy.',
      'Add vanilla sugar and eggs and beat for another 3 minutes.',
      'Gently fold in the flour mixture.',
      'Roughly chop the chocolate and fold it in too.',
      'Put small heaps on a tray with baking paper using a spoon.',
      'Bake for 10–13 minutes depending on size, let them cool briefly and then move them to a rack.'
    ]
  },
  'vanilleschiffchen': {
    title: 'Vanilla boats', unit: 'trays',
    ingredients: ['250 g flour', '50 g ground almonds', '75 g sugar', '1 vanilla pod', '1 pinch salt', '180 g butter',
      'For sprinkling:', '2 tbsp icing sugar', '1 pack vanilla sugar'],
    steps: [
      'Cut open the vanilla pod and scrape out the seeds.',
      'Knead flour, almonds, sugar, vanilla seeds, salt and butter into a shortcrust pastry.',
      'Shape into a ball, wrap in foil and put in the fridge for 30 minutes.',
      'On a lightly floured surface shape rolls about 3 cm thick, wrap them again and chill for another 30 minutes.',
      'Cut the rolls into 1 cm slices, roll them into balls and press them into boats with two fingers. Or roll the dough out 5 mm thick and cut out boats.',
      'Put them on a tray with baking paper and bake at 200 °C for 10–12 minutes.',
      'Mix icing sugar and vanilla sugar and sprinkle it over the boats while still warm. Let them cool on the tray.'
    ]
  },
  'haferflocken-kekse': {
    title: 'Oat biscuits', unit: 'tray',
    ingredients: ['100 g rolled oats', '50 g low-fat margarine', '50 g butter', '100 g sugar', '1 pinch cinnamon', '1 egg', '2 tbsp flour', '1/2 tsp baking powder'],
    steps: [
      'Preheat the oven to 180 °C.',
      'Melt margarine and butter and beat them with the sugar.',
      'Stir in oats, cinnamon, flour and baking powder with a spoon.',
      'Stir in the egg last.',
      'Put small heaps far apart on a tray with baking paper – the biscuits spread a lot.',
      'Bake for 10 minutes and let them cool completely.'
    ]
  },
  'bratapfelmarmelade': {
    title: 'Baked apple jam', unit: 'jars',
    ingredients: ['100 g raisins', '60 g chopped almonds', '2 kg apples', '6 tbsp lemon juice', '1 tsp cinnamon', '2 vanilla pods', '2 packs jam sugar 2:1'],
    steps: [
      'Soak the raisins in apple juice overnight (for grown-ups also in red wine or rum).',
      'Toast the almonds in a dry pan.',
      'Peel and dice the apples. Cut open the vanilla pods and scrape out the seeds.',
      'Cook the apples with lemon juice, cinnamon and vanilla for 5 minutes.',
      'Add raisins, almonds and jam sugar and boil hard for about 4 minutes – the jam should stay chunky.',
      'Fill into clean jars while hot and close them straight away.'
    ]
  },
  'ipanema': {
    title: 'Ipanema (alcohol-free)', unit: 'glass',
    ingredients: ['1 lime', '3 tsp brown sugar', 'crushed ice', 'ginger ale to top up'],
    steps: [
      'Cut the lime into eighths and put them in a glass.',
      'Sprinkle with brown sugar and crush the lime with a muddler.',
      'Fill the glass with crushed ice.',
      'Top up with ginger ale and stir.'
    ]
  },
  'tomaten-rucola-smoothie': {
    title: 'Tomato and rocket smoothie', unit: 'glasses',
    ingredients: ['5 tomatoes', '1 handful rocket', '2 tbsp olive oil', 'basil, oregano, sage, lovage', 'salt', 'pepper'],
    steps: [
      'Wash the tomatoes and cut them into quarters.',
      'Put them in the blender with rocket, herbs, salt, pepper and olive oil.',
      'Blend until smooth and enjoy cold.'
    ]
  }
};
