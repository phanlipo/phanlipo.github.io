import { test, expect, openMenuAt } from './helpers.mjs';

test('local catalog, toxicity and scientific name', async ({page})=>{
  await page.goto('/nature-id/');
  await page.fill('#query','fliegenpilz');
  await expect(page.locator('#manual')).toContainText('Amanita muscaria');
  await expect(page.locator('#manual')).toContainText('Giftig');
  await page.fill('#query','Allium ursinum');
  await expect(page.locator('#manual')).toContainText('Bärlauch');
  await expect(page.locator('#manual')).toContainText('Maiglöckchen');
});

test('photo preview and explicit API key',async ({page})=>{
  await page.goto('/nature-id/');
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await expect(page.locator('canvas')).toBeVisible();
  await page.click('#plant summary');
  await page.click('#send');
  await expect(page.locator('#key')).toBeFocused();
  await page.setInputFiles('#gallery',{name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
  await expect(page.locator('#compare')).toBeHidden();
  await expect(page.locator('#status')).toContainText('nicht lesbar');
});

test('optional Pl@ntNet key survives reload and can be removed',async ({page})=>{
  await page.goto('/nature-id/');
  await openMenuAt(page,'#savedKey');
  await page.fill('#savedKey','dummy-test-key');
  await page.click('#saveKey');
  await expect(page.locator('#savedKey')).toHaveAttribute('type','password');
  await page.click('#savedKeyEye');
  await expect(page.locator('#savedKey')).toHaveAttribute('type','text');
  await expect(page.locator('#savedKey')).toHaveValue('dummy-test-key');
  await page.fill('#savedKey','edited-key');
  await page.click('#saveKey');
  await expect(page.locator('#savedKey')).toHaveAttribute('type','password');
  await page.reload();
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await expect(page.locator('#methods #send')).toBeVisible();
  await expect(page.locator('#plant')).toBeHidden();
  await openMenuAt(page,'#deleteKey');
  await expect(page.locator('#savedKey')).toHaveValue('edited-key');
  await expect(page.locator('#deleteKey')).toBeEnabled();
  await page.click('#deleteKey');
  await expect(page.locator('#deleteKey')).toBeDisabled();
  await expect(page.locator('#savedKey')).toHaveValue('');
});

test('photo suggestions never show positive edibility claims',async ({page})=>{
  await page.addInitScript(()=>{
    window.Worker=class {
      postMessage({labels}){
        this.onmessage({data:{results:[{label:labels.find(l=>l.includes('chanterelle')),score:0.98}]}});
      }
    };
  });
  await page.goto('/nature-id/');
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await page.click('#compare');
  await expect(page.locator('#list')).toContainText('Nicht essen');
  await expect(page.locator('#list')).not.toContainText('Speisepilz');
});

test('Pl@ntNet only receives a re-encoded image after explicit submission',async ({page})=>{
  await page.addInitScript(()=>{
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(!String(url).startsWith('https://my-api.plantnet.org/'))return original(url,options);
      window.sentPhoto=[options.body.get('images').type,options.credentials,options.method];
      return Response.json({results:[{species:{scientificNameWithoutAuthor:'Allium ursinum'}}]});
    };
  });
  await page.goto('/nature-id/');
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await page.click('#plant summary');
  await page.fill('#key','dummy-test-key');
  expect(await page.evaluate(()=>window.sentPhoto)).toBeUndefined();
  await page.click('#send');
  await expect(page.locator('#list')).toContainText('Bärlauch');
  await expect(page.locator('#list')).toContainText('Nicht essen');
  await expect(page.locator('#key')).toHaveValue('');
  expect(await page.evaluate(()=>window.sentPhoto)).toEqual(['image/jpeg','omit','POST']);
});

test('offline profiles show facts and local photographs',async ({page,context})=>{
  await page.goto('/nature-id/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  for(const [query,fact,count] of [['buche','Bucheckern',8],['Ingwer','Rhizom',4]]){
    await page.fill('#query',query);
    await expect(page.locator('#manual')).toContainText(fact);
    await expect.poll(()=>page.locator('#manual img').evaluateAll(imgs=>imgs.filter(img=>img.naturalWidth>0).length)).toBe(count);
  }
});

test('Wikipedia image can be downloaded after it loads',async ({page})=>{
  await page.addInitScript(()=>{
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(String(url).startsWith('https://de.wikipedia.org/'))return Response.json({query:{pages:{1:{
        pageid:1,title:'Buche',pageimage:'Buche.jpg',thumbnail:{source:'https://upload.wikimedia.org/Buche.jpg'}
      }}}});
      if(String(url)==='https://upload.wikimedia.org/Buche.jpg')return original('2802555.jpg');
      return original(url,options);
    };
  });
  await page.goto('/nature-id/');
  await page.fill('#query','Buche');
  await page.click('#wiki');
  await expect.poll(()=>page.locator('.wiki-image').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  const download=page.waitForEvent('download');
  await page.click('#online .save-image');
  expect((await download).suggestedFilename()).toBe('Buche.jpg');
  expect(await (await download).failure()).toBeNull();
});

test('automatic Wikipedia lookup is opt-in, persisted and debounced',async ({page})=>{
  await page.addInitScript(()=>{
    window.terms=[];
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(!String(url).startsWith('https://de.wikipedia.org/'))return original(url,options);
      window.terms.push(new URL(url).searchParams.get('gsrsearch'));
      return Response.json({query:{pages:{}}});
    };
  });
  await page.goto('/nature-id/');
  await openMenuAt(page,'#autoWiki');
  await expect(page.locator('#autoWiki')).not.toBeChecked();
  await page.check('#autoWiki');
  await page.reload();
  await page.fill('#query','Buch');
  await page.fill('#query','Buche');
  await expect(page.locator('#online')).toContainText('Keine Wikipedia-Treffer');
  expect(await page.evaluate(()=>window.terms)).toEqual(['Buche']);
});

test('catalog and photo search preserve state when switching views',async ({page})=>{
  await page.setViewportSize({width:375,height:800});
  await page.goto('/nature-id/');
  await page.fill('#query','Buche');
  await page.click('#photoTab');
  await expect(page.locator('#catalog')).toBeHidden();
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await expect(page.locator('canvas')).toBeVisible();
  await page.click('#catalogTab');
  await expect(page.locator('#query')).toHaveValue('Buche');
  await expect(page.locator('#photoView')).toBeHidden();
  await page.click('#photoTab');
  await expect(page.locator('canvas')).toBeVisible();
});
