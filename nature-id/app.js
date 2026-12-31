'use strict';
const species = [
 ['Löwenzahn','common dandelion','Taraxacum officinale',1],
 ['Gänseblümchen','common daisy','Bellis perennis',1],
 ['Große Brennnessel','stinging nettle','Urtica dioica',3],
 ['Bärlauch','wild garlic','Allium ursinum',4],
 ['Maiglöckchen','lily of the valley','Convallaria majalis',2],
 ['Herbstzeitlose','autumn crocus','Colchicum autumnale',2],
 ['Roter Fingerhut','purple foxglove','Digitalis purpurea',2],
 ['Sonnenblume','sunflower','Helianthus annuus',5],
 ['Wald-Erdbeere','wild strawberry','Fragaria vesca',6],
 ['Heidelbeere','bilberry','Vaccinium myrtillus',6],
 ['Tollkirsche','deadly nightshade','Atropa belladonna',2],
 ['Stieleiche','English oak','Quercus robur',0],
 ['Bergahorn','sycamore maple','Acer pseudoplatanus',0],
 ['Hängebirke','silver birch','Betula pendula',0],
 ['Rotbuche','European beech','Fagus sylvatica',0],
 ['Gewöhnliche Rosskastanie','horse chestnut','Aesculus hippocastanum',2],
 ['Europäische Eibe','European yew','Taxus baccata',2],
 ['Gemeine Fichte','Norway spruce','Picea abies',0],
 ['Fliegenpilz','fly agaric mushroom','Amanita muscaria',2],
 ['Grüner Knollenblätterpilz','death cap mushroom','Amanita phalloides',2],
 ['Steinpilz','porcini mushroom','Boletus edulis',7],
 ['Echter Pfifferling','chanterelle mushroom','Cantharellus cibarius',7],
 ['Siebenpunkt-Marienkäfer','seven spot ladybug','Coccinella septempunctata',0],
 ['Westliche Honigbiene','honey bee','Apis mellifera',0],
 ['Dunkle Erdhummel','buff tailed bumblebee','Bombus terrestris',0],
 ['Tagpfauenauge','European peacock butterfly','Aglais io',0],
 ['Admiral','red admiral butterfly','Vanessa atalanta',0],
 ['Hirschkäfer','stag beetle','Lucanus cervus',0],
 ['Ingwer','ginger','Zingiber officinale',8]
];
const notes=[
 null,
 ['Blätter und Blüten gelten als essbar.','Leaves and flowers are considered edible.'],
 ['Giftig, teils lebensgefährlich.','Poisonous, potentially fatal.'],
 ['Junge Blätter sind gegart essbar.','Young leaves are edible when cooked.'],
 ['Blätter gelten als essbar. Tödliche Verwechslungen mit Maiglöckchen oder Herbstzeitlose möglich.','Leaves are considered edible. Potentially fatal confusion with lily of the valley or autumn crocus.'],
 ['Kerne gelten als essbar.','Seeds are considered edible.'],
 ['Reife Früchte gelten als essbar.','Ripe fruit is considered edible.'],
 ['Gegart als Speisepilz bekannt. Fund zur Pilzberatung bringen.','Known as an edible mushroom when cooked. Take your specimen to a mushroom expert.'],
 ['Das Rhizom des Kultur-Ingwers wird als Gewürz verwendet.','The rhizome of cultivated ginger is used as a spice.']
];
const $=Tools.$;
const en=()=>document.documentElement.lang==='en';
const tr=(de,english)=>en()?english:de;
Tools.i18n({de:{},en:{sourceLabel:'Online source',onlineSearch:'Search online',allSpecies:'All species',categoryLabel:'Category',anySpecies:'Not sure yet',plantCategory:'Plants & trees',animalsCategory:'Animals',wildCategory:'Camera trap',advanced:'More options',voiceTab:'Sounds',soundModel:'Model',perchOption:'Perch 2.0 · 414 MB',perchInfo:'Also covers other animals. Requires a lot of memory. Switch back to BirdNET if necessary.',birdTitle:'Identify animal calls',birdInfo:'Record up to 15 seconds or choose an audio file. The app checks the first 15 seconds on your device.',birdMic:'Record',birdOpen:'Audio file',birdStop:'Stop',birdRun:'Identify calls',birdClear:'Remove audio',birdLicense:'Non-commercial use only. About 53 MB from Hugging Face once, then offline.',birdHelp:'Sounds uses the microphone only when tapped. Audio stays local. After confirmation the app downloads BirdNET 2.4 or Perch 2.0 from Hugging Face. Suggestions may be wrong. Times mark the start of a three-second (BirdNET) or five-second (Perch) clip. Opening the GBIF distribution sends the scientific name to GBIF. Country links open external maps.',nearMode:'Show',latest:'Recent observations',rare:'Rarely reported',common:'Frequently reported',nearTab:'Nearby',nearTitle:'Nature near me',nearIntro:'Public research-grade observations from iNaturalist. Some locations are intentionally imprecise.',radius:'Radius',group:'Group',allGroups:'All',plants:'Plants',fungi:'Fungi',insects:'Insects',butterflies:'Butterflies and moths',birds:'Birds',mammals:'Mammals',reptiles:'Reptiles',amphibians:'Amphibians',period:'Period',thisMonth:'This month',quarter:'Last 90 days',season:'This calendar month across years',anytime:'All years',threatened:'Only species listed as threatened',locationInfo:'Searching sends your location rounded to three decimal places and filters to iNaturalist. Nature Lens does not store your location.',locate:'Use location and search',showMap:'Show observations on map',layer:'Map type',fit:'Show all observations',pointsOnly:'Observations only',sat:'Satellite · Esri',mapHint:'Observations only · Select a background in Map type. Numbers correspond to list entries.',mapName:'Map of observations',zoomIn:'Zoom in',zoomOut:'Zoom out',inatSend:'Identify with inatVisionAPI',photoModel:'Local photo model',bioOption:'BioCLIP 2 Europe · 309 MB',runPhoto:'Identify photo locally',smallInfo:'507 classes. Even unknown species get suggestions.',wildInfo:'For camera traps. Classifies the whole image without location filters. May suggest animal groups.',bioInfo:'Compares only 512 frequently observed European species. Even unknown species get suggestions. Requires substantial memory.',speciesCompare:'Compare with species model',modelTitle:'Local species model (ONNX)',modelInfo:'Optional. Use a trusted public Hugging Face repository with model.onnx and labels.json. Changing or clearing this setting deletes the previous download.',modelRepo:'Hugging Face repository',modelSave:'Save model',inatTitle:'Your own inatVisionAPI server',inatInfo:'For self-hosted servers. Only tapping Identify with inatVisionAPI and confirming sends a resized photo without EXIF to this address. HTTPS and CORS are required.',inatLabel:'Server address (clear to disable)',inatSave:'Save address',catalogTab:'Catalog',photoTab:'Photo search',autoWiki:'Load Wikipedia data automatically',autoInfo:'After a short pause, searches of three or more characters are sent to Wikipedia. For open species cards, Wikipedia receives a species name or article ID to load a summary, source and preview image when available. Wikimedia sees your IP address when loading images. Your photo is never sent to Wikipedia.',beech:'Beech',ginger:'Ginger',wiki:'Search Wikipedia',settings:'Settings',keyLabel:'Your Pl@ntNet API key',storage:'Optional for this device. The key is stored in plain text in browser storage and exported backups. On shared devices enter it only when sending a photo.',once:'API key for this request',saveKey:'Save key',deleteKey:'Delete key',title:'Nature Lens',sub:'Compare species by photo',question:'What did you find?',tip:'Choose a photo that clearly shows the plant, fungus or animal.',take:'Camera',open:'Gallery',local:'Optional comparison with CLIP · 150 MB',compare:'Compare with CLIP',plant:'Identify a plant online with Pl@ntNet',privacy:'Plants only. Sending shares the resized photo without EXIF and your own API key with my-api.plantnet.org. Enter it once or save it in Settings.',getKey:'Request an API key',send:'Identify with Pl@ntNet',uploadHint:'Tapping Pl@ntNet sends your resized photo without EXIF data. Plants only.',manual:'Look up a species',name:'English or scientific name',possible:'Similar species',limit:'The actual species may be missing. Never decide what to eat based on a photo.'}});
const commons='https://commons.wikimedia.org';
const profiles={
  'Fagus sylvatica':{
    photos:[
      [131610336,'T. Kebert','Ganzer Baum','Whole tree','CC BY-SA 4.0'],
      [168928970,'Abraham','Blatt','Leaf','CC0'],
      [114574459,'Krzysztof Golik','Rinde','Bark','CC BY-SA 4.0'],
      [26847986,'AnRo0002','Frucht im Fruchtbecher','Fruit in its husk','CC0'],
      [146818241,'Jiròni B.','Knospe','Bud','CC0'],
      [15128836,'Der Michels','Blüten','Flowers','CC0'],
      [2802555,'Dick Mudde · Public domain','Sommerwald','Summer forest'],
      [169202262,'Iaia quark','Herbstlaub','Autumn foliage','CC0']
    ],
    facts:[
      ['Die Rotbuche gehört zur Gattung der Buchen. Sie prägt viele Laubwälder Mitteleuropas und kann über 30 Meter hoch werden.','European beech belongs to the beech genus. It dominates many Central European deciduous forests and can grow over 30 metres tall.'],
      ['Typisch sind glatte graue Rinde, lange spitze Knospen und ovale Blätter mit leicht welligem Rand. Die dreikantigen Früchte heißen Bucheckern.','Look for smooth grey bark, long pointed buds and oval leaves with slightly wavy edges. The triangular fruits are called beechnuts.'],
      ['Die Hainbuche hat dagegen deutlich doppelt gesägte Blattränder und gehört zu den Birkengewächsen.','Hornbeam has distinctly double-serrated leaf margins and belongs to the birch family.']
    ]
  },
  'Zingiber officinale':{
    photos:[
      [204111595,'Steffen Bauer SaatPilot','Ganze Pflanze','Whole plant','CC BY 4.0'],
      [4956398,'Bff','Junges Blatt','Young leaf','CC BY-SA 3.0'],
      [74860811,'SKsiddhartthan','Blüte','Flower','CC BY-SA 4.0'],
      [154649012,'Burdigo','Rhizom','Rhizome','CC0']
    ],
    facts:[
      ['Ingwer ist eine mehrjährige krautige Pflanze aus der Familie der Ingwergewächse. Er wächst in warmen, feuchten Regionen und wird in vielen tropischen Ländern angebaut.','Ginger is a perennial herb in the ginger family. It grows in warm, humid regions and is cultivated in many tropical countries.'],
      ['Die langen, schmalen Blätter sitzen an einem Scheinstängel aus dicht anliegenden Blattscheiden.','Long narrow leaves grow on a false stem made of tightly overlapping leaf sheaths.'],
      ['Die sogenannte Ingwerwurzel ist botanisch ein Rhizom, also ein unterirdischer Spross. Aus seinen Knospen wachsen neue Triebe.','The part called ginger root is actually a rhizome, an underground stem. Its buds form new shoots.']
    ]
  }
};
function profile(article,gallery,sources,name){
  const data=profiles[name];
  if(!data)return;
  for(const [id,author,de,english,license] of data.photos){
    galleryItem(gallery,id+'.jpg',tr(de,english),id,author,license,sources);
  }

  for(const fact of data.facts){
    const p=document.createElement('p');
    p.textContent=tr(...fact);
    article.append(p);
  }
}
function link(url,label){
  const a=document.createElement('a');
  a.href=url;
  a.rel='noreferrer';
  a.target='_blank';
  a.textContent=label;
  return a;
}
  async function get(url){
    const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error();
    return response;
  }
function showPhoto(src,label){
  const dialog=document.createElement('dialog');
  dialog.className='dialog detail-photo';
  const img=new Image();
  img.src=src;
  img.alt=label;
  const close=document.createElement('button');
  close.className='btn block';
  close.textContent=tr('Schließen','Close');
  close.onclick=()=>dialog.close();
  dialog.append(label,img,close);
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
}
function galleryItem(gallery,src,label,id,credit,license,sources){
  const item=document.createElement('div');
  const button=document.createElement('button');
  button.className='part-photo';
  const img=new Image();
  img.src=src;
  img.alt='';
  button.append(img,label);
  button.onclick=()=>showPhoto(src,label);
  item.append(button);
  const attribution=document.createElement('p');
  attribution.append(label+' · ',link(commons+'/?curid='+Number(id),credit));
  if(license){
    const path={'CC0':'publicdomain/zero/1.0','CC BY-SA 4.0':'licenses/by-sa/4.0','CC BY-SA 3.0':'licenses/by-sa/3.0','CC BY 4.0':'licenses/by/4.0'}[license];
    attribution.append(' · ',link('https://creativecommons.org/'+path+'/',license));
  }
  sources.append(attribution);
  gallery.append(item);
}
const partNames=[
  [/^(standalone|habit|habitus|whole plants?|plants?)$/i,'Ganze Pflanze','Whole plant'],
  [/^(leaves|leaf|foliage)$/i,'Blatt','Leaf'],
  [/^bark$/i,'Rinde','Bark'],
  [/^(flowers?|inflorescences?)$/i,'Blüte','Flower'],
  [/^fruits?$/i,'Frucht','Fruit'],
  [/^buds?$/i,'Knospe','Bud'],
  [/^seeds?$/i,'Samen','Seeds'],
  [/^roots?$/i,'Wurzel','Root'],
  [/^rhizomes?$/i,'Rhizom','Rhizome'],
  [/^seedlings?$/i,'Keimling','Seedling'],
  [/^stems?$/i,'Stängel','Stem']
];
function partSearch(article,name){
  if(profiles[name])return;
  const button=document.createElement('button');
  button.className='btn';
  button.textContent=tr('Pflanzenteile auf Commons suchen','Find plant parts on Commons');
  const box=document.createElement('div');
  box.setAttribute('role','status');
  article.append(button,box);
  button.onclick=async()=>{
    button.disabled=true;
    box.textContent=tr('Suche Detailbilder …','Looking for details …');
    const params=new URLSearchParams({action:'query',format:'json',origin:'*',list:'categorymembers',cmtitle:'Category:'+name,cmtype:'subcat',cmlimit:200});
    try{
      const data=await (await get(commons+'/w/api.php?'+params)).json();
      const names=data.query.categorymembers.map(item=>item.title.slice(9));
      const controls=document.createElement('div');
      controls.className='row';
      const results=document.createElement('div');
      for(const [pattern,de,english] of partNames){
        const category=names.find(title=>title.startsWith(name+' (')&&title.endsWith(')')&&pattern.test(title.slice(name.length+2,-1)));
        if(!category)continue;
        const part=document.createElement('button');
        part.className='btn';
        part.textContent=tr(de,english);
        part.onclick=()=>{
          for(const b of controls.children)b.setAttribute('aria-pressed',String(b===part));
          const photos=document.createElement('div');
          photos.className='photos';
          results.replaceChildren(photos);
          pictures(category,photos,part,true);
        };
        controls.append(part);
      }
      if(!controls.childElementCount){
        box.textContent=tr('Keine nach Pflanzenteil sortierten Bilder gefunden.','No images grouped by plant part found.');
      }else{
        box.replaceChildren(controls,results);
        controls.firstChild.click();
      }
      button.hidden=true;
    }catch{
      box.textContent=tr('Commons nicht erreichbar.','Commons unavailable.');
      button.disabled=false;
    }
  };
}
// Keep blob URLs valid for the browser's image menu, including when a tab moves a photo.
new MutationObserver(records=>{
  for(const record of records)for(const node of record.removedNodes){
    if(node.nodeType!==1||node.isConnected)continue;
    for(const img of node.matches('img')?[node]:node.querySelectorAll('img[src^="blob:"]')){
      if(!img.isConnected&&img.src.startsWith('blob:'))URL.revokeObjectURL(img.src);
    }
  }
}).observe(document.querySelector('main'),{childList:true,subtree:true});

async function pictures(name,box,button,part=false){
  button.disabled=true;
  box.textContent=tr('Bilder werden geladen …','Loading images …');
  const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'categorymembers',gcmtitle:'Category:'+name,gcmtype:'file',gcmlimit:10,prop:'imageinfo',iiprop:'url',iiurlwidth:500});
  try{
    const data=await (await get(commons+'/w/api.php?'+params)).json();
    box.replaceChildren();
    for(const page of Object.values(data.query?.pages||{})){
      const info=page.imageinfo?.[0];
      if(box.childElementCount>=3)break;
      if(!/\.(jpe?g|png|webp)$/i.test(page.title)||!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(info?.thumburl))continue;
      const blob=await (await get(info.thumburl)).blob();
      if(!box.isConnected)return;
      const img=new Image();
      img.alt=page.title;
      img.src=URL.createObjectURL(blob);
      const a=link(commons+'/?curid='+Number(page.pageid),tr('Quelle & Lizenz','Source & license'));
      const item=document.createElement('div');
      item.append(img,a);
      box.append(item);
    }
    if(!box.childElementCount)throw Error();
    if(part)button.disabled=false;
    else button.hidden=true;
  }catch{
    if(!box.childElementCount)box.textContent=tr('Bilder nicht verfügbar. ','Images unavailable. ');
    box.append(link(commons+'/wiki/Special:MediaSearch?type=image&search='+encodeURIComponent(name),tr('Auf Commons suchen','Search Commons')));
    button.disabled=false;
  }
}
const autoStorage='nature-id.autoWiki.v1';
const autoWiki=$('autoWiki');
autoWiki.checked=Tools.load(autoStorage,false)===true;
let wikiTimer;
autoWiki.onchange=()=>{
  if(!Tools.save(autoStorage,autoWiki.checked))Tools.notSaved();
  render();
};
function wikiHost(){
  return tr('https://de.wikipedia.org','https://en.wikipedia.org');
}
async function wikiImage(page,host,options,article){
  if(!page.pageimage||!/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(page.thumbnail?.source))return null;
  const photo=await fetch(page.thumbnail.source,options);
  if(!photo.ok)return null;
  const blob=await photo.blob();
  if(!article.isConnected)return null;
  const img=new Image();
  img.className='wiki-image';
  img.alt=page.title;
  img.src=URL.createObjectURL(blob);
  const source=link(host+'/wiki/File:'+encodeURIComponent(page.pageimage),tr('Bildquelle & Lizenz','Image source & license'));
  const box=document.createElement('div');
  box.className='wiki-photo';
  box.append(img);
  box.append(source);
  return box;
}
const collectionKey='nature-id.catalog.v1';
const initial=Tools.load(collectionKey,[]);
const collection=new Map();
const catalogControls=new WeakMap();
function identity(row){
  return Tools.search.norm(row[2]||row[0]).trim();
}
function catalogRow(name,title=name,english=title){
  return species.find(row=>row[2]===name)||[window.europeSpecies[name]?.[1]||title,english,name,0];
}
function wikiRecord(page,host){
  return {pageid:Number(page.pageid),title:page.title,extract:page.extract||'',lang:host===wikiHostFor('en')?'en':'de'};
}
function wikiHostFor(lang){
  return lang==='en'?'https://en.wikipedia.org':'https://de.wikipedia.org';
}
if(Array.isArray(initial)){
  for(const item of initial){
    if(!Array.isArray(item?.names)||item.names.length!==3||!item.names.every(n=>typeof n==='string'))continue;
    const row=catalogRow(item.names[2],item.names[0],item.names[1]);
    const wiki=item.wiki;
    const valid=Number.isSafeInteger(wiki?.pageid)&&typeof wiki.title==='string'&&typeof wiki.extract==='string';
    if(valid&&wiki.lang==='de'&&row[0]===row[2])row[0]=wiki.title;
    collection.set(identity(row),{row,wiki:valid?wiki:null,photo:!!item.photo});
  }
}
function persist(){
  const data=Array.from(collection.values(),item=>({names:item.row.slice(0,3),wiki:item.wiki,photo:item.photo}));
  if(Tools.save(collectionKey,data))return true;
  Tools.notSaved();
  return false;
}
function savedRows(){
  const rows=new Map(species.map(row=>[identity(row),row]));
  for(const [key,item] of collection)rows.set(key,item.row);
  return [...rows.values()];
}
function updateButtons(){
  for(const b of document.querySelectorAll('.catalog-action'))updateButton(b);
}
function updateButton(b){
  const stored=collection.has(catalogControls.get(b));
  b.innerHTML=stored?Tools.icon('bookmark'):Tools.icon('bookmark-plus');
  b.title=stored?tr('Aus meinem Katalog entfernen','Remove from my catalog'):tr('Zum Katalog hinzufügen','Add to catalog');
  b.setAttribute('aria-label',b.title);
  b.setAttribute('aria-pressed',String(stored));
}
function personalList(){
  $('personalTitle').textContent=tr('Gespeichert','Saved')+' ('+Tools.fmt(collection.size,0)+')';
  const entries=[...collection.values()].reverse().map(item=>catalogEntry(item.row));
  $('savedEntries').replaceChildren(...entries);
  if(!entries.length)$('savedEntries').textContent=tr('Füge Treffer aus der Namens- oder Fotosuche hinzu.','Add results from a name or photo search.');
  updateButtons();
}
function refreshCollection(){
  personalList();
  showLocal();
  updateButtons();
}
function catalogButton(row,photo,record){
  const key=identity(row);
  const b=document.createElement('button');
  b.className='btn catalog-action';
  catalogControls.set(b,key);
  updateButton(b);
  b.onclick=()=>{
    const old=collection.get(key);
    if(old)collection.delete(key);
    else collection.set(key,{row,photo,wiki:record.wiki});
    if(!persist()){
      if(old)collection.set(key,old);
      else collection.delete(key);
      return;
    }
    refreshCollection();
    if(old)Tools.undo(tr('Eintrag entfernt','Entry removed'),()=>{
      if(collection.has(key))return;
      collection.set(key,old);
      if(!persist())collection.delete(key);
      refreshCollection();
    });
    else Tools.toast(tr('Im Katalog gespeichert','Saved to catalog'));
  };
  return b;
}
function placeWikiPhoto(article,image){
  article.querySelector('.references').append(image.querySelector('a'));
  const target=article.dataset.view==='images'||article.querySelector('.gallery').childElementCount?'.panel-images':'.panel-info';
  article.querySelector(target).prepend(image);
}
function wikiText(record,sources){
  const box=document.createElement('div');
  box.className='wiki-details';
  const url=wikiHostFor(record.lang)+'/?curid='+record.pageid;
  const intro=document.createElement('p');
  intro.textContent=record.extract;
  const credits=document.createElement('div');
  credits.className='credits';
  credits.append(link(url,tr('Wikipedia-Artikel','Wikipedia article')),link(url+'&action=history',tr('Wikipedia-Autoren','Wikipedia contributors')),link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'));
  sources.querySelector('.credits')?.remove();
  sources.prepend(credits);
  box.append(intro);
  return box;
}
function detailsFor(article,row,automatic,wiki){
  const sources=article.querySelector('.references');
  const key=identity(row);
  const saved=collection.get(key);
  const record={wiki:wiki||saved?.wiki||null};
  const info=document.createElement('div');
  const more=document.createElement('button');
  more.className='btn load-details';
  more.textContent=tr('Wikipedia-Details laden','Load Wikipedia details');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  if(record.wiki)info.append(wikiText(record.wiki,sources));
  const photo=automatic||!!saved?.photo;
  article.prepend(catalogButton(row,photo,record));
  article.querySelector('.panel-info').append(info,more,status);
  if(wiki)more.hidden=true;
  more.onclick=async()=>{
    more.disabled=true;
    status.textContent=tr('Lade Details …','Loading details …');
    const host=record.wiki?wikiHostFor(record.wiki.lang):wikiHost();
    const params=new URLSearchParams({action:'query',format:'json',origin:'*',redirects:1,prop:'extracts|pageimages',exintro:1,explaintext:1,exchars:550,piprop:'thumbnail|name',pithumbsize:500,pilicense:'free'});
    if(record.wiki)params.set('pageids',record.wiki.pageid);
    else params.set('titles',row[2]);
    try{
      const data=await (await get(host+'/w/api.php?'+params)).json();
      const page=Object.values(data.query?.pages||{})[0];
      if(!page?.pageid)throw Error();
      if(!article.isConnected)return;
      record.wiki=wikiRecord(page,host);
      const item=collection.get(key);
      if(record.wiki.lang==='de'&&row[0]===row[2]&&record.wiki.title!==row[2]){
        row[0]=record.wiki.title;
        if(item)item.row[0]=row[0];
        if(!en()){
          const summary=article.parentElement.querySelector('summary');
          summary.lastChild.textContent=summary.lastChild.textContent.replace(row[2],()=>row[0]);
          article.querySelector('.latin').textContent=row[2];
        }
      }
      if(item&&!item.wiki){
        item.wiki=record.wiki;
        if(!persist())item.wiki=null;
        else if($('list').contains(article))personalList();
      }
      const text=wikiText(record.wiki,sources);
      info.replaceChildren(text);
      more.hidden=true;
      status.textContent='';
      try{
        const image=await wikiImage(page,host,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)},article);
        if(image)placeWikiPhoto(article,image);
      }catch{ /* The article remains usable without the thumbnail. */ }
    }catch{
      status.textContent=tr('Keine weiteren Details verfügbar.','No additional details available.');
      more.disabled=false;
    }
  };

}
async function gbifRequest(path,params){
  const response=await fetch('https://api.gbif.org/v1/'+path+'?'+new URLSearchParams(params),{
    credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)
  });
  if(!response.ok)throw Error();
  return response.json();
}
function gbifProfile(name){
  const area=document.createElement('div');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  const search=link('https://www.gbif.org/species/search?q='+encodeURIComponent(name),tr('Art bei GBIF suchen','Search GBIF for this species'));
  area.append(status,search);
  let busy=false,loaded=false;
  async function load(){
    if(busy||loaded)return;
    busy=true;
    status.textContent=tr('GBIF-Nachweise werden geladen …','Loading GBIF records …');
    try{
      const taxon=await gbifRequest('species/match',{name,strict:true});
      const key=taxon.acceptedUsageKey??taxon.usageKey;
      if(taxon.matchType!=='EXACT'||!Number.isSafeInteger(key)||key<=0||
        !['SPECIES','SUBSPECIES','VARIETY','FORM'].includes(taxon.rank)){
        status.textContent=tr('Keine eindeutige Artzuordnung.','No unambiguous species match.');
        return;
      }
      const filters={taxon_key:key,has_coordinate:true,has_geospatial_issue:false,occurrence_status:'present'};
      const data=await gbifRequest('occurrence/search',{...filters,limit:0,facet:'country',facetLimit:5});
      if(!Number.isSafeInteger(data.count)||data.count<0)throw Error();
      const map='https://www.gbif.org/occurrence/map?'+new URLSearchParams(filters);
      const counts=data.facets?.find(f=>f.field==='COUNTRY')?.counts||[];
      const countries=new Intl.DisplayNames([Tools.lang()],{type:'region'});
      const list=document.createElement('ol');
      for(const row of counts.slice(0,5)){
        if(!/^[A-Z]{2}$/.test(row.name)||!Number.isSafeInteger(row.count))continue;
        const item=document.createElement('li');
        item.append(link(map+'&country='+row.name,countries.of(row.name)||row.name),' · '+Tools.fmt(row.count,0));
        list.append(item);
      }
      status.textContent=Tools.fmt(data.count,0)+tr(' Nachweise mit Koordinaten weltweit',' georeferenced records worldwide');
      if(list.children.length){
        const note=document.createElement('small');
        note.textContent=tr('Die Länder mit den meisten Meldungen. Die Zahlen hängen auch davon ab, wie viel vor Ort erfasst wird.','Countries with the most records. Counts also reflect local recording effort.');
        area.insertBefore(note,search);
        area.insertBefore(list,search);
      }
      if(data.count)search.replaceWith(link(map,tr('Weltkarte bei GBIF öffnen','Open world map on GBIF')));
      loaded=true;
    }catch{
      status.textContent=tr('GBIF nicht erreichbar. Zum erneuten Laden schließen und öffnen.','GBIF unavailable. Close and reopen to retry.');
    }finally{busy=false;}
  };
  return {area,load};
}
function toxicity(name){
  // TPPT uses the hyphenated spelling. Never infer risk from a genus or a partial match.
  return window.tppt.plants[name==='Atropa belladonna'?'Atropa bella-donna':name];
}
function showToxicity(record,nav,sources){
  const [human,animal,parts,scope,id]=record;
  const text=key=>tr(...window.tppt.texts[key]);
  const box=document.createElement('div');
  box.className='tppt';
  function line(label,value){
    const row=document.createElement('div');
    const title=document.createElement('strong');
    title.textContent=label;
    row.append(title,' ',value);
    box.append(row);
  }
  if(scope){
    const qualifier=document.createElement('small');
    qualifier.textContent=text(scope);
    box.append(qualifier);
  }
  if(human&&human===animal)line(tr('Mensch und Tier','Humans and animals'),text(human));
  else{
    if(human)line(tr('Mensch','Humans'),text(human));
    if(animal){
      const value=text(animal);
      const split=value.indexOf(': ');
      if(split>=0)line(value.slice(0,split),value.slice(split+2));
      else line(tr('Tiere','Animals'),value);
    }
  }
  if(parts)line(tr('Pflanzenteile','Plant parts'),text(parts));
  nav.before(box);
  sources.prepend(link('https://www.agroscope.admin.ch/de/giftpflanzen-phytotoxin-datenbank-tppt',
    tr('Giftigkeit','Toxicity')+' · Agroscope TPPT · '+id+' · Opendata BY'));
}
function card(row,automatic=false,wiki=null,plants=species.slice(0,18).includes(row)){
  const article=document.createElement('article');
  const latin=document.createElement('i');
  latin.className='latin';
  latin.textContent=row[2]===tr(row[0],row[1])?'':row[2];
  const nav=document.createElement('div');
  nav.className='profile-nav';
  nav.setAttribute('role','group');
  nav.setAttribute('aria-label',tr('Artprofil','Species profile'));
  article.append(latin,nav);
  const panels={};
  const sources=document.createElement('div');
  sources.className='references';
  const gallery=document.createElement('div');
  gallery.className='gallery';
  const facts=document.createElement('div');
  facts.className='facts';
  const ranges=gbifProfile(row[2]);
  function select(key){
    article.dataset.view=key;
    for(const [id,panel] of Object.entries(panels)){
      panel.hidden=id!==key;
      nav.querySelector('.tab-'+id).setAttribute('aria-pressed',String(id===key));
    }
    gallery.hidden=key!=='info'&&key!=='images';
    const preview=article.querySelector('.wiki-photo,.primary-grid');
    if(preview&&(key==='images'||key==='info'&&!gallery.childElementCount))panels[key].prepend(preview);
    if(key==='range')ranges.load();
  }
  for(const [key,label] of [['info','Info'],['images',tr('Bilder','Images')],['range',tr('Fundorte','Range')],['sources',tr('Quellen','Sources')]]){
    const tab=document.createElement('button');
    tab.type='button';
    tab.className='tab-'+key+(key==='range'?' gbif':'');
    tab.textContent=label;
    if(key==='range')tab.title=tr('Verbreitung bei GBIF','Distribution on GBIF');
    tab.onclick=()=>select(key);
    nav.append(tab);
    const panel=panels[key]=document.createElement('div');
    panel.className='panel-'+key;
    article.append(panel);
  }
  nav.after(gallery);
  const {info,images,range}=panels;
  range.append(ranges.area);
  panels.sources.append(sources);
  sources.append(link('https://www.inaturalist.org/taxa/search?q='+encodeURIComponent(row[2]),'iNaturalist'),
    link(commons+'/wiki/Special:MediaSearch?type=image&search='+encodeURIComponent(row[2]),'Wikimedia Commons'));
  const warning=toxicity(row[2]);
  if(warning)showToxicity(warning,nav,sources);
  const hint=notes[row[3]];
  if(warning&&row[3]===4){
    const caution=document.createElement('small');
    caution.textContent=tr('Tödliche Verwechslungen mit Maiglöckchen oder Herbstzeitlose möglich.','Potentially fatal confusion with lily of the valley or autumn crocus.');
    nav.previousElementSibling.append(caution);
  }
  if(!warning&&hint&&(!automatic||row[3]===2)){
    const note=document.createElement('p');
    note.className='species-note';
    note.textContent=tr(...hint);
    nav.before(note);
  }
  profile(facts,gallery,sources,row[2]);
  if(gallery.childElementCount){
    const all=document.createElement('button');
    all.className='all-images';
    all.textContent=tr('Alle Bilder','All images')+' ('+gallery.childElementCount+')';
    all.onclick=()=>select('images');
    info.append(all);
  }
  info.append(facts);
  detailsFor(article,row,automatic,wiki);
  const button=document.createElement('button');
  button.className='btn';
  button.textContent=tr('Fotos von Wikimedia Commons','Photos from Wikimedia Commons');
  const box=document.createElement('div');
  box.className='photos';
  button.onclick=()=>pictures(row[2],box,button);
  const extra=document.createElement('button');
  extra.className='btn inat-pictures';
  extra.textContent=tr('Vergleichsbilder von iNaturalist','iNaturalist comparison photos');
  extra.onclick=()=>window.Naturalist.photos(extra,row[2]);
  images.append(extra,button,box);
  if(plants)partSearch(images,row[2]);
  select('info');
  return article;
}
function switchView(photo,near=false,voice=false){
  if(!voice&&!$('voices').hidden)window.Birds.leave();
  $('voices').hidden=!voice;
  $('voiceTab').setAttribute('aria-pressed',String(voice));
  $('near').hidden=!near;
  $('nearTab').setAttribute('aria-pressed',String(near));
  $('catalog').hidden=photo||near||voice;
  $('photoView').hidden=!photo;
  $('photoTab').setAttribute('aria-pressed',String(photo));
  $('catalogTab').setAttribute('aria-pressed',String(!photo&&!near&&!voice));
  window.scrollTo(0,0);
}
$('voiceTab').onclick=()=>switchView(false,false,true);
$('nearTab').onclick=()=>switchView(false,true);
$('catalogTab').onclick=()=>switchView(false);
$('photoTab').onclick=()=>switchView(true);

function entry(title,content,expanded=false){
  const details=document.createElement('details');
  details.className='species-entry';
  details.open=expanded;
  const summary=document.createElement('summary');
  summary.innerHTML=Tools.icon('chevron-down');
  summary.append(title);
  details.append(summary,content);
  let timer;
  function loadDetails(){
    if(!autoWiki.checked||!details.open||!details.isConnected)return;
    const button=content.querySelector('.load-details');
    if(button&&!button.hidden&&!button.disabled)button.click();
  }
  details.addEventListener('toggle',()=>{
    clearTimeout(timer);
    if(!autoWiki.checked||!details.open)return;
    // The first local match is reopened on each keystroke.
    if(expanded&&$('manual').contains(details))timer=setTimeout(loadDetails,700);
    else loadDetails();
  });
  return details;
}
function catalogEntry(row,expanded=false,photo=false){
  const suggestion=photo||!!collection.get(identity(row))?.photo;
  const article=card(row,suggestion);
  if(suggestion&&!photo){
    const tag=document.createElement('p');
    tag.textContent=tr('Unbestätigter Fototreffer','Unconfirmed photo suggestion');
    article.querySelector('.panel-info').append(tag);
  }

  return entry(tr(row[0],row[1]),article,expanded);
}
function search(){
  const q=$('query').value.trim();
  clearTimeout(wikiTimer);
  wikiMatches=0;
  if(autoWiki.checked&&$('source').value==='wiki'&&q.length>=3)wikiTimer=setTimeout(()=>lookupWiki(),700);
  $('online').replaceChildren();
  $('onlineTools').hidden=!q;
  $('wiki').disabled=!q;
  showLocal();
}
let browseAll=false;
$('personalTitle').onclick=()=>{browseAll=false;showLocal();};
$('allSpecies').onclick=()=>{browseAll=true;showLocal();};
function showLocal(){
  const q=$('query').value.trim();
  const match=Tools.search.query(q);
  $('catalogMode').hidden=!!q;
  $('personalTitle').setAttribute('aria-pressed',String(!browseAll));
  $('allSpecies').setAttribute('aria-pressed',String(browseAll));
  $('savedEntries').hidden=!!q||browseAll;
  $('count').hidden=!q;
  const rows=q||browseAll?savedRows().filter(row=>match(row.slice(0,3).join(' ')+' '+(collection.get(identity(row))?.wiki?.title||''))):[];
  if(q&&!rows.length){
    const exact=q.toLowerCase();
    const name=Object.keys(window.tppt.plants).find(key=>key.toLowerCase()===exact);
    if(name)rows.push(catalogRow(name));
    else for(const [key,[group,de]] of Object.entries(window.europeSpecies)){
      if(group==='Plantae'&&de.toLowerCase()===exact&&toxicity(key))rows.push(catalogRow(key));
    }
  }
  if(!q)rows.sort((a,b)=>tr(a[0],a[1]).localeCompare(tr(b[0],b[1]),Tools.locale()));
  $('count').textContent=Tools.fmt(rows.length,0)+tr(' Treffer',' matches');
  $('manual').replaceChildren(...rows.map((row,i)=>catalogEntry(row,!!q&&i===0)));
  if(q&&!rows.length)$('manual').append(link(commons+'/wiki/Special:MediaSearch?type=image&search='+encodeURIComponent(q),tr('Auf Wikimedia Commons suchen','Search Wikimedia Commons')));
}
$('query').oninput=search;
let matches=[],worker,revision=0,provider='none',wikiMatches=0;
function render(){
  personalList();
  search();
  $('results').hidden=!matches.length;
  $('list').replaceChildren(...matches.map((row,i)=>catalogEntry(row,i===0,true)));
}
Tools.onLang(render);
render();
const canvas=$('pick').querySelector('canvas');
// Visual cues help distinguish the common names in the English CLIP prompts.
const descriptions={
  'Amanita muscaria':'red fly agaric mushroom with white spots on its red cap and a white stem',
  'Amanita phalloides':'death cap mushroom with a pale olive green cap and white gills',
  'Boletus edulis':'porcini mushroom with a thick bulbous stalk and a brown cap',
  'Cantharellus cibarius':'golden yellow chanterelle mushrooms with wavy funnel shaped caps'
};
const labels=new Map(species.map(row=>[descriptions[row[2]]||row[1],row]));
for(const row of species.slice(11,18))labels.set(row[1]+' leaf',row);
for(const label of ['another plant','another mushroom','another insect','a person','an indoor object','a landscape','another animal'])labels.set(label,null);
const modelKey='nature-id.model.v1';
function repository(value){
  const name=value.trim().replace(/^https:\/\/huggingface\.co\//,'').replace(/\/$/,'');
  return /^[\w-][\w.-]{0,95}\/[\w-][\w.-]{0,95}$/.test(name)?name:'';
}
let repo=repository(Tools.load(modelKey,'')||'');
$('modelRepo').value=repo;
$('saveModel').onclick=async()=>{
  const value=$('modelRepo').value.trim(),next=repository(value);
  if(value&&!next){
    $('modelState').textContent=tr('Bitte Nutzer/Modell eingeben.','Enter user/model.');
    return;
  }
  if(next!==repo){
    if(!Tools.save(modelKey,next))return Tools.notSaved();
    repo=next;
    $('speciesModel').hidden=!repo||canvas.hidden;
    try{await caches.delete('nature-id-models');}
    catch{return Tools.notSaved();}
  }
  $('modelState').textContent=repo?tr('Modell ausgewählt. Download beim ersten Vergleich.','Model selected. Download on first comparison.'):tr('Modell deaktiviert','Model disabled');
};
function busy(value){
  for(const id of ['compare','inat','send','category','photoModel','smallModel','speciesModel','saveModel'])$(id).disabled=value;
}
const photoModel=$('photoModel'),category=$('category');
function categoryNames(){
  const group=category.value;
  if(group==='any'||group==='wild')return null;
  return Object.keys(window.europeSpecies).filter(name=>{
    const type=window.europeSpecies[name][0];
    return group==='animals'?!['Plantae','Fungi'].includes(type):type===group;
  });
}
function showModelInfo(){
  const names=categoryNames();
  $('scopeHint').hidden=!names;
  if(names)$('scopeHint').textContent=tr('Vergleich mit '+names.length+' Arten Europas','Compare with '+names.length+' European species');
  for(const key of ['small','wild','bio'])$(key+'Info').hidden=photoModel.value!==key;
}
function selectionChanged(){
  matches=[];
  provider='none';
  $('list').replaceChildren();
  $('status').textContent='';
  $('results').hidden=true;
  showModelInfo();
  updateMethods();
}
category.onchange=()=>{
  photoModel.value=category.value==='any'?'small':category.value==='wild'?'wild':'bio';
  selectionChanged();
};
photoModel.onchange=()=>{
  category.value=photoModel.value==='wild'?'wild':'any';
  selectionChanged();
};
showModelInfo();
Tools.onLang(showModelInfo);
$('smallModel').onclick=()=>compareSpecies('',photoModel.value);
$('speciesModel').onclick=()=>compareSpecies(repo);
async function compareSpecies(repo,engine='custom'){
  if(canvas.hidden)return;
  const current=revision;
  busy(true);
  worker?.terminate();
  worker=null;
  $('results').hidden=true;
  matches=[];
  provider=repo?'ONNX':{small:'iNaturalist Small',wild:'SpeciesNet',bio:'BioCLIP 2'}[engine];
  const allowed=engine==='bio'?categoryNames():null;
  const modelName=photoModel.selectedOptions[0].textContent;
  $('status').textContent=tr('Modell wird geprüft …','Checking model …');
  function finish(msg){
    worker?.terminate();
    worker=null;
    busy(false);
    $('status').textContent=msg;
  }
  const failure=()=>finish(tr('Modell nicht verfügbar. Repository, Verbindung und Speicher prüfen.','Model unavailable. Check repository, connection and storage.'));
  try{
    const photo=await Tools.canvasBlob(canvas,'image/jpeg',0.92);
    if(current!==revision)return;
    const task=worker=new Worker('species-worker.js');
    task.onerror=failure;
    task.onmessage=async({data})=>{
      if(data.ask){
        const ok=await Tools.confirm(!repo?modelName+' – '+tr('für die Offline-Fotosuche von Hugging Face herunterladen? Das Foto bleibt lokal.','download from Hugging Face for offline photo search? The photo stays on your device.'):tr('Artenmodell von Hugging Face herunterladen (bis 264 MB)? ','Download species model from Hugging Face (up to 264 MB)? ')+repo);
        if(current!==revision)return;
        if(!ok)return finish('');
        Tools.diag.log('species model download');
        $('status').textContent=tr('Modell wird geladen …','Loading model …');
        task.postMessage({repo,engine,allowed,photo,confirmed:true});
      }else if(data.bytes){
        $('status').textContent=Tools.fmt(data.bytes/1e6,1)+' MB';
      }else if(data.ready){
        $('status').textContent=tr('Vergleiche …','Comparing …');
      }else if(data.failed){
        Tools.diag.log('species model failed',data.failed);
        if(data.failed==='format')return finish(tr('Modellformat oder labels.json unpassend.','Incompatible model or labels.json.'));
        failure();
      }else{
        if(!data.names.length)return finish(tr('Kein Wildtier erkannt.','No wildlife detected.'));
        matches=data.names.map(name=>collection.get(Tools.search.norm(name))?.row||catalogRow(name));
        finish((repo?tr('Vorschläge des Artenmodells','Species model suggestions'):tr('Vorschläge von '+provider,provider+' suggestions'))+(data.kept?'':tr(' · Offline-Speicherung fehlgeschlagen',' · Offline storage failed')));
        $('list').replaceChildren(...matches.map((row,i)=>catalogEntry(row,i===0,true)));
        $('results').hidden=false;
        if(!$('photoView').hidden)$('results').scrollIntoView();
      }
    };
    task.postMessage({repo,engine,allowed,photo});
  }catch{if(current===revision)failure();}
}
function fail(){
  worker?.terminate();
  worker=null;
  busy(false);
  $('status').textContent=tr('Vergleich fehlgeschlagen. Prüfe Verbindung und Speicher.','Comparison failed. Check connection and memory.');
  Tools.diag.log('comparison failed');
}
$('compare').onclick=async()=>{
  const current=revision;
  busy(true);
  $('status').textContent=tr('Modell wird geladen …','Loading model …');
  try{
    const photo=await Tools.canvasBlob(canvas,'image/jpeg',0.92);
    if(current!==revision)return;
    worker??=new Worker('worker.mjs',{type:'module'});
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(data.failed)return fail();
      if(data.percent!=null){
        $('status').textContent=tr('Modell wird geladen … ','Loading model … ')+Tools.fmt(data.percent,0)+' %';
        return;
      }
      if(data.ready){
        $('status').textContent=tr('Vergleiche …','Comparing …');
        return;
      }
      busy(false);
      const top=data.results[0];
      provider='local';
      matches=top.score>=0.25&&labels.get(top.label)?[...new Set(data.results.slice(0,3).map(item=>labels.get(item.label)).filter(Boolean))]:[];
      $('compare').hidden=true;
      $('status').textContent=matches.length?tr('Vorschläge unten ansehen.','See suggestions below.'):tr('Keine klare Zuordnung. Versuche ein anderes Foto.','No clear match. Try another photo.');
      $('list').replaceChildren(...matches.map((row,i)=>catalogEntry(row,i===0,true)));
      $('results').hidden=!matches.length;
      if(matches.length&&!$('photoView').hidden)$('results').scrollIntoView();
    };
    worker.postMessage({photo,labels:[...labels.keys()]});
  }catch{fail();}
};
for(const [id,input] of [['take','camera'],['open','gallery']]){
  $(id).onclick=()=>$(input).click();
  $(input).onchange=async()=>{
    const file=$(input).files[0];
    if(!file)return;
    if($('photoView').hidden)switchView(true);
    $(input).value='';
    const current=++revision;
    if($('compare').disabled){worker?.terminate();worker=null;}
    busy(false);
    $('advanced').hidden=$('smallModel').hidden=$('speciesModel').hidden=true;
    matches=[];
    provider='none';
    $('inat').hidden=$('inatHost').hidden=true;
    $('uploadHint').hidden=true;
    $('send').hidden=true;
    $('results').hidden=$('compare').hidden=$('plant').hidden=canvas.hidden=true;
    $('scene').hidden=$('compare').disabled=false;
    $('status').textContent='';
    try{
      const image=await Heic.load(file)||await createImageBitmap(file);
      if(current!==revision){image.close();return;}
      const scale=Math.min(1,1200/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      image.close();
      $('scene').hidden=true;
      canvas.hidden=$('compare').hidden=false;
      updateMethods();
    } catch{
      $('status').textContent=tr('Bild nicht lesbar.','Cannot read image.');
    }
  };
}
Tools.mcp.register({name:'get_matches',title:'Read suggestions',readOnly:true,description:'Read scientific names of current photo suggestions. Never use to determine safety for consumption.',execute:()=>({suggestions:matches.map(row=>row[2])})});
$('send').onclick=async()=>{
  const key=$('key').value.trim()||savedKey();
  if(!key){
    $('status').textContent=tr('Bitte API-Schlüssel eingeben.','Enter your API key.');
    $('key').focus();
    return;
  }
  const current=revision;
  $('key').value='';
  showKey('key',false);
  matches=[];
  provider='Pl@ntNet';
  $('results').hidden=true;
  $('list').replaceChildren();
  Tools.diag.log('Pl@ntNet request');
  busy(true);
  $('status').textContent=tr('Pl@ntNet sucht …','Searching Pl@ntNet …');
  try{
    const body=new FormData();
    const photo=await Tools.canvasBlob(canvas,'image/jpeg',0.92);
    if(current!==revision)return;
    body.append('images',photo,'plant.jpg');
    body.append('organs','auto');
    const response=await fetch('https://my-api.plantnet.org/v2/identify/all?api-key='+encodeURIComponent(key)+'&lang='+tr('de','en'),{
      method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body,signal:AbortSignal.timeout(45000)
    });
    if(current!==revision)return;
    Tools.diag.log('Pl@ntNet response',{status:response.status});
    if(!response.ok&&response.status!==404){
      $('status').textContent=({
        401:tr('Pl@ntNet lehnt den Schlüssel ab. Bitte in den Einstellungen prüfen.','Pl@ntNet rejected the key. Check Settings.'),
        403:tr('Pl@ntNet verweigert den Zugriff. Schlüssel und CORS-Freigabe für diese Website prüfen.','Pl@ntNet denied access. Check key and CORS permissions for this site.'),
        429:tr('Pl@ntNet-Anfragelimit erreicht. Später erneut versuchen.','Pl@ntNet request limit reached. Try later.')
      })[response.status]||tr('Pl@ntNet-Fehler ','Pl@ntNet error ')+response.status;
      return;
    }
    const data=response.ok?await response.json():{};
    if(current!==revision)return;
    matches=(data.results||[]).slice(0,3).map(({species:plant})=>{
      const name=plant.scientificNameWithoutAuthor;
      const common=plant.commonNames?.[0]||name;
      return catalogRow(name,common);
    });
    $('list').replaceChildren(...matches.map((row,i)=>catalogEntry(row,i===0,true)));
    $('results').hidden=!matches.length;
    Tools.diag.log('Pl@ntNet results',{count:matches.length});
    $('status').textContent=matches.length?tr('Vorschläge von Pl@ntNet','Suggestions from Pl@ntNet'):tr('Keine Pflanze erkannt.','No plant recognized.');
    if(matches.length&&!$('photoView').hidden)$('results').scrollIntoView();
  }catch{
    if(current===revision)$('status').textContent=tr('Pl@ntNet nicht verfügbar. Schlüssel, Kontingent und Verbindung prüfen.','Pl@ntNet unavailable. Check key, quota and connection.');
  }finally{
    if(current===revision)busy(false);
  }
};
Tools.diag.info(()=>({photoProvider:provider,photoMatches:matches.length,wikiMatches,plantNetKeySaved:!!savedKey()}));

const serverKey='nature-id.inat.v1';
function serverAddress(value){
  try{
    const url=new URL(value);
    if(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash)return url.href;
  }catch{ /* Invalid or empty address. */ }
  return '';
}
let server=serverAddress(Tools.load(serverKey,''));
$('inatUrl').value=server;
function updateInat(){
  $('inat').hidden=$('inatHost').hidden=!server||canvas.hidden;
  $('inatHost').textContent=server?tr('Foto senden an ','Send photo to ')+server:'';
}
$('saveInat').onclick=()=>{
  const value=$('inatUrl').value.trim();
  const address=serverAddress(value);
  if(value&&!address){
    $('inatState').textContent=tr('HTTPS-Adresse ohne Zugangsdaten oder Suchparameter eingeben.','Enter an HTTPS address without credentials or query parameters.');
    return;
  }
  if(!Tools.save(serverKey,address))return Tools.notSaved();
  server=address;
  updateInat();
  $('inatState').textContent=address?tr('Adresse gespeichert','Address saved'):tr('Server deaktiviert','Server disabled');
};
$('inat').onclick=async()=>{
  if(!server||canvas.hidden)return;
  const current=revision;
  const target=server;
  if(!await Tools.confirm(tr('Foto ohne EXIF-Daten senden an ','Send photo without EXIF data to ')+target+'?'))return;
  if(current!==revision||server!==target)return;
  matches=[];
  provider='inatVisionAPI';
  $('results').hidden=true;
  $('list').replaceChildren();
  busy(true);
  $('status').textContent=tr('inatVisionAPI sucht …','Searching inatVisionAPI …');
  try{
    const body=new FormData();
    const photo=await Tools.canvasBlob(canvas,'image/jpeg',0.92);
    if(current!==revision||server!==target)return;
    body.append('image',photo,'nature.jpg');
    body.append('geomodel','true');
    body.append('format','array');
    const response=await fetch(target,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body,signal:AbortSignal.timeout(45000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(current!==revision)return;
    if(!Array.isArray(data))throw Error();
    matches=data.filter(item=>typeof item?.name==='string'&&item.name.trim()&&item.name.length<150)
      .sort((a,b)=>b.combined_score-a.combined_score).slice(0,3).map(item=>catalogRow(item.name.trim()));
    $('list').replaceChildren(...matches.map((row,i)=>catalogEntry(row,i===0,true)));
    $('results').hidden=!matches.length;
    $('status').textContent=matches.length?tr('Vorschläge von inatVisionAPI','Suggestions from inatVisionAPI'):tr('Keine Treffer','No matches');
    if(matches.length&&!$('photoView').hidden)$('results').scrollIntoView();
  }catch{
    if(current===revision)$('status').textContent=tr('inatVisionAPI nicht erreichbar oder ungültige Antwort. Serveradresse und CORS prüfen.','inatVisionAPI unavailable or invalid response. Check server address and CORS.');
  }finally{
    if(current===revision)busy(false);
  }
};

const keyStorage='nature-id.plantnet.v1';
function savedKey(){
  const value=Tools.load(keyStorage,'');
  return typeof value==='string'?value:'';
}
function updateMethods(){
  $('advanced').hidden=$('smallModel').hidden=canvas.hidden;
  $('speciesModel').hidden=!repo||canvas.hidden;
  updateInat();
  const stored=!!savedKey();
  const send=$('send');
  if(stored)$('methods').prepend(send);
  else $('plant').append(send);
  const plant=category.value==='Plantae'&&!canvas.hidden;
  send.hidden=!plant;
  $('plant').hidden=stored||!plant;
  $('uploadHint').hidden=!stored||!plant;
  if(!plant)$('plant').open=false;
}
function showKey(id,on){
  const field=$(id),eye=$(id+'Eye');
  field.type=on?'text':'password';
  eye.innerHTML=on?Tools.icon('eye-off'):Tools.icon('eye');
  eye.setAttribute('aria-pressed',String(on));
  eye.title=on?tr('Schlüssel verbergen','Hide key'):tr('Schlüssel zeigen','Show key');
  eye.setAttribute('aria-label',eye.title);
}
for(const id of ['key','savedKey']){
  $(id+'Eye').onclick=()=>showKey(id,$(id).type==='password');
}
function keyState(){
  updateMethods();
  for(const id of ['key','savedKey'])showKey(id,false);
  const stored=!!savedKey();
  $('keyState').textContent=stored?tr('Schlüssel gespeichert.','Key saved.'):tr('Kein Schlüssel gespeichert.','No key saved.');
  $('deleteKey').disabled=!stored;

}
function storeKey(value){
  if(!Tools.save(keyStorage,value))return Tools.notSaved();
  $('savedKey').value=value;
  $('key').value='';
  keyState();
  Tools.toast(value?tr('Schlüssel gespeichert','Key saved'):tr('Schlüssel gelöscht','Key deleted'));
  Tools.diag.log(value?'Pl@ntNet key saved':'Pl@ntNet key removed');
}
$('saveKey').onclick=()=>{
  const value=$('savedKey').value.trim();
  if(value)storeKey(value);
  else $('savedKey').focus();
};
$('deleteKey').onclick=()=>storeKey('');
$('savedKey').value=savedKey();
Tools.onLang(keyState);
keyState();

$('source').onchange=search;
$('lookup').onsubmit=event=>{
  event.preventDefault();
  if($('source').value==='inat')window.Naturalist.search();
  else lookupWiki();
};
async function lookupWiki(){
  clearTimeout(wikiTimer);
  const term=$('query').value.trim();
  if(!term)return;
  const host=wikiHost();
  const output=document.createElement('div');
  $('online').replaceChildren(output);
  output.textContent=tr('Wikipedia wird durchsucht …','Searching Wikipedia …');
  const params=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'search',gsrsearch:term,gsrnamespace:0,gsrlimit:3,prop:'extracts|pageimages',exintro:1,explaintext:1,exchars:550,exlimit:3,piprop:'thumbnail|name',pithumbsize:500,pilicense:'free'});
  const options={credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)};
  try{
    const response=await fetch(host+'/w/api.php?'+params,options);
    if(!response.ok)throw Error();
    const data=await response.json();
    if(data.error)throw Error();
    const pages=Object.values(data.query?.pages||{}).sort((a,b)=>a.index-b.index);
    if(!output.isConnected)return;
    wikiMatches=pages.length;
    Tools.diag.log('Wikipedia results',{count:wikiMatches});
    output.textContent=pages.length?'Wikipedia':tr('Keine Wikipedia-Treffer.','No Wikipedia results.');
    for(const page of pages){
      if(!output.isConnected)return;
      const record=wikiRecord(page,host);
      const scientific=page.extract?.match(/\(([A-Z][a-z]+ [a-z-]+)(?=[,) ])/u)?.[1];
      const row=catalogRow(scientific||page.title,page.title);
      const article=card(row,false,record);
      output.append(entry(page.title,article,page===pages[0]));
      try{
        const image=await wikiImage(page,host,options,article);
        if(image&&output.isConnected)placeWikiPhoto(article,image);
      }catch{ /* Article text is still available. */ }
    }
  }catch{
    output.textContent=tr('Wikipedia nicht erreichbar. ','Wikipedia unavailable. ');
    output.append(link(host+'/wiki/Special:Search?search='+encodeURIComponent(term),tr('Suche im Browser öffnen','Open search in browser')));
  }
}

window.Naturalist.start({$,tr,link,entry,catalogRow,card,stopWiki:()=>clearTimeout(wikiTimer)});

window.Birds.start({$,tr,catalogEntry,catalogRow,show:() => switchView(false,false,true)});
