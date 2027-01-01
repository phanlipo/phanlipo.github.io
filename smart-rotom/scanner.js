/* global importScripts, ort */
'use strict';
const url='https://huggingface.co/phanlipo/pokemon-classifier-onnx/resolve/main/onnx/model_quantized.onnx?download=true';
const hash='6f49bde0c6c685a174dcab1feef41914f074f27278638140ac78a14bbeab578f';
let session;
async function readDownload(response){
  if(!response.body)return response.arrayBuffer();
  const data=new Uint8Array(89346040);
  const reader=response.body.getReader();
  let offset=0,last=-1;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    data.set(value,offset);
    offset+=value.length;
    const percent=Math.floor(100*offset/data.length);
    if(percent!==last)postMessage({percent});
    last=percent;
  }
  if(offset!==data.length)throw Error('invalid');
  return data.buffer;
}
async function load(cache,file,download){
  const cached=!file && await cache?.match(url);
  if(!cached && !file && !download)return false;
  const response=cached || (file ? new Response(file) : await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'}));
  if(!response.ok)throw Error('download');
  const bytes=cached||file ? await response.arrayBuffer() : await readDownload(response);
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(sum,b=>b.toString(16).padStart(2,'0')).join('')!==hash){
    if(cached)await cache.delete(url);
    throw Error('invalid');
  }
  if(!cached){
    try{await cache.put(url,new Response(bytes));}catch{postMessage({warning:true});}
  }
  postMessage({state:'loading'});
  if(session)return true;
  if(!self.ort)importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths={
    mjs:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs',location.href).href,
    wasm:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm',location.href).href
  };
  session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});
  return true;
}
onmessage=async({data:{pixels,file,download,remove}})=>{
  try{
    const cache=await caches.open('smart-rotom-models').catch(()=>null);
    if(remove){
      if(!cache)throw Error();
      await cache.delete(url);
      await session?.release();
      session=null;
      return postMessage({done:'removed'});
    }
    if((!session||file) && !await load(cache,file,download))return postMessage({ask:true});
    if(!pixels)return postMessage({done:'ready'});
    postMessage({state:'running'});
    const {logits}=await session.run({pixel_values:new ort.Tensor('float32',pixels,[1,3,224,224])});
    const max=Math.max(...logits.data);
    const scores=Array.from(logits.data,v=>Math.exp(v-max));
    const total=scores.reduce((a,b)=>a+b);
    const hits=scores.map((v,i)=>[i,v/total]).sort((a,b)=>b[1]-a[1]).slice(0,3);
    postMessage({done:'result',hits});
  }catch(e){
    postMessage({error:e.message==='invalid'?'invalid':'failed'});
  }
};
