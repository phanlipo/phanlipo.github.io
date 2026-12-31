'use strict';
/* global ort */
importScripts('../assets/vendor/onnxruntime-web/ort.webgpu.min.js');
ort.env.wasm.wasmPaths={
  mjs:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs',self.location.href).href,
  wasm:new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm',self.location.href).href
};
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;

function pixels(image,{size,mean,std},engine){
  const ctx=new OffscreenCanvas(size,size).getContext('2d');
  if(engine==='wild'){
    const height=Math.max(Math.floor(image.height*0.7),image.height-400,1);
    ctx.drawImage(image,0,(image.height-height)/2,image.width,height,0,0,size,size);
    image.close();
    const rgba=ctx.getImageData(0,0,size,size).data;
    const values=new Float32Array(size*size*3);
    for(let i=0;i<values.length;i++)values[i]=rgba[Math.floor(i/3)*4+i%3]/255;
    return new ort.Tensor('float32',values,[1,size,size,3]);
  }
  if(engine==='bio')ctx.imageSmoothingQuality='high';
  const side=Math.min(image.width,image.height);
  ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,size,size);
  image.close();
  const rgb=ctx.getImageData(0,0,size,size).data;
  const n=size*size,values=new Float32Array(3*n);
  for(let c=0;c<3;c++)for(let i=0;i<n;i++)values[c*n+i]=(rgb[i*4+c]/255-mean[c])/std[c];
  return new ort.Tensor('float32',values,[1,3,size,size]);
}

async function download(url,limit){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(900000)});
  const total=Number(response.headers.get('content-length'));
  if(!response.ok||total>limit)throw Error();
  const reader=response.body.getReader(),parts=[];
  let bytes=0,last=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>limit){await reader.cancel();throw Error();}
    parts.push(value);
    if(bytes-last>=1000000){last=bytes;self.postMessage({bytes});}
  }
  return new Blob(parts);
}

function wildlife(text){
  const labels=text.trim().split(/\r?\n/).map(line=>{
    const parts=line.split(';');
    if(parts.length!==7)throw Error();
    const name=parts.slice(1,6).reverse().find(Boolean);
    if(!name||parts[6]==='human')return null;
    const taxon=parts[5]?parts[4]+' '+parts[5]:name;
    return taxon[0].toUpperCase()+taxon.slice(1);
  });
  if(labels.length!==2498)throw Error();
  return {size:480,labels};
}
function similarities(features,{vectors,labels}){
  if(features.length!==768||labels.length!==512)throw Error();
  const raw=atob(vectors);
  if(raw.length!==768*labels.length)throw Error();
  const bytes=Int8Array.from(raw,c=>c.charCodeAt(0));
  return labels.map((_,i)=>{
    let dot=0,norm=0;
    for(let j=0;j<768;j++){
      const v=bytes[i*768+j];
      dot+=features[j]*v;
      norm+=v*v;
    }
    // The encoder normalizes the image. Only the reference norm varies.
    return dot/Math.sqrt(norm);
  });
}

self.onmessage=async({data:{repo,photo,confirmed,engine,allowed}})=>{
  const base=repo?'https://huggingface.co/'+repo+'/resolve/main/':'https://huggingface.co/phanlipo/inaturalist-small-onnx/resolve/ee2c4015b2eeaf717b618c896870dbe29f542e52/';
  const wild=engine==='wild',bio=engine==='bio';
  const speciesNet='https://huggingface.co/sasakiuri/speciesnet-v4.0.3b-onnx/resolve/7317802fda363b1c9dd91e5a8769bdbb77814514/';
  const config=wild?speciesNet+'labels.txt':bio?'https://huggingface.co/phanlipo/bioclip2-europe/resolve/d7d936990ee63eed770bf0c6d3f279c8a1513744/europe.json':base+'labels.json';
  const model=wild?speciesNet+'speciesnet-v4.0.3b-full_image.fp16.onnx':bio?'https://huggingface.co/chichama/bioclip-2-onnx-int8/resolve/aedd6fb54160bdca757abb027993744604f55323/bioclip2-image-int8.onnx':base+'model.onnx';
  let stage='download';
  try{
    const cache=await caches.open(repo?'nature-id-models':'transformers-cache');
    const meta=await cache.match(config),weights=await cache.match(model);
    const missing=!meta||!weights;
    if(missing&&!confirmed)return self.postMessage({ask:true});
    const manifest=missing?await download(config,8000000):await meta.blob();
    stage='format';
    const settings=wild?wildlife(await manifest.text()):JSON.parse(await manifest.text());
    const {size,mean,std,labels}=settings;
    const triple=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
    if(!wild&&(!Number.isInteger(size)||size<16||size>1024||!triple(mean)||!triple(std)||std.some(x=>x<=0)||
      !Array.isArray(labels)||labels.length<2||labels.length>100000||
      labels.some(x=>typeof x!=='string'||!x.trim()||x.length>150)))throw Error();
    stage='download';
    const blob=missing?await download(model,bio?310000000:wild?113000000:256000000):await weights.blob();
    self.postMessage({ready:true});
    stage='format';
    const session=await ort.InferenceSession.create(await blob.arrayBuffer(),{executionProviders:['wasm'],...(bio?{graphOptimizationLevel:'disabled',enableCpuMemArena:false}:{})});
    const input=pixels(await createImageBitmap(photo),settings,engine);
    const output=(await session.run({[session.inputNames[0]]:input}))[session.outputNames[0]];
    const scores=bio?similarities(output.data,settings):output.data;
    if(output.dims.length!==2||output.dims[0]!==1||scores.length!==labels.length||!scores.every(Number.isFinite))throw Error();
    const filter=bio&&allowed?new Set(allowed):null;
    const ranked=labels.map((name,i)=>({name:name?.trim(),score:scores[i]})).filter(item=>!filter||filter.has(item.name)).sort((a,b)=>b.score-a.score);
    const names=ranked[0].name?Array.from(new Set(ranked.slice(0,3).map(item=>item.name).filter(Boolean))):[];
    await session.release();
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
