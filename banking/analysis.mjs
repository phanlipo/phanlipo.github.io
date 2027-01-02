const month = day => Number(day.slice(0,4))*12 + Number(day.slice(5,7));
const iban = r => r.account.slice(4);
const normal = s => s.trim().toLowerCase().replace(/\s+/g,' ');

function linked(a,b) {
  if (a.account===b.account || Math.abs(Date.parse(a.day)-Date.parse(b.day))>3*86400000) return false;
  if (a.peer || b.peer) return (!a.peer || a.peer===iban(b)) && (!b.peer || b.peer===iban(a));
  return /umbuchung|eigenübertrag|kontoübertrag/i.test(a.memo) && normal(a.memo)===normal(b.memo);
}

const ownerKey=s=>normal(s).split(/[,\s]+/).filter(Boolean).sort().join(' ');
export function analyse(entries,owners=[]) {
  const names=new Set(owners.map(ownerKey).filter(Boolean));
  // Match only mutually unique pairs, before applying date or account filters.
  const amounts=new Map(), candidates=new Map(), transfers=new Set();
  for (const r of entries) {
    if (!amounts.has(r.amount)) amounts.set(r.amount,[]);
    amounts.get(r.amount).push(r);
  }
  for (const r of entries) {
    const matches=(amounts.get(-r.amount)||[]).filter(s=>linked(r,s));
    if (r.amount && matches.length===1) candidates.set(r,matches[0]);
  }
  for (const [r,s] of candidates) if (candidates.get(s)===r) transfers.add(r);

  // Optional explicit rule for transfers to accounts without a matching export.
  for(const r of entries)if(r.party&&names.has(ownerKey(r.party)))transfers.add(r);
  const groups=new Map(), series=[];
  for (const r of entries) {
    if (transfers.has(r) || !r.party || !r.amount) continue;
    const id=JSON.stringify([r.account,normal(r.party),r.amount]);
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(r);
  }
  for (const rows of groups.values()) {
    rows.sort((a,b)=>a.day.localeCompare(b.day));
    let run=[], step=0;
    function finish() {
      if (run.length>=3) series.push({rows:run,step});
    }
    for (const r of rows) {
      const prev=run.at(-1);
      const gap=prev && month(r.day)-month(prev.day);
      const drift=prev && Math.abs(Number(r.day.slice(-2))-Number(prev.day.slice(-2)));
      if (prev && [1,3].includes(gap) && (!step || gap===step) && drift<=6) {
        step=gap;
        run.push(r);
      } else {
        finish();
        run=[r];
        step=0;
      }
    }
    finish();
  }
  return {transfers,series};
}

export function budget(entries,{transfers,series},account,period) {
  const target=month(period);
  const items=[], fixedRows=new Set();
  let income=0,fixed=0,variable=0;
  for (const {rows,step} of series) {
    if (account && rows[0].account!==account) continue;
    const past=rows.filter(r=>month(r.day)<=target);
    const last=past.at(-1);
    if (!last) continue;
    const age=target-month(last.day);
    // Forecast only the next due payment. Later missing payments end the series.
    if (age && (age!==step || last!==rows.at(-1))) continue;
    const subscription=last.amount<0 && (last.category==='media'||/abo\b|subscription|mitgliedschaft/i.test(last.memo));
    items.push({last,step,subscription,expected:age>0});
    if (last.amount<0) {
      fixed-=last.amount;
      if (!age) fixedRows.add(last);
    }
  }
  for (const r of entries) {
    if (transfers.has(r) || (account && account!==r.account) || month(r.day)!==target) continue;
    if (r.amount>0) income+=r.amount;
    else if (!fixedRows.has(r)) variable-=r.amount;
  }
  return {items,income,fixed,variable,free:income-fixed,left:income-fixed-variable};
}
