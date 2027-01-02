import {test,expect,expectNoHorizontalScroll} from './helpers.mjs';
import {readFileSync} from 'node:fs';
test('power-mix: underlying generation, filter, series, keyboard and zoom',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/power-mix/');
  await expect(page.locator('#total')).toHaveText('500,47');
  await expect(page.locator('#clean')).toHaveText('59,1 %');
  await expect(page.locator('#view [role=img] svg path').first()).toBeAttached();
  await expectNoHorizontalScroll(page);
  await page.locator('#view .chips button').first().click();
  await expect(page.locator('#view tbody tr')).toHaveCount(26*8);
  await page.locator('#view .toolbar button').first().click();
  await expect(page.locator('#view tbody tr')).toHaveCount(13*8);
  await page.locator('#view .reading').press('ArrowLeft');
  await expect(page.locator('#view .reading')).toContainText('2024');
  await page.locator('#country').selectOption('FRA');
  await page.locator('#year').press('ArrowLeft');
  await expect(page.locator('#heading')).toHaveText('Frankreich · 2024');
});
for(const kinds of [['area','line','stack'],['column','heat','scatter'],['bar','donut','sankey']]){
test('power-mix: offline SVG and PNG for '+kinds.join(', '),async({page,context})=>{
  await page.goto('/power-mix/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await context.setOffline(true);
  await page.reload();
  for(const kind of kinds){
    await page.locator('#kind').selectOption(kind);
    await expect(page.locator('#view [role=img] svg path').first()).toBeAttached();
    await page.locator('#view details:last-of-type').evaluate(d=>d.open=true);
    for(const format of ['SVG','PNG']){
      const wait=page.waitForEvent('download',{timeout:5000});
      await page.getByRole('button',{name:format,exact:true}).click();
      const f=await wait;
      const bytes=readFileSync(await f.path());
      if(format==='SVG'){
        expect(bytes.toString()).toContain('<path');
        expect(bytes.toString()).not.toMatch(/<(image|script|foreignObject)/);
        expect(bytes.toString()).toContain('Deutschland');
        if(kind==='heat')expect(bytes.toString()).toContain('<linearGradient');
      }else expect(bytes.toString('ascii',1,4)).toBe('PNG');
    }
  }
});
}
test('power-mix: export scope, hidden series and keyboard-accessible data',async({page})=>{
  await page.goto('/power-mix/');
  await page.locator('#view .chips button').first().click();
  await page.locator('#view .toolbar button').first().click();
  await page.locator('#view summary').first().click();
  await page.locator('#view .sheet').focus();
  await expect(page.locator('#view .sheet')).toBeFocused();
  await page.locator('#view summary').last().click();
  for(const scope of ['view','filtered']){
    await page.locator('#view details select').selectOption(scope);
    const wait=page.waitForEvent('download');
    await page.getByRole('button',{name:'SVG',exact:true}).click();
    const svg=readFileSync(await (await wait).path(),'utf8');
    expect(svg).toContain(scope==='view'?'2013 – 2025':'2000 – 2025');
    expect(svg).not.toContain('Wind');
    expect(svg).toContain('Solar');
  }
  await expect(page.locator('#view tbody tr')).toHaveCount(104);
});

test.describe('power-mix: area selection',()=>{
  test.use({hasTouch:true,viewport:{width:375,height:812}});
  test('tap inside coal and move across years',async({page})=>{
    await page.goto('/power-mix/');
    const svg=page.locator('#view [role=img] svg');
    await svg.scrollIntoViewIfNeeded();
    await svg.tap({position:{x:105,y:152}});
    const reading=page.locator('#view .reading');
    await expect(reading).toContainText('Kohle');
    await expect(reading).toContainText('2007 · Kohle · 297,10 TWh');
    await svg.tap({position:{x:190,y:152}});
    await expect(reading).toContainText('Kohle');
    await expect(reading).not.toContainText('2007');
  });
});

test('power-mix: mobile heat legend and keyboard selection',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/power-mix/');
  await page.locator('#kind').selectOption('heat');
  const scale=page.getByLabel('Farbskala');
  const svg=page.locator('#view [role=img] svg');
  await expect(scale).toBeHidden();
  await expect(svg.locator('stop').first()).toHaveAttribute('stop-color','#440154');
  await expect(svg).toContainText('TWh');
  await page.locator('#view .reading').press('ArrowLeft');
  await expect(page.locator('#view .reading')).toContainText('2024');
  await expect(svg.locator('path[stroke-width="3"]')).toHaveCount(1);
  await expectNoHorizontalScroll(page);
});

test('power-mix: series styles survive filtering and export',async({page})=>{
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/power-mix/');
  const colors=['#b21f38','#aa4f00','#a88100','#537100','#008b40','#006761','#1550b4','#742595','#c02680'];
  for(const color of colors){
    await expect(page.locator('#view [role=img] svg path[fill="'+color+'"]').first()).toBeAttached();
    await expect(page.locator('#view .chips svg rect[fill="'+color+'"]')).toHaveCount(1);
  }
  await page.selectOption('#kind','line');
  const chart=page.locator('#view [role=img] svg');
  const solar=page.locator('#view .chips button').nth(1);
  const marker=await solar.locator('path').last().getAttribute('d');
  await page.locator('#view .chips button').first().click();
  await expect(solar.locator('path').last()).toHaveAttribute('d',marker);
  await expect(chart.locator('path[stroke-dasharray="2,4"]').first()).toBeAttached();
  await page.selectOption('#kind','area');
  await page.getByLabel('Schraffuren').check();
  await expect(chart.locator('linearGradient').first()).toBeAttached();
  await page.locator('#view summary').last().click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'SVG',exact:true}).click();
  const svg=readFileSync(await (await download).path(),'utf8');
  expect(svg).toContain('<linearGradient');
  expect(svg).not.toContain('Wind');
});

test('shared heatmap: palette selection requires opt-in',async({page})=>{
  await page.goto('/power-mix/');
  await page.evaluate(()=>{
    const host=document.createElement('div');
    host.id='example';
    document.body.append(host);
    window.Charts.create(host,{type:'heat',allowPaletteSelection:true,labels:['A','B'],
      title:'Test',unit:'W',digits:1,series:[{id:'a',name:'A',values:[1,2]}]});
  });
  const scale=page.locator('#example').getByLabel('Farbskala');
  const svg=page.locator('#example [role=img] svg');
  await expect(scale).toHaveValue('viridis');
  await scale.selectOption('inferno');
  await expect(svg.locator('stop').first()).toHaveAttribute('stop-color','#000004');
  await scale.selectOption('diverging');
  await expect(svg).toContainText(/-\d/);
});

test.describe('power-mix: mobile view reset',()=>{
  test.use({hasTouch:true,isMobile:true,colorScheme:'dark',viewport:{width:380,height:800}});
  test('one tap clears emphasis and zoom while preserving hatching',async({page})=>{
    await page.goto('/power-mix/');
    const box=page.getByRole('checkbox',{name:'Schraffuren'});
    const label=page.getByText('Schraffuren',{exact:true});
    await label.tap();
    await expect(box).toBeChecked();
    const plot=page.locator('#view [role=img]');
    const svg=plot.locator('svg').first();
    const controls=page.locator('#view .toolbar').first().locator('button');
    const reset=controls.nth(4);
    await expect(svg.locator('linearGradient').first()).toBeAttached();
    for(const zoom of [false,true]){
      if(zoom)await controls.first().tap();
      await svg.tap({position:{x:105,y:152}});
      await expect(page.locator('#view .reading')).toContainText('Kohle');
      await reset.tap();
      await expect(page.locator('#view .reading')).toContainText('2025 · Wind');
      await expect(page.locator('#view tbody tr')).toHaveCount(26*9);
      await expect(controls.nth(1)).toBeDisabled();
      await expect(svg.locator('path[fill^="url("]')).toHaveCount(9);
      await expect.poll(()=>svg.locator('path[fill^="url("]').evaluateAll(paths=>
        paths.every(path=>Number(getComputedStyle(path).opacity)===1&&Number(getComputedStyle(path).fillOpacity)===1)
      )).toBe(true);
    }
    await expect(box).toBeChecked();
    const a=await box.boundingBox(),b=await label.boundingBox();
    expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(2);
    expect(a.x+a.width).toBeLessThan(b.x);
  });
});
