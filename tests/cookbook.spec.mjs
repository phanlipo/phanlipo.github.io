// Kochbuch: Rezepte mit Zutatenbildern, Portionen umrechnen, abhaken, eigene Rezepte
import { test, expect, switchLang, clipboardText } from './helpers.mjs';

const open = async (page, title) => {
  await page.locator(`#list button.open:has(.name:text-is("${title}"))`).click();
  await expect(page.locator('#rTitle')).toHaveText(title);
};
const tiles = page => page.locator('#rIng .ing');

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 800 } });
  test.beforeEach(async ({ page }) => { await page.goto('/cookbook/'); });

  test('every ingredient of the built-in recipes gets a picture of its own (no mixing bowl)', async ({ page }) => {
    const missing = await page.evaluate(() => window.RECIPES.flatMap(r => r.ingredients.map(Ingredients.parse)
      .filter(x => x && !x.head && Ingredients.pic(x.name) === 'bowl').map(x => `${r.id}: ${x.name}`)));
    expect(missing).toEqual([]);
    // Every picture used exists in the sprite
    const ids = await page.evaluate(async () => {
      const svg = await (await fetch('ingredients.svg')).text();
      return { have: [...svg.matchAll(/<symbol id="([a-z]+)"/g)].map(m => m[1]), want: Ingredients.PICS.map(p => p[0]).concat('bowl', window.RECIPES.map(r => r.pic).filter(Boolean)) };
    });
    expect(ids.want.filter(id => !ids.have.includes(id))).toEqual([]);
  });

  test('parsing and scaling of ingredient lines', async ({ page }) => {
    const r = await page.evaluate(() => {
      const I = Ingredients, show = (l, f = 1) => { const it = I.scale(I.parse(l), f); return [I.amountText(it), I.nameFor(it)].join(' | '); };
      return [show('250 g Mehl', .5), show('1 1/2 TL Backpulver'), show('1 1/2 TL Backpulver', 2), show('4 Eier', .25), show('1 Ei', 3),
        show('2-3 Eier', 2), show('1/4 l Milch'), show('1,5 kg Äpfel', .5), show('Salz', 2), show('2 Packungen Schinken', .5),
        show('½ TL Salz', .5), show('3 TL Zucker', 1 / 3), JSON.stringify(I.parse('Teig:')),
        I.pic('Knoblauch'), I.pic('mehligkochende Kartoffeln'), I.pic('Buttermilch'), I.pic('Olivenöl'), I.pic('Oliven'), I.pic('Vollmilchschokolade'), I.pic('Eier'), I.pic('Weißkohl')];
    });
    expect(r).toEqual(['125 g | Mehl', '1½ TL | Backpulver', '3 TL | Backpulver', '1 | Ei', '3 | Eier',
      '4–6 | Eier', '250 ml | Milch', '750 g | Äpfel', ' | Salz', '1 Packung | Schinken',
      '¼ TL | Salz', '1 TL | Zucker', '{"head":"Teig"}',
      'garlic', 'potato', 'milk', 'oil', 'olive', 'chocolate', 'egg', 'cabbage']);
  });

  test('a recipe shows pictures and amounts, servings convert them, ticks are kept until another recipe', async ({ page }) => {
    await page.locator('#cats [data-cat="pfanne"]').click();
    await expect(page.locator('#list .name')).toHaveText(['Boxty (irische Kartoffelpfannkuchen)', 'Crêpes', 'Pancakes', 'Waffeln']);
    await open(page, 'Crêpes');
    await expect(page.locator('#listCard')).toBeHidden();
    await expect(page.locator('#servings')).toHaveText('10 Stück');
    await expect(tiles(page)).toHaveCount(6);
    await expect(tiles(page).nth(2)).toHaveAccessibleName('4 Eier');
    await expect(tiles(page).nth(2).locator('use')).toHaveAttribute('href', 'ingredients.svg#egg');
    await expect(page.locator('#btnServReset')).toBeHidden();
    for (let i = 0; i < 5; i++) await page.click('#btnLess');
    await expect(page.locator('#servings')).toHaveText('5 Stück');
    await expect(tiles(page).nth(0)).toHaveAccessibleName('125 g Mehl');
    await expect(tiles(page).nth(2)).toHaveAccessibleName('2 Eier');
    await page.click('#btnServReset');
    await expect(tiles(page).nth(0)).toHaveAccessibleName('250 g Mehl');
    // Tick an ingredient and a step: kept while scaling, gone with another recipe
    await tiles(page).nth(1).click();
    await expect(tiles(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#rSteps input').first().check();
    await page.click('#btnMore');
    await expect(tiles(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
    // Back gesture returns to the list
    await page.goBack();
    await expect(page.locator('#listCard')).toBeVisible();
    await open(page, 'Pancakes');
    await expect(page.locator('#rIng .ing[aria-pressed="true"]')).toHaveCount(0);
    await expect(page.locator('#rSteps input:checked')).toHaveCount(0);
  });

  test('search finds ingredients, favourites survive a reload', async ({ page }) => {
    await page.fill('#q', 'äpfel');
    await expect(page.locator('#list .name')).toHaveText(['Bratapfelmarmelade', 'Gedeckter Apfelkuchen', 'Schoko-Frucht-Kuchen']);
    await page.locator('#list [data-fav="apfelkuchen"]').click();
    await page.fill('#q', '');
    await page.locator('#cats [data-cat="fav"]').click();
    await expect(page.locator('#list .name')).toHaveText(['Gedeckter Apfelkuchen']);
    await page.reload();
    await expect(page.locator('#cats [data-cat="fav"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#list .name')).toHaveText(['Gedeckter Apfelkuchen']);
    await open(page, 'Gedeckter Apfelkuchen');
    await expect(page.locator('#rIng .group')).toHaveText(['Teig', 'Füllung', 'Zuckerguss']);
    await expect(page.locator('#btnFav')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#btnEdit')).toBeHidden();
  });

  test('own recipe: add, edit, delete with undo; copy gives the scaled text', async ({ page }) => {
    await page.click('#btnAdd');
    await page.click('#editDlg button[type="submit"]');
    await expect(page.locator('#editErr')).toHaveText('Bitte einen Namen eingeben.');
    await page.fill('#fTitle', 'Kakao');
    await page.selectOption('#fCat', 'getraenk');
    await page.fill('#fN', '2');
    await page.fill('#fUnit', 'Tassen');
    await page.fill('#fTime', '5');
    await page.fill('#fIng', '400 ml Milch\n2 EL Kakaopulver\n1 EL Zucker');
    await page.fill('#fSteps', 'Milch warm machen.\nKakao und Zucker einrühren.');
    await page.check('#fKids');
    await page.click('#editDlg button[type="submit"]');
    await expect(page.locator('#editDlg')).toBeHidden();
    await expect(page.locator('#rTitle')).toHaveText('Kakao');
    await expect(page.locator('#servings')).toHaveText('2 Tassen');
    expect(await page.locator('#rIng .ing use').evaluateAll(u => u.map(x => x.getAttribute('href'))))
      .toEqual(['ingredients.svg#milk', 'ingredients.svg#cocoa', 'ingredients.svg#sugar']);
    await page.click('#btnLess');
    await expect(page.locator('#servings')).toHaveText('1,5 Tassen');   // half steps for 1–2 servings
    await page.click('#btnLess');
    await expect(page.locator('#servings')).toHaveText('1 Tasse');
    await page.click('#btnCopy');
    expect(await clipboardText(page)).toBe('Kakao\n\nZutaten für 1 Tasse\n- 200 ml Milch\n- 1 EL Kakaopulver\n- ½ EL Zucker\n\n1. Milch warm machen.\n2. Kakao und Zucker einrühren.');
    // Edit
    await page.click('#btnEdit');
    await expect(page.locator('#fTitle')).toHaveValue('Kakao');
    await page.fill('#fTitle', 'Heißer Kakao');
    await page.click('#editDlg button[type="submit"]');
    await expect(page.locator('#rTitle')).toHaveText('Heißer Kakao');
    await page.reload();
    await page.locator('#cats [data-cat="own"]').click();
    await expect(page.locator('#list .name')).toHaveText(['Heißer Kakao']);
    await open(page, 'Heißer Kakao');
    // Delete, then undo
    await page.click('#btnDelete');
    await expect(page.locator('#listCard')).toBeVisible();
    await expect(page.locator('#emptyText')).toHaveText('Noch keine eigenen Rezepte.');
    await page.locator('#toast .toast-action').click();
    await expect(page.locator('#rTitle')).toHaveText('Heißer Kakao');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cookbook.recipes.v1'))))
      .toEqual([expect.objectContaining({ title: 'Heißer Kakao', cat: 'getraenk', kids: true, time: 5, yield: { n: 2, unit: 'Tassen' } })]);
  });

  test('a link with ?r= opens the recipe; the language switch keeps it', async ({ page }) => {
    await page.goto('/cookbook/?r=hefezopf');
    await expect(page.locator('#rTitle')).toHaveText('Hefezopf');
    await expect(page.locator('#rSteps label')).toHaveCount(12);
    await switchLang(page, 'en');
    await expect(page.locator('#rTags li').first()).toHaveText('Bread & yeast dough');
    await expect(page.locator('#rTitle')).toHaveText('Plaited sweet bread');
    await expect(page.locator('#rTitle')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#btnServReset')).toBeHidden();
    await expect(page.locator('[data-i18n="ingredients"]')).toHaveText('Ingredients');
  });
});

test('step headings: Chatschapuri has three parts, numbers count only the steps', async ({ page }) => {
  await page.goto('/cookbook/?r=chatschapuri');
  await expect(page.locator('#rSteps li.head')).toHaveText(['Teig', 'Füllung', 'Formen und backen']);
  await expect(page.locator('#rSteps input')).toHaveCount(10);
  await expect(page.locator('#rIng .group')).toHaveText(['Teig', 'Füllung', 'Zum Bestreichen']);
  await page.click('#btnCopy');
  const text = await clipboardText(page);
  expect(text).toContain('\nFormen und backen:\n5. Ofen auf die höchste Temperatur');
  expect(text).toContain('- 600 g Sauermilchkäse');
});

test.describe('English', () => {
  test.use({ locale: 'en-US', viewport: { width: 375, height: 800 } });

  test('every recipe has an English version line by line: same headings, amounts and pictures', async ({ page }) => {
    await page.goto('/cookbook/');
    const problems = await page.evaluate(() => {
      const I = Ingredients, out = [];
      for (const r of window.RECIPES) {
        const e = window.RECIPES_EN[r.id];
        if (!e || !e.title || !e.unit) { out.push(`${r.id}: missing`); continue; }
        if (e.ingredients.length !== r.ingredients.length) out.push(`${r.id}: ingredient lines`);
        if (e.steps.length !== r.steps.length) out.push(`${r.id}: step lines`);
        r.steps.forEach((s, i) => { if (/:$/.test(s) !== /:$/.test(e.steps[i] || '')) out.push(`${r.id}: step heading ${i}`); });
        r.ingredients.forEach((l, i) => {
          const d = I.parse(l), n = I.parse(e.ingredients[i] || '');
          if (!n || !!d.head !== !!n.head) { out.push(`${r.id}: heading ${i}`); return; }
          if (d.head) return;
          if (d.q !== n.q || d.q2 !== n.q2) out.push(`${r.id}: amount of ${n.name}`);
          if (I.pic(d.name) !== I.pic(n.name)) out.push(`${r.id}: picture of ${n.name} (${I.pic(n.name)}, German ${I.pic(d.name)})`);
        });
      }
      return out;
    });
    expect(problems).toEqual([]);
  });

  test('recipes in English: title, scaled amounts with English units, search in both languages', async ({ page }) => {
    await page.goto('/cookbook/');
    await page.fill('#q', 'flour');
    await expect(page.locator('#list .name').first()).toHaveAttribute('lang', 'en');
    await page.fill('#q', 'Zwiebel');
    await expect(page.locator('#list .name')).toHaveText(['Curry cabbage', 'French onion soup', 'Ham and mushroom sauce', 'Quinoa patties']);
    await page.fill('#q', '');
    await page.locator('#list button.open:has(.name:text-is("Pancakes"))').click();
    await expect(page.locator('#servings')).toHaveText('4 servings');
    await expect(page.locator('#rIng .ing').nth(0)).toHaveAccessibleName('3 eggs');
    await page.click('#btnLess');
    await page.click('#btnLess');
    await page.click('#btnLess');
    await expect(page.locator('#servings')).toHaveText('1 serving');
    await expect(page.locator('#rIng .ing').nth(0)).toHaveAccessibleName('¾ egg');
    await expect(page.locator('#rIng .ing').nth(1)).toHaveAccessibleName('¼ pinch salt');
    await expect(page.locator('#rIng .ing').nth(3)).toHaveAccessibleName('½ cup milk');
    await expect(page.locator('#rSteps label').first()).toContainText('Separate the eggs.');
    // Ticks stay when switching to German (same lines)
    await page.locator('#rIng .ing').nth(3).click();
    await switchLang(page, 'de');
    await expect(page.locator('#rTitle')).toHaveAttribute('lang', 'de');
    await expect(page.locator('#rIng .ing').nth(3)).toHaveAccessibleName('½ Becher Milch');
    await expect(page.locator('#rIng .ing').nth(3)).toHaveAttribute('aria-pressed', 'true');
  });

  test('an own recipe written in English keeps its language and gets pictures for English names', async ({ page }) => {
    await page.goto('/cookbook/');
    await page.click('#btnAdd');
    await expect(page.locator('#fUnit')).toHaveValue('servings');
    await page.fill('#fTitle', 'Fruit salad');
    await page.fill('#fIng', '2 apples\n1 banana\n1 handful raisins\n1 tbsp honey');
    await page.fill('#fSteps', 'Cut the fruit.\nMix everything.');
    await page.click('#editDlg button[type="submit"]');
    await expect(page.locator('#rTitle')).toHaveText('Fruit salad');
    expect(await page.locator('#rIng .ing use').evaluateAll(u => u.map(x => x.getAttribute('href').split('#')[1])))
      .toEqual(['apple', 'bowl', 'raisins', 'honey']);
    await switchLang(page, 'de');
    await expect(page.locator('#rTitle')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#rIng .ing').nth(0)).toHaveAccessibleName('2 apples');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cookbook.recipes.v1'))[0].lang)).toBe('en');
  });
});

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1200, height: 900 } });
  test('list and recipe side by side; the last recipe comes back', async ({ page }) => {
    await page.goto('/cookbook/');
    await expect(page.locator('#noRecipe')).toBeVisible();
    await open(page, 'Waffeln');
    await expect(page.locator('#listCard')).toBeVisible();
    await expect(page.locator('#list li.current .name')).toHaveText('Waffeln');
    await page.reload();
    await expect(page.locator('#rTitle')).toHaveText('Waffeln');
  });
});
