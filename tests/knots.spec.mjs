import { test, expect } from './helpers.mjs';
test('find, save, rotate and practise a knot',async({page})=>{
  await page.goto('/knots/');
  await expect(page.locator('article')).toHaveCount(22);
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
    // Sample the two gold turns and the blue crossover in the tightened view.
    return [[256,90],[258,111],[300,76],[340,80],[340,109]].map(([x,y])=>{
      const [red,,blue,alpha]=ctx.getImageData((sign===1?x:504-x)*canvas.width/504,y*canvas.height/286,1,1).data;
      return !alpha?'gap':red>blue?'gold':'blue';
    });
  },direction);
  const front=['gold','gold','blue','gold','gold'],back=['blue','blue','gold','blue','blue'];
  await expect.poll(()=>colors(1)).toEqual(front);
  await page.click('#turn');
  expect(await colors(-1)).toEqual(back);
});

test('practice each knot, scrub, replay and return to the finished model offline',async({page,context})=>{
  test.setTimeout(150000);
  await page.setViewportSize({width:375,height:720});
  await page.goto('/knots/');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const picture=()=>page.locator('#model').evaluate(c=>c.toDataURL());
  // The card, intro and lesson use different aspect ratios. Check each against
  // the finished pose at its own resolution, without stretching the image.
  await page.evaluate(async()=>{window.referenceTracks=await (await fetch('motion.json')).json();});
  const finished=(canvas,i)=>canvas.evaluate((c,index)=>{
    const target=document.createElement('canvas');
    target.width=c.width;
    target.height=c.height;
    const track=window.referenceTracks[index];
    const end=track.trace?18:(atob(track.frames).length/(6*track.lengths.reduce((a,b)=>a+b))-1)/track.hz;
    window.drawRope(target,index,0,0,end,track,0,1);
    return c.toDataURL()===target.toDataURL();
  },i);
  const count=await page.locator('.open').count();
  for(let i=0;i<count;i++){
    await page.locator('.open').nth(i).click();
    await expect.poll(()=>finished(page.locator('.open canvas').nth(i),i)).toBe(true);
    await expect.poll(()=>finished(page.locator('#model'),i)).toBe(true);
    const final=await picture();
    await page.click('#next');
    await expect(page.locator('#lesson')).toBeVisible();
    await page.click('#play');
    await page.locator('#seek').press('Home');
    const start=await picture();
    expect(start).not.toBe(final);
    await page.locator('#seek').press('End');
    await expect.poll(()=>finished(page.locator('#model'),i)).toBe(true);
    await page.click('#speed');
    await page.click('#play');
    await expect(page.locator('#play')).toHaveAccessibleName('Pause');
    await page.locator('#seek').press('Home');
    await page.click('#prev');
    expect(await picture()).toBe(final);
    await page.click('#close');
  }
});

test('compact library, alternate names and left-handed instructions',async({page})=>{
  await page.goto('/knots/');
  await page.fill('#query','Webeleinstek');
  await expect(page.locator('.open')).toHaveCount(1);
  await expect(page.locator('.open')).toContainText('Mastwurf');
  await expect(page.locator('header h1')).toHaveText('Knoten');
  await expect(page.locator('#learnFirst')).toHaveCount(0);
  await page.fill('#query','Überhandknoten');
  await page.click('.open');
  await page.click('#next');
  await expect(page.locator('#guide')).toContainText('rechte Spitze');
  await page.click('#mirror');
  await expect(page.locator('#model')).toHaveClass(/mirrored/);
  await expect(page.locator('#guide')).toContainText('linke Spitze');
  await page.click('#reset');
  await expect(page.locator('#guide')).toContainText('rechte Spitze');
});

test('SBF Binnen covers all nine tasks with both bends and a continuous timeline',async({page})=>{
  await page.setViewportSize({width:375,height:740});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  await page.getByRole('button',{name:'SBF Binnen'}).click();
  await expect(page.locator('.open strong')).toHaveText(['Achtknoten','Kreuzknoten','Palstek','Einfacher Schotstek','Doppelter Schotstek','Stopperstek','Webleinstek','Webleinstek auf Slip','Rundtörn mit zwei halben Schlägen','Belegen einer Klampe mit Kopfschlag']);
  await page.locator('.open').nth(2).click();
  await page.click('#next');
  await expect(page.locator('#dots button')).toHaveCount(6);
  const icon=page.locator('#play use');
  await expect(icon).toHaveAttribute('href',/#player-play$/);
  await expect(page.locator('#play')).toHaveAccessibleName('Abspielen');
  await page.click('#play');
  await expect(icon).toHaveAttribute('href',/#player-pause$/);
  await page.click('#play');
  await expect(page.locator('#prev use')).toHaveAttribute('href',/#player-skip-back$/);
  await expect(page.locator('#next use')).toHaveAttribute('href',/#player-skip-forward$/);
  await page.locator('#dots button').nth(3).click();
  await expect(page.locator('#seek')).toHaveValue('3');
  await expect(page.locator('#guide')).toContainText('Schritt 4 / 6');
  await page.locator('#seek').press('End');
  await expect(page.locator('#guide')).toContainText('Schritt 6 / 6');
  await expect(icon).toHaveAttribute('href',/#rotate-clockwise$/);
  await page.locator('#seek').press('Home');
  await expect(page.locator('#guide')).toContainText('Schritt 1 / 6');
  await page.click('#turn');
  await expect(page.locator('#turn')).toHaveAccessibleName('Vorderseite');
  await expect(page.locator('#mirror')).toHaveAttribute('aria-pressed','false');
});

test('new categories open the right guides and keep the last step reachable',async({page})=>{
  await page.setViewportSize({width:375,height:740});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  for(const [category,name,steps] of [
    ['Camping','Zwei halbe Schläge',3],['Klettern','Sackstich als Schlaufe',3],
    ['Krawatte/Fliege','Four-in-Hand',4],['Krawatte/Fliege','Windsor-Knoten',6],['Krawatte/Fliege','Schleife',4],
    ['Angeln','Clinchknoten',4],['Kinder','Schleife',4],['Kinder','Schuhschleife',6],
    ['Camping','Einfache Schlinge',4],['Bushcraft','Cobra-Lanyard',6]
  ]){
    await page.getByRole('button',{name:category,exact:true}).click();
    await page.locator('.open').getByText(name,{exact:true}).click();
    await page.click('#next');
    await expect(page.locator('#dots button')).toHaveCount(steps);
    await page.locator('#seek').press('End');
    await expect(page.locator('#guide')).toContainText('Schritt '+steps+' / '+steps);
    await page.click('#next');
    await expect(page.locator('#detail')).toBeHidden();
  }
});

test('first animation frame can predate the play click',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  await page.fill('#query','Sackstich');
  await page.click('.open');
  await page.click('#next');
  await page.evaluate(()=>{
    const request=window.requestAnimationFrame;
    window.requestAnimationFrame=callback=>{
      window.requestAnimationFrame=request;
      return request(()=>callback(0));
    };
    document.querySelector('#play').click();
  });
  await expect.poll(()=>page.locator('#seek').evaluate(el=>el.valueAsNumber)).toBeGreaterThan(0);
});

test('cleat lesson fills the phone in both orientations and the final pull is reversible',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:375,height:685});
  await page.goto('/knots/');
  await page.locator('.open').nth(12).click();
  expect(await page.evaluate(()=>document.fullscreenElement===null)).toBe(true);
  await expect(page.locator('#expand')).toHaveCount(0);
  await page.click('#next');
  for(const [width,height] of [[375,685],[320,568],[667,320],[390,844]]){
    await page.setViewportSize({width,height});
    const layout=await page.locator('#detail').evaluate(d=>[d.offsetWidth,d.offsetHeight,d.scrollHeight,d.scrollWidth]);
    expect(layout).toEqual([width,height,height,width]);
    await expect(page.locator('#next')).toBeInViewport({ratio:1});
    await expect(page.locator('#close')).toBeInViewport({ratio:1});
  }
  const seek=page.locator('#seek');
  const picture=()=>page.locator('#model').evaluate(c=>c.toDataURL());
  await seek.press('End');
  await expect(page.locator('#result')).toContainText('Zugezogen');
  const pulled=await picture();
  await seek.evaluate(el=>{el.value='3.62';el.dispatchEvent(new Event('input'));});
  await expect(page.locator('#result')).toBeHidden();
  expect(await picture()).not.toBe(pulled);
  await seek.press('End');
  expect(await picture()).toBe(pulled);
});

// Inspect the rendered centreline samples at 60 Hz, including the final pull.
async function checkPhysics([id,end]){
  const track=(await (await fetch('motion.json')).json())[id];
  const initial=[];
  let drift=0;
  let between=Infinity,self=Infinity;
  // For a fixed trace the complete path contains all the visible prefixes.
  // The travelling fold and the fully animated ropes need every frame.
  const start=track.trace&&id!==14?end*60:0;
  for(let frame=start;frame<=Math.round(end*60)+108;frame++){
    const time=frame/60,t=Math.max(0,(time-end)/1.8);
    const strands=window.drawRope(null,id,0,0,Math.min(time,end),track,0,t*t*(3-2*t));
    const points=[];
    const width=2*Math.max(...strands.map(([, ,r])=>r));
    for(const [strand,[,path,r]] of strands.entries()){
      // Measure in rope diameters so camera movement cannot change the result.
      const length=path.at(-1)[3]/(2*r);
      const fixed=(track.trace||id===2)&&strand<strands.length-1;
      if(!Number.isFinite(length)||!length)throw new Error('Empty rope or invalid length');
      if(!track.trace||time>=end){
        initial[strand]??=length;
        drift=Math.max(drift,Math.abs(length/initial[strand]-1));
      }
      for(const [x,y,z,s] of path)points.push({x,y,z,s,r,path,fixed});
    }
    // Sweep along X. Ignore only the immediate neighbourhood on one strand.
    points.sort((a,b)=>a.x-b.x);
    for(let i=0;i<points.length;i++){
      const a=points[i];
      for(let j=i+1;j<points.length;j++){
        const b=points[j],dx=b.x-a.x;
        if(dx>width*1.5)break;
        if(a.fixed&&b.fixed)continue;
        const same=a.path===b.path;
        if(same&&Math.abs(a.s-b.s)<1.7*(a.r+b.r))continue;
        const dy=b.y-a.y,dz=b.z-a.z;
        if(Math.abs(dy)>1.5*(a.r+b.r)||Math.abs(dz)>1.5*(a.r+b.r))continue;
        const ratio=Math.sqrt(dx*dx+dy*dy+dz*dz)/(a.r+b.r);
        if(ratio<1)throw new Error(`Knot ${id} collision at ${time}s, self=${same}, separation=${ratio} diameters`);
        if(same)self=Math.min(self,ratio);
        else between=Math.min(between,ratio);
      }
    }
  }
  return {between,self,drift};
}

for(const [id,end,name] of [[0,17.2,'figure eight'],[1,13.9,'reef knot'],[17,12,'bow'],[2,9.2,'clove hitch'],[3,7.6,'overhand'],[6,18,'bowline'],[20,18,'shoelace']]){
  test(name+' preserves length and clearance throughout playback',async({page})=>{
    await page.goto('/knots/');
    const result=await page.evaluate(checkPhysics,[id,end]);
    expect(result.drift).toBeLessThan(.001);
    if([1,2,17,20].includes(id))expect(result.between).toBeGreaterThan(1);
    expect(result.self).toBeGreaterThan(1);
  });
}

for(const [id,end] of [[4,6],[5,6],[7,9],[8,12],[9,12],[10,12],[11,9],[12,12],[13,9],[14,9],[15,12],[16,12],[18,12],[19,18],[21,18]]){
  test('traced lesson '+id+' clears the support and its own folds during tightening',async({page})=>{
    await page.goto('/knots/');
    const result=await page.evaluate(checkPhysics,[id,end]);
    expect(result.self).toBeGreaterThan(1);
    expect(result.drift).toBeLessThan(.001);
    if(id!==14&&id!==18)expect(result.between).toBeGreaterThan(1);
  });
}

test('rotated figure eight uses the entire mobile drawing surface',async({page})=>{
  await page.setViewportSize({width:380,height:694});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  await page.locator('.open').first().click();
  await page.click('#next');
  const model=page.locator('#model');
  await page.locator('#seek').evaluate(el=>{el.value='.65';el.dispatchEvent(new Event('input'));});
  const rect=await model.boundingBox();
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.mouse.down();
  await page.mouse.move(rect.x+rect.width/2+96,rect.y+rect.height/2-85);
  await page.mouse.up();
  for(const [width,height] of [[380,694],[694,380],[375,800]]){
    await page.setViewportSize({width,height});
    await expect.poll(()=>model.evaluate(c=>{
      const plot=c.parentElement;
      return Math.abs(c.width/c.height-plot.clientWidth/plot.clientHeight);
    })).toBeLessThan(.005);
  }
});

test('both neckties start with a wider right blade below the collar',async({page})=>{
  await page.goto('/knots/');
  for(const id of [15,21]){
    const widths=await page.evaluate(async index=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=320;
      const tracks=await (await fetch('/knots/motion.json')).json();
      window.drawRope(canvas,index,0,0,0,tracks[index],0,0);
      const row=canvas.getContext('2d').getImageData(0,200,320,1).data;
      const runs=[];
      for(let i=3;i<row.length;i+=4){
        if(!row[i])continue;
        if(!row[i-4])runs.push(0);
        runs[runs.length-1]++;
      }
      return runs;
    },id);
    expect(widths).toHaveLength(2);
    expect(widths[1]).toBeGreaterThan(widths[0]*1.5);
  }
});

test('intermediate pulls show a reversible cue and can be scrubbed backwards',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  for(const [id,steps] of [[15,[2]],[19,[3,4]],[21,[2,4]]]){
    await page.locator('.open').nth(id).click();
    await page.click('#next');
    const seek=value=>page.locator('#seek').evaluate((el,n)=>{
      el.value=n;
      el.dispatchEvent(new Event('input'));
    },value);
    for(const step of steps){
      await seek(step-.34);
      const before=await page.locator('#model').evaluate(c=>c.toDataURL());
      await seek(step-.05);
      await expect(page.locator('#result')).toContainText('anziehen');
      const after=await page.locator('#model').evaluate(c=>c.toDataURL());
      expect(after===before).toBe(false);
      await seek(step-.34);
      const replay=await page.locator('#model').evaluate(c=>c.toDataURL());
      expect(replay===before).toBe(true);
      if(id!==19)await expect(page.locator('#result')).toContainText('Rückseite');
      else await expect(page.locator('#result')).toBeHidden();
    }
    await page.click('#close');
  }
});

test('turning either necktie reveals its gold reverse',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/knots/');
  const gold=()=>page.locator('#model').evaluate(canvas=>{
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let count=0;
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>pixels[i+1]&&pixels[i+1]>2*pixels[i+2])count++;
    }
    return count;
  });
  for(const id of [15,21]){
    await page.locator('.open').nth(id).click();
    await page.click('#next');
    const front=await gold();
    await page.click('#turn');
    expect(await gold()).toBeGreaterThan(front+500);
    await page.click('#close');
  }
});
