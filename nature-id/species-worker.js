'use strict';
/* global ort */
importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
ort.env.wasm.wasmPaths={
  mjs:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs',self.location.href).href,
  wasm:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm',self.location.href).href
};
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;

function pixels(image,{size,mean,std}){
  const ctx=new OffscreenCanvas(size,size).getContext('2d');
  const side=Math.min(image.width,image.height);
  ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,size,size);
  image.close();
  const rgb=ctx.getImageData(0,0,size,size).data;
  const n=size*size,values=new Float32Array(3*n);
  for(let c=0;c<3;c++)for(let i=0;i<n;i++)values[c*n+i]=(rgb[i*4+c]/255-mean[c])/std[c];
  return new ort.Tensor('float32',values,[1,3,size,size]);
}

async function download(url,limit){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(300000)});
  const total=Number(response.headers.get('content-length'));
  if(!response.ok||total>limit)throw Error();
  const reader=response.body.getReader(),parts=[];
  let bytes=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>limit){await reader.cancel();throw Error();}
    parts.push(value);
    if(bytes>1000000)self.postMessage({bytes});
  }
  return new Blob(parts);
}

self.onmessage=async({data:{repo,photo,confirmed}})=>{
  const base=repo?'https://huggingface.co/'+repo+'/resolve/main/':'https://huggingface.co/phanlipo/inaturalist-small-onnx/resolve/ee2c4015b2eeaf717b618c896870dbe29f542e52/';
  const config=base+'labels.json',model=base+'model.onnx';
  let stage='download';
  try{
    const cache=await caches.open(repo?'nature-id-models':'transformers-cache');
    const meta=await cache.match(config),weights=await cache.match(model);
    const missing=!meta||!weights;
    if(missing&&!confirmed)return self.postMessage({ask:true});
    const manifest=missing?await download(config,8000000):await meta.blob();
    stage='format';
    const settings=JSON.parse(await manifest.text());
    const {size,mean,std,labels}=settings;
    const triple=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
    if(!Number.isInteger(size)||size<16||size>1024||!triple(mean)||!triple(std)||std.some(x=>x<=0)||
      !Array.isArray(labels)||labels.length<2||labels.length>100000||
      labels.some(x=>typeof x!=='string'||!x.trim()||x.length>150))throw Error();
    stage='download';
    const blob=missing?await download(model,256000000):await weights.blob();
    self.postMessage({ready:true});
    stage='format';
    const session=await ort.InferenceSession.create(await blob.arrayBuffer(),{executionProviders:['wasm']});
    const input=pixels(await createImageBitmap(photo),settings);
    const output=(await session.run({[session.inputNames[0]]:input}))[session.outputNames[0]];
    const scores=output.data;
    if(output.dims.length!==2||output.dims[0]!==1||scores.length!==labels.length||!scores.every(Number.isFinite))throw Error();
    const names=labels.map((name,i)=>({name:name.trim(),score:scores[i]}))
      .sort((a,b)=>b.score-a.score).slice(0,3).map(item=>item.name);
    let kept=true;
    if(missing){
      try{
        await cache.put(model,new Response(blob));
        await cache.put(config,new Response(manifest));
      }catch{kept=false;}
    }
    self.postMessage({names,kept});
  }catch{self.postMessage({failed:stage});}
};
