// Inputs are already filtered and exclude transfers. Aggregate in integer cents.
export function groupTotals(rows,key){
  const groups=new Map();
  for(const row of rows){
    const id=key(row);
    if(!groups.has(id))groups.set(id,{id,income:0,expenses:0});
    groups.get(id)[row.amount<0?'expenses':'income']+=Math.abs(row.amount);
  }
  return [...groups.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

export function balanceFlow(rows,t){
  const net=rows.reduce((n,r)=>n+(r.incoming?r.cents:-r.cents),0);
  if(!net)return rows;
  const cents=Math.abs(net);
  return [...rows,{id:'balance',incoming:net<0,name:t(net<0?'shortfall':'surplus'),cents,values:[cents/100],color:'#868e99'}];
}

// Fixed rainbow slots keep categories recognisable across filters and chart types.
const categoryStyles={home:8,food:2,insurance:10,media:11,transport:6,salary:5,other:3,clothing:9,drugstore:4,dining:1,health:0,household:7,telecom:6,leisure:11,travel:10,pets:2};

export function chartModel(kind,rows,{t,monthText,accounts}){
  if(!rows.length)return null;
  const month=r=>r.day.slice(0,7);
  const months=groupTotals(rows,month);
  const period=[...new Set([months[0].id,months.at(-1).id])].map(monthText).join(' – ');
  const model={title:t(kind),unit:'€',digits:2,credit:t('title'),resetSeriesOnTypeChange:true,labels:[period],
    columns:[t('periodLabel'),t('seriesLabel'),t('amountLabel')]};
  const byCategory=groupTotals(rows,r=>r.category);
  const expenses=byCategory.filter(g=>g.expenses);
  if(kind==='flows'){
    const series=['income','expenses'].flatMap(side=>byCategory.filter(g=>g[side]).map(g=>({
      id:side+'-'+g.id,styleIndex:categoryStyles[g.id],name:t(g.id),incoming:side==='income',cents:g[side],values:[g[side]/100]
    })));
    return series.length?{...model,type:'sankey',series,balance:visible=>balanceFlow(visible,t),
      directions:[t('income'),t('expenses')]}:null;
  }
  if(kind==='categories'){
    return expenses.length?{...model,type:'donut',series:expenses.map(g=>({
      id:g.id,styleIndex:categoryStyles[g.id],name:t(g.id),values:[g.expenses/100]
    }))}:null;
  }
  const groups=kind==='accounts'?groupTotals(rows,r=>r.account):months;
  if(kind==='accounts'){
    const numbers=new Map([...accounts.keys()].map((id,i)=>[id,i+1]));
    groups.sort((a,b)=>numbers.get(a.id)-numbers.get(b.id));
    model.labels=groups.map(g=>t('account')+' '+numbers.get(g.id));
    model.columns[0]=t('account');
  }else model.labels=months.map(g=>monthText(g.id));
  if(kind==='trend')return {...model,type:'line',series:[{id:'net',styleIndex:8,name:t('net'),values:months.map(g=>(g.income-g.expenses)/100)}]};
  if(kind==='heat'){
    const amounts=new Map(groupTotals(rows,r=>month(r)+'/'+r.category).map(g=>[g.id,g.expenses]));
    return expenses.length?{...model,type:'heat',series:expenses.map(g=>({
      id:g.id,name:t(g.id),values:months.map(m=>(amounts.get(m.id+'/'+g.id)||0)/100)
    }))}:null;
  }
  return {...model,type:'column',series:['income','expenses'].map(side=>({
    id:side,styleIndex:side==='income'?5:0,name:t(side),values:groups.map(g=>g[side]/100)
  }))};
}
