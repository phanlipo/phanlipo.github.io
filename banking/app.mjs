import {categoryIds as categories,classifier,starter,parseRules,baseline,impact} from './rules.mjs';
import {chartModel,groupTotals} from './charts.mjs';
import {parse,ledger} from './ledger.mjs';

import {analyse,budget} from './analysis.mjs';
import {exists,unlock,save,hasPasskey,hasPassword,usePasskey,addPassword,awaitingConfirmation} from './vault.mjs';

Tools.i18n({
  de:{
    openParties:'Noch offen · häufigste Zahlungspartner',partnerLabel:'Zahlungspartner',membership:'Mitgliedschaften',digital:'Hosting & IT',
    fuel:'Tanken',catering:'Verpflegung',earnings:'Einkommen',
    family:'Familie',investment:'Geldanlage',loan:'Kredit',cash:'Bargeld',fees:'Bankgebühren',taxes:'Steuern',online:'Onlinehandel',shipping:'Post & Versand',
    clothing:'Kleidung',drugstore:'Drogerie',dining:'Gastronomie',health:'Gesundheit',household:'Haushalt',telecom:'Telefon & Internet',leisure:'Freizeit',travel:'Reisen',pets:'Haustiere',
    draftCount:'{n} Regeln in der Vorschau · {old} aktiv',keyword:'Stichwort',hits:'Anzahl',share:'Anteil',legacy:'Altbestand',removed:'Auszug gelöscht',
    impact:'Basis sind {total} Buchungen in „Sonstiges“ nach den bisherigen Standardregeln, vor Filtern und eigenen Anpassungen. Händlerregeln ordnen {matched} davon zu ({pct}). Kontoinhaber schließen weitere {transfers} aus ({share}). Zusammen {combined}.',
    changes:'Bei Übernahme ändern sich {n} Kategorien. Die Namen schließen insgesamt {extra} zusätzliche Buchungen aus.',
    applyConfirm:'Regeln und Namensliste durch die Vorschau ersetzen und {n} Kategorien ändern? Manuelle Zuordnungen bleiben erhalten.',
    invalidRules:'Ungültiges JSON. Prüfe Felder und Kategorien (max. 256 KiB).',
    removeConfirm:'{label} wirklich löschen? {n} Buchungen werden aus diesem Tresor entfernt. Originaldateien und Sicherungen bleiben erhalten.',
    bioCreate:'Mit Passkey anlegen',bioOpen:'Mit Passkey entsperren',bioAdd:'Passkey einrichten',
    alternate:'Passwort verwenden',backup:'Ersatzpasswort einrichten',added:'Ersatzpasswort gespeichert',enabled:'Passkey eingerichtet',
    bioError:'Passkey nicht verfügbar. Details findest du in der Fehlersuche.',
    bioConfirm:'Passkey bestätigen',bioRetry:'Passkey erstellt. Tippe erneut, um die Einrichtung zu bestätigen.',
    bioUnreadable:'Der Browser konnte den Passkey-Dienst nicht verwenden. Prüfe die Displaysperre und aktualisiere Chrome und die Google Play-Dienste auf Android.',
    bioDenied:'Keine Bestätigung erhalten. Prüfe die Displaysperre und den Passkey-Anbieter und versuche es erneut.',
    bioPrf:'Der Passkey liefert keinen Verschlüsselungsschlüssel (PRF). Wähle einen anderen Passkey-Anbieter mit PRF-Unterstützung.',
    discard:'Nicht gespeicherte Änderungen verwerfen und sperren?',
    create:'Tresor anlegen',open:'Entsperren',password:'Passwort',newPassword:'Neues Passwort (mindestens 10 Zeichen)',wrong:'Entsperren fehlgeschlagen. Prüfe Passwort und Browser.',mismatch:'Die Passwörter stimmen nicht überein.',
    saved:'Lokal gespeichert',saving:'Speichert …',failure:'Nicht gespeichert. Prüfe freien Speicher und andere geöffnete Tabs. Änderungen gehen beim Neuladen verloren.',
    period:'Monatsbudget · {month}',fixed:'Fixkosten (geschätzt)',free:'Frei verfügbar',variable:'Variable Ausgaben',left:'Noch übrig',
    regular:'Wiederkehrend · {n}',internal:'Ausgeschlossene Umbuchungen · {n} Buchungen',quarter:'vierteljährlich',monthlyRate:'monatlich',subscription:'Mögliches Abo',due:'erwartet',paid:'gebucht',
    chartView:'Auswertung',flows:'Geldflüsse',trend:'Monatliche Differenz',heat:'Ausgaben nach Kategorie und Monat',shortfall:'Fehlbetrag',surplus:'Überschuss',
    periodLabel:'Zeitraum',seriesLabel:'Reihe',amountLabel:'Betrag',noSpending:'Keine Ausgaben für diese Auswahl.',
    findCategory:'Kategorie suchen',categoryCount:'Kategorien · {n}',noCategory:'Keine passende Kategorie',
    all:'Alle',income:'Einnahmen',expenses:'Ausgaben',net:'Differenz',monthly:'Monatsvergleich',accounts:'Nach Konto',categories:'Ausgaben nach Kategorie',
    newest:'Neueste zuerst',oldest:'Älteste zuerst',high:'Höchster Betrag',low:'Niedrigster Betrag',
    food:'Lebensmittel',home:'Wohnen',transport:'Mobilität',salary:'Gehalt',insurance:'Versicherungen',media:'Abos',other:'Sonstiges',
    addedRows:'Neu hinzugefügt: {n}',loading:'Lese Datei {n} von {total} …',result:'Zuletzt hinzugefügt: {n} · Überschneidungen: {skip}',count:'{n} Buchungen',
    fail:'Datei {n} nicht übernommen. Format oder Kontodaten prüfen.',line:'Datei {n} nicht übernommen. Zeile {line} prüfen.',
    balance:'Kontostand laut Export',empty:'Keine passenden Buchungen',none:'Keine Ausgaben'
  },
  en:{
    openParties:'Still open · frequent counterparties',partnerLabel:'Counterparty',membership:'Memberships',digital:'Hosting & IT',
    openHelp:'Up to 20 frequent names without a rule. Shares refer to the original Other entries. Review payment providers individually.',
    fuel:'Fuel',catering:'Catering',earnings:'Earnings',
    family:'Family',investment:'Investments',loan:'Loans',cash:'Cash',fees:'Bank fees',taxes:'Taxes',online:'Online shopping',shipping:'Post & shipping',
    clothing:'Clothing',drugstore:'Drugstore',dining:'Dining',health:'Health',household:'Household',telecom:'Phone & internet',leisure:'Leisure',travel:'Travel',pets:'Pets',
    settings:'Settings',ruleTitle:'Categories and transfers',ruleHelp:'Edit individual keywords or replace the entire JSON. The first matching rule wins. Manual categories are preserved.',
    ruleEditor:'Rules (JSON)',undoRules:'Discard changes',ruleFiles:'Load or save JSON file',
    ruleFormat:'Fields and categories',ruleWarning:'The file contains unencrypted rules. The separate list of account holders stays in the vault.',
    ruleSyntax:'keywords contains words or phrases. Set field to party for counterparty, memo for payment details, both for either or type for transaction type. Optional direction restricts matches to income or expense. Set match to suffix to include word endings.',
    exportRules:'Download JSON',importRules:'Load file into editor',owners:'Account holders, one name per line',
    ownerHelp:'An exact counterparty name excludes the transaction even without a matching entry. Leave blank for automatic matching. Names are excluded from rule exports.',
    detailsRules:'Matches by rule',applyRules:'Apply preview',clearRules:'Load default rules',manage:'Manage statements',
    statementHelp:'Transactions shared with other statements are kept. Older imports are grouped by account.',deleteStatements:'Delete all statements',
    draftCount:'{n} rules in preview · {old} active',keyword:'Keyword',hits:'Count',share:'Share',legacy:'Earlier imports',removed:'Statement deleted',
    impact:'Based on {total} transactions in Other under the previous defaults before filters and customisations. Merchant rules assign {matched} ({pct}). Account holders exclude another {transfers} ({share}). Combined {combined}.',
    changes:'Applying changes {n} categories. Names exclude {extra} additional transactions in total.',
    applyConfirm:'Replace rules and names with this preview and change {n} categories? Manual assignments are preserved.',
    invalidRules:'Invalid JSON rules. Check the template and file size (max. 256 KiB).',
    removeConfirm:'Delete {label}? This removes {n} transactions from this vault. Original files and backups are kept.',
    bioCreate:'Create with passkey',bioOpen:'Unlock with passkey',bioAdd:'Set up passkey',
    alternate:'Use password',backup:'Set up backup password',added:'Backup password saved',enabled:'Passkey enabled',
    bioHint:'Confirm your passkey with your face, fingerprint or device PIN. Setup may require two confirmations.',
    warning:'Without a backup password, losing your passkey also means losing access to backups.',
    bioError:'Passkey unavailable. See troubleshooting for details.',
    bioConfirm:'Confirm passkey',bioRetry:'Passkey created. Tap again to confirm setup.',
    bioUnreadable:'The browser could not use the passkey service. Check your screen lock. On Android, update Chrome and Google Play services.',
    bioDenied:'No confirmation received. Check your screen lock and passkey provider and try again.',
    bioPrf:'This passkey did not provide an encryption key (PRF). Choose a different provider with PRF support.',
    discard:'Discard unsaved changes and lock?',
    vault:'Local vault',again:'Repeat password',lock:'Lock',create:'Create vault',open:'Unlock',password:'Password',newPassword:'New password (at least 10 characters)',wrong:'Cannot unlock. Check your password and browser.',mismatch:'Passwords do not match.',
    saved:'Saved locally',saving:'Saving …',failure:'Not saved. Check free space and other tabs. Reloading will lose changes.',
    period:'Monthly budget · {month}',fixed:'Estimated fixed costs',free:'Free budget',variable:'Variable expenses',left:'Remaining',
    regular:'Recurring · {n}',internal:'Excluded transfers · {n} entries',quarter:'quarterly',monthlyRate:'monthly',subscription:'Possible subscription',due:'expected',paid:'booked',
    scope:'Selected account and month, otherwise all accounts in the latest transaction month. Other filters apply only to transaction analysis.',
    advanced:'Search, more filters and sorting',charts:'Charts',title:'Account overview',sub:'Analyse ING and DKB transactions together',source:'Bank statements',choose:'Select CSV files',hint:'Or drop multiple exports here',
    privacy:'Transactions and categories are encrypted in this browser. No uploads. Backups also require the matching passkey or a password you have set up.',filters:'Selection',account:'Account',month:'Month',category:'Category',type:'Transaction type',query:'Name or payment details',from:'From',to:'To',min:'Min. amount (€)',max:'Max. amount (€)',sort:'Sort order',resetFilters:'Reset filters',bookings:'Transactions',date:'Date',details:'Details',amount:'Amount',more:'Show more',
    chartView:'Breakdown',flows:'Cash flow',trend:'Monthly net',heat:'Expenses by category and month',shortfall:'Shortfall',surplus:'Surplus',
    periodLabel:'Period',seriesLabel:'Series',amountLabel:'Amount',noSpending:'No expenses in this selection.',
    findCategory:'Search categories',categoryCount:'Categories · {n}',noCategory:'No matching category',
    all:'All',income:'Income',expenses:'Expenses',net:'Net',monthly:'Monthly comparison',accounts:'By account',categories:'Expenses by category',
    newest:'Newest first',oldest:'Oldest first',high:'Highest amount',low:'Lowest amount',
    food:'Groceries',home:'Housing',transport:'Transport',salary:'Salary',insurance:'Insurance',media:'Subscriptions',other:'Other',
    addedRows:'Added: {n}',loading:'Reading file {n} of {total} …',result:'Last added: {n} · Overlaps: {skip}',count:'{n} transactions',
    fail:'File {n} skipped. Check format and account details.',line:'File {n} skipped. Check line {line}.',
    balance:'Balance from export',empty:'No matching transactions',none:'No expenses'
  }
});
const {$,t} = Tools;
let book=ledger(),custom=starter,owners=[];
let unsaved=false;
let insight=analyse([]), pending=Promise.resolve(), revision=0;
function persist() {
  const id=++revision;
  $('saved').textContent=t('saving');
  $('lock').disabled=true;
  pending=pending.then(()=>save({entries:book.entries,balances:[...book.balances],statements:book.statements,rules:custom,owners})).then(()=>{
    if (revision!==id) return;
    unsaved=false;
    $('saveFailure').textContent='';
    $('saved').textContent=t('saved');
    $('vaultError').textContent='';
    $('lock').disabled=false;
  }).catch(()=>{
    if (revision!==id) return;
    unsaved=true;
    $('saveFailure').textContent=t('failure');
    $('lock').disabled=false;
    $('saved').textContent='';
    $('vaultError').textContent=t('failure');
    Tools.notSaved();
  });
  return pending;
}
function remember(account) {
  if (!accounts.has(account)) accounts.set(account,(accounts.size+1)+' · '+account.slice(0,3)+' •••• '+account.slice(-4));
}
async function logCapabilities() {
  const api=window.PublicKeyCredential;
  try {
    const caps=await api.getClientCapabilities?.();
    Tools.diag.log('passkey browser PRF',String(caps?.['extension:prf']));
    Tools.diag.log('passkey platform UV',String(await api.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch (error) {
    Tools.diag.log('passkey capabilities',error.name);
  }
}
let opened=false;
const supported=!!(window.PublicKeyCredential && navigator.credentials);
function accessControls() {

  const device=opened?!hasPasskey()&&supported:hasPasskey()||(!exists()&&supported);
  $('bio').hidden=!device;
  $('bioHint').hidden=!device;
  $('bioLabel').textContent=t(opened?'bioAdd':exists()?'bioOpen':'bioCreate');
  $('warning').hidden=hasPassword()||(!hasPasskey()&&!device);
  $('alternative').hidden=opened?hasPassword():!device||(exists()&&!hasPassword());
  $('altLabel').textContent=t(opened?'backup':'alternate');
  $('fields').hidden=opened||device;
}
$('alternative').onclick=()=>{
  $('fields').hidden=false;
  $('alternative').hidden=true;
  $('password').focus();
};
$('bio').onclick=()=>authenticate(true);
$('unlock').addEventListener('submit',e=>{
  e.preventDefault();
  authenticate(false);
});
async function authenticate(device) {
  const password=$('password').value;
  if (!device && !hasPassword() && password!==$('again').value) {
    $('vaultError').textContent=t('mismatch');
    return;
  }
  $('openVault').disabled=$('bio').disabled=true;
  $('vaultError').textContent='';
  try {
    if (!$('lock').hidden) {
      if (device) await usePasskey();
      else await addPassword(password);
      $('saved').textContent=t(device?'enabled':'added');
      $('unlock').reset();
      accessControls();
      return;
    }
    const state=device?await usePasskey():await unlock(password);
    if (state) {
      book=ledger(state);
      custom=state.rules??[...(state.custom||[]),...starter];
      owners=state.owners||[];

      $('owners').value=owners.join('\n');
      if(!state.statements)for(const r of book.entries)r.manual=r.category!==baseline(r);
      for (const r of book.entries) remember(r.account);

    } else {
      await persist();
      if (unsaved) return;
    }
    document.querySelector('main').classList.add('cols');
    document.querySelector('[data-i18n="privacy"]').hidden=true;
    $('unlock').reset();
    opened=true;
    $('ruleJson').value=ruleText(custom);
    $('lock').hidden=false;
    $('importCard').hidden=false;
    if (state) $('vaultError').textContent='';
    setup();
    accessControls();
  } catch (error) {
    if (!device) {
      $('vaultError').textContent=t('wrong');
      return;
    }
    accessControls();
    Tools.diag.log('passkey failure',error.name);
    if (awaitingConfirmation()) {
      $('bioLabel').textContent=t('bioConfirm');
      $('vaultError').textContent=t('bioRetry');
    } else if (error.name==='NotReadableError') {
      $('vaultError').textContent=t('bioUnreadable');
      logCapabilities();
    } else {
      const denied=['NotAllowedError','AbortError'].includes(error.name);
      $('vaultError').textContent=t(error.message==='PRF unavailable'?'bioPrf':denied?'bioDenied':'bioError');
    }
  } finally { $('openVault').disabled=$('bio').disabled=false; }
}
$('lock').addEventListener('click',async()=>{
  if (!unsaved || await Tools.confirm(t('discard'))) {
    diagram?.destroy();
    location.reload();
  }
});
let draft=starter,preview;
const ruleText=rules=>JSON.stringify({version:1,rules},null,2);
$('exportRules').onclick=()=>Tools.download(new File([ruleText(draft)],'kontoblick-regeln.json',{type:'application/json'}));
function validateEditor(){
  try{
    const text=$('ruleJson').value;
    if(new Blob([text]).size>256*1024)throw Error();
    draft=parseRules(text);
    $('ruleError').textContent='';
    $('ruleJson').setAttribute('aria-invalid','false');
    $('exportRules').disabled=false;
    return true;
  }catch{
    $('ruleError').textContent=t('invalidRules');
    $('ruleJson').setAttribute('aria-invalid','true');
    $('applyRules').disabled=$('exportRules').disabled=true;
    for(const id of ['ruleStatus','effect','ruleChanges','ruleTable','openList'])$(id).replaceChildren();
    return false;
  }
}
function proposedNames(){
  return [...new Set($('owners').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
}
function previewRules(){
  if(!opened||!validateEditor())return;
  const entries=book.entries;
  const original=analyse(entries).transfers;
  const excluded=analyse(entries,proposedNames()).transfers;
  preview=impact(entries,original,excluded,draft);
  const {total,matched,transfers,updates,hits}=preview;
  const pct=n=>Tools.fmt(total?100*n/total:0,1)+' %';
  $('ruleStatus').textContent=t('draftCount',{n:draft.length,old:custom.length});
  $('effect').textContent=t('impact',{total,matched,pct:pct(matched),transfers,share:pct(transfers),combined:pct(matched+transfers)});
  const host=$('ruleTable');
  host.replaceChildren();
  const table=append(host,'table');
  const header=append(append(table,'thead'),'tr');
  for(const key of ['keyword','category','hits','share'])append(header,'th',t(key)).scope='col';
  const body=append(table,'tbody');
  for(const {keyword,category,count} of hits){
    const tr=append(body,'tr');
    for(const text of [keyword,t(category),String(count),pct(count)])append(tr,'td',text);
  }
  $('openList').replaceChildren();
  const openTable=append($('openList'),'table');
  const head=append(append(openTable,'thead'),'tr');
  for(const key of ['partnerLabel','hits','share'])append(head,'th',t(key)).scope='col';
  const openBody=append(openTable,'tbody');
  for(const [party,count] of preview.open.slice(0,20)){
    const row=append(openBody,'tr');
    for(const text of [party,String(count),pct(count)])append(row,'td',text);
  }
  $('ruleChanges').textContent=t('changes',{n:updates.length,extra:excluded.size-original.size});
  $('applyRules').disabled=busy;
  return preview;
}
let previewTimer;
$('owners').oninput=$('ruleJson').oninput=()=>{
  clearTimeout(previewTimer);
  $('applyRules').disabled=$('exportRules').disabled=true;
  previewTimer=setTimeout(previewRules,180);
};
function editRules(rules){
  $('ruleJson').value=ruleText(rules);
  $('ruleJson').scrollTop=0;
  $('settingsError').textContent='';
  previewRules();
}
$('rulesFile').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file)return;
  try{
    if(file.size>256*1024)throw Error();
    editRules(parseRules(await file.text()));
  }catch{
    $('settingsError').textContent=t('invalidRules');
    $('ruleError').textContent=t('invalidRules');
  }
};
$('clearRules').onclick=()=>editRules(starter);
$('undoRules').onclick=()=>{
  $('owners').value=owners.join('\n');
  editRules(custom);
};
$('applyRules').onclick=async()=>{
  if(!opened||busy)return;
  const proposal=previewRules();
  if(!proposal)return;
  const {updates}=proposal;
  if(!await Tools.confirm(t('applyConfirm',{n:updates.length})))return;
  busy=true;
  const names=proposedNames();
  const before=updates.map(([row])=>row.category);
  const old=custom,oldNames=owners;
  custom=draft;owners=names;
  for(const [row,category] of updates)row.category=category;
  await persist();
  if(unsaved){
    custom=old;owners=oldNames;
    updates.forEach(([row],i)=>{row.category=before[i];});
  }
  busy=false;
  $('settingsError').textContent=unsaved?t('failure'):'';
  setup();
  if(!unsaved)Tools.toast(t('saved'));
};
function settings(){
  $('bankSettings').hidden=!opened;
  if(!opened)return;
  $('ruleCategories').textContent=categories.map(id=>id+' = '+t(id)).join(' · ');
  $('statements').replaceChildren();
  $('deleteStatements').disabled=!book.statements.length;
  for(const s of book.statements){
    const row=append($('statements'),'div','','row');
    const label=[accounts.get(s.account),s.legacy?t('legacy'):'#'+s.id,dayText(s.from)+' – '+dayText(s.to),t('count',{n:s.count})].join(' · ');
    append(row,'span',label);
    const button=append(row,'button',t('ask.delete'),'btn');
    button.setAttribute('aria-label',t('ask.delete')+' '+label);
    button.onclick=()=>removeStatement(s.id,label);
  }
  previewRules();
}
async function removeStatement(id,label){
  if(!opened||busy)return;
  const count=id==null?book.entries.length:book.entries.filter(r=>r.sources.length===1&&r.sources[0]===id).length;
  if(!await Tools.confirm(t('removeConfirm',{label,n:count}),{action:'delete'}))return;
  busy=true;
  const old=book;
  if(id==null)book=ledger();
  else{
    book=ledger({entries:old.entries.map(r=>({...r})),statements:[...old.statements]});
    book.remove(id);
  }
  await persist();
  busy=false;
  if(unsaved){
    book=old;
    $('settingsError').textContent=t('failure');
    return;
  }
  if(!book.entries.length){location.reload();return;}
  accounts.clear();
  for(const r of book.entries)remember(r.account);
  report=null;
  $('status').textContent=$('settingsError').textContent='';
  $('errors').replaceChildren();
  $('filters').reset();
  setup();
  Tools.toast(t('removed'));
}
$('deleteStatements').onclick=()=>removeStatement(null,t('deleteStatements'));
const orders = {
  newest:(a,b)=>b.day.localeCompare(a.day), oldest:(a,b)=>a.day.localeCompare(b.day),
  high:(a,b)=>b.amount-a.amount, low:(a,b)=>a.amount-b.amount
};
const money = n=>Tools.fmt(n/100,2)+' €';
const dayText = iso=>new Date(iso+'T12:00').toLocaleDateString(Tools.locale());
const monthText = m=>new Date(m+'-01T12:00').toLocaleDateString(Tools.locale(),{month:'short',year:'numeric'});
const accounts = new Map();
let limit = 50, busy = false, report;
function append(parent,tag,text='',cls='') {
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=cls;
  parent.append(el);
  return el;
}
function options(select,values,label,all=true) {
  const old=select.value;
  select.replaceChildren();
  if (all) select.add(new Option(t('all'),''));
  for (const value of values) select.add(new Option(label(value),value));
  if (values.includes(old)) select.value=old;
}
function categoryPicker(button,value,onPick,withAll=false){
  return window.Picker.init({
    button,value,onPick,title:()=>t('category'),hint:()=>t('findCategory'),
    count:n=>t('categoryCount',{n}),empty:()=>t('noCategory'),
    items:()=>[
      ...(withAll?[{id:'',name:t('all')}]:[]),
      ...categories.map(id=>({id,name:t(id)}))
    ]
  });
}
const categoryFilter=categoryPicker($('category'),()=>$('category').value,id=>{
  $('category').value=id;
  categoryFilter.update();
  limit=50;
  render();
},true);
function showOverview() {
  if (!$('dashboard').hidden) return;
  $('dashboard').hidden=false;
  $('vaultCard').hidden=$('importCard').hidden=true;
  $('vaultMenu').hidden=$('importMenu').hidden=$('lockMenu').hidden=false;
  $('vaultMenu').append($('vaultControls'));
  document.querySelector('[data-i18n="privacy"]').hidden=false;
  $('lock').classList.remove('btn');
  $('lockMenu').append($('lock'));
  $('importMenu').append($('zone'),$('status'));
  $('dashboard').prepend($('errors'));
  $('errors').hidden=true;
}
function setup() {
  $('prompt').textContent=t(hasPassword()?'password':'newPassword');
  $('password').autocomplete=hasPassword()?'current-password':'new-password';
  $('confirmField').hidden=hasPassword();
  $('openLabel').textContent=t(opened?'backup':exists()?'open':'create');
  insight=analyse(book.entries,owners);
  settings();
  $('zone').classList.toggle('compact',book.entries.length>0);
  if (book.entries.length) showOverview();
  $('balances').replaceChildren();
  for (const [id,s] of book.balances) {
    append($('balances'),'p',accounts.get(id)+' · '+t('balance')+' ('+dayText(s.date)+') · '+money(s.amount));
  }
  options($('account'),[...accounts.keys()],id=>accounts.get(id));
  options($('month'),[...new Set(book.entries.map(r=>r.day.slice(0,7)))].sort().reverse(),monthText);
  options($('type'),[...new Set(book.entries.map(r=>r.type))].sort(),v=>v);
  categoryFilter.update();
  options($('chartKind'),['monthly','categories','flows','trend','heat','accounts'],t,false);
  options($('sort'),Object.keys(orders),t,false);
  if (report) {
    $('status').textContent=t('result',report);
    $('errors').hidden=!report.errors.length;
    $('errors').replaceChildren();
    for (const e of report.errors) append($('errors'),'p',t(e.line?'line':'fail',e));
  }
  render();
}
async function load(files) {
  if (!opened || busy || !files.length) return;
  Tools.diag.log('CSV import started');
  busy=true;
  $('lock').disabled=true;
  $('files').disabled=true;
  report={n:0,skip:0,errors:[]};
  for (const [i,file] of files.entries()) {
    $('status').textContent=t('loading',{n:i+1,total:files.length});
    try {
      const data=parse(await file.arrayBuffer());
      remember(data.account);
      const classify=classifier(custom);
      for(const r of data.entries)r.category=classify(r);
      const skipped=book.add(data);
      report.skip+=skipped;
      report.n+=data.entries.length-skipped;
    } catch (e) {
      report.errors.push({n:i+1,line:/^\d+$/.test(e.message)?e.message:''});
    }
  }
  $('files').value='';
  $('files').disabled=false;
  await persist();
  if (book.entries.length) {
    Tools.menu.close();
    if (!unsaved && !report.errors.length) Tools.toast(t('addedRows',report));
  }
  Tools.diag.log('CSV import finished');
  busy=false;
  setup();
}
function totals(rows) {
  const sums={income:0,expenses:0};
  for (const r of rows) sums[r.amount<0?'expenses':'income']+=Math.abs(r.amount);
  return sums;
}
let diagram;
function drawChart(rows){
  const kind=$('chartKind').value;
  const model=chartModel(kind,rows,{t,monthText,accounts});
  const host=$('diagram');
  if(!model){
    diagram?.destroy();
    diagram=null;
    host.textContent=t(rows.length&&['categories','heat'].includes(kind)?'noSpending':'empty');
    return;
  }
  model.revision=kind+JSON.stringify([model.labels,model.series]);
  if(diagram)diagram.update(model);
  else diagram=window.Charts.create(host,model);
}
$('chartKind').addEventListener('change',render);
function breakdown(title,rows,key,label) {
  const panel=append($('charts'),'details');
  const summary=append(panel,'summary');
  append(summary,'h3',t(title));
  const values=groupTotals(rows,key);
  if(title==='monthly')values.reverse();
  else values.sort((a,b)=>b.expenses-a.expenses);
  if(!values.length)append(panel,'p',t('none'));
  for(const v of values){
    const bucket=append(panel,'div','','bucket');
    append(bucket,'strong',label(v.id));
    for(const side of title==='categories'?['expenses']:['income','expenses']){
      const pair=append(bucket,'div','','pair');
      append(pair,'span',t(side));
      append(pair,'span',money(v[side]));
    }
    if(title==='monthly')append(bucket,'small',t('net')+' '+money(v.income-v.expenses));
  }
}
function renderBudget() {
  const account=$('account').value;
  let latest='';
  for (const r of book.entries) {
    if ((!account || account===r.account) && r.day>latest) latest=r.day;
  }
  const period=$('month').value || latest.slice(0,7);
  const plan=budget(book.entries,insight,account,period);
  $('period').textContent=t('period',{month:monthText(period)});
  $('plan').replaceChildren();
  for (const k of ['income','fixed','free','variable','left']) {
    const box=append($('plan'),'div',t(k));
    append(box,'strong',money(plan[k]),plan[k]<0?'debit':'');
  }
  $('regular').textContent=t('regular',{n:plan.items.length});
  $('series').replaceChildren();
  for (const {last,step,subscription,expected} of plan.items) {
    const row=append($('series'),'p');
    append(row,'strong',last.party+' · '+money(last.amount));
    append(row,'div',[subscription?t('subscription'):'',t(step===1?'monthlyRate':'quarter'),t(expected?'due':'paid'),accounts.get(last.account)].filter(Boolean).join(' · '));
  }
  const internal=[...insight.transfers].filter(r=>(!account||account===r.account)&&r.day.startsWith(period));
  $('internal').textContent=t('internal',{n:internal.length});
  $('transfers').replaceChildren();
  for (const r of internal) append($('transfers'),'p',[dayText(r.day),accounts.get(r.account),r.party,money(r.amount)].join(' · '));
}
function render() {
  if (book.entries.length) renderBudget();
  const matches=Tools.search.query($('query').value);
  const from=$('from').value,to=$('to').value,month=$('month').value;
  const min=Math.round($('min').valueAsNumber*100),max=Math.round($('max').valueAsNumber*100);
  const rows=book.entries.filter(r=>!insight.transfers.has(r)&&
    (!from||r.day>=from)&&(!to||r.day<=to)&&r.day.startsWith(month)&&
    !(r.amount<min||r.amount>max)&&['account','type','category'].every(k=>!$(k).value||$(k).value===r[k])&&
    matches(r.party+' '+r.memo)
  ).sort(orders[$('sort').value]);
  $('count').textContent=rows.length?t('count',{n:rows.length}):t('empty');
  const sums=totals(rows);
  sums.net=sums.income-sums.expenses;
  $('summary').replaceChildren();
  for (const [k,v] of Object.entries(sums)) {
    const box=append($('summary'),'div',t(k));
    append(box,'strong',money(v),k==='expenses'||v<0?'debit':'credit');
  }
  drawChart(rows);
  $('charts').replaceChildren();
  if (rows.length) {
    breakdown('monthly',rows,r=>r.day.slice(0,7),monthText);
    breakdown('categories',rows.filter(r=>r.amount<0),r=>r.category,t);
    breakdown('accounts',rows,r=>r.account,id=>accounts.get(id));
  }
  $('rows').replaceChildren();
  for (const r of rows.slice(0,limit)) {
    const tr=append($('rows'),'tr');
    append(tr,'td',dayText(r.day));
    const details=append(tr,'td',r.party);
    append(details,'small',accounts.get(r.account)+' · '+r.type);
    append(details,'small',r.memo);
    const button=append(append(tr,'td'),'button','','picker-btn');
    button.type='button';
    button.id='rowCategory'+tr.rowIndex;
    button.setAttribute('aria-label',t('category')+' · '+t(r.category)+' · '+r.party);
    categoryPicker(button,()=>r.category,id=>{
      r.category=id;
      r.manual=true;
      persist();
      render();
      previewRules();
    });
    append(tr,'td',money(r.amount),r.amount<0?'debit':'credit');
  }
  $('more').hidden=rows.length<=limit;
}
$('more').addEventListener('click',()=>{limit+=50;render();});
$('filters').addEventListener('submit',e=>e.preventDefault());
$('filters').addEventListener('input',()=>{limit=50;render();});
$('filters').addEventListener('reset',()=>{
  $('category').value='';
  categoryFilter.update();
  setTimeout(()=>{limit=50;render();},0);
});
$('files').addEventListener('change',e=>load([...e.target.files]));
Tools.dropFiles(load,{zone:$('zone'),when:()=>opened&&!busy});
Tools.mcp.register({
  name:'get_formats',title:'Supported bank exports',readOnly:true,
  description:'Lists supported bank CSV formats without reading any files, account information or transactions.',
  execute:()=>({banks:['ING','DKB'],format:'CSV',currency:'EUR'})
});
Tools.diag.info(()=>({webCrypto:!!crypto.subtle}));
Tools.theme.onChange(()=>{if(opened)render();});
Tools.onLang(setup);
setup();

accessControls();
