import {chartModel,balanceFlow} from '../banking/charts.mjs';
import {readFileSync} from 'node:fs';
import {test,expect,axe,openMenu,openMenuAt,expectNoHorizontalScroll} from './helpers.mjs';
import {analyse,budget} from '../banking/analysis.mjs';
import {parse,ledger} from '../banking/ledger.mjs';
import {ing,dkb,pay,rent} from './fixtures/banking/files.mjs';

test('banking: German cents, multiline CSV, quoted text and counterparties',()=>{
  const a=parse(ing()), b=parse(dkb());
  expect(a.entries[1]).toMatchObject({amount:100000,memo:'Gehalt; "Test"\nJanuar'});
  expect(b.entries.map(r=>[r.amount,r.party])).toEqual([[-1250,'Testmarkt'],[200000,'Testfirma']]);
  expect(b.snapshot).toEqual({amount:198750,date:'2025-02-28'});
  expect(()=>parse(dkb('1.23'))).toThrow('6');
  expect(()=>parse(ing([pay,rent.replace('02.02','31.02')]))).toThrow('17');
});
test('banking: overlapping exports keep repeated payments and separate accounts',()=>{
  for (const files of [[ing(),ing([rent,rent])],[ing([rent,rent]),ing()]]) {
    const book=ledger();
    for (const file of files) book.add(parse(file));
    expect(book.add(parse(ing()))).toBe(2);
    expect(book.add(parse(ing([rent],'9999')))).toBe(0);
    expect(book.entries).toHaveLength(4);
  }
});
const file=(buffer)=>({name:'test.csv',mimeType:'text/csv',buffer});
test('banking: local import, charts, filtering, recategorisation and reload',async({page,context})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/banking/');
  await page.click('#alternative');
  await page.fill('#password','synthetic-test');
  await page.fill('#again','synthetic-test');
  await page.click('#openVault');
  await expect(page.locator('#importCard')).toBeVisible();
  await page.locator('#files').setInputFiles([ing(),dkb(),ing(),dkb('bad')].map(file));
  await expect(page.locator('#rows tr')).toHaveCount(4);
  await expect(page.locator('#errors')).toContainText('6');
  await expect(page.locator('#charts h3')).toHaveCount(3);
  await expect(page.locator('#summary strong').last()).toContainText('2.787,50');
  await expectNoHorizontalScroll(page);
  await page.locator('#month').selectOption('2025-02');
  await page.locator('#advanced summary').click();
  await page.locator('#query').fill('brot testmarkt');
  await expect(page.locator('#rows tr')).toHaveCount(1);
  await page.locator('#rows select').selectOption('food');
  await expect(page.locator('#charts')).toContainText('Lebensmittel');
  await page.locator('#query').fill('');
  await page.locator('#account').selectOption({index:1});
  await expect(page.locator('#rows tr')).toHaveCount(1);
  await expect(page.locator('#lock')).toBeEnabled();
  const stored=await page.evaluate(()=>localStorage.getItem('banking.vault.v1'));
  expect(stored).not.toContain('Testhaus');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#dashboard')).toBeHidden();
  await page.fill('#password','incorrect-test');
  await page.click('#openVault');
  await expect(page.locator('#vaultError')).not.toBeEmpty();
  await page.fill('#password','synthetic-test');
  await page.click('#openVault');
  await expect(page.locator('#rows tr')).toHaveCount(4);
  // Drop the same export after unlocking offline. It must still be deduplicated.
  await expect(page.locator('#vaultCard')).toBeHidden();
  await expect(page.locator('#importCard')).toBeHidden();
  await openMenuAt(page,'#zone');
  await expect(page.locator('#zone')).toBeVisible();
  await page.locator('#zone').evaluate((zone,bytes)=>{
    const dataTransfer=new DataTransfer();
    dataTransfer.items.add(new File([new Uint8Array(bytes)],'test.csv',{type:'text/csv'}));
    zone.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
  },[...dkb()]);
  await expect(page.locator('#status')).toContainText('Überschneidungen: 2');
  await expect(page.locator('#zone')).toBeHidden();
  await expect(page.locator('#rows tr')).toHaveCount(4);
  await page.locator('#account').selectOption({index:2});
  await expect(page.locator('#rows tr').filter({hasText:'Brötchen'}).locator('select')).toHaveValue('food');
  await expect(page.locator('#rows tr')).toHaveCount(2);
});

test('banking: only unambiguous transfers are excluded across months',()=>{
  const a={account:'ING DE01',day:'2025-01-31',amount:-1000};
  const b={account:'DKB DE02',day:'2025-02-02',amount:1000,peer:'DE01'};
  expect(analyse([a,b]).transfers.size).toBe(2);
  expect(analyse([a,b,{...a}]).transfers.size).toBe(0);
  expect(analyse([a,{...b,peer:'DE03'}]).transfers.size).toBe(0);
  expect(analyse([a,{...b,day:'2025-02-05'}]).transfers.size).toBe(0);
  expect(budget([a,b],analyse([a,b]),b.account,'2025-02').income).toBe(0);
});
test('banking: forecast subscriptions once, deduct variable costs and expire missed series',()=>{
  const rows=['2024-12-03','2025-01-02','2025-02-04'].map(day=>({day,account:'A',party:'Stream',category:'media',amount:-1500}));
  rows.push({day:'2025-03-01',account:'A',amount:100000},{day:'2025-03-02',account:'A',amount:-2000});
  const result=analyse(rows);
  expect(budget(rows,result,'','2025-02')).toMatchObject({fixed:1500,variable:0});
  expect(budget(rows,result,'','2025-03')).toMatchObject({items:[{subscription:true,expected:true}],fixed:1500,variable:2000,free:98500,left:96500});
  expect(budget(rows,result,'','2025-04').fixed).toBe(0);
});

test('banking: monthly subscription appears in budget and vault locks',async({page})=>{
  await page.goto('/banking/');
  await page.click('#alternative');
  await page.fill('#password','synthetic-test');
  await page.fill('#again','synthetic-test');
  await page.click('#openVault');
  await expect(page.locator('#importCard')).toBeVisible();
  const payments=['01','02','03'].map(m=>rent.replaceAll('02.02.2025','02.'+m+'.2025').replace('Testhaus','Netflix').replace('Miete','Streaming'));
  await page.locator('#files').setInputFiles(file(ing(payments)));
  await expect(page.locator('#regular')).toContainText('1');
  await page.click('#regular');
  await expect(page.locator('#series')).toContainText('Mögliches Abo');
  await expect(page.locator('#plan strong').nth(1)).toContainText('200,00');
  await expect(page.locator('#plan strong').nth(3)).toContainText('0,00');
  await expectNoHorizontalScroll(page);
  expect((await axe(page).analyze()).violations).toEqual([]);
  await openMenu(page);
  await page.click('#lock');
  await expect(page.locator('#unlock')).toBeVisible();
  await expect(page.locator('#rows tr')).toHaveCount(0);
});

for (const legacy of [false,true]) test('banking: passkey and password access, password first '+legacy,async({page,context})=>{
  const client=await context.newCDPSession(page);
  await client.send('WebAuthn.enable');
  await client.send('WebAuthn.addVirtualAuthenticator',{options:{
    protocol:'ctap2',ctap2Version:'ctap2_1',transport:'internal',hasResidentKey:true,
    hasUserVerification:true,isUserVerified:true,hasPrf:true
  }});
  await page.goto('/banking/');
  async function password(confirm) {
    await page.click('#alternative');
    await page.fill('#password','synthetic-test');
    if (confirm) await page.fill('#again','synthetic-test');
    await page.click('#openVault');
  }
  if (legacy) {
    await password(true);
    await expect(page.locator('#lock')).toBeVisible();
  }
  await page.click('#bio');
  await expect(page.locator('#bio')).toBeHidden();
  await page.locator('#files').setInputFiles(file(ing()));
  await expect(page.locator('#rows tr')).toHaveCount(2);
  await expect(page.locator('#lock')).toBeEnabled();
  await page.reload();
  await expect(page.locator('#password')).toBeHidden();
  await page.click('#bio');
  await expect(page.locator('#rows tr')).toHaveCount(2);
  if (!legacy) {
    await openMenuAt(page,'#alternative');
    await password(true);
    await expect(page.locator('#warning')).toBeHidden();
  }
  await page.reload();
  await password(false);
  await expect(page.locator('#rows tr')).toHaveCount(2);
});

test('banking: missing registration PRF flag and interrupted confirmation',async({page})=>{
  await page.addInitScript(()=>{
    let created=false, attempts=0;
    navigator.credentials.create=async()=>{
      if (created) throw Error('duplicate');
      created=true;
      return {rawId:new Uint8Array(16).buffer,getClientExtensionResults:()=>({})};
    };
    navigator.credentials.get=async()=>{
      if (created && !attempts++) throw new DOMException('','NotAllowedError');
      return {getClientExtensionResults:()=>({prf:{results:{first:new Uint8Array(32).buffer}}})};
    };
  });
  await page.goto('/banking/');
  await page.click('#bio');
  await expect(page.locator('#vaultError')).not.toBeEmpty();
  await expect(page.locator('#importCard')).toBeHidden();
  await page.click('#bio');
  await expect(page.locator('#lock')).toBeVisible();
  await page.reload();
  await page.click('#bio');
  await expect(page.locator('#importCard')).toBeVisible();
});

test('banking: no vault without PRF output',async({page})=>{
  await page.addInitScript(()=>{
    navigator.credentials.create=async()=>({rawId:new Uint8Array(16).buffer,getClientExtensionResults:()=>({})});
    navigator.credentials.get=async()=>({getClientExtensionResults:()=>({})});
  });
  await page.goto('/banking/');
  await page.click('#bio');
  await expect(page.locator('#vaultError')).toContainText('PRF');
  expect(await page.evaluate(()=>localStorage.getItem('banking.vault.v1'))).toBeNull();
  await page.click('#alternative');
  await expect(page.locator('#password')).toBeVisible();
});

test('banking: provider choice stays open and an unreadable provider leaves password setup available',async({page})=>{
  await page.addInitScript(()=>{
    navigator.credentials.create=async({publicKey})=>{
      window.selection=publicKey.authenticatorSelection;
      throw new DOMException('','NotReadableError');
    };
  });
  await page.goto('/banking/');
  await page.click('#bio');
  await expect(page.locator('#vaultError')).toContainText('Android');
  expect(await page.evaluate(()=>window.selection)).toEqual({
    residentKey:'required',requireResidentKey:true,userVerification:'required'
  });
  await page.click('#alternative');
  await expect(page.locator('#password')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('banking.vault.v1'))).toBeNull();
});

test('banking: retry unreadable registration without extensions and require PRF on retrieval',async({page})=>{
  await page.addInitScript(()=>{
    window.steps=[];
    navigator.credentials.create=async({publicKey})=>{
      window.steps.push(publicKey.extensions?.prf?'create PRF':'create');
      if (publicKey.extensions) throw new DOMException('','NotReadableError');
      return {rawId:new Uint8Array(16).buffer,getClientExtensionResults:()=>({})};
    };
    navigator.credentials.get=async({publicKey})=>{
      window.steps.push(publicKey.extensions.prf.eval.first.length,publicKey.userVerification);
      return {getClientExtensionResults:()=>({prf:{results:{first:new Uint8Array(32).buffer}}})};
    };
  });
  await page.goto('/banking/');
  await page.click('#bio');
  await expect(page.locator('#lock')).toBeVisible();
  expect(await page.evaluate(()=>window.steps)).toEqual(['create PRF','create',32,'required']);
});

test('banking: cancelled registration does not retry',async({page})=>{
  await page.addInitScript(()=>{
    window.attempts=0;
    navigator.credentials.create=async()=>{
      window.attempts++;
      throw new DOMException('','NotAllowedError');
    };
  });
  await page.goto('/banking/');
  await page.click('#bio');
  await expect(page.locator('#vaultError')).not.toBeEmpty();
  expect(await page.evaluate(()=>window.attempts)).toBe(1);
});

test('banking: shared vault keeps separate keys, labels and pending confirmations',async({page})=>{
  await page.goto('/banking/');
  const result=await page.evaluate(async()=>{
    const {createPasskeyVault}=await import('../assets/shared/passkey-vault.mjs');
    const make=appName=>createPasskeyVault({appName,storage:'banking.test.'+appName});
    const a=make('Alpha'), b=make('Beta');
    const labels=[];
    navigator.credentials.create=async({publicKey})=>{
      labels.push(publicKey.rp.name,publicKey.user.displayName);
      return {rawId:new Uint8Array(16).buffer,getClientExtensionResults:()=>({})};
    };
    navigator.credentials.get=async()=>{throw new DOMException('','NotAllowedError');};
    await a.usePasskey().catch(()=>{});
    await b.unlock('synthetic-beta');
    await b.save({value:42});
    return [labels,a.awaitingConfirmation(),b.awaitingConfirmation(),a.exists(),b.exists(),
      await make('Beta').unlock('synthetic-beta')];
  });
  expect(result).toEqual([['Alpha','Alpha'],true,false,false,true,{value:42}]);
});

test('banking: flow balances in cents, including income-only and shortfall',()=>{
  const rows=[101,-35,-67].map((amount,i)=>({category:'c'+i,day:'2025-01-01',amount}));
  const opts={t:k=>k,monthText:m=>m};
  const flow=chartModel('flows',rows,opts);
  expect(flow.balance(flow.series).at(-1)).toMatchObject({name:'shortfall',cents:1,incoming:true});
  for(const subset of [flow.series,flow.series.slice(1),flow.series.slice(0,1)]){
    expect(balanceFlow(subset,opts.t).reduce((n,r)=>n+(r.incoming?r.cents:-r.cents),0)).toBe(0);
  }
  expect(chartModel('trend',rows,opts).series[0].values).toEqual([-0.01]);
  expect(chartModel('categories',rows.slice(0,1),opts)).toBeNull();
});

test('banking: mobile offline charts and anonymised flow export',async({page,context})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/banking/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  await page.click('#alternative');
  await page.fill('#password','synthetic-test');
  await page.fill('#again','synthetic-test');
  await page.click('#openVault');
  await expect(page.locator('#importCard')).toBeVisible();
  await page.locator('#files').setInputFiles([ing(),dkb()].map(file));
  await expect(page.locator('#rows tr')).toHaveCount(4);
  const panel=page.locator('#diagram');
  for(const kind of ['monthly','trend','accounts','heat','categories','flows']){
    await page.selectOption('#chartKind',kind);
    await expect(panel.locator('[role=img] svg path').first()).toBeAttached();
    await expectNoHorizontalScroll(page);
    if(kind==='categories')await expect(panel.locator('svg text')).toContainText('212,50');
  }
  await expect(panel.locator('tbody')).toContainText('Überschuss');
  await expect(panel.locator('tbody')).toContainText('2.787,50');
  const income=panel.locator('.chips button').first();
  await income.click();
  await expect(panel.locator('strong')).toContainText('787,50');
  await expect(page.locator('#summary strong').last()).toContainText('2.787,50');
  await income.click();
  await panel.locator('summary').last().click();
  const download=page.waitForEvent('download');
  await panel.getByRole('button',{name:'SVG',exact:true}).click();
  const svg=readFileSync(await (await download).path(),'utf8');
  expect(svg).toContain('Überschuss');
  expect(svg).not.toMatch(/Testhaus|Testmarkt|DE\d{20}/);
  await page.selectOption('#month','2025-01');
  await page.selectOption('#chartKind','categories');
  await expect(panel).toContainText('Keine Ausgaben');
});
