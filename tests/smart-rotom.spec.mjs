import {test, expect} from './helpers.mjs';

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
  await page.setInputFiles('#file',process.env.ROTOM_MODEL);
  await expect(page.locator('#status')).toHaveText('Modell bereit',{timeout:45000});
  await page.setInputFiles('#image',process.env.ROTOM_IMAGE);
  await expect(page.locator('#name')).toContainText('Pikachu',{timeout:20000});
  await expect(page.locator('#choices button')).toHaveCount(3);
});

import {fakeCamera} from './camera-fakes.mjs';
test('camera stops when closed',async({page})=>{
  await fakeCamera(page);
  await page.goto('/smart-rotom/');
  await page.click('#camera');
  await expect(page.locator('#snap')).toBeEnabled();
  await page.click('#close');
  await expect(page.locator('video')).toBeHidden();
  await expect(page.locator('#camera')).toBeVisible();
});
