'use strict';
/* global ort */
importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
ort.env.wasm.wasmPaths={
  mjs:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs',self.location.href).href,
  wasm:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm',self.location.href).href
};
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;

const birdnet='https://huggingface.co/tphakala/BirdNET-v2.4/resolve/c1c306dce2171b67c87b6442dd6f5f973da00c08/';
const perchBase='https://huggingface.co/tphakala/Perch-v2/resolve/d1eca4ca7e1fd0f65f50eba85fd58ce91b75219c/';
async function download(url,limit){
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(900000)});
  if(!res.ok)throw Error();
  const reader=res.body.getReader(),chunks=[];
  let bytes=0,last=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>limit)throw Error();
    chunks.push(value);
    if(bytes-last>=1000000){last=bytes;self.postMessage({bytes});}
  }
  return new Blob(chunks);
}
self.onmessage=async({data:{samples,confirmed,perch}})=>{
  const base=perch?perchBase:birdnet;
  const weightsUrl=base+(perch?'perch_v2_no_dft.onnx':'BirdNET_v2.4_fp32_foldconv.onnx');
  const classes=base+'labels.txt';
  let stage='download';
  try{
    const cache=await caches.open('transformers-cache');
    const net=await cache.match(weightsUrl),index=await cache.match(classes);
    const missing=!net||!index;
    if(missing&&!confirmed)return self.postMessage({ask:true});
    const names=missing?await download(classes,500000):await index.blob();
    const labels=(await names.text()).trim().split(/\r?\n/);
    if(perch&&labels.shift()!=='inat2024_fsd50k')throw Error();
    if(labels.length!==(perch?14795:6522))throw Error();
    const blob=missing?await download(weightsUrl,perch?414000000:53000000):await net.blob();
    stage='run';
    self.postMessage({ready:true});
    const session=await ort.InferenceSession.create(await blob.arrayBuffer(),{
      executionProviders:['wasm'],...(perch?{graphOptimizationLevel:'disabled',enableCpuMemArena:false}:{})
    });
    const german=perch?[]:await (await fetch('bird-de.json')).json();
    const best=new Map(),length=perch?160000:144000;
    for(let offset=0;offset<samples.length;offset+=length){
      const start=Math.max(0,Math.min(offset,samples.length-length));
      const audio=new Float32Array(length);
      audio.set(samples.subarray(start,start+length));
      const tensor=new ort.Tensor('float32',audio,[1,length]);
      const output=perch?(await session.run({inputs:tensor},['label'])).label:(await session.run({input:tensor})).output;
      if(output.data.length!==labels.length)throw Error();
      output.data.forEach((v,i)=>{
        const score=1/(1+Math.exp(-v));
        if(score<0.25||!Number.isFinite(score)||score<=best.get(i)?.score)return;
        const [name,title]=perch?[labels[i],null]:labels[i].split('_');
        if(name.includes(' ')&&(perch||title&&name!==title))best.set(i,{name,title:title||name,de:german[i],score,start:start/(perch?32000:48000)});
      });
    }
    await session.release();
    let kept=true;
    if(missing){
      try{
        await cache.put(weightsUrl,new Response(blob));
        await cache.put(classes,new Response(names));
      }catch{kept=false;}
    }
    const results=[...best.values()].sort((a,b)=>b.score-a.score).slice(0,5);
    self.postMessage({results,kept});
  }catch{self.postMessage({failed:stage});}
};
