import { pipeline, env } from '../assets/vendor/transformers/transformers.min.js';

// Models come from the Hugging Face Hub and are kept by transformers.js in the
// browser's Cache Storage ("transformers-cache") – after the first download they work offline.
env.allowLocalModels = false;
env.useBrowserCache = true;
// The ONNX runtime is served from this site instead of a CDN
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('../assets/vendor/onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href,
};
env.backends.onnx.wasm.proxy = false;

env.backends.onnx.wasm.numThreads = 1;
let classifier;
self.onmessage = async ({data:{photo,labels}}) => {
  try {
    classifier ??= await pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{
      dtype:'q8',
      progress_callback(info){
        if(info.status==='progress'&&info.file?.endsWith('.onnx')&&info.total){
          self.postMessage({percent:Math.floor(100*info.loaded/info.total)});
        }
      }
    });
    self.postMessage({ready:true});
    const results = await classifier(photo,labels);
    self.postMessage({results});
  } catch {
    self.postMessage({failed:true});
  }
};
