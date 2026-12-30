import { test, expect, openMenuAt, onDialog } from './helpers.mjs';

test('local catalog, toxicity and scientific name', async ({page})=>{
  await page.goto('/nature-id/');
  await page.fill('#query','fliegenpilz');
  await expect(page.locator('#manual')).toContainText('Amanita muscaria');
  await expect(page.locator('#manual')).toContainText('Giftig');
  await page.fill('#query','Allium ursinum');
  await expect(page.locator('#manual')).toContainText('Bärlauch');
  await expect(page.locator('#manual')).toContainText('Maiglöckchen');
  await page.fill('#query','Quercus robur');
  await expect(page.locator('#manual')).toContainText('Stieleiche');
  await expect(page.locator('#manual')).not.toContainText(/Essbarkeit|Verzehrfreigabe|Nicht essen/);
});

test('photo preview and explicit API key',async ({page})=>{
  await page.goto('/nature-id/');
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await expect(page.locator('#pick canvas')).toBeVisible();
  await page.selectOption('#category','Plantae');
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
  await expect(page.locator('#send')).toBeHidden();
  await page.selectOption('#category','Plantae');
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
  await page.click('#advanced summary');
  await page.click('#compare');
  await expect(page.locator('#list')).toContainText('Echter Pfifferling');
  await expect(page.locator('#results')).toContainText('Entscheide nie anhand eines Fotos');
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
  await page.selectOption('#category','Plantae');
  await page.click('#plant summary');
  await page.fill('#key','dummy-test-key');
  expect(await page.evaluate(()=>window.sentPhoto)).toBeUndefined();
  await page.click('#send');
  await expect(page.locator('#list')).toContainText('Bärlauch');
  await expect(page.locator('#list')).not.toContainText(/Essbarkeit|essbar|Verzehrfreigabe/);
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
  await expect(page.locator('#online .save-image')).toHaveCount(0);
  await page.locator('#online .wiki-image').evaluate(async img=>{
    const copy=new Image();
    copy.src=img.src;
    await copy.decode();
  });
});

test('automatic Wikipedia lookup is opt-in, persisted and debounced',async ({page})=>{
  await page.addInitScript(()=>{
    window.terms=[];
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(!String(url).startsWith('https://de.wikipedia.org/'))return original(url,options);
      const params=new URL(url).searchParams;
      window.terms.push(params.get('gsrsearch')||params.get('titles'));
      if(params.has('titles'))return Response.json({query:{pages:{1:{pageid:1,title:'Rotbuche',extract:'Testbeschreibung'}}}});
      return Response.json({query:{pages:{}}});
    };
  });
  await page.goto('/nature-id/');
  await openMenuAt(page,'#autoWiki');
  await expect(page.locator('#autoWiki')).not.toBeChecked();
  await page.check('#autoWiki');
  await page.reload();
  await page.locator('#query').evaluate(input=>{
    for(const text of ['Buch','Buche']){
      input.value=text;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  await expect(page.locator('#online')).toContainText('Keine Wikipedia-Treffer');
  await expect(page.locator('#manual .panel-info').first()).toContainText('Testbeschreibung');
  expect(await page.evaluate(()=>window.terms.sort())).toEqual(['Buche','Fagus sylvatica']);
});

test('catalog and photo search preserve state when switching views',async ({page})=>{
  await page.setViewportSize({width:375,height:800});
  await page.goto('/nature-id/');
  await page.fill('#query','Buche');
  await page.click('#photoTab');
  await expect(page.locator('#catalog')).toBeHidden();
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await expect(page.locator('#pick canvas')).toBeVisible();
  await page.click('#catalogTab');
  await expect(page.locator('#query')).toHaveValue('Buche');
  await expect(page.locator('#photoView')).toBeHidden();
  await page.click('#photoTab');
  await expect(page.locator('#pick canvas')).toBeVisible();
});

test('Wikipedia entry persists, is searchable by Latin name and can be removed',async ({page})=>{
  await page.addInitScript(()=>{
    const original=window.fetch;
    window.fetch=(url,options)=>String(url).startsWith('https://de.wikipedia.org/')?
      Promise.resolve(Response.json({query:{pages:{42:{pageid:42,title:'Echter Lavendel',extract:'Der Echte Lavendel (Lavandula angustifolia) ist ein Halbstrauch.'}}}})):original(url,options);
  });
  await page.goto('/nature-id/');
  await page.fill('#query','Lavendel');
  await page.click('#wiki');
  await page.click('#online .catalog-action');
  await expect(page.locator('#personalTitle')).toContainText('(1)');
  await page.reload();
  await page.fill('#query','angustifolia');
  await expect(page.locator('#manual')).toContainText('Halbstrauch');
  await page.fill('#query','');
  await page.click('#savedEntries summary');
  await page.click('#savedEntries .catalog-action');
  await expect(page.locator('#personalTitle')).toContainText('(0)');
  await expect(page.locator('#manual article')).toHaveCount(0);
});

test('confirmed inatVisionAPI upload, shared details and saved photo warning',async ({page})=>{
  await onDialog(page,d=>d.accept());
  await page.addInitScript(()=>{
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(url==='https://vision.example.org/'){
        window.inatSent=[options.body.get('image').type,options.body.get('geomodel'),options.credentials];
        return Response.json([{name:'Fagus sylvatica',combined_score:92}]);
      }
      if(String(url).startsWith('https://de.wikipedia.org/'))return Response.json({query:{pages:{9:{pageid:9,title:'Rotbuche',extract:'Europäischer Waldbaum'}}}});
      return original(url,options);
    };
  });
  await page.goto('/nature-id/');
  await openMenuAt(page,'#inatUrl');
  await page.locator('#inatUrl').evaluate(el=>{el.closest('details').open=true;});
  await page.fill('#inatUrl','https://vision.example.org/');
  await page.click('#saveInat');
  await page.reload();
  await page.click('#photoTab');
  await page.setInputFiles('#gallery','nature-id/icon-192.png');
  await page.click('#advanced summary');
  await page.click('#inat');
  await expect(page.locator('#list')).toContainText('Bucheckern');
  expect(await page.evaluate(()=>window.inatSent)).toEqual(['image/jpeg','true','omit']);
  await expect(page.locator('#list .part-photo')).toHaveCount(8);
  await page.getByText('Wikipedia-Details laden',{exact:true}).first().click();
  await expect(page.locator('#list')).toContainText('Europäischer Waldbaum');
  await page.click('#list .catalog-action');
  await page.reload();
  await page.fill('#query','');
  await page.click('#savedEntries summary');
  await expect(page.locator('#savedEntries')).toContainText('Unbestätigter Fototreffer');
  await expect(page.locator('#savedEntries')).toContainText('Europäischer Waldbaum');
  await expect(page.locator('#savedEntries .part-photo')).toHaveCount(8);
});

test('iNaturalist lookup is explicit and entries can be saved',async ({page})=>{
  await page.addInitScript(()=>{
    window.publicQueries=[];
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(!String(url).startsWith('https://api.inaturalist.org/v1/'))return original(url,options);
      window.publicQueries.push([new URL(url).searchParams.get('q'),options.credentials]);
      return Response.json({total_results:1,results:[{name:'Vulpes vulpes',preferred_common_name:'Rotfuchs',rank:'species',id:42069}]});
    };
  });
  await page.goto('/nature-id/');
  await page.fill('#query','Rotfuchs');
  expect(await page.evaluate(()=>window.publicQueries)).toEqual([]);
  await page.selectOption('#source','inat');
  await page.click('#wiki');
  await expect(page.locator('#online')).toContainText('Vulpes vulpes');
  expect(await page.evaluate(()=>window.publicQueries)).toEqual([['Rotfuchs','omit']]);
  await page.click('#online .catalog-action');
  await page.reload();
  await page.fill('#query','Vulpes');
  await expect(page.locator('#manual')).toContainText('Rotfuchs');
});

test('nearby queries require location action and use rounded coordinates and filters',async ({page})=>{
  await page.addInitScript(()=>{
    window.calls=[];
    Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(ok){
      window.calls.push('geo');
      ok({coords:{latitude:52.5111234,longitude:13.389876}});
    }}});
    const original=window.fetch;
    window.fetch=async (url,options)=>{
      if(!String(url).startsWith('https://api.inaturalist.org/v1/'))return original(url,options);
      const u=new URL(url);
      window.calls.push({path:u.pathname,...Object.fromEntries(u.searchParams)});
      return Response.json({total_results:1,results:[{id:10,count:1,observed_on:'2026-01-03',geojson:{coordinates:[13.39,52.51]},taxon:{id:5,name:'Aglais io',rank:'species'}}]});
    };
  });
  await page.goto('/nature-id/');
  await page.click('#nearTab');
  await page.selectOption('#radius','10');
  await page.selectOption('#group','47157');
  await page.selectOption('#period','season');
  await page.check('#threatened');
  expect(await page.evaluate(()=>window.calls)).toEqual([]);
  await page.click('#locate');
  await expect(page.locator('#sightings')).toContainText('Aglais io');
  await expect(page.locator('#mapWrap')).toBeHidden();
  await page.check('#showMap');
  await expect(page.locator('#nearMap')).toBeVisible();
  await expect(page.locator('#mapAttr')).toBeHidden();
  await page.click('#btnLayer');
  await expect(page.locator('#layerPop button').first()).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('Escape');
  await expect(page.locator('#layerPop')).toBeHidden();
  await page.click('#btnFit');
  const calls=await page.evaluate(()=>window.calls);
  expect(calls[0]).toBe('geo');
  expect(calls[1]).toMatchObject({lat:'52.511',lng:'13.390',taxon_id:'47157',radius:'10',threatened:'true',path:'/v1/observations'});
  expect(calls[1].month).toBeTruthy();
  await page.selectOption('#nearMode','rare');
  await expect(page.locator('#sightings')).toBeEmpty();
  await page.click('#locate');
  await expect(page.locator('#sightings')).toContainText('1×');
  expect(await page.evaluate(()=>window.calls[3])).toMatchObject({order:'asc',path:'/v1/observations/species_counts'});
});

test.describe('user-selected Hugging Face model',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/example\/species\/resolve\/main\/(labels\.json|model\.onnx)$/});
  test('custom ONNX model runs locally after explicit download and offline reload',async ({page,context})=>{
    const requests=[];
    await context.route('https://huggingface.co/example/species/resolve/main/**',route=>{
      requests.push(route.request().method());
      const headers={'access-control-allow-origin':'*'};
      if(route.request().url().endsWith('labels.json'))return route.fulfill({headers,json:{
        size:224,mean:[0,0,0],std:[1,1,1],labels:['Fagus sylvatica','Amanita muscaria']
      }});
      return route.fulfill({headers,path:'tests/fixtures/tiny-age-gender.onnx'});
    });
    await page.goto('/nature-id/');
    await openMenuAt(page,'#modelRepo');
    await page.locator('#modelRepo').evaluate(el=>{el.closest('details').open=true;});
    await page.fill('#modelRepo','../wrong');
    await page.click('#saveModel');
    await expect(page.locator('#modelState')).toContainText('Nutzer');
    await page.fill('#modelRepo','https://huggingface.co/example/species');
    await page.click('#saveModel');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    for(const offline of [false,true]){
      await context.setOffline(offline);
      await page.reload();
      await page.click('#photoTab');
      await page.setInputFiles('#gallery','nature-id/icon-192.png');
      await page.click('#advanced summary');
      if(!offline){
        await page.click('#speciesModel');
        await expect(page.locator('#speciesModel')).toBeEnabled();
        expect(requests).toEqual([]);
        await onDialog(page,d=>d.accept());
      }
      await page.click('#speciesModel');
      await expect(page.locator('#status')).toContainText('Vorschläge des Artenmodells',{timeout:15000});
      await expect(page.locator('#list')).toContainText('Bucheckern');
      await expect(page.locator('#list')).toContainText('Fliegenpilz');
      expect(requests).toEqual(['GET','GET']);
    }
    await context.setOffline(false);
  });
});

test.describe('iNaturalist Small on Hugging Face',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/phanlipo\/inaturalist-small-onnx\/resolve\/[a-f0-9]{40}\/(labels\.json|model\.onnx)$/});
  test('built-in iNaturalist Small loads the pinned model after consent and offline',async ({page,context})=>{
    test.setTimeout(90000);
    const files=[];
    await context.route('https://huggingface.co/phanlipo/inaturalist-small-onnx/resolve/*/*',route=>{
      const url=route.request().url();
      expect(url).toMatch(/\/resolve\/[a-f0-9]{40}\//);
      files.push(url.split('/').pop());
      const headers={'access-control-allow-origin':'*'};
      if(url.endsWith('labels.json'))return route.fulfill({headers,json:{
        size:224,mean:[0,0,0],std:[1,1,1],labels:['Fagus sylvatica','Amanita muscaria']
      }});
      return route.fulfill({headers,path:'tests/fixtures/tiny-age-gender.onnx'});
    });
    await page.goto('/nature-id/');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    for(const offline of [false,true]){
      await context.setOffline(offline);
      if(offline)await page.reload();
      await page.click('#photoTab');
      await page.setInputFiles('#gallery','nature-id/168928970.jpg');
      if(!offline){
        await page.click('#smallModel');
        await expect(page.locator('#smallModel')).toBeEnabled();
        expect(files).toEqual([]);
        await onDialog(page,d=>d.accept());
      }
      await page.click('#smallModel');
      await expect(page.locator('#status')).toContainText('Vorschläge von iNaturalist Small',{timeout:35000});
      await expect(page.locator('#list')).toContainText('Fagus sylvatica');
      expect(files).toEqual(['labels.json','model.onnx']);
    }
    await context.setOffline(false);
  });
});

function silentSample(){
  // One second of silent mono PCM at 48 kHz. The fixture emits a fixed logit.
  const buffer=Buffer.alloc(96044);
  buffer.write('RIFF');buffer.writeUInt32LE(96036,4);buffer.write('WAVEfmt ',8);
  buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);
  buffer.writeUInt32LE(48000,24);buffer.writeUInt32LE(96000,28);buffer.writeUInt16LE(2,32);
  buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(96000,40);
  return buffer;
}

test.describe('BirdNET',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/tphakala\/BirdNET-v2\.4\/resolve\/[a-f0-9]{40}\/(labels\.txt|BirdNET_v2\.4_fp32_foldconv\.onnx)$/});
  test('voice search confirms download, saves a bird and works offline',async({page,context})=>{
    test.setTimeout(120000);
    const requests=[];
    await context.route('https://huggingface.co/tphakala/BirdNET-v2.4/**',route=>{
      requests.push(route.request().method());
      const headers={'access-control-allow-origin':'*'};
      if(route.request().url().endsWith('labels.txt')){
        const names=Array(6522).fill('Noise_Noise');
        names[4771]='Poecile atricapillus_Black-capped Chickadee';
        return route.fulfill({headers,body:names.join('\n')});
      }
      return route.fulfill({headers,path:'tests/fixtures/tiny-bird.onnx'});
    });
    const buffer=silentSample();
    await page.goto('/nature-id/');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    for(const offline of [false,true]){
      if(offline){await context.setOffline(true);await page.reload();}
      await page.click('#voiceTab');
      await page.setInputFiles('#birdFile',{name:'sample.wav',mimeType:'audio/wav',buffer});
      if(!offline){
        await page.click('#birdRun');
        await expect(page.locator('#birdRun')).toBeEnabled({timeout:15000});
        expect(requests).toEqual([]);
        await onDialog(page,d=>d.accept(),{once:true});
      }
      await page.click('#birdRun');
      await expect(page.locator('#birdList summary')).toHaveText('Schwarzkopfmeise',{timeout:35000});
      expect(requests).toEqual(['GET','GET']);
      await page.click('#birdList summary');
      await expect(page.locator('#birdList a[href*="gbif.org"]')).toHaveAttribute('href',/Poecile%20atricapillus/);
      await expect(page.locator('#birdAudio')).toBeVisible();
      await expect(page.locator('#birdList button').filter({hasText:'Anhören'})).toHaveCount(0);
      if(!offline){
        await page.evaluate(()=>{
          const original=window.fetch;
          window.fetch=(url,options)=>{
            if(String(url).startsWith('https://de.wikipedia.org/'))return Promise.resolve(Response.json({query:{pages:{1:{
              pageid:1,title:'Meise',pageimage:'Meise.jpg',thumbnail:{source:'https://upload.wikimedia.org/Meise.jpg'}
            }}}}));
            if(String(url)==='https://upload.wikimedia.org/Meise.jpg')return original('2802555.jpg');
            return original(url,options);
          };
        });
        await page.click('#birdList .load-details');
        const image=page.locator('#birdList .wiki-image');
        await expect(image).toBeVisible();
        await image.evaluate(async img=>{
          await img.decode();
          const copy=new Image();
          copy.src=img.src;
          await copy.decode();
        });
        await expect(page.locator('#birdList .save-image')).toHaveCount(0);
        await page.click('#birdList .catalog-action');
      }
      await page.click('#birdClear');
      await expect(page.locator('#birdAudio')).toBeHidden();
    }
    await context.setOffline(false);
    await page.click('#catalogTab');
    await page.click('#personalTitle');
    await expect(page.locator('#savedEntries')).toContainText('Schwarzkopfmeise');
  });
});

test('GBIF only loads on demand and links countries for an exact match',async({page})=>{
  await page.addInitScript(()=>{
    window.gbifCalls=[];
    const original=window.fetch;
    window.fetch=(url,options)=>{
      if(!String(url).startsWith('https://api.gbif.org/'))return original(url,options);
      window.gbifCalls.push([url,options.credentials]);
      if(url.includes('species/match'))return Promise.resolve(Response.json({
        matchType:url.includes('Fagus')?'EXACT':'HIGHERRANK',rank:'SPECIES',usageKey:2882316
      }));
      return Promise.resolve(Response.json({count:45,facets:[{field:'COUNTRY',counts:[{name:'DE',count:30}]}]}));
    };
  });
  await page.goto('/nature-id/');
  await page.fill('#query','Fagus sylvatica');
  expect(await page.evaluate(()=>window.gbifCalls)).toEqual([]);
  await page.locator('#manual .gbif').first().click();
  await expect(page.locator('#manual')).toContainText('45 Nachweise');
  await expect(page.getByRole('link',{name:'Deutschland'})).toHaveAttribute('href',/taxon_key=2882316.*country=DE/);
  await page.fill('#query','Quercus robur');
  await page.locator('#manual .gbif').first().click();
  await expect(page.locator('#manual')).toContainText('Keine eindeutige Artzuordnung');
  expect(await page.evaluate(()=>window.gbifCalls.map(c=>c[1]))).toEqual(['omit','omit','omit']);
});

test('mobile species cards separate pictures, sources and facts without losing state',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/nature-id/');
  await page.fill('#query','Rotbuche');
  const card=page.locator('#manual .species-entry').first();
  await expect(card.locator('.tab-info')).toHaveAttribute('aria-pressed','true');
  await expect(card.locator('.part-photo:visible')).toHaveCount(3);
  await expect(card.locator('.facts')).toBeVisible();
  await expect(card.locator('.references')).toBeHidden();
  await card.locator('.all-images').click();
  await expect(card.locator('.part-photo:visible')).toHaveCount(8);
  await expect(card.locator('.facts')).toBeHidden();
  await card.locator('.tab-sources').click();
  await expect(card.locator('.references')).toContainText('T. Kebert');
  await expect(card.locator('.gallery')).toBeHidden();
  await expect(card.locator('.catalog-action')).toHaveAccessibleName('Zum Katalog hinzufügen');
  await expect(card.locator('.tab-sources')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test.describe('Perch 2.0',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/tphakala\/Perch-v2\/resolve\/[a-f0-9]{40}\/(labels\.txt|perch_v2_no_dft\.onnx)$/});
  test('optional sound model uses the correct label offset and offline cache',async({page,context})=>{
    test.setTimeout(120000);
    const calls=[];
    await context.route('https://huggingface.co/tphakala/Perch-v2/**',route=>{
      calls.push(route.request().url().split('/').pop());
      const headers={'access-control-allow-origin':'*'};
      if(calls.at(-1)==='labels.txt'){
        const labels=Array(14795).fill('Noise');
        labels[0]='Abavorana luctuosa';
        return route.fulfill({headers,body:['inat2024_fsd50k',...labels].join('\n')});
      }
      return route.fulfill({headers,path:'tests/fixtures/tiny-perch.onnx'});
    });
    await page.goto('/nature-id/');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await onDialog(page,d=>d.accept(),{once:true});
    for(const offline of [false,true]){
      if(offline){await context.setOffline(true);await page.reload();}
      await page.click('#voiceTab');
      await expect(page.locator('#soundModel')).toHaveValue('bird');
      await page.selectOption('#soundModel','perch');
      await expect(page.locator('#perchInfo')).toBeVisible();
      await page.setInputFiles('#birdFile',{name:'sample.wav',mimeType:'audio/wav',buffer:silentSample()});
      if(!offline)expect(calls).toEqual([]);
      await page.click('#birdRun');
      await expect(page.locator('#birdList summary')).toHaveText('Abavorana luctuosa',{timeout:35000});
      expect(calls).toEqual(['labels.txt','perch_v2_no_dft.onnx']);
    }
    await context.setOffline(false);
  });
});

test.describe('SpeciesNet and BioCLIP 2',()=>{
  test.use({allowedProblems:/^external request: https:\/\/huggingface\.co\/(sasakiuri\/speciesnet-v4\.0\.3b-onnx|chichama\/bioclip-2-onnx-int8|phanlipo\/bioclip2-europe)\/resolve\/[a-f0-9]{40}\//});
  for(const engine of ['wild','bio']){
    test(engine+' confirms the download and reuses both files offline',async({page,context})=>{
      test.setTimeout(150000);
      const files=[];
      await context.route('https://huggingface.co/**',route=>{
        const file=route.request().url().split('/').pop();
        files.push(file);
        const headers={'access-control-allow-origin':'*'};
        if(file==='labels.txt')return route.fulfill({headers,body:['id;aves;anseriformes;anatidae;anas;platyrhynchos;mallard',...Array(2497).fill('id;;;;;;blank')].join('\n')});
        if(file==='europe.json'){
          const bytes=Buffer.alloc(512*768,1);
          bytes[0]=127;
          return route.fulfill({headers,json:{size:224,mean:[0,0,0],std:[1,1,1],vectors:bytes.toString('base64'),labels:['Anas platyrhynchos',...Array(511).fill('Parus major')]}});
        }
        return route.fulfill({headers,path:'tests/fixtures/tiny-'+engine+'.onnx'});
      });
      await page.goto('/nature-id/');
      await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
      for(const offline of [false,true]){
        if(offline){await context.setOffline(true);await page.reload();}
        await page.click('#photoTab');
        await page.selectOption('#category',engine==='bio'?'Aves':'wild');
        await page.setInputFiles('#gallery','nature-id/168928970.jpg');
        await expect(page.locator('#photoModel')).toHaveValue(engine);
        await expect(page.locator('#photoModel')).toBeHidden();
        if(!offline){
          await page.click('#smallModel');
          await expect(page.locator('#smallModel')).toBeEnabled();
          expect(files).toEqual([]);
          await onDialog(page,d=>d.accept(),{once:true});
        }
        await page.click('#smallModel');
        await expect(page.locator('#list summary').first()).toHaveText('Stockente',{timeout:35000});
        expect(files).toEqual(engine==='wild'?['labels.txt','speciesnet-v4.0.3b-full_image.fp16.onnx']:['europe.json','bioclip2-image-int8.onnx']);
      }
      await context.setOffline(false);
    });
  }
});

test('saved species use German names without nested disclosures',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('nature-id.catalog.v1',JSON.stringify([{names:Array(3).fill('Garrulus glandarius'),photo:true}])));
  await page.goto('/nature-id/');
  await expect(page.locator('#onlineTools')).toBeHidden();
  await expect(page.locator('#savedEntries summary')).toHaveText('Eichelhäher');
  await page.click('#savedEntries summary');
  await expect(page.locator('#savedEntries .latin')).toHaveText('Garrulus glandarius');
  await page.fill('#query','Eichelhäher');
  await expect(page.locator('#manual summary')).toHaveText('Eichelhäher');
  await expect(page.locator('#savedEntries')).toBeHidden();
  await page.fill('#query','');
  await page.click('#allSpecies');
  await expect(page.locator('#manual summary').first()).toBeVisible();
});

test('Agroscope warnings are offline, scoped and attributed',async({page,context})=>{
  await page.goto('/nature-id/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  const warning=page.locator('#manual .tppt');
  await page.fill('#query','Maiglöckchen');
  await expect(warning).toContainText('Mensch und Tier sehr stark giftig');
  await expect(warning).toContainText('besonders Blüten, Früchte');
  await page.click('#manual .tab-sources');
  await expect(page.locator('#manual .references a[href*="agroscope.admin.ch"]')).toContainText('P782');
  await page.fill('#query','Allium ursinum');
  await expect(warning).toContainText('Mensch hautreizend');
  await expect(warning).toContainText('Tiere stark giftig');
  await expect(warning).toContainText('Tödliche Verwechslungen');
  await page.fill('#query','Lilium auratum');
  await expect(warning).toContainText('Katzen sehr stark giftig');
  await expect(warning).not.toContainText('Tiere');
  await page.fill('#query','Lilium auratum extra');
  await expect(warning).toHaveCount(0);
  await page.fill('#query','Heidelbeere');
  await expect(warning).toHaveCount(0);
  await page.fill('#query','Tollkirsche');
  await expect(warning).toContainText('sehr stark giftig');
  await context.setOffline(false);
});
