(() => {
'use strict';
Tools.i18n({
  de:{
    delta:'Gegenüber {year} hat sich die Stromerzeugung um {total} TWh verändert. Größte Änderung bei {source} ({value} TWh).',
    area:'Fläche',line:'Linien',stack:'Gestapelte Säulen',column:'Säulen',bar:'Balken',donut:'Donut',sankey:'Stromflüsse',scatter:'Punkte',heat:'Heatmap',
    wind:'Wind',solar:'Solar',hydro:'Wasser',biofuel:'Bioenergie',other_renewable_exc_biofuel:'Sonstige EE',nuclear:'Kernenergie',coal:'Kohle',gas:'Gas',oil:'Öl',annual:'Jahr'
  },
  en:{
    title:'Power mix',sub:'Electricity generation in Europe · 2000–2025',choose:'Select data',country:'Country',kind:'Chart',until:'Through year',annual:'Year',
    total:'Total (TWh)',renew:'Renewable',fossil:'Fossil',source:'Source',about:'Time series start in 2000. Donut, horizontal bars and flows show the selected year.',
    delta:'Change since {year}: {total} TWh. Largest change: {source} ({value} TWh).',
    area:'Area',line:'Lines',stack:'Stacked columns',column:'Columns',bar:'Bars',donut:'Donut',sankey:'Power flows',scatter:'Scatter',heat:'Heatmap',
    wind:'Wind',solar:'Solar',hydro:'Hydro',biofuel:'Bioenergy',other_renewable_exc_biofuel:'Other renew.',nuclear:'Nuclear',coal:'Coal',gas:'Gas',oil:'Oil'
  }
});
const {$,t}=Tools;
const {sources,data,start}=window.PowerMix;
const names={
  de:['Deutschland','Österreich','Schweiz','Frankreich','Italien','Spanien','Niederlande','Polen','Dänemark','Schweden','Norwegen','Belgien','Portugal','Finnland','Irland'],
  en:['Germany','Austria','Switzerland','France','Italy','Spain','Netherlands','Poland','Denmark','Sweden','Norway','Belgium','Portugal','Finland','Ireland']
};
const countries=Object.keys(data);
let chart;
function state(){
  const country=$('country').value,year=Number($('year').value);
  return {country,year,values:data[country][year-start]};
}
function render(){
  const {country,year,values}=state();
  const type=$('kind').value;
  const history=data[country].slice(0,year-start+1);
  const title=$('country').selectedOptions[0].text;
  const sum=list=>list.reduce((a,b)=>a+b,0);
  const total=sum(values);
  $('current').textContent=year;
  document.querySelector('.year span').textContent=t(window.Charts.single(type)?'annual':'until');
  $('heading').textContent=title+' · '+year;
  $('total').textContent=Tools.fmt(total/1000,2);
  $('clean').textContent=Tools.fmt(100*sum(values.slice(0,5))/total,1)+' %';
  $('fuel').textContent=Tools.fmt(100*sum(values.slice(6))/total,1)+' %';
  const previous=history.at(-2);
  $('change').hidden=!previous;
  if(previous){
    const changes=values.map((v,i)=>v-previous[i]);
    const largest=changes.reduce((best,v,i)=>Math.abs(v)>Math.abs(changes[best])?i:best,0);
    const signed=n=>(n>0?'+':'')+Tools.fmt(n/1000,2);
    $('change').textContent=t('delta',{year:year-1,total:signed(sum(changes)),source:t(sources[largest]),value:signed(changes[largest])});
  }
  const model={
    type,title,unit:'TWh',digits:2,revision:country+year,
    credit:'OWID Energy Data · Rosado, Ritchie, Mathieu & Roser · Ember / Energy Institute · CC BY 4.0',
    labels:history.map((_,i)=>String(start+i)),
    series:sources.map((id,i)=>({
      id,name:t(id),group:t(i<5?'renew':i===5?'nuclear':'fossil'),values:history.map(row=>row[i]/1000)
    }))
  };
  if(chart)chart.update(model);
  else chart=window.Charts.create($('view'),model);
}
function setup(){
  const country=$('country').value||'DEU',kind=$('kind').value||'area';
  $('country').replaceChildren(...countries.map((code,i)=>new Option(names[Tools.lang()][i],code)).sort((a,b)=>a.text.localeCompare(b.text,Tools.locale())));
  $('country').value=country;
  $('kind').replaceChildren(...window.Charts.types.map(k=>new Option(t(k),k)));
  $('kind').value=kind;
  render();
}
for(const key of ['country','kind','year'])$(key).addEventListener('input',render);
Tools.onLang(setup);
Tools.theme.onChange(render);
Tools.mcp.register({
  name:'get_mix',title:'Read electricity mix',readOnly:true,
  description:'Read domestic electricity generation by source in GWh for the selected country and year, including all sources.',
  execute:()=>{
    const {country,year,values}=state();
    return {country,year,generationGWh:Object.fromEntries(sources.map((s,i)=>[s,values[i]]))};
  }
});
setup();
})();
