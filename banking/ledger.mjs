const headers = {
  ING: 'Buchung;Wertstellungsdatum;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Referenz;Saldo;Währung;Betrag;Währung',
  DKB: 'Buchungsdatum;Wertstellung;Status;Zahlungspflichtige*r;Zahlungsempfänger*in;Verwendungszweck;Umsatztyp;IBAN;Betrag (€);Gläubiger-ID;Mandatsreferenz;Kundenreferenz'
};

function csv(text) {
  const rows = [];
  let row = [], value = '', quoted = false, closed = false, line = 1, start = 1;
  for (const c of text.replace(/\r\n?/g, '\n') + '\n') {
    if (quoted) {
      if (c === '"') { quoted = false; closed = true; }
      else value += c;
    } else if (c === ';' || c === '\n') {
      row.push(value.trim());
      value = '';
      closed = false;
      if (c === '\n') {
        if (row.some(Boolean)) rows.push({line:start, fields:row});
        row = [];
        start = line + 1;
      }
    } else if (c === '"' && (closed || !value)) {
      if (closed) value += '"';
      quoted = true;
      closed = false;
    } else if (closed || c === '"') throw Error(String(start));
    else value += c;
    if (c === '\n') line++;
  }
  if (quoted) throw Error(String(start));
  return rows;
}

function cents(value) {
  if (!/^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) throw Error();
  const [whole, fraction=''] = value.replaceAll('.', '').split(',');
  const n = Number(whole + fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(n)) throw Error();
  return n;
}

function date(value) {
  const [,d,m,y] = /^(\d\d)\.(\d\d)\.(\d{4}|\d\d)$/.exec(value) || [];
  const iso = [y.padStart(4,'20'),m,d].join('-');
  if (!new Date(iso).toISOString().startsWith(iso)) throw Error();
  return iso;
}

export function parse(bytes) {
  let text;
  try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
  catch { text = new TextDecoder('windows-1252').decode(bytes); }
  const rows = csv(text);
  const index = rows.findIndex(({fields}) => ['Buchung','Buchungsdatum'].includes(fields[0]));
  const header = rows[index]?.fields;
  const bank = Object.keys(headers).find(k => headers[k] === header?.join(';') && header.length === headers[k].split(';').length);
  if (!bank || index < 1 || index === rows.length-1) throw Error('format');
  const ing = bank === 'ING';
  const meta = rows.slice(0,index);
  const iban = meta.find(r => r.fields[0] === (ing ? 'IBAN' : 'Girokonto'))?.fields[1]?.replace(/\s/g,'');
  if (!/^DE\d{20}$/.test(iban)) throw Error('account');
  const account = bank+' '+iban;
  const balance = meta.find(r => ing ? r.fields[0] === 'Saldo' : r.fields[0].startsWith('Kontostand vom'));
  let snapshot;
  if (balance) {
    try {
      const asOf = ing ? meta.find(r=>r.fields[0]==='Zeitraum').fields[1].split(' - ').pop()
        : balance.fields[0].slice(15).replace(/:$/,'');
      snapshot = {date:date(asOf), amount:cents(balance.fields[1].replace(/\s*€$/,''))};
    } catch { throw Error(String(balance.line)); }
  }
  const entries = rows.slice(index+1).map(({fields:f,line}) => {
    try {
      if (f.length !== header.length || (ing ? f[7] !== 'EUR' || f[9] !== 'EUR' : f[2] !== 'Gebucht')) throw Error();
      const amount = cents(f[8]);
      const day = date(f[0]), valueDay = date(f[1]);
      const party = ing ? f[2] : amount < 0 ? f[4] : f[3];
      const type = ing ? f[3] : f[6], memo = ing ? f[4] : f[5];
      const details = ing ? [f[5],cents(f[6])] : [...f.slice(3,5),f[7],...f.slice(9)];
      const key = JSON.stringify([account,day,valueDay,amount,party,type,memo,...details]);
      return {account,day,amount,party,type,memo,key,peer:ing?'':f[7].replace(/\s/g,'')};
    } catch { throw Error(String(line)); }
  });
  return {account,snapshot,entries};
}

export function ledger(state={}) {
  const balances=new Map(),entries=state.entries||[],statements=state.statements||[];
  let next=1;
  function index(){
    balances.clear();
    for(const s of statements){
      next=Math.max(next,s.id+1);
      const old=balances.get(s.account);
      if(s.snapshot&&(!old||old.date<=s.snapshot.date))balances.set(s.account,s.snapshot);
    }
  }
  function statement(account,snapshot,rows,legacy=false){
    const dates=rows.map(r=>r.day).sort();
    return {account,snapshot,legacy,id:next++,from:dates[0],to:dates.at(-1),count:rows.length};
  }
  // Old vaults did not record file boundaries. Keep one removable group per account.
  if(!state.statements){
    const old=new Map(state.balances);
    for(const account of new Set(entries.map(r=>r.account))){
      const rows=entries.filter(r=>r.account===account);
      const s=statement(account,old.get(account),rows,true);
      statements.push(s);
      for(const row of rows)row.sources=[s.id];
    }
  }
  index();
  function add({account,snapshot,entries:rows}){
    if(!rows.length)return 0;
    const s=statement(account,snapshot,rows);
    const existing=new Map(),seen=new Map();
    for(const r of entries){
      if(!existing.has(r.key))existing.set(r.key,[]);
      existing.get(r.key).push(r);
    }
    let skipped=0;
    const members=[];
    for(const r of rows){
      const i=seen.get(r.key)||0;
      seen.set(r.key,i+1);
      const match=existing.get(r.key)?.[i];
      if(match){skipped++;members.push(match);}
      else{r.sources=[];entries.push(r);members.push(r);}
    }
    // A repeat of the very same statement should not create a second copy.
    if(skipped===rows.length&&statements.some(prev=>prev.account===account&&prev.count===rows.length&&
      JSON.stringify(prev.snapshot)===JSON.stringify(snapshot)&&members.every(r=>r.sources.includes(prev.id))))return skipped;
    statements.push(s);
    for(const row of members)row.sources.push(s.id);
    index();
    return skipped;
  }
  function remove(id){
    const i=statements.findIndex(s=>s.id===id);
    if(i<0)return;
    statements.splice(i,1);
    for(let j=entries.length-1;j>=0;j--){
      const r=entries[j];
      r.sources=r.sources.filter(n=>n!==id);
      if(!r.sources.length)entries.splice(j,1);
    }
    index();
  }
  return {add,remove,entries,balances,statements};
}
