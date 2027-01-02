import {test,expect,expectNoHorizontalScroll} from './helpers.mjs';
test('rainbow styles retain their identity across simulations',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/assets/chart-preview.html');
  const lines=page.locator('#plot polyline');
  await expect(lines).toHaveCount(12);
  await page.locator('#samples button').first().click();
  await expect(lines).toHaveCount(11);
  for(const theme of [0,1]){
    await page.selectOption('#theme',{index:theme});
    for(let index=0;index<5;index++){
      await page.selectOption('#vision',{index});
      await expect(lines.first()).toHaveAttribute('stroke-dasharray','10 4');
      await expectNoHorizontalScroll(page);
    }
  }
  await expect(lines.first()).toHaveAttribute('stroke',/^#(..)\1\1$/);
  await page.click('#reset');
  await expect(lines).toHaveCount(12);
});
