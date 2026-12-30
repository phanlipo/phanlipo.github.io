'use strict';
// The public observations API is separate from the optional, self-hosted vision server.
window.Naturalist={
  start({$,tr,link,entry,catalogRow,card,stopWiki}){
    const site='https://www.inaturalist.org';
    const api='https://api.inaturalist.org/v1/';
    const {MapView,MapTiles,MapControls}=window;
    let nextRequest=0;
    async function request(path,params){
      // Keep calls to the public API at most one per second.
      const start=Math.max(Date.now(),nextRequest);
      nextRequest=start+1050;
      if(start>Date.now())await new Promise(resolve=>setTimeout(resolve,start-Date.now()));
      const query=new URLSearchParams({...params,locale:tr('de','en')});
      const response=await fetch(api+path+'?'+query,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error(String(response.status));
      const data=await response.json();
      if(!Array.isArray(data.results))throw Error();
      return data;
    }
    function failure(e){
      return e.message==='429'?tr('Zu viele Anfragen. Bitte später erneut versuchen.','Too many requests. Please retry later.'):
        tr('iNaturalist ist gerade nicht erreichbar.','iNaturalist is currently unavailable.');
    }
    async function loadPhoto(img,src){
      try{
        const response=await fetch(src,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
        if(!response.ok)throw Error();
        const blob=await response.blob();
        if(!img.isConnected)return;
        img.onload=img.onerror=()=>URL.revokeObjectURL(img.src);
        img.src=URL.createObjectURL(blob);
      }catch{img.remove();}
    }
    function imageGrid(photos,label){
      const grid=document.createElement('div');
      grid.className='naturalist-pictures';
      for(const photo of photos){
        if(!photo?.license_code||photo.hidden||!Number.isSafeInteger(photo.id))continue;
        const src=photo.medium_url||photo.url?.replace('/square.','/medium.');
        if(!/^https:\/\/(static\.inaturalist\.org|inaturalist-open-data\.s3\.amazonaws\.com)\/photos\//.test(src))continue;
        const a=link(site+'/photos/'+photo.id,photo.attribution||photo.license_code);
        const img=new Image();

        img.referrerPolicy='no-referrer';
        img.alt=label;
        queueMicrotask(()=>{
          const item=img.closest('details');
          if(item&&!item.open)item.addEventListener('toggle',()=>loadPhoto(img,src),{once:true});
          else if(img.isConnected)loadPhoto(img,src);
        });
        a.prepend(img);
        grid.append(a);
        if(grid.childElementCount===3)break;
      }
      return grid;
    }
    async function photos(button,name,id){
      button.disabled=true;
      const area=document.createElement('div');
      area.setAttribute('role','status');
      area.textContent=tr('Suche Bilder …','Looking for photos …');
      button.after(area);
      try{
        if(!id){
          const data=await request('taxa',{q:name,per_page:12,is_active:true});
          id=data.results.find(t=>t.name===name)?.id;
        }
        if(!Number.isSafeInteger(id)){
          area.textContent=tr('Kein eindeutiger Treffer.','No exact match.');
          button.hidden=true;
          return;
        }
        const taxon=(await request('taxa/'+id,{})).results[0];
        const grid=imageGrid((taxon.taxon_photos||[]).map(item=>item.photo),name);
        const ancestry=(taxon.ancestors||[]).map(t=>t.preferred_common_name||t.name).join(' › ');
        area.className='naturalist-meta';
        area.replaceChildren(grid,ancestry,document.createElement('br'),link(site+'/taxa/'+id,tr('Art und Verbreitung bei iNaturalist','Taxon and range on iNaturalist')));
        button.hidden=true;
      }catch(e){
        area.textContent=failure(e);
        button.disabled=false;
        button.onclick=()=>{area.remove();photos(button,name,id);};
      }
    }
    window.Naturalist.photos=photos;
    function result(taxon,observation,index,count){
      const name=taxon.preferred_common_name||taxon.name;
      const article=card(catalogRow(taxon.name,name),false,null,taxon.iconic_taxon_name==='Plantae');
      const more=article.querySelector('.inat-pictures');
      more.onclick=()=>photos(more,taxon.name,taxon.id);
      const meta=document.createElement('p');
      meta.className='naturalist-meta';
      const ranks={species:['Art','Species'],genus:['Gattung','Genus'],family:['Familie','Family'],order:['Ordnung','Order'],subspecies:['Unterart','Subspecies']};
      const rank=ranks[taxon.rank]?tr(...ranks[taxon.rank]):taxon.rank;
      meta.append(link(site+'/taxa/'+taxon.id,'iNaturalist · '+rank));
      if(taxon.iconic_taxon_name)meta.append(' · '+taxon.iconic_taxon_name);
      if(observation){
        meta.append(document.createElement('br'),link(site+'/observations/'+observation.id,tr('Beobachtung öffnen','Open observation')));
        if(observation.obscured)meta.append(tr(' · Standort verschleiert',' · Obscured location'));
      }
      const grid=imageGrid(observation?observation.photos||[]:[taxon.default_photo],name);
      article.querySelector('.references').prepend(meta);
      if(grid.childElementCount){
        grid.classList.add('primary-grid');
        const sources=article.querySelector('.references');
        for(const credit of [...grid.children]){
          const image=credit.querySelector('img');
          credit.before(image);
          sources.append(credit);
        }
        const target=article.querySelector('.gallery').childElementCount?'.panel-images':'.panel-info';
        article.querySelector(target).prepend(grid);
      }
      const date=observation?.observed_on;
      let title=name;
      if(observation)title=(index+1)+'. '+name+(date?' · '+new Date(date+'T12:00:00').toLocaleDateString(Tools.locale()):'');
      if(count!=null)title=name+' · '+Tools.fmt(count,0)+'×';
      return entry(title,article,index===0);
    }
    $('naturalist').onclick=async()=>{
      const q=$('query').value.trim();
      if(!q)return;
      stopWiki();
      const output=document.createElement('div');
      $('online').replaceChildren(output);
      output.textContent=tr('iNaturalist sucht …','Searching iNaturalist …');
      try{
        const data=await request('taxa',{q,per_page:15,is_active:true});
        if(!output.isConnected)return;
        const matches=Tools.search.query(q);
        const rank=t=>{
          const name=t.preferred_common_name||t.name;
          if(!matches(name)&&!matches(t.name))return 0;
          return (t.rank==='species'?100:0)+1/Math.max(1,name.length);
        };
        const rows=data.results.filter(t=>t.name&&Number.isSafeInteger(t.id)).sort((a,b)=>rank(b)-rank(a));
        output.textContent=rows.length?'iNaturalist · '+Tools.fmt(rows.length,0)+tr(' von ',' of ')+Tools.fmt(data.total_results,0):tr('Keine Treffer bei iNaturalist.','No iNaturalist matches.');
        rows.forEach((t,i)=>output.append(result(t,null,i)));
      }catch(e){output.textContent=failure(e);}
    };

    let points=[],map,tiles,searchId=0;
    function drawPoints({ctx,view,col}){
      ctx.font='bold 13px sans-serif';
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      for(const point of points){
        const {x,y}=view.toScreen(point);
        ctx.beginPath();
        ctx.arc(x,y,13,0,Math.PI*2);
        ctx.fillStyle=col('--accent');
        ctx.fill();
        ctx.strokeStyle=col('--accent-text');
        ctx.lineWidth=2;
        ctx.stroke();
        ctx.fillStyle=col('--accent-text');
        ctx.fillText(String(point.number),x,y);
      }
    }
    const permissions=new Set();
    function setLayer(source){
      tiles.setLayer(source);
      $('mapAttr').hidden=!source;
      $('mapHint').hidden=!!source;
      $('mapAttr').innerHTML=MapTiles.attribution(source,true,Tools.lang());
      for(const b of $('layerPop').querySelectorAll('button'))MapControls.pressed(b,b.dataset.layer===source);
      map.draw();
    }
    function fit(){
      if(points.length)map.fit(points,{maxZ:15,margin:46});
    }
    function showMap(){
      const show=$('showMap').checked&&points.length>0;
      $('mapWrap').hidden=!show;
      if(!show){
        tiles?.setLayer(null);
        $('mapHint').hidden=true;
        return;
      }
      if(!map){
        tiles=MapTiles.create({cache:'nature-id:tiles'});
        map=new MapView.View($('nearMap'),{dark:()=>Tools.theme.dark(),onTap:(_,tap)=>{
          for(const point of [...points].reverse()){
            const pos=map.toScreen(point);
            if(Math.hypot(pos.x-tap.x,pos.y-tap.y)>19)continue;
            point.item.open=true;
            point.item.scrollIntoView();
            point.item.querySelector('summary').focus({preventScroll:true});
            break;
          }
        }});
        map.use(MapView.tileLayer(()=>tiles.layer()==='osm'?tiles:null,{invertDark:true}))
          .use(MapView.tileLayer(()=>tiles.layer()==='sat'?tiles:null,{id:'satellite'}))
          .use({id:'sightings',draw:drawPoints})
          .use({id:'scale',draw:env=>MapView.drawScale(env,{bottom:env.h-(tiles.layer()?40:0)})});
        MapControls.popup($('btnLayer'),$('layerPop'),{wrap:$('mapWrap')});
        $('btnFit').onclick=fit;
        for(const button of $('layerPop').querySelectorAll('button')){
          button.onclick=async()=>{
            const source=button.dataset.layer;
            if(source&&!permissions.has(source)){
              const provider=source==='osm'?'OpenStreetMap':'Esri';
              if(!await Tools.confirm(tr('Kartenausschnitt und IP-Adresse zum Laden der Karte an ','Send the visible map area and IP address to ')+provider+'?'))return;
              permissions.add(source);
            }
            if(!$('mapWrap').hidden)setLayer(source);
          };
        }
        MapControls.zoom(map,$('btnZoomIn'),$('btnZoomOut'));
        Tools.theme.onChange(()=>map.draw());
      }
      setLayer('');
      fit();
    }
    $('showMap').onchange=showMap;
    function clear(){
      searchId++;
      points=[];
      $('sightings').replaceChildren();
      $('nearStatus').textContent='';
      $('mapOptions').hidden=true;
      $('locate').disabled=false;
      showMap();
    }
    for(const id of ['period','group','radius','threatened','nearMode'])$(id).onchange=clear;
    Tools.onLang(clear);
    function observationParams(coords){
      const params={lat:coords.latitude.toFixed(3),lng:coords.longitude.toFixed(3),radius:$('radius').value,
        quality_grade:'research',order_by:'observed_on',order:'desc',per_page:30,geo:true};
      const group=$('group').value;
      if(group==='47157')params.taxon_id=group;
      else if(group)params.iconic_taxa=group;
      if($('threatened').checked)params.threatened=true;
      const today=new Date(),period=$('period').value;
      const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      params.d2=date(today);
      if(period==='season')params.month=today.getMonth()+1;
      if(period==='month'||period==='90'){
        today.setDate(period==='month'?1:today.getDate()-89);
        params.d1=date(today);
      }
      return params;
    }
    $('locate').onclick=async()=>{
      clear();
      const id=searchId;
      $('locate').disabled=true;
      const status=$('nearStatus');
      status.textContent=tr('Standort wird ermittelt …','Locating …');
      let locating=true;
      try{
        const {coords}=await new Promise((ok,fail)=>navigator.geolocation.getCurrentPosition(ok,fail,{enableHighAccuracy:false,timeout:15000,maximumAge:60000}));
        if(searchId!==id)return;
        locating=false;
        status.textContent=tr('Suche Beobachtungen …','Searching observations …');
        const mode=$('nearMode').value;
        const params=observationParams(coords);
        if(mode!=='latest'){
          delete params.order_by;
          params.order=mode==='rare'?'asc':'desc';
          const data=await request('observations/species_counts',params);
          if(searchId!==id)return;
          const rows=data.results.filter(o=>o.taxon?.name&&Number.isSafeInteger(o.taxon.id));
          rows.forEach((o,i)=>$('sightings').append(result(o.taxon,null,i,o.count)));
          status.textContent=rows.length?Tools.fmt(rows.length,0)+tr(' von ',' of ')+Tools.fmt(data.total_results,0)+tr(' Arten · Anzahl der Meldungen, kein Maß für die tatsächliche Häufigkeit.',' species · report counts, not actual abundance.'):tr('Keine Arten gefunden.','No species found.');
          return;
        }
        const data=await request('observations',params);
        if(searchId!==id)return;
        const rows=data.results.filter(o=>o.taxon?.name&&Number.isSafeInteger(o.id));
        rows.forEach((o,i)=>{
          const item=result(o.taxon,o,i);
          $('sightings').append(item);
          const [lon,lat]=o.geojson?.coordinates||[];
          if(Number.isFinite(lon)&&Number.isFinite(lat))points.push({lon,lat,number:i+1,item});
        });
        status.textContent=rows.length?Tools.fmt(rows.length,0)+tr(' von ',' of ')+Tools.fmt(data.total_results,0)+tr(' Beobachtungen · neueste zuerst',' observations · newest first'):tr('Keine Beobachtungen. Erweitere Zeitraum oder Umkreis.','No observations. Try a longer period or larger radius.');
        $('mapOptions').hidden=!points.length;
        showMap();
      }catch(e){
        if(id===searchId)status.textContent=locating?tr('Standort nicht verfügbar. Bitte Browserfreigabe prüfen.','Location unavailable. Check your browser permissions.'):failure(e);
      }finally{
        if(id===searchId)$('locate').disabled=false;
      }
    };
  }
};
