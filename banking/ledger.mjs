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

export function ledger() {
  const counts = new Map(), balances = new Map(), entries = [];
  function add(file) {
    const {account,snapshot} = file;
    if (snapshot && (!balances.has(account) || balances.get(account).date <= snapshot.date)) balances.set(account,snapshot);
    // Keep the highest multiplicity seen in one export, independent of file order.
    const seen = new Map();
    let skipped = 0;
    for (const item of file.entries) {
      const n = (seen.get(item.key) || 0) + 1;
      seen.set(item.key,n);
      if (n <= (counts.get(item.key) || 0)) { skipped++; continue; }
      counts.set(item.key,n);
      entries.push(item);
    }
    return skipped;
  }
  return {add,entries,balances};
}
