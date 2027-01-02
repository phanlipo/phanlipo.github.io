const storage='banking.vault.v1';
const encode = bytes => {
  let str='';
  for (let i=0;i<bytes.length;i+=8192) str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
};
const decode = value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const utf=new TextEncoder();
const random=n=>crypto.getRandomValues(new Uint8Array(n));
let record=Tools.load(storage,null), key, access;
export const exists=()=>!!record;
export const hasPasskey=()=>!!record?.passkey;
export const hasPassword=()=>!!record?.salt;

async function passwordKey(password,salt) {
  const material=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},
    material,{name:'AES-GCM',length:256},true,['encrypt','decrypt','wrapKey','unwrapKey']);
}
async function wrap(kek) {
  const iv=random(12);
  const bytes=await crypto.subtle.wrapKey('raw',key,kek,{name:'AES-GCM',iv});
  return {iv:encode(iv),data:encode(new Uint8Array(bytes))};
}
function unwrap(kek,box) {
  return crypto.subtle.unwrapKey('raw',decode(box.data),kek,{name:'AES-GCM',iv:decode(box.iv)},
    'AES-GCM',true,['encrypt','decrypt']);
}
async function read(candidate) {
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(record.iv)},candidate,decode(record.data));
  const state=JSON.parse(new TextDecoder().decode(bytes));
  key=candidate;
  return state;
}
export async function unlock(password) {
  const salt=record?decode(record.salt):random(16);
  const derived=await passwordKey(password,salt);
  if (record) return read(record.fallback?await unwrap(derived,record.fallback):derived);
  key=derived;
  access={salt:encode(salt)};
}
export async function addPassword(password) {
  const salt=random(16);
  const fallback=await wrap(await passwordKey(password,salt));
  commit({...record,salt:encode(salt),fallback});
}
async function deviceKey({id,input}) {
  const credential=await navigator.credentials.get({publicKey:{
    challenge:random(32),userVerification:'required',
    allowCredentials:[{type:'public-key',id:decode(id)}],
    extensions:{prf:{eval:{first:decode(input)}}}
  }});
  const secret=credential.getClientExtensionResults().prf?.results?.first;
  if (!secret || secret.byteLength!==32) throw Error();
  return crypto.subtle.importKey('raw',secret,'AES-GCM',false,['wrapKey','unwrapKey']);
}
export async function usePasskey() {
  if (record?.passkey) return read(await unwrap(await deviceKey(record.passkey),record.passkey.box));
  const credential=await navigator.credentials.create({publicKey:{
    challenge:random(32),rp:{name:'Kontoblick'},
    user:{id:random(32),name:'Kontoblick',displayName:'Kontoblick'},
    pubKeyCredParams:[-7,-257].map(alg=>({type:'public-key',alg})),
    authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'},
    extensions:{prf:{}}
  }});
  if (!credential.getClientExtensionResults().prf?.enabled) throw Error();
  const passkey={id:encode(new Uint8Array(credential.rawId)),input:encode(random(32))};
  // Verify a separate assertion before relying on this passkey.
  const kek=await deviceKey(passkey);
  if (!record) key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  passkey.box=await wrap(kek);
  if (record) commit({...record,passkey});
  else access={passkey};
}
function commit(next) {
  if (JSON.stringify(Tools.load(storage,null))!==JSON.stringify(record) || !Tools.save(storage,next)) throw Error();
  record=next;
}
export async function save(state) {
  const iv=random(12);
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(JSON.stringify(state)));
  commit({...record||access,iv:encode(iv),data:encode(new Uint8Array(bytes))});
}
