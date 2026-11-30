// Region payloads are fetched only on demand; decoded arrays are bounded by LRU.
const AnatomySdfRegions=Object.freeze({
 create({fetcher=fetch,maxBytes=16*1024*1024,onChange=()=>{}}={}){
  const cache=new Map(),pending=new Map();let manifestPromise,bytes=0,generation=0;
  const manifest=()=>manifestPromise||(manifestPromise=fetcher('./sdf-regions/manifest.json').then(r=>{if(!r.ok)throw Error('SDF manifest '+r.status);return r.json();}).catch(e=>{manifestPromise=null;throw e;}));
  async function load(key){if(cache.has(key)){const f=cache.get(key);cache.delete(key);cache.set(key,f);return f.fields;}if(pending.has(key))return pending.get(key);
   const epoch=generation;const request=(async()=>{const m=await manifest(),spec=m.regions[key];if(!spec)throw Error('Unknown SDF region '+key);const r=await fetcher('./sdf-regions/'+spec.file);if(!r.ok)throw Error('SDF '+r.status);const raw=await r.json();if(raw.length!==spec.ids.length)throw Error('SDF region count');const fields=raw.map(([id,o,n,data],i)=>{if(id!==spec.ids[i]||!o.every(Number.isFinite)||!n.every(x=>Number.isInteger(x)&&x>1))throw Error('SDF metadata');const d=new Int16Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);if(d.length!==n.reduce((a,b)=>a*b,1))throw Error('SDF size');return {id,o,n,d};});if(epoch!==generation)return [];const size=fields.reduce((s,f)=>s+f.d.byteLength,0);if(size>maxBytes)throw Error('Region exceeds memory budget');while(bytes+size>maxBytes&&cache.size){const k=cache.keys().next().value;bytes-=cache.get(k).size;cache.delete(k);}cache.set(key,{fields,size});bytes+=size;onChange();return fields;})();pending.set(key,request);try{return await request;}finally{if(pending.get(key)===request)pending.delete(key);}}
  return {load,manifest,loaded:()=>[...cache.keys()],fields:()=>[...cache.values()].flatMap(x=>x.fields),bytes:()=>bytes,clear(){generation++;pending.clear();cache.clear();bytes=0;onChange();}};
 }
});
