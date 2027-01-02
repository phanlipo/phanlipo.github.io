import {seriesStyle,spectrumStyle} from './chart-styles.js';
// Shared categorical charts. Applications own data and units. Only this file uses ECharts.
(() => {
'use strict';
let loading;
function engine() {
  if (!loading) loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='../assets/vendor/echarts/echarts.min.js';
    script.onload=()=>resolve(window.echarts);
    script.onerror=()=>{loading=null;script.remove();reject(Error('charts'));};
    document.head.append(script);
  });
  return loading;
}
// SVG gradients with hard stops keep hatching vector-based in both renderers.
function hatch(style,paper,length){
  const {color,angle,pitch}=style;
  const theta=angle*Math.PI/180;
  const x2=Math.cos(theta)*length,y2=Math.sin(theta)*length;
  const y=Math.max(0,-y2);
  const colorStops=[];
  for(let px=0;px<length;px+=pitch){
    const from=px/length,to=Math.min(1,(px+2)/length);
    colorStops.push({offset:from,color:paper},{offset:from,color},{offset:to,color},{offset:to,color:paper});
  }
  return {type:'linear',global:true,x:0,y,x2,y2:y+y2,colorStops};
}
function sample(parent,style,type,pattern,paper){
  const {color,dash,path}=style;
  const el=(name,attrs)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    parent.append(node);
  };
  if(type==='line'||type==='area'){
    el('path',{d:'M0 9H48',stroke:color,'stroke-width':2.4,'stroke-dasharray':dash||'none'});
  }
  if(type==='scatter'||type==='line'){
    el('path',{d:path,transform:'translate(24 9)',fill:color,stroke:paper});
  }else{
    const top=type==='area'?12:2;
    el('rect',{x:0,y:top,width:48,height:16-top,rx:2,fill:color});
    if(pattern){
      const {pitch,angle}=style;

      let d='';
      for(let x=-32;x<32;x+=pitch)d+='M'+x+' -32v64';
      const box=document.createElementNS(parent.namespaceURI,'svg');
      box.setAttribute('y',top);
      box.setAttribute('width',48);
      box.setAttribute('height',16-top);
      parent.append(box);
      parent=box;
      el('path',{d,stroke:paper,'stroke-width':2,transform:'translate(24 3) rotate('+angle+')'});
    }
  }
}
const types=['area','line','stack','column','bar','donut','sankey','scatter','heat'];
const single=k=>['bar','donut','sankey'].includes(k);
const messages={
  de:['Vergrößern','Verkleinern','Zurück','Weiter','Zurücksetzen','Werte als Tabelle','Quelle','Wert','Jahr','Bild speichern','Ansicht','Alle gefilterten Daten','Diagramm nicht verfügbar. Die Tabelle enthält alle Werte.','Export fehlgeschlagen','Werte mit Pfeiltasten lesen','Gesamt','Keine Werte','Reihen','Alle einblenden'],
  en:['Zoom in','Zoom out','Back','Next','Reset','Data table','Source','Value','Year','Save image','Current view','All filtered data','Chart unavailable. See the table for values.','Export failed','Read values with arrow keys','Total','No values','Series','Show all']
};
const node=(tag,parent,content,cls)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(content!=null)el.textContent=content;
  parent.append(el);
  return el;
};
const sum=items=>items.reduce((a,b)=>a+b,0);
function button(parent,label,icon){
  const b=node('button',parent);
  b.type='button';
  b.title=label;
  b.setAttribute('aria-label',label);
  b.innerHTML=icon;
  node('span',b,label,'tb-label');
  return b;
}
const palettes={
  viridis:['#440154','#472d7b','#3b528b','#2c728e','#21918c','#28ae80','#5ec962','#addc30','#fde725'],
  inferno:['#000004','#210c4a','#57106e','#8a226a','#bc3754','#e45a31','#f98e09','#f9c932','#fcffa4'],
  diverging:['#2166ac','#67a9cf','#f7f7f7','#ef8a62','#b2182b']
};
function create(host,initial){
  let model, api, chart, hidden=new Set(), start=0, size=1, scale=1, offset=0, vertical=0;
  let selected=0, records=[], disposed=false, epoch=0, raf, words;
  host.replaceChildren();
  const viewport=node('div',host);
  viewport.style.overflow='hidden';
  const plot=node('div',viewport);
  plot.setAttribute('role','img');
  const reading=node('div',host,'','reading');
  reading.tabIndex=0;
  reading.setAttribute('role','group');
  const field=node('label',host,null,'form-field');
  const caption=node('span',field);
  const palette=node('select',field);
  palette.append(new Option('Viridis','viridis'),new Option('Inferno','inferno'),new Option('','diverging'));
  palette.onchange=()=>{epoch++;paint();};
  const controls=node('div',host,null,'toolbar');
  const hatchLabel=node('label',host,null,'check');
  const checkbox=node('input',hatchLabel);
  checkbox.type='checkbox';
  const hatchText=node('span',hatchLabel);
  const patterned=()=>checkbox.checked&&['area','stack','column','bar','donut'].includes(model.type);
  checkbox.onchange=()=>{epoch++;drawLegend();paint();};
  const balanceNote=node('strong',host);
  const legend=node('div',host,null,'chips wrap');
  legend.setAttribute('role','group');
  const details=node('details',host);
  const summary=node('summary',details);
  const sheet=node('div',details,null,'sheet');
  sheet.tabIndex=0;
  sheet.setAttribute('role','region');
  const save=node('details',host);
  const saveTitle=node('summary',save);
  const options=node('div',save,null,'form-field');
  const scope=node('select',options);
  const downloads=node('div',save,null,'toolbar');
  const status=node('div',host,null,'form-error');
  status.setAttribute('role','alert');
  const styleAt=i=>{
    const slot=model.series[i].styleIndex;
    return slot==null?spectrumStyle(i,model.series.length,Tools.theme.dark()):seriesStyle(slot,Tools.theme.dark());
  };
  const format=n=>n==null?'–':Tools.fmt(n,model.digits)+' '+model.unit;
  const snapshot=()=>single(model.type);
  function slice(all){
    const first=snapshot()?model.labels.length-1:all?0:start;
    const end=snapshot()||all?model.labels.length:start+size;
    const labels=model.labels.slice(first,end);
    const rows=model.series.flatMap((s,i)=>hidden.has(s.id)?[]:[{...s,...styleAt(i),values:s.values.slice(first,end)}]);
    return {labels,rows:model.balance?model.balance(rows):rows};
  }
  function option({labels,rows},width,height=320){
    const style=getComputedStyle(host);
    const token=k=>style.getPropertyValue('--'+k).trim();
    const text=token('text'),muted=token('muted'),grid=token('border');
    const type=model.type;
    const colors=rows.map(s=>s.color);
    const names=rows.map(s=>s.name);
    const fill=s=>patterned()?hatch(s,token('surface'),Math.ceil(Math.hypot(width,height))):s.color;
    const items=rows.map(s=>({name:s.name,value:s.values[0],itemStyle:{color:fill(s)}}));
    const cfg={animation:false,backgroundColor:token('surface'),color:colors,
      textStyle:{color:text,fontFamily:'sans-serif'},aria:{enabled:false}};
    const label={color:muted,fontSize:11,hideOverlap:true};
    const axis={type:'category',data:labels,axisLabel:label,axisLine:{lineStyle:{color:grid}},axisTick:{show:false}};
    const ticks=new Intl.NumberFormat(Tools.locale(),{maximumFractionDigits:6});
    const value={type:'value',name:model.unit,nameTextStyle:{color:muted},axisLabel:{...label,formatter:n=>ticks.format(n)},splitLine:{lineStyle:{color:grid}}};
    cfg.grid={left:8,right:14,top:34,bottom:12,containLabel:true};
    if(snapshot()&&!sum(items.map(s=>s.value))){
      return {...cfg,title:{text:words[16],left:'center',top:'center',textStyle:{color:text}}};
    }
    if(type==='donut'){
      const total=sum(items.map(s=>s.value));
      cfg.title={text:format(total),left:'center',top:'44%',textStyle:{color:text,fontSize:Math.min(width<440?16:21,Math.floor(Math.min(width,height)*.78/format(total).length))}};
      cfg.series=[{type:'pie',radius:['52%','80%'],label:{show:false},data:items,
        itemStyle:{borderRadius:3,borderColor:token('surface'),borderWidth:2}}];
    }else if(type==='sankey'){
      // A balanced flow has one central node. Other Sankeys group sources by subtotal.
      const positive=rows.filter(s=>s.values[0]>0);
      const groups=[...new Set(positive.map(s=>s.group))];
      const data=positive.map(s=>({name:'s-'+s.id,caption:s.name,itemStyle:{color:s.color}}));
      const links=model.balance?positive.map(s=>({
        source:s.incoming?'s-'+s.id:'total',target:s.incoming?'total':'s-'+s.id,value:s.values[0],lineStyle:{color:s.color}
      })):positive.map(s=>({source:'s-'+s.id,target:'g-'+s.group,value:s.values[0]}));
      if(!model.balance)for(const group of groups){
        data.push({name:'g-'+group,caption:group,itemStyle:{color:token('accent')}});
        links.push({source:'g-'+group,target:'total',value:sum(positive.filter(s=>s.group===group).map(s=>s.values[0]))});
      }
      data.push({name:'total',caption:model.balance?format(sum(positive.filter(s=>s.incoming).map(s=>s.values[0]))):words[15],itemStyle:{color:muted}});
      cfg.series=[{type:'sankey',data,links,draggable:false,layoutIterations:0,nodeWidth:10,nodeGap:21,
        top:16,bottom:16,left:4,right:4,lineStyle:{color:'source',opacity:.38},
        label:{formatter:p=>p.data.caption,fontSize:width<480?10:12,color:text,backgroundColor:token('surface'),padding:2},
        levels:[{depth:2,label:{position:'left'}}],emphasis:{focus:'adjacency'}}];
    }else if(type==='bar'){
      cfg.xAxis={...value,name:'',axisLabel:{...label,hideOverlap:true}};
      cfg.yAxis={...axis,data:names,inverse:true,axisLabel:{...label,interval:0}};
      cfg.series=[{type:'bar',data:items,barMaxWidth:20,itemStyle:{borderRadius:3}}];
    }else if(type==='heat'){
      cfg.grid.top=14;
      cfg.xAxis=axis;
      cfg.yAxis={...axis,data:names,axisLabel:{...label,interval:0}};
      const data=rows.flatMap((s,y)=>s.values.map((v,x)=>({name:x+'-'+y,value:[x,y,v]})));
      // Keep the domain stable while panning and exporting the filtered series.
      let min=0,max=0;
      for(const row of slice(true).rows){
        for(const v of row.values){min=Math.min(min,v);max=Math.max(max,v);}
      }
      if(min===max)max=1;
      if(palette.value==='diverging'){max=Math.max(-min,max);min=-max;}
      const color=palettes[palette.value];
      cfg.visualMap={show:false,min,max,inRange:{color}};
      cfg.grid.bottom=64;
      const span=width-36,steps=width<420?2:4;
      const gradient={type:'linear',x:0,y:0,x2:1,y2:0,
        colorStops:color.map((c,i)=>({offset:i/(color.length-1),color:c}))};
      cfg.graphic=[
        {type:'rect',silent:true,left:18,bottom:34,shape:{width:span,height:12},style:{fill:gradient}},
        ...Array.from({length:steps+1},(_,i)=>{
          const n=min+(max-min)*i/steps;
          const tick=Number(n.toPrecision(4)).toLocaleString(Tools.lang(),{maximumSignificantDigits:4});
          return {type:'text',silent:true,bottom:12,
            ...(i===steps?{right:18}:{left:18+span*i/steps-(i?15:0)}),
            style:{fill:text,text:tick+(i===steps?' '+model.unit:'')}};
        })
      ];
      cfg.series=[{type:'heatmap',data,progressive:0,itemStyle:{borderWidth:1,borderColor:token('surface')},
        emphasis:{itemStyle:{borderColor:text,borderWidth:2}},
        select:{itemStyle:{borderColor:text,borderWidth:3,shadowColor:token('surface'),shadowBlur:3}},
        selectedMode:'single'}];
    }else{
      const line=['line','area'].includes(type);
      cfg.xAxis={...axis,boundaryGap:!line||labels.length===1};
      cfg.yAxis=value;
      cfg.series=rows.map(s=>({type:line?'line':type==='scatter'?'scatter':'bar',name:s.name,
        triggerLineEvent:line,data:type==='line'?s.values.map((value,i)=>({value,symbolSize:i%Math.max(1,Math.ceil(labels.length*32/width))===0?9:0})):s.values,symbol:'path://'+s.path,symbolSize:type==='scatter'?10:8,
        showSymbol:type==='line'||labels.length===1,showAllSymbol:true,
        lineStyle:{color:s.color,type:s.dash?s.dash.split(' ').map(Number):'solid'},
        stack:['stack','area'].includes(type)?'total':undefined,areaStyle:type==='area'?{opacity:1,color:fill(s)}:undefined,
        emphasis:{focus:'series'},itemStyle:{color:line?s.color:fill(s)}}));
    }
    return cfg;
  }
  function markCell(){
    chart.dispatchAction({type:'select',seriesIndex:0,dataIndex:selected});
  }
  function inspect(i){
    if(!records.length)return;
    selected=(i+records.length)%records.length;
    if(model.type==='heat'&&chart)markCell();
    reading.textContent=records[selected].join(' · ');
  }
  function point(p){
    if(p.componentType!=='series')return;
    const count=slice(false).labels.length;
    // Filled areas and line segments have a series but no individual data index.
    const index=p.dataIndex ?? (['area','line'].includes(model.type)
      ? chart.convertFromPixel({xAxisIndex:0},p.event.offsetX) : undefined);
    if(!Number.isInteger(index)||index<0)return;
    let idx=p.seriesIndex*count+index;
    if(snapshot()){
      const id=model.type==='sankey'?(model.balance&&p.data.source==='total'?p.data.target:p.data.source||p.data.name):null;
      const rows=slice(false).rows;
      if(id){
        const i=rows.findIndex(s=>'s-'+s.id===id);
        if(i<0){
          const group=id.slice(2);
          const matches=id==='total'?rows.filter(s=>!model.balance||s.incoming):rows.filter(s=>s.group===group);
          reading.textContent=(id==='total'?words[15]:group)+' · '+format(sum(matches.map(s=>s.values[0])));
          return;
        }
        idx=i;
      }else idx=p.dataIndex;
    }
    inspect(idx);
  }
  function draw(){
    if(!api||disposed||!viewport.clientWidth)return;
    const width=viewport.clientWidth;
    plot.style.width=width+'px';
    plot.style.height=(model.type==='sankey'?390:320)+'px';
    plot.style.transformOrigin='0 0';
    plot.style.transform='translate('+(-offset*100)+'%,'+(-vertical*100)+'%) scale('+scale+')';
    if(!chart){
      chart=api.init(plot,null,{renderer:'svg'});
      chart.on('mouseover',point);
      chart.on('mousemove',p=>{if(['area','line'].includes(model.type))point(p);});
      chart.on('click',point);
    }
    chart.resize({silent:true});
    chart.setOption(option(slice(false),width),true);
    if(model.type==='heat')markCell();
  }
  function paint(){
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{
      try{draw();}catch{status.textContent=words[12];}
    });
  }
  function reset(){
    start=0;size=model.labels.length;scale=1;offset=0;vertical=0;
  }
  function move(action){
    if(action===4){
      // Touch can leave the renderer hovering a series even after setOption.
      // Reset that transient state without changing filters or display preferences.
      drag=null;
      chart?.dispose();
      chart=null;
      reset();
    }
    else if(snapshot()){
      if(action<2){
        const prev=scale;
        scale=Math.max(1,Math.min(3,scale+(action===0?.5:-.5)));
        offset=(offset+.5)*scale/prev-.5;
        vertical=(vertical+.5)*scale/prev-.5;
      }else if(action<4)offset+=action===2?-.25:.25;
      else vertical+=action===5?-.25:.25;
      vertical=Math.max(0,Math.min(scale-1,vertical));
      offset=Math.max(0,Math.min(scale-1,offset));
    }else{
      const end=start+size;
      if(action<2){
        size=action===0?Math.max(1,Math.floor(size/2)):Math.min(model.labels.length,size*2);
        start=Math.max(0,end-size);
      }else start=Math.max(0,Math.min(model.labels.length-size,start+(action===2?-1:1)));
    }
    refresh();
  }
  function seriesName(s){
    return model.directions&&s.id!=='balance'?model.directions[s.incoming?0:1]+' · '+s.name:s.name;
  }
  function refresh(){
    const {labels,rows}=slice(false);
    const total=sum(rows.map(s=>s.values[0]));
    records=rows.flatMap(s=>s.values.map((v,i)=>[labels[i],seriesName(s),format(v)+(model.type==='donut'&&total?' · '+Tools.fmt(v/total*100,1)+' %':'')]));
    const adjustment=model.balance&&rows.find(r=>r.id==='balance');
    balanceNote.hidden=!adjustment;
    balanceNote.textContent=adjustment?adjustment.name+' · '+format(adjustment.values[0]):'';
    inspect(labels.length-1);
    plot.setAttribute('aria-label',model.title+' · '+labels[0]+' – '+labels.at(-1));
    sheet.replaceChildren();
    const table=node('table',sheet);
    const tr=node('tr',node('thead',table));
    for(const col of model.columns||[words[8],words[6],words[7]])node('th',tr,col).scope='col';
    const body=node('tbody',table);
    for(const values of records){
      const row=node('tr',body);
      for(const v of values)node('td',row,v);
    }
    [...legend.children].forEach((el,i)=>{
      const s=model.series[i];
      el.setAttribute('aria-pressed',String(!hidden.has(s.id)));
      if(model.balance||model.type==='donut'){
        const row=rows.findIndex(r=>r.id===s.id);
        el.querySelector('span').textContent=seriesName(s)+(row<0?'':' · '+records[row][2]);
      }
    });
    const disabled=snapshot()?[scale>=3,scale===1,offset===0,offset>=scale-1,false,vertical===0,vertical>=scale-1]:
      [size===1,size===model.labels.length,start===0,start+size===model.labels.length,false];
    [...controls.children].forEach((el,i)=>{el.disabled=disabled[i];});
    paint();
  }
  function update(next){
    if(disposed)return;
    if(!types.includes(next.type)||!next.labels.length||!next.series.length||
      new Set(next.series.map(s=>s.id)).size!==next.series.length||
      next.series.some(s=>s.values.length!==next.labels.length||s.values.some(v=>!Number.isFinite(v)||(!['heat','line'].includes(next.type)&&v<0))))throw Error('Invalid chart data');
    const changed=!model||model.type!==next.type||model.revision!==next.revision;
    if(model?.type!==next.type&&next.resetSeriesOnTypeChange)hidden.clear();
    model=next;
    if(changed||next.labels.length<start+size)reset();
    hidden=new Set(next.series.filter(s=>hidden.has(s.id)).map(s=>s.id));
    if(hidden.size===model.series.length)hidden.clear();
    words=messages[Tools.lang()];
    if(model.allowPaletteSelection!==true)palette.value='viridis';
    field.style.display=model.type==='heat'&&model.allowPaletteSelection===true?'flex':'none';
    caption.textContent=Tools.lang()==='de'?'Farbskala':'Color scale';
    palette.options[2].text=Tools.lang()==='de'?'Blau–Rot':'Blue–red';
    reading.setAttribute('aria-label',words[14]);
    legend.setAttribute('aria-label',words[17]);
    summary.textContent=words[5];
    sheet.setAttribute('aria-label',words[5]);
    saveTitle.textContent=words[9];
    scope.setAttribute('aria-label',words[9]);
    const old=scope.value;
    scope.replaceChildren(new Option(words[10],'view'),new Option(words[11],'filtered'));
    scope.value=old||'view';
    controls.replaceChildren();
    [Tools.icon('zoom-in'),Tools.icon('zoom-out'),Tools.icon('arrow-left'),Tools.icon('arrow-right'),Tools.icon('restore')].forEach((icon,i)=>{
      button(controls,words[i],icon).onclick=()=>move(i);
    });
    if(snapshot()){
      const directions=Tools.lang()==='de'?['Nach oben','Nach unten']:['Up','Down'];
      [Tools.icon('arrow-up'),Tools.icon('arrow-down')].forEach((icon,i)=>{
        button(controls,directions[i],icon).onclick=()=>move(5+i);
      });
    }
    hatchLabel.style.display=['area','stack','column','bar','donut'].includes(model.type)?'flex':'none';
    hatchText.textContent=Tools.lang()==='de'?'Schraffuren':'Hatching';
    drawLegend();
    refresh();
  }
  function drawLegend(){
    legend.replaceChildren();
    model.series.forEach((s,i)=>{
      const b=node('button',legend);
      b.type='button';
      b.setAttribute('aria-pressed',String(!hidden.has(s.id)));
      if(model.type!=='heat'){
        const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
        icon.setAttribute('width',48);
        icon.setAttribute('height',18);
        icon.setAttribute('aria-hidden','true');
        sample(icon,styleAt(i),model.type,patterned(),getComputedStyle(host).getPropertyValue('--surface').trim());
        b.append(icon);
      }
      node('span',b,s.name);
      b.onclick=()=>{
        if(hidden.has(s.id))hidden.delete(s.id);
        else if(hidden.size===model.series.length-1)hidden.clear();
        else hidden.add(s.id);
        refresh();
      };
    });
  }
  async function exportFile({format:kind,scope:extent='view'}){
    const ticket=epoch, filename='chart-'+model.type+'.'+kind;
    const lib=await engine();
    if(disposed||ticket!==epoch)return;
    const all=extent==='filtered';
    const data=slice(all);
    const width=1000,height=500;
    const zoom=all?1:scale;
    const scratch=lib.init(null,null,{renderer:'svg',ssr:true,width,height});
    let raw;
    try{
      scratch.setOption(option(data,width,height));
      raw=scratch.renderToSVGString();
    }finally{scratch.dispose();}
    const title=model.title+' · '+data.labels[0]+(data.labels.length>1?' – '+data.labels.at(-1):'')+' · '+model.unit;
    const columns=model.balance||model.type==='donut'?2:3;
    const h=height+120+(model.type==='heat'?0:Math.ceil(data.rows.length/columns)*34);
    const root=document.createElementNS('http://www.w3.org/2000/svg','svg');
    root.setAttribute('width',width);root.setAttribute('height',h);root.setAttribute('viewBox','0 0 '+width+' '+h);
    function add(tag,attrs,content){
      const el=document.createElementNS(root.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      if(content)el.textContent=content;
      root.append(el);
    }
    const fg=getComputedStyle(host).color;
    add('rect',{width,height:h,fill:getComputedStyle(host).getPropertyValue('--surface').trim()});
    const font={'font-family':'sans-serif','font-size':18,fill:fg};
    add('text',{...font,x:24,y:36,'font-size':24},title);
    const graphic=new DOMParser().parseFromString(raw,'image/svg+xml').documentElement;
    if(graphic.localName!=='svg'||graphic.querySelector('script,foreignObject,image'))throw Error('SVG');
    graphic.setAttribute('y',55);graphic.setAttribute('width',width);
    graphic.setAttribute('viewBox',[(all?0:offset)*width/zoom,(all?0:vertical)*height/zoom,width/zoom,height/zoom].join(' '));
    root.append(graphic);
    if(model.type!=='heat')data.rows.forEach((s,i)=>{
      const x=24+i%columns*(960/columns),y=height+80+Math.floor(i/columns)*34;
      add('g',{transform:'translate('+x+' '+(y-15)+')'});
      sample(root.lastElementChild,s,model.type,patterned(),getComputedStyle(host).getPropertyValue('--surface').trim());
      add('text',{...font,x:x+56,y},seriesName(s)+(snapshot()?' · '+format(s.values[0]):'')+
        (model.type==='donut'?' · '+Tools.fmt(100*s.values[0]/sum(data.rows.map(r=>r.values[0])),1)+' %':''));
    });
    add('text',{...font,x:24,y:h-16,'font-size':14},model.credit);
    const svg=new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml'});
    let blob=svg;
    if(kind==='png'){
      const img=new Image(),url=URL.createObjectURL(svg);
      try{
        img.src=url;await img.decode();
        const canvas=document.createElement('canvas');
        canvas.width=width*2;canvas.height=h*2;
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        blob=await Tools.canvasBlob(canvas);
      }finally{URL.revokeObjectURL(url);}
    }
    if(!disposed&&ticket===epoch&&blob)return new File([blob],filename,{type:blob.type});
  }
  for(const kind of ['svg','png']){
    button(downloads,kind.toUpperCase(),Tools.icon('download')).onclick=async()=>{
      try{
        const file=await exportFile({format:kind,scope:scope.value});
        if(file)Tools.download(file);
      }catch{status.textContent=words[13];}
    };
  }
  // One-finger swipes leave vertical page scrolling to the browser.
  let drag;
  viewport.style.touchAction='pan-y pinch-zoom';
  viewport.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};});
  viewport.addEventListener('pointercancel',()=>{drag=null;});
  viewport.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag=null;
    if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy))move(dx>0?2:3);
  });
  reading.addEventListener('keydown',e=>{
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-slice(false).labels.length,ArrowDown:slice(false).labels.length}[e.key];
    if(step){e.preventDefault();inspect(selected+step);}
    if(e.key==='Escape')reading.blur();
  });
  const observer=new ResizeObserver(paint);
  observer.observe(viewport);
  update(initial);
  engine().then(lib=>{api=lib;paint();}).catch(()=>{status.textContent=words[12];});
  return {update,exportFile,resetView:()=>move(4),view:()=>({start,size,scale,offset,vertical,hidden:[...hidden]}),
    destroy(){disposed=true;epoch++;observer.disconnect();cancelAnimationFrame(raf);chart?.dispose();host.replaceChildren();}};
}
window.Charts={create,types,single};
})();
