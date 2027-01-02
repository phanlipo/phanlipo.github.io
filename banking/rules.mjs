// Literal words and phrases only. Never evaluate patterns from imported files.
// Generic terms and the app's original merchant list. Personal rules live in the vault.
export const starter=[
  ['food','rewe','edeka','aldi','lidl','kaufland','supermarkt','netto markt','lebensmittel','bäckerei','metzgerei','getränkemarkt'],
  ['home','miete','stadtwerke','stromabschlag','hausverwaltung','nebenkosten','stromrechnung','rundfunkbeitrag'],
  ['transport','deutsche bahn','tankstelle','shell','aral','deutschlandticket','parkhaus','parkautomat','fahrkarte'],
  ['salary','gehalt','lohnzahlung'],
  ['insurance','versicherung','krankenkasse'],
  ['media','netflix','spotify','disney plus','streamingdienst'],
  ['membership','mitgliedsbeitrag','vereinsbeitrag','sportverein'],
  ['digital','webhosting','domainregistrierung'],
  ['family','kindergarten','elternbeitrag','kindergeld','schulgeld','kinderbetreuung'],
  ['investment','dividende','sparplan','wertpapierabrechnung','wertpapierkauf','sparplanausführung'],
  ['loan','darlehen','darlehensauszahlung','kreditrate','darlehensrate','tilgungsrate'],
  ['cash','barabhebung','bargeldauszahlung','bargeldabhebung','bargeldbezug'],
  ['fees','entgeltabrechnung','kontoführung','kontoführungsentgelt','kontoführungsgebühr','depotentgelt'],
  ['taxes','finanzamt','kfz steuer','kraftfahrzeugsteuer','einkommensteuer','grundsteuer'],
  ['online','onlinehandel','versandhandel'],
  ['shipping','porto','paketversand'],
  ['clothing','bekleidung','schuhhaus','modehaus'],
  ['drugstore','drogerie','drogeriemarkt'],
  ['dining','restaurant','pizzeria','imbiss','bistro'],
  ['health','apotheke','zahnarzt','physiotherapie'],
  ['household','möbelhaus','baumarkt'],
  ['telecom','mobilfunk','telefonrechnung'],
  ['leisure','kino','theater','fitnessstudio'],
  ['travel','hotel','ferienwohnung','campingplatz'],
  ['pets','tierarzt','tierbedarf']
].map(([category,...keywords])=>({category,keywords,field:'both'}));
starter.push(
  {category:'fees',field:'memo',direction:'expense',keywords:['sollzinsen','sollzins','zinsen']},
  {category:'fees',field:'type',keywords:['entgelt']},
  {category:'food',field:'party',match:'suffix',keywords:['bäckerei','baeckerei','baecker','bäcker']},
  {category:'insurance',field:'both',match:'suffix',keywords:['versicherung','krankenkasse']}
);

export const categoryIds=[...new Set([...starter.map(r=>r.category),'fuel','catering','earnings','other'])];
const normalize=s=>s.toLowerCase().replaceAll('ß','ss').replaceAll('+',' plus ').replaceAll('&',' und ').normalize('NFKD')
  .replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function parseRules(text){
  const doc=JSON.parse(text);
  if(doc?.version!==1||!Array.isArray(doc.rules)||doc.rules.length>200)throw Error('rules');
  let n=0;
  return doc.rules.map(rule=>{
    const {category,keywords,field='both',direction,match}=rule;
    if(!categoryIds.includes(category)||!['party','memo','both','type'].includes(field)||
      (direction!==undefined&&!['income','expense'].includes(direction))||
      (match!==undefined&&match!=='suffix')||
      Object.keys(rule).some(k=>!['category','keywords','field','direction','match'].includes(k))||
      !Array.isArray(keywords)||!keywords.length||(n+=keywords.length)>1000||
      keywords.some(k=>typeof k!=='string'||k.length>80||normalize(k).length<2))throw Error('rules');
    return {category,field,keywords:keywords.map(k=>k.trim()),...(direction?{direction}:{}),...(match?{match}:{})};
  });
}
export function classifier(rules=starter){
  const compiled=rules.map(rule=>({
    ...rule,keywords:rule.keywords.map(label=>({
      label,pattern:(rule.match==='suffix'?'':' ')+normalize(label)+' '
    }))
  }));
  return (row,explain=false)=>{
    const fields={party:' '+normalize(row.party)+' ',memo:' '+normalize(row.memo)+' ',type:' '+normalize(row.type||'')+' '};
    for(const rule of compiled){
      if(rule.direction&&!(rule.direction==='income'?row.amount>0:row.amount<0))continue;
      for(const field of rule.field==='both'?['party','memo']:[rule.field]){
        const value=fields[field];
        const hit=rule.keywords.find(k=>value.includes(k.pattern));
        if(hit)return explain?{category:rule.category,keyword:hit.label}:rule.category;
      }
    }
    return explain?{category:'other',keyword:''}:'other';
  };
}

// Baseline used by existing vaults. Keep it unchanged for comparable percentages.
const previous=[
  ['food',/rewe|edeka|aldi|lidl|kaufland|supermarkt|netto markt/i],
  ['home',/miete|stadtwerke|stromabschlag/i],
  ['transport',/deutsche bahn|tankstelle|shell|aral|deutschlandticket/i],
  ['salary',/gehalt|lohnzahlung/i],
  ['insurance',/versicherung|krankenkasse/i],
  ['media',/netflix|spotify|disney\+/i]
];
export function baseline(row){
  const text=row.party+' '+row.memo;
  return previous.find(([,pattern])=>pattern.test(text))?.[0]||'other';
}

export function impact(entries,original,excluded,custom){
  const classify=classifier(custom);
  const hits=new Map(),open=new Map(),updates=[];
  let total=0,transfers=0,matched=0;
  for(const r of entries){
    const result=classify(r,true);
    if(!r.manual&&result.category!==r.category)updates.push([r,result.category]);
    if(original.has(r)||baseline(r)!=='other')continue;
    total++;
    if(excluded.has(r)){transfers++;continue;}
    if(r.manual)continue;
    if(result.category==='other'){
      const party=r.party.trim();
      if(party)open.set(party,(open.get(party)||0)+1);
      continue;
    }
    matched++;
    const key=JSON.stringify([result.keyword,result.category]);
    if(!hits.has(key))hits.set(key,{...result,count:0});
    hits.get(key).count++;
  }
  return {total,matched,transfers,updates,open:[...open].sort((a,b)=>b[1]-a[1]),hits:[...hits.values()].sort((a,b)=>b.count-a.count)};
}
