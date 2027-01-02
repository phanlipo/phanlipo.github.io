// Local encrypted JSON vault. See PASSKEYS.md for integration and recovery.
const encode = bytes => {
  let str='';
  for (let i=0;i<bytes.length;i+=8192) str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
};
const decode = value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const utf=new TextEncoder();
const random=n=>crypto.getRandomValues(new Uint8Array(n));

export function createPasskeyVault({appName, storage}) {
  if (!appName?.trim() || !storage?.trim()) throw new TypeError('Expected appName and storage');
  let record=Tools.load(storage,null), key, access;
  const exists=()=>!!record;
  const hasPasskey=()=>!!record?.passkey;
  const hasPassword=()=>!!record?.salt;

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
  async function unlock(password) {
    if (record && !hasPassword()) throw Error('No password configured');
    const salt=record?decode(record.salt):random(16);
    const derived=await passwordKey(password,salt);
    if (record) return read(record.fallback?await unwrap(derived,record.fallback):derived);
    key=derived;
    access={salt:encode(salt)};
  }
  async function addPassword(password) {
    if (!record || !key || hasPassword()) throw Error('Cannot add password');
    const salt=random(16);
    const fallback=await wrap(await passwordKey(password,salt));
    commit({...record,salt:encode(salt),fallback});
  }
  let pendingPasskey;
  async function request(method,publicKey) {
    try {
      const credential=await navigator.credentials[method]({publicKey});
      Tools.diag.log('passkey',method,'ok');
      return credential;
    } catch (error) {
      Tools.diag.log('passkey',method,error.name);
      throw error;
    }
  }
  async function deviceKey({id,input}) {
    const credential=await request('get',{
      challenge:random(32),userVerification:'required',
      allowCredentials:[{type:'public-key',id:decode(id)}],
      extensions:{prf:{eval:{first:decode(input)}}}
    });
    const secret=credential.getClientExtensionResults().prf?.results?.first;
    if (secret?.byteLength!==32) {
      Tools.diag.log('passkey get missing PRF output');
      throw new Error('PRF unavailable');
    }
    return crypto.subtle.importKey('raw',secret,'AES-GCM',false,['wrapKey','unwrapKey']);
  }
  async function register() {
    const options={
      challenge:random(32),rp:{id:location.hostname,name:appName},
      user:{id:random(32),name:appName,displayName:appName},
      pubKeyCredParams:[-7,-257].map(alg=>({type:'public-key',alg})),
      authenticatorSelection:{residentKey:'required',requireResidentKey:true,userVerification:'required'}
    };
    // Some authenticators need opt-in at creation. Only retry if the provider failed to read the request.
    let credential;
    try {
      credential=await request('create',{...options,extensions:{prf:{}}});
    } catch (error) {
      if (error.name!=='NotReadableError') throw error;
      Tools.diag.log('passkey retry create without extensions');
      credential=await request('create',{...options,challenge:random(32)});
    }
    Tools.diag.log('passkey create PRF',String(credential.getClientExtensionResults().prf?.enabled));
    return {id:encode(new Uint8Array(credential.rawId)),input:encode(random(32))};
  }
  function awaitingConfirmation() { return !!pendingPasskey; }
  async function usePasskey() {
    if (record?.passkey) return read(await unwrap(await deviceKey(record.passkey),record.passkey.box));
    if (record && !key) throw Error('Unlock before adding a passkey');
    // Registration metadata can be absent. Only an actual PRF result is sufficient.
    pendingPasskey ??= await register();
    const passkey=pendingPasskey;
    let kek;
    try {
      kek=await deviceKey(passkey);
    } catch (error) {
      // A second user gesture may be needed. Retry the assertion without creating duplicates.
      if (error.name!=='NotAllowedError' && error.name!=='AbortError') pendingPasskey=undefined;
      throw error;
    }
    pendingPasskey=undefined;
    if (!record) key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
    passkey.box=await wrap(kek);
    if (record) commit({...record,passkey});
    else access={passkey};
  }
  function commit(next) {
    if (JSON.stringify(Tools.load(storage,null))!==JSON.stringify(record) || !Tools.save(storage,next)) throw Error();
    record=next;
  }
  async function save(state) {
    const iv=random(12);
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf.encode(JSON.stringify(state)));
    commit({...record||access,iv:encode(iv),data:encode(new Uint8Array(bytes))});
  }

  return { exists, hasPasskey, hasPassword, unlock, usePasskey, awaitingConfirmation, addPassword, save };
}
