(()=>{
'use strict';
Tools.i18n({de:{},en:{seek:'Step progress',title:'3D Knots',library:'Knot library',intro:'New to knots?',learnFirst:'Start with the overhand knot',mirror:'Mirror',search:'Search knots',close:'Close',drag:'Drag to rotate',turn:'Rotate 180°',reset:'Reset view',prev:'Back',warning:'For practice only. Rescue and personal safety require hands-on training.'}});
const $=Tools.$,key='knots.favourites.v1',saved=new Set(Tools.load(key,[]));
const labels=()=>Tools.lang()==='de'?['Alle','Bushcraft','Segeln','Feuerwehr','Favoriten']:['All','Bushcraft','Sailing','Fire service','Favourites'];
const icons=[Tools.icon('layout-grid'),Tools.icon('trees'),Tools.icon('sailboat'),Tools.icon('flame'),Tools.icon('star')];
const times=[
  [0,3.9,7,9.8,13.2,17.2],[0,2.6,5.2,7.3,9.9,13.9],
  [0,2.6,4,5.4,6.8,9.2],[0,3,4.6,7.6],[0,2,4.5,6],[0,2.3,4.4,6]
];
const data=[
['123',
'Achterknoten|Stopper am Seilende|Lege das Seil quer vor dich. Halte den linken Teil fest. Falte die rechte Spitze zurück und dann wieder nach rechts, bis ein flaches S entsteht.|Hebe die Spitze über den langen Seilteil zu dir. Halte die Kreuzung fest. Rechts bleibt eine offene Schlaufe.|Führe die Spitze links neben der Schlaufe unter dem langen Seilteil hindurch, von dir weg.|Lege die Spitze von oben in die rechte Schlaufe. Schiebe sie unter dem rechten Rand nach rechts heraus.|Ziehe beide Enden langsam auseinander. Die beiden Bögen der Acht sollen deutlich zu erkennen sein.',
'Figure eight|End stopper|Lay the rope across the table. Hold the left part still. Fold the right tip back and then right again to make a flat S.|Bring the tip over the long part towards you. Pinch the crossing to keep the loop on the right open.|Slide the tip away from you under the long part just left of the loop.|Push the tip down into the right loop. Slide it out under the right rim.|Pull the ends apart slowly. Look for two distinct lobes of an eight.'],
['12',
'Kreuzknoten|Bündel verschnüren|Nimm zwei Seile. Blau kommt von links, Gelb von rechts. Falte die gelbe Spitze nach rechts zurück. Der gelbe Bogen bleibt rechts offen.|Schiebe die blaue Spitze unter dem gelben Bogen in die Öffnung. Führe sie über den näheren gelben Strang zu dir.|Führe Blau unter beiden gelben Strängen hindurch von dir weg. Lass die gelbe Schlaufe offen.|Lege Blau über den hinteren gelben Strang in die Öffnung. Schiebe die Spitze unter dem gelben Bogen nach links heraus.|Ziehe erst an den kurzen Enden, dann an den langen. Beide blauen Stränge zeigen nach links, beide gelben nach rechts. Nur für Bündel verwenden.',
'Reef knot|Tie a bundle|Use two ropes. Blue starts on the left and yellow on the right. Fold the yellow tip back to the right into a bend opening to the right.|Slide blue under the yellow bend into the opening. Bring it over the nearer yellow strand towards you.|Pass blue away from you under both yellow strands. Keep the bend open.|Bring blue over the far yellow strand into the opening. Slide it out to the left under the bend.|Pull the short ends, then the long ones. Both blue strands exit left and both yellow ones right. For bundles only.'],
['123',
'Mastwurf|Leine am Pfosten befestigen|Lege das Seil über eine waagerechte Stange. Das lange Ende hängt vor dir. Hole die kurze Spitze von hinten unter der Stange nach vorn.|Lege die Spitze schräg nach links über den langen Strang und die Stange. Halte das entstandene X locker fest.|Führe die Spitze links hinter der Stange nach unten und darunter wieder zu dir.|Schiebe die Spitze zwischen Stange und schrägem Strang von dir weg. Sie tritt zwischen den Windungen aus.|Ziehe beide Enden auseinander. Ein schräger Strang hält die zwei Windungen zusammen. Bei wechselndem Zug kann der Mastwurf rutschen.',
'Clove hitch|Attach a line to a post|Drape the rope over a horizontal rail with the long end near you. Bring the short tip forward under the rail.|Take the tip diagonally left across the long part and over the rail. Hold the X loosely.|Bring the tip down behind the rail on the left and back under towards you.|Push the tip away between the rail and the diagonal strand. It exits between the turns.|Pull the ends apart. A diagonal strand holds two turns together. Changing loads can cause slipping.'],
['12',
'Überhandknoten|Einfacher Stopper|Lege das Seil quer vor dich. Halte die linke Hälfte fest. Lege die rechte Spitze über den langen Teil und halte die offene Schlaufe fest.|Schiebe die Spitze von unten durch die Schlaufe. Greife sie oben und ziehe eine Handbreit durch.|Ziehe beide Enden auseinander. Die Schlaufe schließt sich zu einem kleinen Stopper. Unter Last kann er sich festsetzen.',
'Overhand knot|Simple stopper|Lay the rope across the table. Hold the left half. Cross the right tip over the long part and pinch the loop open.|Push the tip up through the loop from below. Pull a palm length through.|Pull the ends apart. The loop closes into a small stopper. It can jam under load.'],
['13',
'Ankerstich|Schlaufe an einer Stange|Falte das Seil in der Mitte. Halte die runde Falte unten vor die Stange. Die zwei Spitzen zeigen nach hinten.|Führe beide Spitzen zusammen hinter der Stange hoch und oben darüber nach vorn.|Stecke beide Spitzen durch die runde Falte und ziehe gleichmäßig nach unten. Der Querstrang liegt über beiden Enden.',
'Cow hitch|Loop around a rail|Fold the rope in half. Hold the fold below and in front of the rail. Point both tips behind it.|Bring both tips up behind the rail and over the top towards you.|Feed both tips through the fold and pull down evenly. The cross strand lies across both ends.'],
['23',
'Rundtörn|Reibung am Poller erhöhen|Halte das lange Ende links unten. Führe die Spitze vorn über die Stange nach hinten.|Hole sie unten nach vorn und lege sie rechts neben der ersten Windung wieder nach oben.|Führe die Spitze über die Stange nach hinten. Halte sie fest. Der Rundtörn allein sichert die Leine nicht.',
'Round turn|Increase friction on a post|Hold the long end at the lower left. Take the tip up and over the rail.|Bring it forward underneath and up beside the first turn on the right.|Take it over the rail again. Keep hold of the tip. A round turn alone does not secure the line.']
];
const en=()=>Tools.lang()==='en',words=i=>data[i][en()?2:1].split('|');
let filter=0,active=0,step=-1,yaw=0,pitch=0;
const previews=[];
const types=[
  ['Stopperknoten','Stopper','Achtknoten · Figure eight'],
  ['Bindeknoten','Binding knot','Flachknoten · Square knot'],
  ['Befestigungsknoten','Hitch','Webeleinstek · Clove hitch'],
  ['Stopperknoten','Stopper','Überhandknoten · Overhand knot'],
  ['Befestigungsknoten','Hitch','Lerchenkopf · Cow hitch'],
  ['Windung','Turn','Rundtörn · Round turn']
];
let mirrored=false;
function directions(text){
  if(!mirrored)return text;
  return text.replace(/\b(left|right|link|recht)/gi,word=>{
    const other={left:'right',right:'left',link:'recht',recht:'link'}[word.toLowerCase()];
    return word[0]===word[0].toUpperCase()?other[0].toUpperCase()+other.slice(1):other;
  });
}
function openKnot(i){
  active=i;
  change(-1);
  $('detail').showModal();
}
$('learnFirst').onclick=()=>openKnot(3);
function render(){
  $('filters').innerHTML=labels().map((s,i)=>`<button aria-pressed="${filter===i}">${icons[i]}${s}</button>`).join('');
  [...$('filters').children].forEach((b,i)=>b.onclick=()=>{filter=i;render();$('filters').children[i].focus();});
  const grid=$('grid'),hit=Tools.search.query($('query').value);
  grid.replaceChildren();
  data.forEach(([tags,de,eng],i)=>{
    const fav=saved.has(i);
    if((filter===4?!fav:filter&&!tags.includes(filter))||!hit([de,eng].map(v=>v.split('|').slice(0,2).join(' ')).concat(types[i]).join(' ')))return;
    const [name,use]=words(i),card=document.createElement('article'),medium=i===2;
    card.innerHTML=`<button class="open"><span class="plot"><canvas width="546" height="312"></canvas></span><span class="level ${medium?'medium':''}">${medium?(en()?'Medium':'Mittel'):(en()?'Easy':'Einfach')}</span><span class="caption"><span><strong>${name}</strong><small>${use}</small></span>${Tools.icon('arrow-right')}</span></button><button class="mark btn icon" aria-label="${labels()[4]} · ${name}" aria-pressed="${fav}">${icons[4]}</button>`;
    grid.append(card);
    const canvas=card.querySelector("canvas");
    if(previews[i])canvas.replaceWith(previews[i]);
    else{window.drawRope(canvas,i);previews[i]=canvas;}
    card.firstChild.onclick=()=>openKnot(i);
    card.lastChild.onclick=()=>{
      if(fav)saved.delete(i);else saved.add(i);
      if(!Tools.save(key,[...saved]))Tools.notSaved();
      if(filter===4)render();else card.lastChild.setAttribute('aria-pressed',String(!fav));
    };
  });
  if(!grid.childElementCount)grid.textContent=en()?'No matching knots.':'Keine passenden Knoten.';
  guide();
}
const model=$('model');
let tracks,position=0,frame=0,last=0,rate=1;
function draw(){
  window.drawRope(model,active,yaw,pitch,step<0?null:position,step<0?null:tracks?.[active],step);
}
function reset(){yaw=pitch=0;draw();}
function label(){
  const done=position>=times[active][step+1];
  $('play').textContent=frame?'Pause':done?(en()?'Replay':'Nochmal'):(en()?'Play':'Abspielen');
  $('speed').textContent=rate===1?'1×':'½×';
  $('speed').setAttribute('aria-label',(en()?'Speed ':'Tempo ')+$('speed').textContent);
}
function pause(){
  cancelAnimationFrame(frame);
  frame=0;
  label();
}
function tick(now){
  const end=times[active][step+1];
  position=Math.min(end,position+Math.min(100,now-last)*rate/1000);
  last=now;
  $('seek').value=position;
  draw();
  if(position>=end)pause();
  else frame=requestAnimationFrame(tick);
}
function play(){
  if(frame){pause();return;}
  if(position>=times[active][step+1])position=times[active][step];
  last=performance.now();
  frame=requestAnimationFrame(tick);
  label();
}
function guide(){
  const [name,use,...steps]=words(active),intro=step<0;
  const equipment=active===1?1:[2,4,5].includes(active)?2:0;
  $('name').textContent=name;
  const [de,eng,aliases]=types[active];
  const other=aliases.split(' · ').filter(alias=>alias!==name).join(' · ');
  $('kind').textContent=intro?[en()?eng:de,other].filter(Boolean).join(' · '):(en()?'Drag to rotate':'Zum Drehen ziehen');
  $('mirror').setAttribute('aria-pressed',String(mirrored));
  model.classList.toggle('mirrored',mirrored);
  $('lesson').hidden=intro;
  $('guide').textContent=intro?use+' · '+(en()?['One rope','Two ropes','One rope and a rail'][equipment]:['Ein Seil','Zwei Seile','Ein Seil und eine Stange'][equipment]):
    (en()?'Step ':'Schritt ')+(step+1)+' / '+steps.length+' · '+directions(steps[step]);
  $('tip').textContent=(active>=4?(en()?'Path demo · ':'Seilverlauf · '):'')+(en()?'Follow the black tip with the white band.':'Folge der schwarzen Spitze mit weißem Ring.');
  $('prev').hidden=intro;
  $('next').textContent=intro?(en()?'Learn to tie':'Binden lernen'):step===steps.length-1?(en()?'Done':'Fertig'):(en()?'Next':'Weiter');
  label();
}
function change(n){
  pause();
  step=n;
  position=times[active][Math.max(n,0)];
  $('seek').min=position;
  $('seek').max=times[active][Math.max(n,0)+1];
  $('seek').value=position;
  guide();
  if(n<=0)reset();else draw();
  if(n>=0&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
}
$('play').onclick=play;
$('speed').onclick=()=>{rate=rate===1?.5:1;label();};
$('seek').oninput=()=>{pause();position=Number($('seek').value);draw();label();};
$('detail').onclose=pause;
$('prev').onclick=()=>change(step-1);
$('next').onclick=async()=>{
  if(step===times[active].length-2){$('detail').close();return;}
  if(active<4&&!tracks){
    $('next').disabled=true;
    try{
      const response=await fetch('motion.json');
      if(!response.ok)throw new Error();
      tracks=await response.json();
    }catch{
      $('guide').textContent=en()?'Could not load motion. Retry online.':'Animation konnte nicht geladen werden. Online erneut versuchen.';
      return;
    }finally{$('next').disabled=false;}
    if(!$('detail').open)return;
  }
  change(step+1);
};
$('mirror').onclick=()=>{pause();mirrored=!mirrored;guide();};
$('reset').onclick=()=>{pause();mirrored=false;guide();reset();};
$('turn').onclick=()=>{pause();yaw+=Math.PI;draw();};
let start;
model.onpointerdown=e=>{pause();model.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,yaw,pitch];};
model.onpointermove=e=>{
  if(!start||!model.hasPointerCapture(e.pointerId))return;
  yaw=start[2]+(e.clientX-start[0])*(mirrored?-.015:.015);
  pitch=start[3]-(e.clientY-start[1])*.015;
  draw();
};
$('close').onclick=()=>$('detail').close();
$('query').oninput=render;
Tools.onLang(render);
Tools.mcp.register({name:'list_knots',title:'List knots',readOnly:true,description:'Read the knot library and practice instructions.',execute:()=>({knots:data.map((_,i)=>words(i))})});
render();
})();
