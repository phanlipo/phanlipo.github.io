(()=>{
'use strict';
Tools.i18n({
 de:{
  clearQ:'Alle Scan-Ergebnisse im Verlauf löschen?',empty:'Noch keine Scans.',savePhoto:'Das Bild ist nach dem Neuladen nicht verfügbar.',saveHits:'Der Verlauf konnte nicht gespeichert werden.',
  fetching:'Vergleichsbilder werden geladen …',unavailable:'Einige Bilder sind nicht verfügbar. Bitte erneut versuchen.',
  picture:'PokéAPI-Vergleichsbild',idle:'Ein Pokémon möglichst groß ins Bild nehmen.',ask:'KI-Modell von Hugging Face laden (86 MiB)? Das Foto bleibt auf deinem Gerät.',loading:'Modell wird gestartet …',running:'Bild wird analysiert …',download:'Modell wird geladen …',failed:'Modell nicht verfügbar. Bitte Verbindung prüfen und erneut versuchen.',invalid:'Prüfsumme oder Dateigröße falsch. Bitte erneut versuchen.',result:'Mögliche Treffer',ready:'Modell bereit',removed:'Modell entfernt',removeQ:'Gespeichertes Modell entfernen?',bad:'Bild konnte nicht geöffnet werden.',none:'Kein Treffer',warn:'Modell nur für diese Sitzung verfügbar.',missing:'Steckbriefe konnten nicht geladen werden.',live:'Ein Pokémon mittig platzieren.'},
 en:{
  settings:'Settings',autoArt:'Automatically load PokéAPI reference images',
  artPrivacy:'When you scan, restore a scan or open a profile, GitHub receives the Pokémon numbers and your IP address. Your photo stays on this device.',
  history:'History',discard:'Remove picture',clearScans:'Clear history',clearQ:'Clear all scan results from history?',empty:'No scans yet.',savePhoto:'The picture will be unavailable after a reload.',saveHits:'Could not save history.',
  compare:'Load reference images',source:'PokéAPI via GitHub · GitHub sees the requested Pokémon numbers and your IP address. Your photo stays here.',
  rightsTitle:'Trademarks and rights',
  rights:'Unofficial fan project. Pokémon and Pokédex are trademarks of their respective owners. Pokémon artwork © Nintendo, Creatures Inc. and GAME FREAK inc. Smart Rotom is independent of these companies and The Pokémon Company.',
  fetching:'Loading reference images …',unavailable:'Some images are unavailable. Please try again.',
  picture:'PokéAPI reference image',pip:'Mini window',title:'Smart Rotom',sub:'Pokémon scanner',camera:'Open camera',photo:'Choose image',snap:'Capture',close:'Close',retry:'Scan image',dex:'Pokédex · Name or number',model:'AI model · 86 MiB',note:'On the first scan, download the model from Hugging Face. Pictures stay on this device.',remove:'Remove model',idle:'Fill the frame with one Pokémon.',ask:'Download the AI model from Hugging Face (86 MiB)? The picture stays on this device.',loading:'Starting model …',running:'Scanning …',download:'Downloading model …',failed:'Model unavailable. Check your connection and try again.',invalid:'Size or checksum mismatch. Please try again.',result:'Possible matches',ready:'Model ready',removed:'Model removed',removeQ:'Remove saved model?',bad:'Could not open image.',none:'No match',warn:'Model available for this session only.',missing:'Could not load profiles.',live:'Center one Pokémon.'}
});
const $=id=>document.getElementById(id), t=Tools.t;
const pip=window.PipVideo.progress({button:$('btnPip')});
const video=document.querySelector('#scope video'),canvas=document.querySelector('#scope canvas');
let dex=[],hits=[],selected=null,state='idle',busy=false,worker,warning=false;
const entry=i=>dex[i][Tools.lang()==='en'?1:0];
const number=i=>'#'+String(i+1).padStart(3,'0');
// Permission stays on this device and is excluded from transferred backups.
const autoKey='smart-rotom.local.autoArt.v1';
const autoArt=$('autoArt');
autoArt.checked=Tools.load(autoKey,false)===true;
autoArt.onchange=()=>{
  if(!Tools.save(autoKey,autoArt.checked))Tools.notSaved();
  applyArtSetting();
};
window.addEventListener('storage',event=>{
  if(event.key!==autoKey&&event.key!==null)return;
  autoArt.checked=Tools.load(autoKey,false)===true;
  applyArtSetting();
});
function applyArtSetting(){
  if(autoArt.checked)loadComparison();
  else if(request){clearArt();render();}
}
const artwork=new Map();
let request=null;
function clearArt(){
  request?.abort();
  request=null;
  for(const url of artwork.values())URL.revokeObjectURL(url);
  artwork.clear();
  $('art').removeAttribute('src');
  $('artStatus').textContent='';
}
const photoKey='smart-rotom.photo.v1',historyKey='smart-rotom.history.v1';
let current=null;
function scans(){
  const rows=Tools.load(historyKey,[]);
  return Array.isArray(rows)?rows.filter(row=>Number.isSafeInteger(row?.time)&&
    Array.isArray(row.hits)&&row.hits.length===3&&row.hits.every(pair=>Array.isArray(pair)&&
      Number.isInteger(pair[0])&&pair[0]>=0&&pair[0]<898&&Number.isFinite(pair[1]))).slice(0,50):[];
}
function renderHistory(){
  const rows=scans();
  $('scans').replaceChildren();
  $('clearScans').hidden=!rows.length;
  if(!rows.length)$('scans').textContent=t('empty');
  if(!dex.length)return;
  for(const row of rows){
    const p=document.createElement('p'),date=document.createElement('strong');
    date.textContent=new Date(row.time).toLocaleString(Tools.locale());
    p.append(date);
    for(const [i,score] of row.hits){
      p.append(document.createElement('br'),number(i)+' '+entry(i)[0]+' · '+Tools.fmt(score*100,1)+'%');
    }
    $('scans').append(p);
  }
}
$('clearScans').onclick=async()=>{
  if(await Tools.confirm(t('clearQ'),{action:'delete'})){
    if(!Tools.save(historyKey,[]))Tools.notSaved(t('saveHits'));
    renderHistory();
  }
};
window.addEventListener('storage',renderHistory);
function forgetPhoto(){
  current=null;
  try{sessionStorage.removeItem(photoKey);}catch{}
}
function keepPhoto(){
  try{sessionStorage.setItem(photoKey,JSON.stringify(current));}
  catch{forgetPhoto();Tools.notSaved(t('savePhoto'));}
}
async function restorePhoto(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(photoKey));
    if(!saved)return;
    if(!saved.src.startsWith('data:image/jpeg;base64,'))throw Error('format');
    current=saved;
    const image=new Image();
    image.src=saved.src;
    await image.decode();
    if(current!==saved)return;
    draw(image,image.naturalWidth,image.naturalHeight);
    hits=scans().find(row=>row.time===saved.time)?.hits||[];
    selected=hits.some(([i])=>i===saved.selected)?saved.selected:hits[0]?.[0]??null;
    update(hits.length?'result':'idle');
  }catch{forgetPhoto();}
}
function candidates(){
  return hits.some(([i])=>i===selected)?hits.map(([i])=>i):[selected];
}
async function loadArt(i,signal){
  if(artwork.has(i))return;
  const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/'+(i+1)+'.png';
  const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(!response.ok)throw Error('artwork');
  const blob=await response.blob();
  if(blob.type!=='image/png')throw Error('format');
  const src=URL.createObjectURL(blob);
  try{
    const img=new Image();
    img.src=src;
    await img.decode();
    if(signal.aborted)URL.revokeObjectURL(src);
    else artwork.set(i,src);
  }catch(error){URL.revokeObjectURL(src);throw error;}
}
$('compare').onclick=loadComparison;
async function loadComparison(){
  if(request||selected===null||candidates().every(i=>artwork.has(i)))return;
  const job=request=new AbortController();
  $('compare').disabled=true;
  $('artStatus').textContent=t('fetching');
  const timeout=setTimeout(()=>job.abort(),15000);
  const results=await Promise.allSettled(candidates().map(i=>loadArt(i,job.signal)));
  clearTimeout(timeout);
  if(job!==request)return;
  request=null;
  $('artStatus').textContent=results.some(r=>r.status==='rejected')||job.signal.aborted?t('unavailable'):'';
  render();
}
function button(host,label,i){
  const b=document.createElement('button');
  b.type='button'; b.className='btn'; b.textContent=label;
  if(host==='choices'){
    b.setAttribute('aria-pressed',String(selected===i));
    if(artwork.has(i)){
      const img=new Image();
      img.src=artwork.get(i);img.alt='';b.prepend(img);
    }
  }
  b.onclick=()=>{
    if(!candidates().includes(i))clearArt();
    if(host==='choices'&&current){
      current.selected=i;keepPhoto();
    }
    selected=i;render();
    if(autoArt.checked)loadComparison();
    $('profile').scrollIntoView({block:'nearest'});};
  $(host).append(b);
}
function profile(){
  $('profile').hidden=selected===null || !dex.length;
  if($('profile').hidden)return;
  const [name,genus,type]=entry(selected),[,,h,w]=dex[selected];
  $('compare').disabled=!!request;
  $('compare').hidden=candidates().every(i=>artwork.has(i));
  $('art').hidden=!artwork.has(selected);
  if(artwork.has(selected)){
    $('art').src=artwork.get(selected);
    $('art').alt=t('picture')+' · '+name;
  }else $('art').removeAttribute('src');
  $('name').textContent=number(selected)+' '+name;
  $('genus').textContent=genus;
  $('type').textContent=type;
  $('size').textContent=Tools.fmt(h/10,1)+' m  ·  '+Tools.fmt(w/10,1)+' kg';
}
function search(){
  const q=$('search').value.toLowerCase().trim().replace(/^#/,'');
  $('matches').replaceChildren();
  if(!q)return;
  const hit=Tools.search.query(q);
  dex.forEach(([de,en],i)=>{
    if($('matches').childElementCount<8 && (Number(q)===i+1 || hit(de[0]+' '+en[0])))
      button('matches',number(i)+' '+entry(i)[0],i);
  });
  if(!$('matches').childElementCount)$('matches').textContent=t('none');
}
function render(){
  $('status').textContent=t(state)+(warning?' '+t('warn'):'');
  $('choices').replaceChildren();
  if(dex.length)for(const [i,p] of hits)button('choices',entry(i)[0]+' '+Tools.fmt(p*100,1)+'%',i);
  profile();search();
}
function update(key,lock=false){
  if(lock&&!busy)pip.start(t(key));
  else if(lock)pip.show(t(key));
  else if(busy)pip.end(t(key),['ready','result'].includes(key)?100:0);
  state=key;busy=lock;
  $('progress').removeAttribute('value');
  $('progress').hidden=!busy;
  for(const id of ['camera','photo','retry','remove','snap'])$(id).disabled=busy;
  $('discard').hidden=busy||canvas.hidden;
  $('retry').hidden=busy||canvas.hidden||key==='result';
  render();
  if(key==='result'&&autoArt.checked)loadComparison();
}
function stop(){
  video.srcObject?.getTracks().forEach(track=>track.stop());
  video.srcObject=null;
  video.hidden=$('snap').hidden=$('close').hidden=true;
  $('camera').hidden=$('photo').hidden=false;
}
function reset(){
  forgetPhoto();canvas.width=1;clearArt();stop();canvas.hidden=true;hits=[];selected=null;update('idle');
}
function draw(source,w,h){
  const scale=Math.min(1,1400/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,0,0,canvas.width,canvas.height);
  canvas.hidden=false;stop();
}
function scan(source,w,h){
  draw(source,w,h);
  current={src:canvas.toDataURL('image/jpeg',0.9)};
  keepPhoto();
  run();
}
function run(options={}){
  if(!worker){
    worker=new Worker('scanner.js');
    worker.onerror=()=>{worker.terminate();worker=null;update('failed');};
    worker.onmessage=async({data})=>{
      if(data.percent!==undefined){
        pip.show(t('download'),data.percent);
        $('progress').value=data.percent/100;
        $('status').textContent=t('download')+' '+data.percent+' %';
        return;
      }
      if(data.warning){warning=true;return;}
      if(data.ask){
        if(await Tools.confirm(t('ask'),{action:'download'}))run({download:true});
        else update('idle');
        return;
      }
      if(data.hits){
        clearArt();
        hits=data.hits;selected=hits[0][0];
        const time=Date.now();
        if(!Tools.save(historyKey,[{time,hits},...scans()].slice(0,50)))Tools.notSaved(t('saveHits'));
        if(current){current.time=time;keepPhoto();}
        renderHistory();
      }
      if(data.done==='removed')warning=false;
      update(data.error||data.done||data.state,!!data.state);
    };
  }
  update(options.download?'download':'loading',true);
  if(!canvas.hidden&&!options.remove){
    const small=document.createElement('canvas');
    small.width=small.height=224;
    const ctx=small.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,224,224);
    const rgba=ctx.getImageData(0,0,224,224).data,n=224*224;
    options.pixels=new Float32Array(3*n);
    for(let i=0;i<n;i++)for(let c=0;c<3;c++)options.pixels[c*n+i]=rgba[i*4+c]/127.5-1;
  }
  worker.postMessage(options);
}
async function openImage(file){
  if(!file||busy)return;
  reset();update('running',true);
  try{
    const image=await createImageBitmap(file);
    scan(image,image.width,image.height);
    image.close();
  }catch{update('bad');}
}
$('camera').onclick=async()=>{
  reset();update('live',true);
  try{
    video.srcObject=await Tools.getMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    video.hidden=$('snap').hidden=$('close').hidden=false;
    $('camera').hidden=$('photo').hidden=true;
    await video.play();
    update('live');
  }catch(e){stop();update('idle');$('status').textContent=e.message;}
};
$('snap').onclick=()=>{if(video.videoWidth)scan(video,video.videoWidth,video.videoHeight);};
$('discard').onclick=$('close').onclick=reset;
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&video.srcObject)reset();});
$('photo').onclick=()=>$('image').click();
$('image').onchange=e=>{openImage(e.target.files[0]);e.target.value='';};
$('remove').onclick=async()=>{if(await Tools.confirm(t('removeQ'),{action:'delete'})){stop();run({remove:true});}};
$('retry').onclick=()=>run();
$('search').oninput=search;
Tools.dropFiles(files=>openImage(files[0]),{paste:'image'});
Tools.onLang(()=>{render();renderHistory();});
restorePhoto();
Tools.diag.info(()=>({state,busy}));
render();
const profiles=fetch('dex.json').then(r=>r.json()).then(data=>{dex=data;render();renderHistory();}).catch(()=>update('missing'));
Tools.mcp.register({
  name:'get_profile',title:'Look up Pokémon',readOnly:true,
  description:'Look up a local Pokémon profile by National Pokédex number, from 1 to 898.',
  inputSchema:{type:'object',properties:{number:{type:'integer',minimum:1,maximum:898,description:'National Pokédex number'}},required:['number'],additionalProperties:false},
  execute:async({number})=>{
    await profiles;
    if(!dex.length)throw Error(t('missing'));
    const [name,genus,types]=entry(number-1);
    const [,,height,weight]=dex[number-1];
    return {number,name,genus,types,height_m:height/10,weight_kg:weight/10};
  }
});
})();
