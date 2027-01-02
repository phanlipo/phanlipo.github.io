import {test, expect, closeMenu, openMenuAt, manualDialogs, onDialog} from './helpers.mjs';

test('Pokédex finds names and numbers locally',async({page})=>{
  await page.goto('/smart-rotom/');
  await page.fill('#search','025');
  await page.click('#matches button');
  await expect(page.locator('#name')).toContainText('Pikachu');
  await expect(page.locator('#type')).toContainText('Elektro');
  await page.fill('#search','Bulbasaur');
  await page.click('#matches button');
  await expect(page.locator('#name')).toContainText('Bisasam');
});

test('local classification with a supplied INT8 file',async({page})=>{
  test.skip(!process.env.ROTOM_MODEL || !process.env.ROTOM_IMAGE);
  test.setTimeout(90000);
  await page.goto('/smart-rotom/');
  // Seed the browser cache from a test fixture without sending the weights through DevTools.
  await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.id='fixture';document.body.append(input);});
  await page.setInputFiles('#fixture',process.env.ROTOM_MODEL);
  await page.evaluate(async()=>{
    const source=await (await fetch('scanner.js')).text();
    const key=source.match(/const url='([^']+)'/)[1];
    await (await caches.open('smart-rotom-models')).put(key,new Response(document.querySelector('#fixture').files[0]));
    document.querySelector('#fixture').remove();
  });
  await page.setInputFiles('#image',process.env.ROTOM_IMAGE);
  await expect(page.locator('#name')).toContainText('Pikachu',{timeout:60000});
  await expect(page.locator('#choices button')).toHaveCount(3);
});

import {fakeCamera} from './camera-fakes.mjs';
test('camera stops when closed',async({page})=>{
  await fakeCamera(page);
  await page.goto('/smart-rotom/');
  await page.click('#camera');
  await expect(page.locator('#snap')).toBeEnabled();
  await page.click('#close');
  await expect(page.locator('#scope video')).toBeHidden();
  await expect(page.locator('#camera')).toBeVisible();
});

test('removing the model requires confirmation and only clears the model', async ({page})=>{
  await manualDialogs(page);
  await page.goto('/smart-rotom/');
  await page.locator('summary[data-i18n="model"]').click();
  const url = await page.evaluate(async()=>{
    const source=await (await fetch('scanner.js')).text();
    const key=source.match(/const url='([^']+)'/)[1];
    await (await caches.open('smart-rotom-models')).put(key,new Response('fixture'));
    return key;
  });
  const present=()=>page.evaluate(async key=>!!await (await caches.open('smart-rotom-models')).match(key),url);
  await page.click('#remove');
  await page.click('dialog[open] button[value=""]');
  expect(await present()).toBe(true);
  await page.click('#remove');
  await page.click('dialog[open] button[value="ok"]');
  await expect(page.locator('#status')).toHaveText('Modell entfernt');
  expect(await present()).toBe(false);
  await page.fill('#search','025');
  await expect(page.locator('#matches')).toContainText('Pikachu');
});

const modelUrl='https://huggingface.co/phanlipo/pokemon-classifier-onnx/resolve/main/onnx/model_quantized.onnx?download=true';

test('declining prevents download and keeps the image available for retry',async({page,context})=>{
  const requests=[];
  await context.route('https://huggingface.co/**',route=>{requests.push(route.request().url());return route.abort();});
  await page.goto('/smart-rotom/');
  await expect(page.locator('input[accept=".onnx"]')).toHaveCount(0);
  const prompts=[];
  await onDialog(page,d=>{prompts.push(d.message());d.dismiss();});
  await page.setInputFiles('#image','smart-rotom/icon-192.png');
  await expect(page.locator('#retry')).toBeVisible();
  expect(prompts).toEqual([expect.stringMatching(/Hugging Face.*86 MiB/)]);
  expect(requests).toEqual([]);
});

test.describe('mocked Hugging Face download',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/phanlipo\/pokemon-classifier-onnx\//});
  test('only fetches model weights and rejects a truncated response',async({page,context})=>{
    const requests=[];
    await context.route('https://huggingface.co/**',route=>{
      const r=route.request();
      requests.push([r.url(),r.method(),r.postData(),r.headers().referer]);
      return route.fulfill({body:'broken',headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto('/smart-rotom/');
    await onDialog(page,d=>d.accept());
    await page.setInputFiles('#image','smart-rotom/icon-192.png');
    await expect(page.locator('#status')).toContainText('Prüfsumme');
    expect(requests).toEqual([[modelUrl,'GET',null,undefined]]);
    expect(await page.evaluate(async()=> (await (await caches.open('smart-rotom-models')).keys()).length)).toBe(0);
    await expect(page.locator('#retry')).toBeEnabled();
  });
});

test.describe('optional PokéAPI artwork',()=>{
  test.use({allowedProblems:/^external request: https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\//});
  test('automatic artwork requires permission and follows scans, reloads and profile selections',async({page,context})=>{
    const numbers=[];
    await context.route('https://raw.githubusercontent.com/**',route=>{
      numbers.push(Number(route.request().url().split('/').pop().split('.')[0]));
      return route.fulfill({path:'smart-rotom/icon-192.png',contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
    });
    await page.addInitScript(()=>{
      window.Worker=class {
        postMessage(){this.onmessage({data:{done:'result',hits:[[24,.8],[3,.15],[0,.05]]}});}
      };
    });
    await page.goto('/smart-rotom/');
    await page.setInputFiles('#image','smart-rotom/icon-192.png');
    await expect(page.locator('#name')).toContainText('Pikachu');
    await openMenuAt(page,'#autoArt');
    await expect(page.locator('#autoArt')).not.toBeChecked();
    expect(numbers).toEqual([]);
    await page.check('#autoArt');
    await closeMenu(page);
    await expect(page.locator('#choices img')).toHaveCount(3);
    expect(numbers.sort((a,b)=>a-b)).toEqual([1,4,25]);
    await page.reload();
    await expect(page.locator('#choices img')).toHaveCount(3);
    expect(numbers).toHaveLength(6);
    await page.fill('#search','007');
    await page.click('#matches button');
    await expect(page.locator('#art')).toHaveAttribute('alt',/Schiggy/);
    expect(numbers.at(-1)).toBe(7);
    await openMenuAt(page,'#autoArt');
    await page.uncheck('#autoArt');
    await page.reload();
    await expect(page.locator('#compare')).toBeVisible();
    expect(numbers).toHaveLength(7);
  });
  test('only fetches an explicitly requested number and clears the old picture',async({page,context})=>{
    const requests=[];
    await context.route('https://raw.githubusercontent.com/**',route=>{
      const r=route.request();
      requests.push([r.url(),r.method(),r.postData(),r.headers().referer]);
      return route.fulfill({path:'smart-rotom/icon-192.png',contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto('/smart-rotom/');
    await page.fill('#search','025');
    await page.click('#matches button');
    expect(requests).toEqual([]);
    await page.click('#compare');
    await expect(page.locator('#art')).toBeVisible();
    await expect(page.locator('#art')).toHaveAttribute('alt',/Pikachu/);
    expect(requests).toEqual([['https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png','GET',null,undefined]]);
    await page.fill('#search','004');
    await page.click('#matches button');
    await expect(page.locator('#art')).toBeHidden();
    await expect(page.locator('#name')).toContainText('Glumanda');
    expect(requests).toHaveLength(1);
  });
});

for (const [lang, heading] of [['de', 'Marken & Rechte'], ['en', 'Trademarks and rights']]) {
  test('trademark notice is available in help only (' + lang + ')', async ({page}) => {
    await page.goto('/smart-rotom/?lang=' + lang);
    await expect(page.locator('#rights')).toBeHidden();
    await openMenuAt(page, '#rights');
    await expect(page.getByRole('heading', {name: heading})).toBeVisible();
    await expect(page.locator('details.help #rights')).toBeVisible();
    await expect(page.locator('#rights')).toContainText('Pokédex');
  });
}

test('scan survives a reload and only results persist in history',async({page})=>{
  await page.addInitScript(()=>{
    window.Worker=class {
      postMessage(){this.onmessage({data:{done:'result',hits:[[24,.8],[3,.15],[0,.05]]}});}
    };
  });
  await page.goto('/smart-rotom/');
  await page.setInputFiles('#image','smart-rotom/icon-192.png');
  await page.locator('#choices button').nth(1).click();
  await page.reload();
  await expect(page.locator('#scope canvas')).toBeVisible();
  await expect(page.locator('#name')).toContainText('Glumanda');
  await expect(page.locator('#choices button')).toHaveCount(3);
  await page.click('#discard');
  await page.reload();
  await expect(page.locator('#scope canvas')).toBeHidden();
  await expect(page.locator('#profile')).toBeHidden();
  await openMenuAt(page,'#scans');
  await expect(page.locator('#scans p')).toHaveCount(1);
  await expect(page.locator('#scans')).toContainText('Pikachu');
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('data:image');
  await onDialog(page,d=>d.accept());
  await page.click('#clearScans');
  await expect(page.locator('#scans')).toHaveText('Noch keine Scans.');
});
