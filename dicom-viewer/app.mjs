// DICOM ansehen – page logic: opening files, the image stack, drawing with window/zoom/rotation, gestures,
// measuring, frames and playback, tags, kept files, WebMCP. Reading and decoding: dicom.mjs (no DOM).
import * as D from './dicom.mjs';

Tools.i18n({
  de:{'step.read':'Dateien werden gelesen … ({n} von {total})','step.image':'Bild wird aufbereitet …',
    'err.notDicom':'Das ist keine DICOM-Datei.','err.corrupt':'Die Datei ist beschädigt oder unvollständig.',
    'err.noImage':'Diese Datei enthält kein Bild (z. B. ein Inhaltsverzeichnis DICOMDIR oder ein Befund). Die Tags stehen unter ☰ → Bildangaben & Tags.',
    'err.codec':'Dieses Bild ist mit {name} komprimiert – das kann die App noch nicht anzeigen. Die Tags stehen unter ☰ → Bildangaben & Tags.',
    'err.oldBrowser':'Dieser Browser ist zu alt für diese Datei. Bitte den Browser aktualisieren.',
    'err.tooBig':'Die Dateien sind zusammen zu groß für den Browser.','err.example':'Das Beispiel konnte nicht geladen werden.',
    skipped:'Übersprungen (kein DICOM oder beschädigt): {n}',closed:'Bilder geschlossen',saved:'Bild gespeichert',
    measureHint:'Ersten Punkt antippen',measureHint2:'Zweiten Punkt antippen',distance:'Abstand: {d}',value:'Wert: {v}',
    pause:'Anhalten',frame:'Bild {n} / {total}',series:'Serie {n}',zoom:'Zoom {z} %',winShort:'F: {c} / {w}',
    'p.file':'Aus der Datei','p.file2':'Datei {n}','p.auto':'Automatisch','p.full':'Ganzer Bereich','p.soft':'Weichteile','p.lung':'Lunge','p.bone':'Knochen','p.brain':'Gehirn',
    winErr:'Bitte Zahlen eingeben, Breite größer als 0.',noWindow:'Farbbilder haben kein Fenster.',
    'i.patient':'Patient','i.birth':'Geboren','i.study':'Untersuchung','i.series':'Serie','i.modality':'Modalität','i.size':'Größe',
    'i.images':'Bilder','i.compression':'Kompression','i.spacing':'Pixelgröße','i.file':'Datei','i.files':'Dateien','i.spacingDet':'{v} (am Detektor)',
    tagSum:'{shown} von {n} Tags',tagCut:'Nur die ersten {n} Treffer – Filter genauer eingeben.',noMatch:'Kein Tag passt.',
    'mod.CT':'CT','mod.MR':'MRT','mod.US':'Ultraschall','mod.XA':'Angiographie (Röntgen)','mod.CR':'Röntgen','mod.DX':'Röntgen','mod.MG':'Mammographie',
    'mod.PT':'PET','mod.NM':'Nuklearmedizin','mod.RF':'Durchleuchtung','mod.OT':'Sonstiges','mod.SC':'Sekundärbild','mod.ES':'Endoskopie','mod.OP':'Augenhintergrund',
    'mcp.example':'Beispiel geöffnet','mcp.window':'Fenster eingestellt','mcp.show':'Bild gezeigt','mcp.play':'Wiedergabe geändert',
    sex_F:'w',sex_M:'m',sex_O:'d'},
  en:{title:'DICOM Viewer',open:'Open file',fit:'Fit',startH:'Open DICOM images',pick:'Choose files',pickHint:'or drop them here – one file or a whole series',
    formats:'DICOM files (often without extension, e.g. from a patient CD) from X-ray, CT, MRI, ultrasound and cardiac catheter – also movies with many images.',
    private:'The files are only read on this device and never uploaded.',loading:'Opening …',examplesH:'Samples to try',
    exEcho:'Heart ultrasound',exEchoSub:'11 images, colour',exAngio:'Cardiac catheter',exAngioSub:'137 images, movie',
    noDiagnosis:'For viewing, not for diagnosis: not a medical device.',image:'Image',imageNo:'Image',play:'Play',pause:'Pause',
    moreLabel:'More tools',invert:'Invert',rotate:'Rotate',flip:'Flip',reset:'Reset',save:'Picture',saveLong:'Save as picture',tags:'Tags',
    barLabel:'Tools',window:'Contrast',windowLong:'Contrast (dragging changes brightness and contrast)',pan:'Pan',measure:'Measure',
    presets:'Window',presetsLong:'Window (presets and values)',more:'More',winH:'Window',closeDlg:'Close',
    winHint:'The window sets which range of values goes from black to white: centre = brightness, width = contrast (narrow = strong).',
    presetsLabel:'Presets',center:'Centre',width:'Width',apply:'Apply',openOther:'Open other files',shareImg:'Share view as picture',close:'Close images',
    tagsH:'Image details & tags',noImage:'No file open yet.',filter:'Filter tags (name, number or value)',
    'set.h':'Settings','set.overlay':'Show details in the image corners (name, date, window)','set.smooth':'Smooth when zooming in (off: single pixels visible)',
    'set.loop':'Play movies in a loop','set.keep':'Open the last images again at the next start',
    'step.read':'Reading files … ({n} of {total})','step.image':'Preparing the image …',
    'err.notDicom':'This is not a DICOM file.','err.corrupt':'The file is damaged or incomplete.',
    'err.noImage':'This file contains no image (e.g. a DICOMDIR table of contents or a report). The tags are under ☰ → Image details & tags.',
    'err.codec':'This image is compressed with {name} – the app cannot show that yet. The tags are under ☰ → Image details & tags.',
    'err.oldBrowser':'This browser is too old for this file. Please update the browser.',
    'err.tooBig':'Together the files are too big for the browser.','err.example':'The sample could not be loaded.',
    skipped:'Skipped (not DICOM or damaged): {n}',closed:'Images closed',saved:'Picture saved',
    measureHint:'Tap the first point',measureHint2:'Tap the second point',distance:'Distance: {d}',value:'Value: {v}',
    frame:'Image {n} / {total}',series:'Series {n}',zoom:'Zoom {z} %',winShort:'W: {c} / {w}',
    'p.file':'From the file','p.file2':'File {n}','p.auto':'Automatic','p.full':'Full range','p.soft':'Soft tissue','p.lung':'Lung','p.bone':'Bone','p.brain':'Brain',
    winErr:'Please enter numbers, width greater than 0.',noWindow:'Colour images have no window.',
    'i.patient':'Patient','i.birth':'Born','i.study':'Study','i.series':'Series','i.modality':'Modality','i.size':'Size',
    'i.images':'Images','i.compression':'Compression','i.spacing':'Pixel size','i.file':'File','i.files':'Files','i.spacingDet':'{v} (at the detector)',
    tagSum:'{shown} of {n} tags',tagCut:'Only the first {n} matches – make the filter more precise.',noMatch:'No tag matches.',
    'mod.CT':'CT','mod.MR':'MRI','mod.US':'Ultrasound','mod.XA':'Angiography (X-ray)','mod.CR':'X-ray','mod.DX':'X-ray','mod.MG':'Mammography',
    'mod.PT':'PET','mod.NM':'Nuclear medicine','mod.RF':'Fluoroscopy','mod.OT':'Other','mod.SC':'Secondary capture','mod.ES':'Endoscopy','mod.OP':'Fundus',
    'mcp.example':'sample opened','mcp.window':'window set','mcp.show':'image shown','mcp.play':'playback changed',
    sex_F:'f',sex_M:'m',sex_O:'o'}
});
const t=Tools.t, $=Tools.$;
const LS='dicom-viewer.settings.v1';
const settings=Object.assign({overlay:true,smooth:true,loop:true,keep:true},Tools.load(LS,{}));
const save=()=>Tools.save(LS,settings);
const EXAMPLES={echo:'demo/echo.dcm',angio:'demo/angio.dcm'};
// CT presets (centre/width in Hounsfield units)
const CT_PRESETS=[['soft',40,400],['lung',-600,1500],['bone',300,1500],['brain',40,80]];
const MAX_TOTAL=1024*1024*1024, KEEP_MAX=300*1024*1024, CACHE_MAX=400*1024*1024;

/* ---------- State ---------- */
let files=[];      // [{name, size, blob, parsed, info, error}]
let stack=[];      // images in display order: [{f: file entry, i: frame index}]
let cur=0;         // index into stack
let win=null;      // {c, w} – same for the whole stack
let invert=false, tool='window', example=null, token=0;
const view={zoom:1,x:0,y:0,rot:0,flip:false};
const cv=$('cv'), ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;
const img=document.createElement('canvas'), imgCtx=img.getContext('2d');
let shown=null;    // {entry, frame} drawn into img
let lastError=null;

/* ---------- Decoding in the browser (JPEG baseline) ---------- */
const decodeCanvas=document.createElement('canvas');
async function decodeImage(bytes,mime){
  const bmp=await createImageBitmap(new Blob([bytes],{type:mime}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  try{
    decodeCanvas.width=bmp.width;decodeCanvas.height=bmp.height;
    const c=decodeCanvas.getContext('2d',{willReadFrequently:true});
    c.drawImage(bmp,0,0);
    return {width:bmp.width,height:bmp.height,data:c.getImageData(0,0,bmp.width,bmp.height).data};
  }finally{bmp.close&&bmp.close();}
}

/* ---------- Frame cache (decoded frames, newest last) ---------- */
const cache=new Map(); let cacheBytes=0;
const keyOf=e=>e.f.id+':'+e.i;
async function frameOf(e){
  const k=keyOf(e);
  if(cache.has(k)){const v=cache.get(k);cache.delete(k);cache.set(k,v);return v;}
  const fr=await D.readFrame(e.f.parsed,e.f.info,e.i,{decodeImage});
  cache.set(k,fr);cacheBytes+=fr.data.byteLength;
  for(const [kk,v] of cache){if(cacheBytes<=CACHE_MAX||kk===k)break;cache.delete(kk);cacheBytes-=v.data.byteLength;}
  return fr;
}

/* ---------- Opening ---------- */
const readBuffer=f=>f.arrayBuffer?f.arrayBuffer():new Response(f).arrayBuffer();
let nextId=1;
async function openFiles(list,opts={}){
  list=[...list].filter(Boolean);
  if(!list.length)return;
  const my=++token;
  stopPlay();
  $('openErr').hidden=true;
  const total=list.reduce((n,f)=>n+(f.size||0),0);
  Tools.diag.log('open',{files:list.length,size:total,restored:!!opts.restored,example:opts.example||'-'});
  if(total>MAX_TOTAL)return fail('tooBig');
  const out=[];let skipped=0,firstErr=null;
  for(let k=0;k<list.length;k++){
    if(list.length>1)showLoading(t('step.read',{n:Tools.fmt(k+1,0),total:Tools.fmt(list.length,0)}),k/list.length);
    else showLoading(t('loading'),0);
    const f=list[k];
    try{
      const parsed=await D.parse(await readBuffer(f));
      if(my!==token)return;
      const info=D.imageInfo(parsed);
      out.push({id:nextId++,name:f.name||'',size:f.size||0,blob:f,parsed,info});
      Tools.diag.log('file read',{ts:parsed.tsUid,codec:info?info.codec:'-',modality:info?info.modality:(parsed.ds.string(D.T.Modality)||'-'),
        frames:info?info.frames:0,rows:info?info.rows:0,cols:info?info.cols:0,bits:info?info.bitsStored:0,photometric:info?info.photometric:'-'});
    }catch(e){
      skipped++;firstErr=firstErr||e;
      Tools.diag.log('file failed',{code:e.code||'corrupt',detail:String(e.detail||e.message||'').slice(0,80)});
    }
    if(k%4===3)await new Promise(r=>setTimeout(r));
  }
  if(my!==token)return;
  $('loading').hidden=true;
  if(!out.length){
    if(opts.restored){forget();return;}
    return fail(firstErr&&firstErr.code||'notDicom');
  }
  if(skipped)Tools.toast(t('skipped',{n:Tools.fmt(skipped,0)}));
  // images first (sorted as a series), files without pixel data after them (tags only)
  out.sort((a,b)=>(!a.info-!b.info)||D.compareFiles(a.parsed,b.parsed)||a.name.localeCompare(b.name,undefined,{numeric:true}));
  files=out;example=opts.example||null;
  stack=[];
  for(const f of files)if(f.info)for(let i=0;i<f.info.frames;i++)stack.push({f,i});
  cache.clear();cacheBytes=0;shown=null;
  cur=0;win=null;invert=false;resetView();measure.reset();
  showViewer();
  if(stack.length)await showImage(0,true);
  else{showBoardMsg(null);draw();renderOverlay();}
  renderTags();
  if(!opts.restored)keep();
  // a movie starts playing like on the device it was recorded with
  if(stack.length>1&&stack.every(e=>e.f===stack[0].f)&&stack[0].f.info.frameTime>0&&!opts.noPlay)startPlay();
  function fail(code){
    $('loading').hidden=true;
    Tools.diag.log('open failed',{code});
    if(opts.restored){forget();return;}
    if(!files.length)showStart();
    showError(code);
  }
}
function showLoading(text,v){
  $('loading').hidden=false;$('loadingText').textContent=text;$('loadingBar').value=v||0;
}
function showError(code){
  const key='err.'+(code||'corrupt');
  $('openErrText').textContent=t(t(key)===key?'err.corrupt':key);
  $('openErrText').dataset.code=code||'corrupt';
  $('openErr').hidden=false;
}
function showViewer(){
  $('start').hidden=true;$('board').hidden=false;$('bar').hidden=false;$('btnFit').hidden=false;
  $('mClose').disabled=false;
  $('framesBar').hidden=stack.length<2;
  $('frameRange').max=String(Math.max(1,stack.length));
  updateShareItem();setTool(tool);
  resize();
}
function showStart(){
  $('start').hidden=false;$('board').hidden=true;$('bar').hidden=true;$('btnFit').hidden=true;$('framesBar').hidden=true;$('moreTools').hidden=true;
  $('btnMore').setAttribute('aria-expanded','false');
  $('mClose').disabled=true;$('mShare').disabled=true;
}
function closeAll(){
  token++;stopPlay();
  files=[];stack=[];cache.clear();cacheBytes=0;shown=null;example=null;measure.reset();
  showStart();renderTags();forget();
}

/* ---------- Kept files: Cache Storage "file:dicom-viewer" (Tools.keep), or the sample's name in the settings ---------- */
async function keep(){
  await forget();
  if(!settings.keep)return;
  if(example){settings.lastExample=example;save();return;}
  if(!Tools.keep.supported())return;
  const size=files.reduce((n,f)=>n+f.size,0);
  if(size>KEEP_MAX){Tools.diag.log('keep: too big',{size});return;}
  let n=0;
  for(const f of files)if(await Tools.keep.put('file-'+n,f.blob))n++;
  await Tools.keep.putJson('kept',{n});
  Tools.diag.log('kept',{files:n,size});
}
async function forget(){
  if(settings.lastExample){delete settings.lastExample;save();}
  const k=await Tools.keep.json('kept',null);
  if(k)for(let i=0;i<k.n;i++)await Tools.keep.remove('file-'+i);
  await Tools.keep.remove('kept');
}
async function restore(){
  if(!settings.keep)return;
  if(settings.lastExample&&EXAMPLES[settings.lastExample]){openExample(settings.lastExample,{restored:true,noPlay:true});return;}
  const k=await Tools.keep.json('kept',null);
  if(!k||!k.n||token)return;
  const list=[];
  for(let i=0;i<k.n;i++){const f=await Tools.keep.get('file-'+i);if(f)list.push(f);}
  Tools.diag.log('restore kept files',{files:list.length});
  if(list.length&&!token)openFiles(list,{restored:true,noPlay:true});
}
async function openExample(name,opts={}){
  const btn=document.querySelector(`[data-example="${name}"]`);
  btn&&btn.setAttribute('aria-busy','true');
  try{
    const res=await fetch(EXAMPLES[name]);
    if(!res.ok)throw new Error('HTTP '+res.status);
    const blob=await res.blob();
    await openFiles([new File([blob],EXAMPLES[name].split('/').pop(),{type:'application/dicom'})],{...opts,example:name});
  }catch(e){
    Tools.diag.log('example failed',{name,message:String(e&&e.message||e).slice(0,100)});
    if(!opts.restored)showError('example');
  }finally{btn&&btn.removeAttribute('aria-busy');}
}

/* ---------- Showing an image ---------- */
let showToken=0;
async function showImage(k,first){
  if(!stack.length)return;
  k=Tools.clamp(k,0,stack.length-1);
  const my=++showToken;
  cur=k;
  updateFrameUi();
  const e=stack[k];
  let fr;
  try{fr=await frameOf(e);}
  catch(err){
    if(my!==showToken)return;
    lastError=err.code||'corrupt';
    Tools.diag.log('frame failed',{code:lastError,detail:String(err.detail||err.message||'').slice(0,80),frame:e.i});
    shown=null;
    showBoardMsg(err.code==='codec'?t('err.codec',{name:err.detail||e.f.info.tsName}):t('err.'+(err.code==='oldBrowser'?'oldBrowser':'corrupt')));
    draw();renderOverlay();
    return;
  }
  if(my!==showToken)return;
  lastError=null;showBoardMsg(null);
  // the window stays when scrolling through a series; the first gray image sets it
  if(first||(!win&&fr.kind==='gray'))win=fr.kind==='gray'?D.defaultWindow(e.f.info,fr):null;
  shown={e,fr};
  paint();
}
function showBoardMsg(text){
  if(!text&&!stack.length&&files.length)text=t('err.noImage');
  $('boardMsg').hidden=!text;$('boardMsgText').textContent=text||'';
}
// Window/invert → pixels of the image canvas, then draw
function paint(){
  if(!shown)return draw();
  const {e,fr}=shown, info=e.f.info;
  if(img.width!==info.cols||img.height!==info.rows){img.width=info.cols;img.height=info.rows;}
  const id=imgCtx.createImageData(info.cols,info.rows);
  D.render(info,fr,win||{c:127.5,w:256},invert,id.data);
  imgCtx.putImageData(id,0,0);
  draw();renderOverlay();
}
// Pixel aspect (rows/columns spacing) as a vertical stretch
const aspect=info=>info.spacing&&info.spacing.src!=='ultrasound'&&Math.abs(info.spacing.y/info.spacing.x-1)>0.01?info.spacing.y/info.spacing.x:1;
function baseScale(info){
  const a=aspect(info), w=info.cols, h=info.rows*a;
  const [bw,bh]=view.rot%2?[h,w]:[w,h];
  return Math.min(W/bw,H/bh);
}
// image pixel coordinates → CSS pixels of the canvas
function matrix(info){
  const s=baseScale(info)*view.zoom;
  return new DOMMatrix().translate(W/2+view.x,H/2+view.y).rotate(view.rot*90).scale(view.flip?-s:s,s*aspect(info)).translate(-info.cols/2,-info.rows/2);
}
function draw(){
  if(!W)return;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#000';ctx.fillRect(0,0,cv.width,cv.height);
  if(!shown)return;
  const info=shown.e.f.info, m=matrix(info);
  ctx.setTransform(new DOMMatrix([DPR,0,0,DPR,0,0]).multiply(m));
  ctx.imageSmoothingEnabled=settings.smooth;ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,0,0);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  measure.draw(m);
}
function resetView(){view.zoom=1;view.x=0;view.y=0;view.rot=0;view.flip=false;}
function resize(){
  const r=$('board').getBoundingClientRect();
  if(!r.width||!r.height)return;
  DPR=Math.min(window.devicePixelRatio||1,3);
  W=r.width;H=r.height;
  cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
  draw();renderOverlay();
}
new ResizeObserver(()=>{if(stack.length&&!$('board').hidden)resize();}).observe($('board'));

/* ---------- Corner details ---------- */
const fmtNum=v=>Tools.fmt(v,Math.abs(v)>=100||Number.isInteger(v)?0:Math.abs(v)>=10?1:2);
function dateText(s){const d=D.dateOf(s);return d?d.toLocaleDateString(Tools.locale(),{timeZone:'UTC'}):'';}
function renderOverlay(){
  $('board').classList.toggle('no-ov',!settings.overlay);
  const e=stack[cur];
  if(!e){for(const id of ['ovTL','ovTR','ovBL','ovBR'])$(id).textContent='';return;}
  const ds=e.f.parsed.ds, s=tag=>ds.string(tag)||'';
  const sex=s(D.T.PatientSex), sexKey='sex_'+sex.toUpperCase();
  $('ovTL').textContent=[D.personName(s(D.T.PatientName)),s(D.T.PatientID),[dateText(s(D.T.PatientBirthDate)),sex?(t(sexKey)===sexKey?sex:t(sexKey)):''].filter(Boolean).join(' ')].filter(Boolean).join('\n');
  $('ovTR').textContent=[s(D.T.InstitutionName),dateText(s(D.T.StudyDate)||s(D.T.SeriesDate)),s(D.T.StudyDescription),s(D.T.SeriesDescription)].filter(Boolean).join('\n');
  const sn=ds.number(D.T.SeriesNumber);
  $('ovBL').textContent=[stack.length>1?t('frame',{n:Tools.fmt(cur+1,0),total:Tools.fmt(stack.length,0)}):'',sn!=null?t('series',{n:sn}):'',e.f.info.modality].filter(Boolean).join('\n');
  const z=shown?Math.round(baseScale(e.f.info)*view.zoom*100):null;
  $('ovBR').textContent=[win&&shown&&shown.fr.kind==='gray'?t('winShort',{c:fmtNum(win.c),w:fmtNum(win.w)}):'',z?t('zoom',{z:Tools.fmt(z,0)}):''].filter(Boolean).join('\n');
}

/* ---------- Frames and playback ---------- */
function updateFrameUi(){
  const n=stack.length;
  $('frameRange').value=String(cur+1);
  $('frameOut').textContent=Tools.fmt(cur+1,0)+' / '+Tools.fmt(n,0);
  $('frameRange').setAttribute('aria-valuetext',t('frame',{n:Tools.fmt(cur+1,0),total:Tools.fmt(n,0)}));
}
$('frameRange').addEventListener('input',()=>{stopPlay();showImage(+$('frameRange').value-1);});
let playing=false, playTimer=0;
function frameDelay(){const ft=stack[cur]&&stack[cur].f.info.frameTime;return Tools.clamp(ft>0?ft:100,15,2000);}
function startPlay(){
  if(stack.length<2||playing)return;
  playing=true;updatePlayBtn();
  Tools.diag.log('play',{ms:Math.round(frameDelay()),images:stack.length});
  let last=performance.now();
  const step=async now=>{
    if(!playing)return;
    if(now-last>=frameDelay()){
      last=now;
      let k=cur+1;
      if(k>=stack.length){if(!settings.loop){stopPlay();return;}k=0;}
      await showImage(k);
    }
    playTimer=requestAnimationFrame(step);
  };
  playTimer=requestAnimationFrame(step);
}
function stopPlay(){if(!playing)return;playing=false;cancelAnimationFrame(playTimer);updatePlayBtn();}
function updatePlayBtn(){
  const b=$('btnPlay'),label=t(playing?'pause':'play');
  b.setAttribute('aria-label',label);b.title=label;
  b.querySelector('use').setAttribute('href','../assets/icons.svg#'+(playing?'player-pause':'player-play'));
}
$('btnPlay').addEventListener('click',()=>playing?stopPlay():startPlay());

/* ---------- Tools ---------- */
function setTool(name){
  tool=name;
  for(const b of document.querySelectorAll('button[data-tool="window"],button[data-tool="pan"],button[data-tool="measure"]'))b.setAttribute('aria-pressed',String(b.dataset.tool===tool));
  cv.dataset.mode=tool;
  $('board').classList.toggle('measuring',tool==='measure');
  if(tool!=='measure')measure.reset();
  const color=!!(shown&&shown.fr.kind==='rgb')||!!(stack[cur]&&stack[cur].f.info.color);
  document.querySelector('button[data-tool="window"]').hidden=color;
  document.querySelector('button[data-tool="presets"]').hidden=color;
  if(color&&tool==='window'){tool='pan';return setTool('pan');}
  showMeasure();draw();
  fit&&fit.update();
}
function toggleMore(open){
  const m=$('moreTools');m.hidden=open===undefined?!m.hidden:!open;
  $('btnMore').setAttribute('aria-expanded',String(!m.hidden));
}
async function runTool(name){
  switch(name){
    case 'window':case 'pan':case 'measure':setTool(name);Tools.diag.log('tool',{tool:name});break;
    case 'presets':openWindowDialog();break;
    case 'invert':invert=!invert;document.querySelector('button[data-tool="invert"]').setAttribute('aria-pressed',String(invert));paint();break;
    case 'rotate':view.rot=(view.rot+1)%4;view.x=view.y=0;draw();break;
    case 'flip':view.flip=!view.flip;document.querySelector('button[data-tool="flip"]').setAttribute('aria-pressed',String(view.flip));draw();break;
    case 'reset':
      resetView();invert=false;measure.reset();
      document.querySelector('button[data-tool="invert"]').setAttribute('aria-pressed','false');document.querySelector('button[data-tool="flip"]').setAttribute('aria-pressed','false');
      if(shown&&shown.fr.kind==='gray')win=D.defaultWindow(shown.e.f.info,shown.fr);
      paint();showMeasure();break;
    case 'save':await savePicture();break;
    case 'tags':Tools.menu.open('tagsPage');break;
  }
}
$('bar').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='btnMore'){toggleMore();return;}
  if(b.dataset.tool)runTool(b.dataset.tool);
});
$('moreTools').addEventListener('click',e=>{
  const b=e.target.closest('button[data-tool]');if(!b)return;
  if(!['invert','flip','rotate'].includes(b.dataset.tool)||b.parentNode!==$('moreTools'))toggleMore(false);
  runTool(b.dataset.tool);
});
let fit=null;
if(window.ToolbarFit)fit=window.ToolbarFit.init({bar:$('bar'),more:$('moreTools'),min:4});

/* ---------- Window dialog ---------- */
function presets(){
  const e=stack[cur], out=[];
  if(!e||!shown||shown.fr.kind!=='gray')return out;
  const info=e.f.info;
  info.windows.forEach((w,i)=>out.push({id:'file'+i,label:w.name||(info.windows.length>1?t('p.file2',{n:i+1}):t('p.file')),c:w.c,w:w.w}));
  const a=D.autoWindow(info,shown.fr);
  out.push({id:'auto',label:t('p.auto'),c:a.c,w:a.w});
  const lo=shown.fr.min*info.slope+info.intercept, hi=shown.fr.max*info.slope+info.intercept;
  out.push({id:'full',label:t('p.full'),c:(lo+hi)/2,w:Math.max(1,Math.abs(hi-lo)+1)});
  if(info.modality==='CT')for(const [id,c,w] of CT_PRESETS)out.push({id,label:t('p.'+id),c,w});
  return out;
}
function openWindowDialog(){
  const list=$('presetList');list.replaceChildren();
  for(const p of presets()){
    const b=document.createElement('button');b.type='button';b.dataset.preset=p.id;
    b.setAttribute('aria-pressed',String(!!win&&Math.abs(win.c-p.c)<1e-6&&Math.abs(win.w-p.w)<1e-6));
    b.textContent=p.label;
    list.append(b);
  }
  // without thousands separators: Tools.parseNum would read "1.500" as 1.5
  const field=v=>(+v.toFixed(2)).toLocaleString(Tools.locale(),{useGrouping:false,maximumFractionDigits:2});
  $('winC').value=win?field(win.c):'';$('winW').value=win?field(win.w):'';
  $('winErr').hidden=true;
  $('winDlg').showModal();
}
$('presetList').addEventListener('click',e=>{
  const b=e.target.closest('button[data-preset]');if(!b)return;
  const p=presets().find(x=>x.id===b.dataset.preset);if(!p)return;
  setWindow(p.c,p.w);$('winDlg').close();
  Tools.diag.log('window preset',{preset:p.id.replace(/\d+$/,'')});
});
$('winApply').addEventListener('click',()=>{
  const c=Tools.parseNum($('winC').value), w=Tools.parseNum($('winW').value);
  if(!Number.isFinite(c)||!Number.isFinite(w)||w<=0){$('winErr').textContent=t('winErr');$('winErr').hidden=false;return;}
  setWindow(c,w);$('winDlg').close();
});
function setWindow(c,w){win={c,w:Math.max(w,1e-6)};paint();}

/* ---------- Gestures ---------- */
const pointers=new Map();
let gesture=null,lastTap=0;
cv.addEventListener('pointerdown',e=>{
  if(!stack.length)return;
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.offsetX,y:e.offsetY,x0:e.offsetX,y0:e.offsetY});
  if(pointers.size===1){
    // mouse: right or middle button pans, Shift+drag adjusts the window in any tool
    const mode=e.button===1||e.button===2?'pan':e.shiftKey?'window':tool;
    gesture={type:mode,moved:false,c:win&&win.c,w:win&&win.w};
  }else gesture={type:'pinch',moved:true,d:dist2(),m:mid2()};
});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);
  if(!p||!gesture)return;
  const dx=e.offsetX-p.x,dy=e.offsetY-p.y;
  p.x=e.offsetX;p.y=e.offsetY;
  if(gesture.type==='pinch'){
    if(pointers.size<2)return;
    const d=dist2(),m=mid2();
    zoomAt(d/gesture.d,m.x,m.y);
    view.x+=m.x-gesture.m.x;view.y+=m.y-gesture.m.y;
    gesture.d=d;gesture.m=m;
    draw();renderOverlay();
    return;
  }
  if(!gesture.moved&&Math.hypot(p.x-p.x0,p.y-p.y0)<6)return;
  gesture.moved=true;
  if(gesture.type==='pan'){view.x+=dx;view.y+=dy;draw();}
  else if(gesture.type==='window'&&win&&shown&&shown.fr.kind==='gray'){
    // whole range of values over about two board widths
    const info=shown.e.f.info, range=Math.max(1,(shown.fr.max-shown.fr.min)*Math.abs(info.slope));
    const k=range/Math.max(300,W*1.5);
    // up = brighter (lower centre), right = more contrast (narrower window)
    win={c:win.c+dy*k,w:Math.max(1e-6,win.w-dx*k)};
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint();});
  }
});
let raf=0;
function endPointer(e){
  const p=pointers.get(e.pointerId);
  if(!p)return;
  pointers.delete(e.pointerId);
  if(gesture&&gesture.type!=='pinch'&&!gesture.moved&&e.type==='pointerup'){
    const now=performance.now();
    if(tool==='measure'&&gesture.type==='measure')measure.tap(p.x,p.y);
    else if(now-lastTap<320){resetView();draw();renderOverlay();lastTap=0;}
    else lastTap=now;
  }
  if(gesture&&gesture.type==='window'&&gesture.moved)Tools.diag.log('window dragged');
  gesture=pointers.size===1?{type:'pan',moved:true}:pointers.size?{type:'pinch',moved:true,d:dist2(),m:mid2()}:null;
  if(gesture&&gesture.type==='pan'&&pointers.size===1&&tool!=='pan')gesture={type:'none',moved:true};
}
cv.addEventListener('pointerup',endPointer);
cv.addEventListener('pointercancel',endPointer);
const dist2=()=>{const [a,b]=[...pointers.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
const mid2=()=>{const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};};
function zoomAt(f,sx,sy){
  const z=Tools.clamp(view.zoom*f,0.1,64);
  f=z/view.zoom;
  // keep the point under the fingers in place
  const cx=W/2+view.x, cy=H/2+view.y;
  view.x+=(sx-cx)*(1-f);view.y+=(sy-cy)*(1-f);
  view.zoom=z;
}
cv.addEventListener('wheel',e=>{
  if(!stack.length)return;
  e.preventDefault();
  if(e.ctrlKey||stack.length<2){
    zoomAt(Math.exp(-Tools.clamp(e.deltaMode===1?e.deltaY*30:e.deltaY,-300,300)/300),e.offsetX,e.offsetY);
    draw();renderOverlay();
    return;
  }
  wheelAcc+=e.deltaMode===1?e.deltaY*30:e.deltaY;
  if(Math.abs(wheelAcc)<40)return;
  const n=Math.trunc(wheelAcc/40);wheelAcc-=n*40;
  stopPlay();showImage(cur+n);
},{passive:false});
let wheelAcc=0;
cv.addEventListener('keydown',e=>{
  if(!stack.length)return;
  const k=e.key;
  if(k==='ArrowRight'||k==='ArrowDown'||k==='PageDown'){stopPlay();showImage(cur+1);}
  else if(k==='ArrowLeft'||k==='ArrowUp'||k==='PageUp'){stopPlay();showImage(cur-1);}
  else if(k==='Home'){stopPlay();showImage(0);}
  else if(k==='End'){stopPlay();showImage(stack.length-1);}
  else if(k===' '){playing?stopPlay():startPlay();}
  else if(k==='+'||k==='='){zoomAt(1.25,W/2+view.x,H/2+view.y);draw();renderOverlay();}
  else if(k==='-'||k==='_'){zoomAt(0.8,W/2+view.x,H/2+view.y);draw();renderOverlay();}
  else if(k==='0'){resetView();draw();renderOverlay();}
  else if(k==='i'||k==='I'){runTool('invert');}
  else if(k==='Escape'&&tool==='measure'){setTool('window');}
  else return;
  e.preventDefault();
});

/* ---------- Measuring (image pixel coordinates) ---------- */
const measure={
  a:null,b:null,va:null,
  reset(){this.a=this.b=null;this.va=null;},
  tap(x,y){
    if(!shown)return;
    const info=shown.e.f.info, p=matrix(info).inverse().transformPoint(new DOMPoint(x,y));
    if(p.x<0||p.y<0||p.x>info.cols||p.y>info.rows)return;
    const pt={x:p.x,y:p.y};
    if(!this.a||this.b){this.a=pt;this.b=null;}else this.b=pt;
    const px=Math.min(info.cols-1,Math.floor(pt.x)),py=Math.min(info.rows-1,Math.floor(pt.y));
    this.va=D.valueAt(info,shown.fr,px,py);
    Tools.diag.log('measure point',{n:this.b?2:1});
    showMeasure();draw();
  },
  draw(m){
    if(tool!=='measure'||!this.a)return;
    const c=ctx, A=m.transformPoint(new DOMPoint(this.a.x,this.a.y));
    const col=getComputedStyle(document.documentElement).getPropertyValue('--measure').trim()||'#facc15';
    c.strokeStyle=col;c.lineWidth=2;
    if(this.b){const B=m.transformPoint(new DOMPoint(this.b.x,this.b.y));c.beginPath();c.moveTo(A.x,A.y);c.lineTo(B.x,B.y);c.stroke();mark(c,B);}
    mark(c,A);
  }
};
function mark(c,p){c.beginPath();c.arc(p.x,p.y,5,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(p.x-9,p.y);c.lineTo(p.x+9,p.y);c.moveTo(p.x,p.y-9);c.lineTo(p.x,p.y+9);c.stroke();}
/** Distance between the two points: {mm} with known pixel size, else {px} */
function distance(){
  const info=shown.e.f.info, dx=measure.b.x-measure.a.x, dy=measure.b.y-measure.a.y, sp=info.spacing;
  if(sp)return {mm:Math.hypot(dx*sp.x,dy*sp.y),px:Math.hypot(dx,dy)};
  return {px:Math.hypot(dx,dy*aspect(info))};
}
function valueText(v){
  if(v==null)return '';
  const info=shown.e.f.info;
  const unit=info.rescaleType&&info.rescaleType!=='US'?' '+info.rescaleType:info.modality==='CT'?' HU':'';
  return fmtNum(v)+unit;
}
function showMeasure(){
  const el=$('measureInfo');
  if(tool!=='measure'||!stack.length){el.hidden=true;return;}
  el.hidden=false;el.replaceChildren();
  if(!measure.a){el.textContent=t('measureHint');return;}
  const parts=[];
  if(measure.b){
    const d=distance();
    parts.push(['distance',d.mm!=null?Tools.fmt(d.mm,d.mm<10?2:1)+' mm':Tools.fmt(d.px,1)+' px']);
  }
  if(measure.va!=null)parts.push(['value',valueText(measure.va)]);
  if(!measure.b)el.append(t('measureHint2'),parts.length?' · ':'');
  parts.forEach(([key,val],i)=>{
    const [pre,post]=t(key,{[key==='distance'?'d':'v']:'\u0000'}).split('\u0000');
    const b=document.createElement('b');b.textContent=val;
    el.append(i?' · ':'',pre,b,post||'');
  });
}

/* ---------- Tags and details ---------- */
let tagRows=[], tagFile=null;
const TAG_MAX=2000;
function renderTags(){
  const has=files.length>0;
  $('tagsEmpty').hidden=has;$('tagsBody').hidden=!has;
  if(!has){$('tagList').replaceChildren();$('infoList').replaceChildren();return;}
  const f=stack[cur]?stack[cur].f:files[0];
  if(tagFile!==f){tagFile=f;tagRows=D.listTags(f.parsed.ds);if(f.parsed.meta)tagRows=D.listTags(f.parsed.meta).concat(tagRows);}
  renderInfo(f);renderTagList();
}
function renderInfo(f){
  const dl=$('infoList');dl.replaceChildren();
  const ds=f.parsed.ds, s=tag=>ds.string(tag)||'', info=f.info;
  const row=(k,v)=>{if(!v)return;const dt=document.createElement('dt');dt.textContent=t(k);const dd=document.createElement('dd');dd.textContent=v;dl.append(dt,dd);};
  row('i.patient',[D.personName(s(D.T.PatientName)),s(D.T.PatientID)].filter(Boolean).join(' · '));
  row('i.birth',dateText(s(D.T.PatientBirthDate)));
  row('i.study',[dateText(s(D.T.StudyDate)),s(D.T.StudyDescription)].filter(Boolean).join(' · '));
  row('i.series',s(D.T.SeriesDescription));
  const mod=s(D.T.Modality).toUpperCase(), mk='mod.'+mod;
  row('i.modality',mod?(t(mk)===mk||t(mk)===mod?mod:t(mk)+' ('+mod+')'):'');
  if(info){
    row('i.size',Tools.fmt(info.cols,0)+' × '+Tools.fmt(info.rows,0)+' px · '+info.bitsStored+' bit · '+info.photometric.replace('PALETTECOLOR','PALETTE COLOR'));
    row('i.images',Tools.fmt(stack.length,0));
    if(info.spacing){const mm=x=>x.toLocaleString(Tools.locale(),{maximumFractionDigits:4});const v=mm(info.spacing.x)+' × '+mm(info.spacing.y)+' mm';row('i.spacing',info.spacing.src==='detector'?t('i.spacingDet',{v}):v);}
  }
  row('i.compression',f.parsed.ts.name);
  row(files.length>1?'i.files':'i.file',files.length>1?Tools.fmt(files.length,0):f.name);
}
function renderTagList(){
  const list=$('tagList');list.replaceChildren();
  const q=$('tagFilter').value.trim().toLowerCase();
  const hit=r=>!q||r.hex.toLowerCase().includes(q)||r.hex.replace(/[(),]/g,'').toLowerCase().includes(q)||r.name.toLowerCase().includes(q)||String(r.value).toLowerCase().includes(q);
  let n=0,total=0;
  const frag=document.createDocumentFragment();
  for(const r of tagRows){
    if(r.item)continue;
    total++;
    if(!hit(r))continue;
    if(++n>TAG_MAX)continue;
    const li=document.createElement('li');
    if(r.depth)li.style.paddingInlineStart=(r.depth*10)+'px';
    const k=document.createElement('span');k.className='tk';k.textContent=r.hex+' '+(r.name||'?')+(r.vr?' · '+r.vr:'');
    const v=document.createElement('span');v.className='tv';v.textContent=r.value===''?'–':r.value;
    li.append(k,v);frag.append(li);
  }
  list.append(frag);
  $('tagSum').textContent=!n?t('noMatch'):n>TAG_MAX?t('tagCut',{n:Tools.fmt(TAG_MAX,0)}):t('tagSum',{shown:Tools.fmt(n,0),n:Tools.fmt(total,0)});
}
$('tagFilter').addEventListener('input',renderTagList);
$('tagsPage').addEventListener('toggle',()=>{if($('tagsPage').open)renderTags();});

/* ---------- Picture ---------- */
async function viewImage(){
  const scale=Math.max(2,DPR), c=document.createElement('canvas');
  c.width=Math.round(W*scale);c.height=Math.round(H*scale);
  const cx=c.getContext('2d');
  cx.fillStyle='#000';cx.fillRect(0,0,c.width,c.height);
  if(shown){
    cx.setTransform(new DOMMatrix([scale,0,0,scale,0,0]).multiply(matrix(shown.e.f.info)));
    cx.imageSmoothingEnabled=settings.smooth;cx.imageSmoothingQuality='high';
    cx.drawImage(img,0,0);
  }
  const blob=await Tools.canvasBlob(c,'image/png');
  const base=((stack[cur]&&stack[cur].f.name)||'dicom').replace(/\.[^.]+$/,'')||'dicom';
  return new File([blob],base+(stack.length>1?'-'+(cur+1):'')+'.png',{type:'image/png'});
}
async function savePicture(){
  if(!shown)return;
  try{const f=await viewImage();Tools.download(f);Tools.toast(t('saved'));Tools.diag.log('picture saved',{size:f.size});}
  catch(e){Tools.diag.log('picture failed',{message:String(e&&e.message||e).slice(0,120)});}
}
function updateShareItem(){
  let ok=false;
  try{ok=!!(navigator.canShare&&navigator.canShare({files:[new File([''],'a.png',{type:'image/png'})]}));}catch(_){ok=false;}
  $('mShare').hidden=!ok;$('mShare').disabled=!stack.length;
}
$('mShare').addEventListener('click',async()=>{
  Tools.menu.close();
  if(!shown)return;
  try{const f=await viewImage();await navigator.share({files:[f],title:f.name});Tools.diag.log('picture shared');}
  catch(e){if(e.name!=='AbortError')Tools.diag.log('share failed',{name:e.name});}
});

/* ---------- Controls ---------- */
$('btnFit').addEventListener('click',()=>{resetView();draw();renderOverlay();});
const fileIn=$('fileIn');
fileIn.addEventListener('change',()=>{const f=[...fileIn.files];fileIn.value='';openFiles(f);});
const pick=()=>{Tools.menu.close();fileIn.click();};
$('btnOpen').addEventListener('click',pick);
$('mOpen').addEventListener('click',pick);
$('mClose').addEventListener('click',()=>{Tools.menu.close();closeAll();Tools.toast(t('closed'));Tools.diag.log('closed');});
$('examples').addEventListener('click',e=>{const b=e.target.closest('[data-example]');if(b)openExample(b.dataset.example);});
const dz=$('dropzone');
dz.addEventListener('dragover',e=>{e.preventDefault();dz.classList.add('over');});
dz.addEventListener('dragleave',()=>dz.classList.remove('over'));
dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('over');openFiles(e.dataTransfer.files);});
document.addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault();});
document.addEventListener('drop',e=>{if(e.target.closest&&e.target.closest('#dropzone'))return;const f=e.dataTransfer&&e.dataTransfer.files;if(f&&f.length){e.preventDefault();openFiles(f);}});

$('optOverlay').checked=settings.overlay;
$('optOverlay').addEventListener('change',e=>{settings.overlay=e.target.checked;save();renderOverlay();});
$('optSmooth').checked=settings.smooth;
$('optSmooth').addEventListener('change',e=>{settings.smooth=e.target.checked;save();draw();});
$('optLoop').checked=settings.loop;
$('optLoop').addEventListener('change',e=>{settings.loop=e.target.checked;save();});
$('optKeep').checked=settings.keep;
$('optKeep').addEventListener('change',e=>{settings.keep=e.target.checked;save();if(files.length)keep();else if(!settings.keep)forget();});

document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay();});
Tools.onLang(()=>{
  if(!$('openErr').hidden)showError($('openErrText').dataset.code);
  updatePlayBtn();updateFrameUi();renderOverlay();showMeasure();renderTags();
  if(lastError&&stack[cur])showImage(cur);
});

// Files shared to the installed app or opened with it; otherwise the kept files from last time
Tools.takeSharedFiles().then(list=>{
  if(list&&list.length){Tools.diag.log('shared files',{n:list.length});openFiles(list);return;}
  restore();
});
Tools.diag.info(async()=>({open:files.length,images:stack.length,current:cur,codec:stack[cur]?stack[cur].f.info.codec:null,
  modality:stack[cur]?stack[cur].f.info.modality:null,kind:shown?shown.fr.kind:null,tool,playing,invert,zoom:view.zoom,rot:view.rot,
  error:lastError,cacheMB:Math.round(cacheBytes/1048576),example,settings,kept:(await Tools.keep.names()).length}));

/* ---------- WebMCP: tools for AI agents (see AGENTS.md "WebMCP") ----------
   Only the images the user opened or a sample; no patient name, ID or birth date; no opening, saving or sharing of files. */
const noImage=()=>{throw new Error('No image is open. Ask the user to open a DICOM file, or open a sample with open_example.');};
Tools.mcp.register({
  name:'open_example',title:'Open sample image',label:'mcp.example',
  description:'Opens one of the two anonymised sample DICOM files that come with the app: "echo" (heart ultrasound, 11 colour images) or "angio" (cardiac catheter X-ray movie, 137 images). Replaces what is open.',
  inputSchema:{type:'object',properties:{example:{type:'string',enum:['echo','angio'],description:'Which sample to open.'}},required:['example'],additionalProperties:false},
  execute:async({example:name})=>{
    await openExample(name,{noPlay:true});
    if(!stack.length)throw new Error('The sample could not be opened.');
    return {opened:name,images:stack.length};
  }
});
Tools.mcp.register({
  name:'get_image_info',title:'Image info',readOnly:true,untrusted:true,
  description:'Describes the DICOM image open in the viewer: modality, study and series description, image size, number of images, the image shown, compression, pixel size in mm, and the current window (centre/width, in modality units such as Hounsfield units for CT). Patient name, ID and birth date are not returned.',
  execute:()=>{
    if(!files.length)return {open:false};
    const e=stack[cur], f=e?e.f:files[0], ds=f.parsed.ds, info=f.info;
    return {open:true,files:files.length,images:stack.length,current:stack.length?cur+1:0,
      modality:ds.string(D.T.Modality)||null,studyDescription:ds.string(D.T.StudyDescription)||null,seriesDescription:ds.string(D.T.SeriesDescription)||null,
      bodyPart:ds.string(D.T.BodyPartExamined)||null,
      columns:info?info.cols:null,rows:info?info.rows:null,bitsStored:info?info.bitsStored:null,photometric:info?info.photometric:null,
      compression:f.parsed.ts.name,pixelSpacingMm:info&&info.spacing?{x:info.spacing.x,y:info.spacing.y,source:info.spacing.src}:null,
      frameTimeMs:info&&info.frameTime||null,window:win&&shown&&shown.fr.kind==='gray'?{center:+win.c.toFixed(3),width:+win.w.toFixed(3)}:null,
      displayError:lastError,playing,inverted:invert};
  }
});
Tools.mcp.register({
  name:'set_window',title:'Set window',label:'mcp.window',
  description:'Sets the VOI window (brightness/contrast) of the greyscale image: either centre and width in modality units (e.g. Hounsfield units for CT), or a preset: file (window stored in the file), auto, full (whole range), and for CT soft_tissue, lung, bone, brain.',
  inputSchema:{type:'object',properties:{
    center:{type:'number',minimum:-100000,maximum:100000,description:'Window centre.'},
    width:{type:'number',minimum:0.001,maximum:200000,description:'Window width (at least 0.001).'},
    preset:{type:'string',enum:['file','auto','full','soft_tissue','lung','bone','brain'],description:'Preset instead of centre/width.'}
  },additionalProperties:false},
  execute:({center,width,preset})=>{
    if(!shown)noImage();
    if(shown.fr.kind!=='gray')throw new Error('Colour images have no window.');
    if(preset){
      const id={soft_tissue:'soft'}[preset]||preset;
      const p=presets().find(x=>x.id===(id==='file'?'file0':id));
      if(!p)throw new Error(preset==='file'?'The file has no stored window.':'The preset '+preset+' is only available for CT images.');
      setWindow(p.c,p.w);
    }else{
      if(center==null||width==null)throw new Error('Give center and width, or a preset.');
      setWindow(center,width);
    }
    return {center:+win.c.toFixed(3),width:+win.w.toFixed(3)};
  }
});
Tools.mcp.register({
  name:'show_image',title:'Show image',label:'mcp.show',
  description:'Shows one image of the open series or movie (1-based number, as on the slider). Stops playback.',
  inputSchema:{type:'object',properties:{number:{type:'integer',minimum:1,maximum:100000,description:'Image number, 1 = first.'}},required:['number'],additionalProperties:false},
  execute:async({number})=>{
    if(!stack.length)noImage();
    if(number>stack.length)throw new Error('There are only '+stack.length+' images.');
    stopPlay();await showImage(number-1);
    return {current:cur+1,images:stack.length};
  }
});
Tools.mcp.register({
  name:'set_playing',title:'Play or pause',label:'mcp.play',
  description:'Plays the open series or movie image by image at the speed stored in the file, or pauses it.',
  inputSchema:{type:'object',properties:{playing:{type:'boolean',description:'true = play, false = pause.'}},required:['playing'],additionalProperties:false},
  execute:({playing:on})=>{
    if(!stack.length)noImage();
    if(stack.length<2)throw new Error('There is only one image.');
    on?startPlay():stopPlay();
    return {playing};
  }
});
