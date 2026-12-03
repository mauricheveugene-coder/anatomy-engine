// MP52: automatic ligament contact on an immutable pose/SDF snapshot.
importScripts('./colliders.js','./ligament-engine.js','./ligament-study-v1.js');
// MP53: retain only the explicitly leased grids; validate total resident bytes.
function mp53WorkerFields(message,prior,limit=24*1024*1024){
 const active=new Map(),fields=message.fields.map(q=>{
  const d=q.d??active.get(q.token)??prior.get(q.token);
  if(!ArrayBuffer.isView(d)||d.length!==q.n[0]*q.n[1]*q.n[2])throw Error('Missing ligament SDF grid');
  active.set(q.token,d);return {...q,d};
 });
 const retain=message.retain===undefined?[...active.keys()]:message.retain;
 if(!Array.isArray(retain)||new Set(retain).size!==retain.length||[...active.keys()].some(k=>!retain.includes(k)))throw Error('Invalid ligament grid lease');
 const next=new Map();let bytes=0;
 for(const token of retain){const grid=active.get(token)??prior.get(token);if(!grid||!ArrayBuffer.isView(grid))throw Error('Missing retained ligament grid');bytes+=grid.byteLength;if(bytes>limit)throw Error('Ligament grid budget');next.set(token,grid);}
 return {fields,next,bytes};
}

let resident=new Map();
self.onmessage=({data:m})=>{
 try{
  if(m.kind==='geometry'){
   if(!Number.isSafeInteger(m.id)||m.N!==40||m.S!==40||!AnatomyLigamentStudyV1.profiles[m.band?.id])throw Error('Invalid knee geometry request');
   const mesh=AnatomyLigamentStudyV1.packed(m.band,m.N,m.S),footprints=m.band.attachmentFrames?.map(f=>f?{footprintCache:f.footprintCache,footprintStats:f.footprintStats,lastFootprint:f.lastFootprint,lastFootprintVertices:f.lastFootprintVertices,lastTransitionRings:f.lastTransitionRings,lastDisplacementMm:f.lastDisplacementMm}:null);
   self.postMessage({id:m.id,mesh,footprints},[mesh.buffer]);return;
  }
  if(m.kind!=='contact'||!Number.isSafeInteger(m.id)||!(m.mesh instanceof Float32Array||m.mesh instanceof Float64Array)||!Number.isInteger(m.N)||!Number.isInteger(m.S)||!Array.isArray(m.fields))throw Error('Ligament worker request');
  // Preserve the original Array solver arithmetic; quantize only for GPU packing.
  const mesh=m.arrayInput?Array.from(m.mesh):m.mesh;
  const {fields,next}=mp53WorkerFields(m,resident);resident=next;
  const raw=createLigamentContactPush(fields),push=AnatomyLigaments.contactQueryScope(raw),report=m.report,h=m.history||{};
  let out=AnatomyLigaments.autoContactPacked(mesh,m.N,m.S,push,report);
  if(!report.after?.unknownSamples&&(out!==mesh||h.previous))out=AnatomyLigaments.stabilizeContactPacked(mesh,out,m.N,m.S,push,h,report);
  report.sharedQueryCache=push.contactScopeStats();
  const packed=out instanceof Float32Array?out:new Float32Array(out);
  self.postMessage({id:m.id,mesh:packed,report,history:h.previous&&!report.after?.unknownSamples?h:null},[packed.buffer]);
 }catch(error){self.postMessage({id:m?.id,error:String(error.message||error)});}
};
