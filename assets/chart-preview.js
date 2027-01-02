import {styles,seriesStyle} from './shared/chart-styles.js';
const $=id=>document.getElementById(id);
const hidden=new Set();
let en=false;
const t=(de,english)=>en?english:de;
// Machado, Oliveira & Fernandes (2009), severity 1, applied in linear sRGB.
const transforms=[
  null,
  [.152286,1.052583,-.204868,.114503,.786281,.099216,-.003882,-.048116,1.051998],
  [.367322,.860646,-.227968,.280085,.672501,.047413,-.01182,.04294,.968881],
  [1.255528,-.076749,-.178779,-.078411,.930809,.147602,.004733,.691367,.3039],
  Array(3).fill([.2126,.7152,.0722]).flat()
];
function simulate(hex){
  const matrix=transforms[$('vision').selectedIndex];
  if(!matrix)return hex;
  const rgb=hex.slice(1).match(/../g).map(pair=>{
    const v=parseInt(pair,16)/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
  return '#'+rgb.map((_,i)=>{
    const v=Math.max(0,Math.min(1,rgb.reduce((a,x,j)=>a+x*matrix[3*i+j],0)));
    return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)).toString(16).padStart(2,'0');
  }).join('');
}
function svg(parent,tag,attrs){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  parent.append(el);
  return el;
}
function draw(){
  const dark=$('theme').selectedIndex===1;
  document.body.classList.toggle('dark',dark);
  const paper= getComputedStyle(document.body).getPropertyValue('--paper').trim();
  const width=$('plot').clientWidth;
  const height=width<500?310:340;
  $('plot').replaceChildren();
  $('strip').replaceChildren();
  const plot=svg($('plot'),'svg',{width:'100%',height,role:'img','aria-label':t('Linienvergleich','Line comparison')});
  for(let i=1;i<6;i++)svg(plot,'path',{d:'M0 '+i*height/6+'h'+width,stroke:'var(--line)'});
  styles.forEach(([de,english,light,night,dash,path],i)=>{
    const color=simulate(dark?night:light);
    const chip=document.createElement('span');
    chip.style.background=color;
    $('strip').append(chip);
    const line=(parent,points)=>svg(parent,'polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':2.4,'stroke-dasharray':dash||'none'});
    const marker=(parent,x,y)=>svg(parent,'path',{d:path,transform:'translate('+x+' '+y+')',fill:color,stroke:paper,'stroke-width':1});
    const button=$('samples').children[i];
    button.setAttribute('aria-pressed',!hidden.has(i));
    button.replaceChildren((i+1).toString().padStart(2,'0')+' '+t(de,english));
    const sample=svg(button,'svg',{width:124,height:28,'aria-hidden':true});
    line(sample,[[0,14],[76,14]]);
    marker(sample,38,14);
    const {angle,pitch}=seriesStyle(i,dark);
    const pattern=svg(sample,'pattern',{id:'h'+i,width:pitch,height:pitch,patternUnits:'userSpaceOnUse',patternTransform:'rotate('+angle+')'});
    svg(pattern,'path',{d:'M0 0V10',stroke:color,'stroke-width':4});
    svg(sample,'rect',{x:85,y:3,width:38,height:22,rx:3,fill:'url(#h'+i+')',stroke:color});
    const code=document.createElement('code');
    code.textContent=color;
    button.append(code);
    if(hidden.has(i))return;
    const points=Array.from({length:13},(_,j)=>[10+j*(width-20)/12,
      20+(height-40)*(i+1.5+Math.sin(j*.72+i*1.6)*1.15)/14]);
    line(plot,points);
    points.forEach(([x,y],j)=>{if(j%3===0)marker(plot,x,y);});
  });
  $('count').textContent=(12-hidden.size)+t(' von 12 Reihen',' of 12 series');
}
styles.forEach((_,i)=>{
  const button=document.createElement('button');
  button.onclick=()=>{
    if(hidden.has(i))hidden.delete(i);
    else if(hidden.size<11)hidden.add(i);
    draw();
  };
  $('samples').append(button);
});
function translate(){
  document.documentElement.lang=en?'en':'de';
  document.title=document.querySelector('h1').textContent=t('Diagrammstandard','Chart styles');
  $('lang').textContent=en?'DE':'EN';
  $('theme').setAttribute('aria-label',t('Darstellung','Theme'));
  $('vision').setAttribute('aria-label',t('Farbsehen','Color vision'));
  [[$('theme'),['Hell','Dunkel'],['Light','Dark']],[$('vision'),['Originalfarben','Protanopie','Deuteranopie','Tritanopie','Graustufen'],['Original colors','Protanopia','Deuteranopia','Tritanopia','Grayscale']]].forEach(([el,de,english])=>t(de,english).forEach((v,i)=>el.options[i].text=v));
  $('reset').textContent=t('Alle anzeigen','Show all');
  $('hint').textContent=t('Tippe auf ein Muster, um die Beispielreihe aus- oder einzublenden.','Tap a style to hide or show its sample series.');
  $('note').textContent=t('Die Simulation zeigt Näherungswerte. Die Farbcodes entsprechen der gewählten Ansicht.','Simulations are approximate. Hex codes reflect the selected view.');
  draw();
}
$('lang').onclick=()=>{en=!en;translate();};
$('reset').onclick=()=>{hidden.clear();draw();};
$('theme').onchange=$('vision').onchange=draw;
$('theme').selectedIndex=matchMedia('(prefers-color-scheme: dark)').matches?1:0;
translate();
new ResizeObserver(draw).observe($('plot'));
