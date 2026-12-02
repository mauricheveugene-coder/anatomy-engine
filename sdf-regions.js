// Region payloads are fetched on demand; decoded arrays are bounded by LRU.
const AnatomySdfRegions=Object.freeze({
 create({fetcher=fetch,maxBytes=16*1024*1024,onChange=()=>{}}={}){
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
    stats.fetches++;const r=await fetcher('./sdf-regions/'+spec.file);if(stale())return [];if(!r.ok)throw Error('SDF '+r.status);
    const raw=await r.json();if(stale())return [];if(!Array.isArray(raw)||raw.length!==spec.ids.length)throw Error('SDF region count');
    let size=0;const metadata=raw.map(([id,o,n,data,step=m.stepMm||2,quant=m.quantizationMm||.125],i)=>{
     if(!Number.isFinite(step)||step<=0||!Number.isFinite(quant)||quant<=0||id!==spec.ids[i]||!Array.isArray(o)||o.length!==3||!o.every(Number.isFinite)||!Array.isArray(n)||n.length!==3||!n.every(x=>Number.isSafeInteger(x)&&x>1)||typeof data!=='string')throw Error('SDF metadata');
     const count=n.reduce((a,b)=>a*b,1),length=count*2;if(!Number.isSafeInteger(length)||length>maxBytes-size)throw Error('Region exceeds memory budget');size+=length;return {id,o,n,data,step,quant,length};
    });
    const fields=metadata.map(({id,o,n,data,step,quant,length})=>{
     if(data.replace(/\s/g,'').length>4*Math.ceil(length/3))throw Error('SDF size');
     const binary=atob(data);if(binary.length!==length)throw Error('SDF size');
     const packed=new Uint8Array(length);for(let i=0;i<length;i++)packed[i]=binary.charCodeAt(i);
     const d=new Int16Array(packed.buffer);stats.decodes++;stats.decodedBytes+=length;return {id,o,n,d,step,quant};
    });
    if(stale())return [];while(bytes+size>maxBytes&&cache.size){const k=cache.keys().next().value;bytes-=cache.get(k).size;cache.delete(k);stats.evictions++;}
    cache.set(key,{fields,size});bytes+=size;stats.peakBytes=Math.max(stats.peakBytes,bytes);onChange();return fields;
   })();pending.set(key,request);try{return await request;}finally{if(pending.get(key)===request)pending.delete(key);}
  }
  return {load,manifest,loaded:()=>[...cache.keys()],fields:()=>[...cache.values()].flatMap(x=>x.fields),bytes:()=>bytes,stats:()=>({...stats,residentBytes:bytes,pending:pending.size,limitBytes:maxBytes}),clear(){generation++;pending.clear();cache.clear();bytes=0;onChange();}};
 }
});
