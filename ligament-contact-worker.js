// MP52: automatic ligament contact on an immutable pose/SDF snapshot.
importScripts('./colliders.js','./ligament-engine.js');
let resident=new Map();
self.onmessage=({data:m})=>{
 try{
  if(m.kind!=='contact'||!Number.isSafeInteger(m.id)||!(m.mesh instanceof Float32Array||m.mesh instanceof Float64Array)||!Number.isInteger(m.N)||!Number.isInteger(m.S)||!Array.isArray(m.fields))throw Error('Ligament worker request');
  // Preserve the original Array solver arithmetic; quantize only for GPU packing.
  const mesh=m.arrayInput?Array.from(m.mesh):m.mesh;
  const next=new Map(),fields=m.fields.map(q=>{
   const d=q.d??resident.get(q.token);if(!d||d.length!==q.n[0]*q.n[1]*q.n[2])throw Error('Missing ligament SDF grid');
   next.set(q.token,d);return {...q,d};
  });resident=next;
  const raw=createLigamentContactPush(fields),push=AnatomyLigaments.contactQueryScope(raw),report=m.report,h=m.history||{};
  let out=AnatomyLigaments.autoContactPacked(mesh,m.N,m.S,push,report);
  if(!report.after?.unknownSamples&&(out!==mesh||h.previous))out=AnatomyLigaments.stabilizeContactPacked(mesh,out,m.N,m.S,push,h,report);
  report.sharedQueryCache=push.contactScopeStats();
  const packed=out instanceof Float32Array?out:new Float32Array(out);
  self.postMessage({id:m.id,mesh:packed,report,history:h.previous&&!report.after?.unknownSamples?h:null},[packed.buffer]);
 }catch(error){self.postMessage({id:m?.id,error:String(error.message||error)});}
};
