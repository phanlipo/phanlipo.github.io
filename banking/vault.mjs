const storage='banking.vault.v1';
const encode = bytes => {
  let str='';
  for (let i=0;i<bytes.length;i+=8192) str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
};
const decode = value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const utf=new TextEncoder();
let record=Tools.load(storage,null), key, salt;
export const exists=()=>!!record;
export async function unlock(password) {
  salt=record?decode(record.salt):crypto.getRandomValues(new Uint8Array(16));
  const material=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
  const derived=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},
    material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  let state;
  if (record) {
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(record.iv)},derived,decode(record.data));
    state=JSON.parse(new TextDecoder().decode(bytes));
  }
  key=derived;
  return state;
}
export async function save(state) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(JSON.stringify(state)));
  const next={iv:encode(iv),salt:encode(salt),data:encode(new Uint8Array(bytes))};
  // Do not overwrite another tab's changes.
  if (Tools.load(storage,null)?.iv!==record?.iv || !Tools.save(storage,next)) throw Error();
  record=next;
}
