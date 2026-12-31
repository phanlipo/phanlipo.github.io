import { test, expect } from './helpers.mjs';

test('mistakes persist until corrected',async({page})=>{
  await page.goto('/hunting-exam/');
  await page.getByRole('button',{name:/Wildbiologie/}).click();
  await page.getByRole('button',{name:/^(Wildschwein|Ricke|Wildkaninchen|Muffelwidder)$/}).click();
  await expect(page.locator('.wrong')).toHaveCount(1);
  const answer=await page.locator('.correct').innerText();
  await page.reload();
  await page.getByRole('button',{name:/Fehler wiederholen/}).click();
  await page.getByText(answer,{exact:true}).click();
  await page.getByText('Ergebnis',{exact:true}).click();
  await expect(page.locator('#quiz h2')).toHaveText('1 / 1 richtig');
  await page.reload();
  await expect(page.locator('#quiz h2')).toHaveText('1 / 20 richtig');
  await expect(page.getByRole('button',{name:/Fehler wiederholen/})).toHaveCount(0);
});

test('two correct answers permit partial credit and a retry',async({page})=>{
  await page.goto('/hunting-exam/');
  await page.evaluate(()=>localStorage.setItem('hunting-exam.catalog.v1',JSON.stringify({
    1:[{number:1,data:['Testfrage','Eins','Zwei','Drei'],solutions:[1,3]}]
  })));
  await page.reload();
  const quiz=page.locator('#quiz');
  await quiz.getByText(/Wild und andere Tiere/).click();
  await quiz.getByText('a) Eins').click();
  await quiz.getByText('Antwort prüfen').click();
  await expect(quiz.locator('strong')).toContainText('1 / 2');
  await quiz.getByText('Ergebnis').click();
  await quiz.getByText('Alle Fehler wiederholen').click();
  await quiz.getByText('a) Eins').click();
  await quiz.getByText('c) Drei').click();
  await quiz.getByText('Antwort prüfen').click();
  await expect(quiz.locator('strong')).toContainText('2 / 2');
});

test('rejects invalid PDFs offline without losing samples',async({page,context})=>{
  await page.goto('/hunting-exam/');
  await page.evaluate(async()=>{ await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.locator('#importer summary').click();
  await page.setInputFiles('#files',{name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')});
  await expect(page.locator('#status')).toContainText('Geladene PDFs: 0');
  await expect(page.locator('#quiz h2')).toHaveText('0 / 20 richtig');
});
