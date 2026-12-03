// Region payloads are fetched on demand; decoded arrays are bounded by LRU.
const AnatomySdfRegions=Object.freeze({
 create({fetcher=fetch,maxBytes=16*1024*1024,onChange=()=>{},runWorker=task=>task(),workerFactory=typeof Worker==='function'&&(typeof location==='undefined'||new URLSearchParams(location.search).get('sdfWorker')!=='0')?()=>new Worker('./sdf-decode-worker.js'):null}={}){
  // One worker and one in-flight decode per loader; queued tasks respect clear().
  let worker=null,workerDisabled=!workerFactory,workerId=0,active=null,tail=Promise.resolve();
  const workerStats={jobs:0,regionJobs:0,fallbacks:0,regionFallbacks:0,transferredBytes:0,inputBytes:0,failures:0};
  function stopWorker(reason,disable=false){if(disable)workerDisabled=true;if(worker){const old=worker;worker=null;old.onmessage=old.onerror=old.onmessageerror=null;old.terminate();}if(active){const q=active;active=null;clearTimeout(q.timer);q.reject(Error(reason));}}
  function dispatchWorker(message,transfer=[]){return new Promise((resolve,reject)=>{try{if(!worker){worker=workerFactory();const instance=worker;worker.onmessage=({data:m})=>{if(worker!==instance||!active||m.id!==active.id)return;const q=active;active=null;clearTimeout(q.timer);if(m.error)q.reject(Error(m.error));else q.resolve(m);};worker.onerror=()=>{if(worker===instance)stopWorker('SDF worker error',true);};worker.onmessageerror=()=>{if(worker===instance)stopWorker('SDF worker message error',true);};}const id=++workerId;active={id,resolve,reject,timer:setTimeout(()=>{if(active?.id===id)stopWorker('SDF worker timeout',true);},10000)};worker.postMessage({id,...message,limit:maxBytes},transfer);}catch(e){stopWorker('SDF worker unavailable',true);reject(e);}});}
  function decodeLocal(items){return items.map(({data,length})=>{if(data.replace(/\s/g,'').length>4*Math.ceil(length/3))throw Error('SDF size');const binary=atob(data);if(binary.length!==length)throw Error('SDF size');const packed=new Uint8Array(length);for(let i=0;i<length;i++)packed[i]=binary.charCodeAt(i);return packed.buffer;});}
  async function decode(items,epoch){const task=tail.then(async()=>{if(epoch!==generation)return null;if(!workerDisabled){try{const {buffers}=await runWorker(()=>{if(epoch!==generation||workerDisabled)throw Error('SDF job no longer current');return dispatchWorker({items});});if(epoch!==generation)return null;if(!Array.isArray(buffers)||buffers.length!==items.length||buffers.some((b,i)=>!(b instanceof ArrayBuffer)||b.byteLength!==items[i].length))throw Error('SDF worker result');workerStats.jobs++;workerStats.transferredBytes+=buffers.reduce((n,b)=>n+b.byteLength,0);return buffers;}catch(e){if(epoch!==generation)return null;workerStats.failures++;stopWorker('SDF worker fallback',true);}}workerStats.fallbacks++;return decodeLocal(items);});tail=task.catch(()=>{});return task;}

  // MP50b: share the existing single-flight worker queue across parse and decode jobs.
  async function decodeRegion(response,spec,m,epoch){
   if(workerDisabled||typeof response.arrayBuffer!=='function')return null;
   const payload=await response.arrayBuffer();if(epoch!==generation)return null;
   const inputBytes=payload.byteLength;
   const task=tail.then(async()=>{
    if(epoch!==generation)return null;
    if(workerDisabled)return null;
    try{
     const {metadata,buffers}=await runWorker(()=>{if(epoch!==generation||workerDisabled)throw Error('SDF job no longer current');return dispatchWorker({kind:'region',payload,ids:spec.ids,defaultStep:m.stepMm||2,defaultQuant:m.quantizationMm||.125},[payload]);});
     if(epoch!==generation)return null;
     if(!Array.isArray(metadata)||!Array.isArray(buffers)||metadata.length!==spec.ids.length||buffers.length!==metadata.length)throw Error('SDF worker region result');
     let size=0;for(let i=0;i<metadata.length;i++){const q=metadata[i];if(!q||q.id!==spec.ids[i]||!Array.isArray(q.o)||q.o.length!==3||!q.o.every(Number.isFinite)||!Array.isArray(q.n)||q.n.length!==3||!q.n.every(n=>Number.isSafeInteger(n)&&n>1)||!Number.isFinite(q.step)||q.step<=0||!Number.isFinite(q.quant)||q.quant<=0||!Number.isSafeInteger(q.length)||q.length!==q.n.reduce((a,b)=>a*b,1)*2||q.length>maxBytes-size||!(buffers[i] instanceof ArrayBuffer)||buffers[i].byteLength!==q.length)throw Error('SDF worker region metadata');size+=q.length;}
     workerStats.jobs++;workerStats.regionJobs++;workerStats.inputBytes+=inputBytes;workerStats.transferredBytes+=size;return {metadata,buffers,size};
    }catch(error){if(epoch!==generation)return null;workerStats.failures++;workerStats.regionFallbacks++;stopWorker('SDF region worker fallback',true);return null;}
   });tail=task.catch(()=>{});return task;
  }
  const cache=new Map(),pending=new Map();let manifestPromise,bytes=0,generation=0;
  const stats={hits:0,joins:0,fetches:0,decodes:0,decodedBytes:0,evictions:0,discarded:0,peakBytes:0};
  const manifest=()=>manifestPromise||(manifestPromise=fetcher('./sdf-regions/manifest.json').then(r=>{if(!r.ok)throw Error('SDF manifest '+r.status);return r.json();}).catch(e=>{manifestPromise=null;throw e;}));
  async function load(key){
   if(cache.has(key)){stats.hits++;const f=cache.get(key);cache.delete(key);cache.set(key,f);return f.fields;}
   if(pending.has(key)){stats.joins++;return pending.get(key);}
   const epoch=generation,stale=()=>{if(epoch===generation)return false;stats.discarded++;return true;};
   const request=(async()=>{
    const m=await manifest();if(stale())return [];const spec=m.regions[key];if(!spec)throw Error('Unknown SDF region '+key);
    if(Number.isFinite(spec.decodedBytes)&&spec.decodedBytes>maxBytes)throw Error('Region exceeds memory budget');
    const url='./sdf-regions/'+spec.file;stats.fetches++;let r=await fetcher(url);if(stale())return [];if(!r.ok)throw Error('SDF '+r.status);
    let decoded=null;if(!workerDisabled&&typeof r.arrayBuffer==='function'){decoded=await decodeRegion(r,spec,m,epoch);if(stale())return [];if(!decoded){stats.fetches++;r=await fetcher(url);if(stale())return [];if(!r.ok)throw Error('SDF '+r.status);}}
    let size=0,metadata,buffers;if(decoded){({metadata,buffers,size}=decoded);}else{
    const raw=await r.json();if(stale())return [];if(!Array.isArray(raw)||raw.length!==spec.ids.length)throw Error('SDF region count');
    metadata=raw.map(([id,o,n,data,step=m.stepMm||2,quant=m.quantizationMm||.125],i)=>{
     if(!Number.isFinite(step)||step<=0||!Number.isFinite(quant)||quant<=0||id!==spec.ids[i]||!Array.isArray(o)||o.length!==3||!o.every(Number.isFinite)||!Array.isArray(n)||n.length!==3||!n.every(x=>Number.isSafeInteger(x)&&x>1)||typeof data!=='string')throw Error('SDF metadata');
     const count=n.reduce((a,b)=>a*b,1),length=count*2;if(!Number.isSafeInteger(length)||length>maxBytes-size)throw Error('Region exceeds memory budget');size+=length;return {id,o,n,data,step,quant,length};
    });
    buffers=await decode(metadata.map(({data,length})=>({data,length})),epoch);if(stale()||!buffers)return [];}
    const fields=metadata.map(({id,o,n,step,quant,length},i)=>{const d=new Int16Array(buffers[i]);stats.decodes++;stats.decodedBytes+=length;return {id,o,n,d,step,quant};});
    if(stale())return [];while(bytes+size>maxBytes&&cache.size){const k=cache.keys().next().value;bytes-=cache.get(k).size;cache.delete(k);stats.evictions++;}
    cache.set(key,{fields,size});bytes+=size;stats.peakBytes=Math.max(stats.peakBytes,bytes);onChange();return fields;
   })();pending.set(key,request);try{return await request;}finally{if(pending.get(key)===request)pending.delete(key);}
  }
  return {load,manifest,loaded:()=>[...cache.keys()],fields:()=>[...cache.values()].flatMap(x=>x.fields),bytes:()=>bytes,stats:()=>({...stats,residentBytes:bytes,pending:pending.size,limitBytes:maxBytes,worker:{enabled:!workerDisabled,...workerStats}}),clear(){generation++;stopWorker('SDF generation cleared');pending.clear();cache.clear();bytes=0;onChange();}};
 }
});
