import { test, expect } from './helpers.mjs';
test('find, save, rotate and practise a knot',async({page})=>{
  await page.goto('/knots/');
  await expect(page.locator('article')).toHaveCount(6);
  await page.fill('#query','Mastwurf');
  await page.click('.mark');
  await page.reload();
  await page.click('#filters button:last-child');
  await expect(page.locator('article')).toHaveCount(1);
  await page.click('.open');
  const picture=()=>page.locator('#model').evaluate(c=>c.toDataURL());
  const initial=await picture();
  await page.click('#turn');
  expect(await picture()).not.toBe(initial);
  await page.click('#reset');
  expect(await picture()).toBe(initial);
  for(let i=0;i<6;i++)await page.click('#next');
  await expect(page.locator('#detail')).not.toBeVisible();
});

test('reef knot alternates blue and gold on both arms and reverses on the back',async({page})=>{
  await page.goto('/knots/');
  await page.locator('.open').nth(1).click();
  const colors=direction=>page.locator('#model').evaluate((canvas,sign)=>{
    const ctx=canvas.getContext('2d');
    return [-1,1].map(side=>[[-3.15,1.36],[-1,1.5],[3,.9]].map(([x,y])=>{
      const [red,,blue,alpha]=ctx.getImageData(canvas.width/2+sign*x*canvas.width/21,
        canvas.height/2+side*y*canvas.width/21,1,1).data;
      return !alpha?'gap':red>blue?'gold':'blue';
    }));
  },direction);
  const front=['blue','gold','blue'],back=['gold','blue','gold'];
  expect(await colors(1)).toEqual([front,front]);
  await page.click('#turn');
  expect(await colors(-1)).toEqual([back,back]);
});

test('practice each knot, scrub, replay and return to the finished model offline',async({page,context})=>{
  await page.setViewportSize({width:375,height:720});
  await page.goto('/knots/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const picture=()=>page.locator('#model').evaluate(c=>c.toDataURL());
  for(let i=0;i<6;i++){
    await page.locator('.open').nth(i).click();
    const final=await picture();
    await page.click('#next');
    await expect(page.locator('#lesson')).toBeVisible();
    await page.click('#play');
    await page.locator('#seek').press('Home');
    const start=await picture();
    expect(start).not.toBe(final);
    await page.locator('#seek').press('End');
    expect(await picture()).not.toBe(start);
    await page.click('#speed');
    await page.click('#play');
    await expect(page.locator('#play')).toHaveText('Pause');
    await page.click('#prev');
    expect(await picture()).toBe(final);
    await page.click('#close');
  }
});

test('beginner entry, alternate names and left-handed instructions',async({page})=>{
  await page.goto('/knots/');
  await page.fill('#query','Webeleinstek');
  await expect(page.locator('.open')).toHaveCount(1);
  await expect(page.locator('.open')).toContainText('Mastwurf');
  await page.click('#learnFirst');
  await page.click('#next');
  await expect(page.locator('#guide')).toContainText('rechte Spitze');
  await page.click('#mirror');
  await expect(page.locator('#model')).toHaveClass(/mirrored/);
  await expect(page.locator('#guide')).toContainText('linke Spitze');
  await page.click('#reset');
  await expect(page.locator('#guide')).toContainText('rechte Spitze');
});
