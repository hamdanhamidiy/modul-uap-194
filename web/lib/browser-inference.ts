import * as ort from "onnxruntime-web/wasm";
import type { LoadProgress, ModelName, ModelPrediction, PredictionResponse } from "./types";
import { ApiError } from "./api";
const NAMES: ModelName[] = ["ResNet18", "MobileNetV2"];
const SIZE = 160;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "/ort/";
type Manifest = {classes: string[]; image_size: number; models: Record<ModelName,{size_bytes: number}>};
type ProgressListener = (progress: LoadProgress) => void;
const listeners = new Set<ProgressListener>();
let loading: Promise<{manifest: Manifest; sessions: ort.InferenceSession[]}> | undefined;
// Bobot dibaca bertahap supaya antarmuka bisa menampilkan kemajuan unduhan yang sebenarnya.
async function downloadModel(model: ModelName, total: number): Promise<Uint8Array> {
  const response = await fetch("/eurosat/" + model + ".onnx");
  if (!response.ok || !response.body) throw new Error("Bobot model tidak dapat diunduh.");
  const bytes = new Uint8Array(total);
  const reader = response.body.getReader();
  let loaded = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (loaded + value.length > total) throw new Error("Ukuran bobot model tidak sesuai.");
    bytes.set(value, loaded);
    loaded += value.length;
    for (const listener of listeners) listener({model, loaded, total});
  }
  if (loaded !== total) throw new Error("Unduhan bobot model terputus.");
  return bytes;
}
function loadModels() {
  if (!loading) {
    loading = (async () => {
      const response = await fetch("/eurosat/manifest.json");
      if (!response.ok) throw new Error("Manifest model tidak tersedia.");
      const manifest = await response.json() as Manifest;
      if (manifest.image_size !== SIZE || manifest.classes.length !== 10) throw new Error("Konfigurasi model tidak sesuai.");
      const weights = await Promise.all(NAMES.map(name => downloadModel(name, manifest.models[name].size_bytes)));
      const sessions: ort.InferenceSession[] = [];
      try {
        for (const bytes of weights) sessions.push(await ort.InferenceSession.create(bytes, {executionProviders:["wasm"]}));
        return {manifest,sessions};
      } catch(e) { for (const session of sessions) await session.release(); throw e; }
    })().catch(e => { loading = undefined; throw e; });
  }
  return loading;
}
// Separable antialiased bilinear resize, rounded after each pass, as used by PIL RGB.
function weights(from: number, to: number) {
  const scale = from/to, filter = Math.max(1,scale);
  return Array.from({length:to},(_,i) => {
    const center=(i+0.5)*scale-0.5;
    const start=Math.max(0,Math.floor(center-filter+1));
    const end=Math.min(from-1,Math.ceil(center+filter-1));
    const w=Array.from({length:end-start+1},(_,j)=>Math.max(0,1-Math.abs(start+j-center)/filter));
    const sum=w.reduce((a,b)=>a+b,0);
    return {start,w:w.map(x=>x/sum)};
  });
}
export function preprocess(rgba: Uint8ClampedArray, width: number, height: number) {
  const xw=weights(width,SIZE), yw=weights(height,SIZE);
  const temp=new Uint8Array(height*SIZE*3);
  const result=new Float32Array(3*SIZE*SIZE);
  for(let y=0;y<height;y++) for(let x=0;x<SIZE;x++) {
    const {start,w}=xw[x]!;
    for(let c=0;c<3;c++) {
      let v=0; for(let j=0;j<w.length;j++) v+=rgba[(y*width+start+j)*4+c]!*w[j]!;
      temp[(y*SIZE+x)*3+c]=Math.round(v);
    }
  }
  const mean=[0.485,0.456,0.406], std=[0.229,0.224,0.225];
  for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
    const {start,w}=yw[y]!;
    for(let c=0;c<3;c++) {
      let v=0; for(let j=0;j<w.length;j++) v+=temp[((start+j)*SIZE+x)*3+c]!*w[j]!;
      result[c*SIZE*SIZE+y*SIZE+x]=(Math.round(v)/255-mean[c]!)/std[c]!;
    }
  }
  return result;
}
function dimensions(bytes: Uint8Array) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length>=33 && bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71 && bytes[4]===13 && bytes[5]===10 && bytes[6]===26 && bytes[7]===10) {
    // Reject APNG; validate chunk boundaries before using dimensions.
    for(let p=8;p+12<=bytes.length;) {
      const len=view.getUint32(p); if(len>bytes.length-p-12) throw new ApiError("PNG rusak.",422);
      const tag=String.fromCharCode(...bytes.subarray(p+4,p+8));
      if(tag==="acTL") throw new ApiError("Gunakan PNG satu frame.",415);
      p+=len+12;
    }
    return {width:view.getUint32(16),height:view.getUint32(20),format:"PNG"};
  }
  if(bytes[0]===255 && bytes[1]===216) {
    for(let p=2;p+4<bytes.length;) {
      if(bytes[p++]!==255) break;
      while(bytes[p]===255) p++;
      const marker=bytes[p++]!; if(marker===218||marker===217) break;
      if(p+2>bytes.length) break; const len=view.getUint16(p);
      if(len<2||p+len>bytes.length) break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=7) return {width:view.getUint16(p+5),height:view.getUint16(p+3),format:"JPEG"};
      p+=len;
    }
    throw new ApiError("JPEG rusak atau tidak lengkap.",422);
  }
  throw new ApiError("Gunakan citra JPG atau PNG asli.",415);
}
let queue: Promise<unknown> = Promise.resolve();
export async function predictInBrowser(file: File, signal?: AbortSignal, onProgress?: ProgressListener): Promise<PredictionResponse> {
  if(file.size===0||file.size>5*1024*1024) throw new ApiError("Ukuran gambar harus 1 byte hingga 5 MiB.",413);
  const check=()=>signal?.throwIfAborted();
  const operation=queue.catch(()=>undefined).then(async()=>{
    check();
    const meta=dimensions(new Uint8Array(await file.arrayBuffer()));
    if(!meta.width||!meta.height||meta.width>16384||meta.height>16384||meta.width*meta.height>16_000_000) throw new ApiError("Resolusi citra melebihi batas 16 megapiksel atau tidak valid.",422);
    const bitmap=await createImageBitmap(file,{imageOrientation:"from-image",colorSpaceConversion:"none"});
    let data: Float32Array; const width=bitmap.width,height=bitmap.height;
    try {
      const canvas=document.createElement("canvas"); canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      if(!ctx) throw new Error("Browser tidak mendukung pemrosesan citra.");
      ctx.drawImage(bitmap,0,0);
      data=preprocess(ctx.getImageData(0,0,width,height).data,width,height);
      canvas.width=0;canvas.height=0;
    } finally {bitmap.close();}
    check();
    if(onProgress) listeners.add(onProgress);
    const {manifest,sessions}=await loadModels().finally(()=>{ if(onProgress) listeners.delete(onProgress); });
    check();
    const start=performance.now();
    const models={} as Record<ModelName,ModelPrediction>;
    for(let i=0;i<NAMES.length;i++) {
      const input=new ort.Tensor("float32",data,[1,3,SIZE,SIZE]);
      try {
        const output=await sessions[i]!.run({image:input});
        const tensor=output.logits;
        const camTensor=output.cam;
        if (!tensor || !camTensor) throw new Error("Output model tidak tersedia.");
        try {
          check();
          const logits=Array.from(tensor.data as Float32Array);
          if(logits.length!==manifest.classes.length||logits.some(v=>!Number.isFinite(v))) throw new Error("Output model tidak valid.");
          const maps=Array.from(camTensor.data as Float32Array), cells=maps.length/logits.length;
          const cam=Object.fromEntries(manifest.classes.map((name,j)=>[name,maps.slice(j*cells,(j+1)*cells)]));
          const ex=logits.map(v=>Math.exp(v-Math.max(...logits)));
          const total=ex.reduce((a,b)=>a+b,0);
          const sorted=ex.map((v,j)=>[manifest.classes[j]!,v/total] as const).sort((a,b)=>b[1]-a[1]);
          models[NAMES[i]!]={predicted_class:sorted[0]![0],confidence:sorted[0]![1],probabilities:Object.fromEntries(sorted),cam};
        } finally { tensor.dispose(); camTensor.dispose(); }
      } finally {input.dispose();}
    }
    return {models,agreement:models.ResNet18.predicted_class===models.MobileNetV2.predicted_class,classes:manifest.classes,image:{width,height,format:meta.format,size_bytes:file.size},inference_ms:performance.now()-start,disclaimer:"Probabilitas tinggi belum menjamin kebenaran, terutama untuk foto di luar domain citra satelit EuroSAT."};
  });
  queue=operation;
  return operation;
}
