import { test, expect } from './helpers.mjs';

test('swiping right upgrades damage and pause freezes the game', async ({page})=>{
  await page.clock.install();
  await page.goto('/star-rush/');
  await page.clock.pauseAt(new Date(Date.now()+3000));
  await page.click('[value=hard]');
  await page.click('#action');
  const box=await page.locator('canvas').boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height*.7);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.75,box.y+box.height*.7);
  await page.mouse.up();
  await page.clock.runFor(1600);
  await expect(page.locator("canvas")).toHaveAccessibleName(/Schaden 2/);
  await page.click('#action');
  await expect(page.locator('#action')).toHaveText('Weiter');
  const snapshot=()=>page.locator('canvas').evaluate(el=>el.toDataURL());
  const paused=await snapshot();
  await page.clock.runFor(500);
  expect(await snapshot()===paused).toBe(true);
});

test('collecting side chains keeps the squadron flying past the first boss', async ({page})=>{
  await page.clock.install();
  await page.goto('/star-rush/');
  await page.clock.pauseAt(new Date(Date.now()+3000));
  await page.click('[value=hard]');
  await page.click('#action');
  const arena=page.locator('canvas');
  // Keep the full game loop and CSS hit area, but rasterize fewer pixels over 1500 frames.
  await arena.evaluate(el=>{el.width=84;el.height=134;el.getContext("2d").scale(.2,.2);});
  const box=await arena.boundingBox();
  async function swipe(direction){
    await page.mouse.move(box.x+box.width*.5,box.y+box.height*.7);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*(.5+.31*direction),box.y+box.height*.7);
    await page.mouse.up();
  }
  for(let i=0;i<5;i++){
    const duration=320000/(98+2*i);
    await page.clock.runFor(Math.round(duration*.32));
    await swipe(-1);
    await page.clock.runFor(Math.round(duration*.54));
    if(i===0)await expect(arena).toHaveAccessibleName(/Schiffe 6/);
    if(i===1)await expect(arena).toHaveAccessibleName(/Laser/);
    await swipe(1);
    await page.clock.runFor(Math.round(duration*.14));
  }
  await page.clock.runFor(250);
  await expect(arena).toHaveAccessibleName(/Welle 6/);
  await expect(page.locator('#action')).toHaveAccessibleName('Pause');
});

test('a short swipe snaps to the side and collects rockets without firing',async ({page})=>{
  await page.clock.install();
  await page.goto('/star-rush/');
  await page.clock.pauseAt(new Date(Date.now()+3000));
  await page.click('[value=hard]');
  await page.click('#action');
  const arena=page.locator('canvas');
  const box=await arena.boundingBox();
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.7);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.67,box.y+box.height*.7);
  await page.mouse.up();
  await page.clock.runFor(2100);
  await expect(arena).toHaveAccessibleName(/Raketen · Sammeln .*Schaden 2 · Punkte 0/);
  await page.keyboard.press('ArrowLeft');
  await page.clock.runFor(450);
  await expect(arena).toHaveAccessibleName(/Raketen · Welle .*Punkte [1-9]/);
});

test('normal is the default and easy persists with slower gates', async ({page})=>{
  await page.goto('/star-rush/');
  await expect(page.locator('[value=normal]')).toHaveAttribute('aria-pressed','true');
  await page.click('[value=easy]');
  await page.clock.install();
  await page.reload();
  await page.clock.pauseAt(new Date(Date.now()+3000));
  await expect(page.locator('[value=easy]')).toHaveAttribute('aria-pressed','true');
  await page.click('#action');
  await expect(page.locator('#levels')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(1900);
  await expect(page.locator('canvas')).toHaveAccessibleName(/Schaden 1/);
  await page.clock.runFor(500);
  await expect(page.locator('canvas')).toHaveAccessibleName(/Schaden 2/);
});
