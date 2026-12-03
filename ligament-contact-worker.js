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

let resident=new Map(),retainedGeometry=null;
function mp60Bounds(mesh){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<mesh.length;i+=6)for(let k=0;k<3;k++){min[k]=Math.min(min[k],mesh[i+k]);max[k]=Math.max(max[k],mesh[i+k]);}return {min,max,size:mesh.length};}
self.onmessage=({data:m})=>{
 try{
  if(m.kind==='discardGeometry'){if(retainedGeometry?.id===m.geometryId)retainedGeometry=null;return;}
  if(m.kind==='geometry'){
   retainedGeometry=null;
   const mode=m.mode||'study',b=m.band,N=m.N,S=m.S;
   if(!Number.isSafeInteger(m.id)||!b||!Number.isInteger(N)||!Number.isInteger(S)||N<1||N>128||S<3||S>40)throw Error('Invalid ligament geometry request');
   let mesh;
   if(mode==='study'){if(N!==40||S!==40||!AnatomyLigamentStudyV1.profiles[b.id])throw Error('Invalid knee geometry request');mesh=AnatomyLigamentStudyV1.packed(b,N,S);}
   else if(mode==='band'){if(!((N===12&&S===10&&!b.nuchalNodes)||(N===28&&S===20&&b.nuchalNodes)))throw Error('Invalid band layout');mesh=new Float64Array(AnatomyLigaments.mesh(b,N,S));}
   else if(mode==='ring'){if(S!==10||b.path?.length!==N+1)throw Error('Invalid ring layout');mesh=new Float64Array(AnatomyLigaments.ringMesh(b));}
   else if(mode==='legacy'){if(N!==12||S!==8)throw Error('Invalid legacy layout');mesh=new Float64Array(AnatomyLigaments.legacyVisualMesh(b));}
   else throw Error('Unknown geometry mode');
   if(mesh.length!==2*(N+1)*S*18||!mesh.every(Number.isFinite))throw Error('Invalid generated ligament mesh');
   const footprints=m.band.attachmentFrames?.map(f=>f?{footprintCache:f.footprintCache,footprintStats:f.footprintStats,lastFootprint:f.lastFootprint,lastFootprintVertices:f.lastFootprintVertices,lastTransitionRings:f.lastTransitionRings,lastDisplacementMm:f.lastDisplacementMm}:null);
   if(m.retainMesh){retainedGeometry={id:m.id,mesh,N,S};self.postMessage({id:m.id,bounds:mp60Bounds(mesh),footprints});}else self.postMessage({id:m.id,mesh,footprints},[mesh.buffer]);return;
  }
  const lease=retainedGeometry;retainedGeometry=null;
  const input=m.geometryId!==undefined?(lease?.id===m.geometryId&&lease.N===m.N&&lease.S===m.S?lease.mesh:null):m.mesh;
  if(m.kind!=='contact'||!Number.isSafeInteger(m.id)||!(input instanceof Float32Array||input instanceof Float64Array)||!Number.isInteger(m.N)||!Number.isInteger(m.S)||!Array.isArray(m.fields))throw Error('Ligament worker request');
  // Preserve the original Array solver arithmetic; quantize only for GPU packing.
  const mesh=m.arrayInput?Array.from(input):input;
  const {fields,next}=mp53WorkerFields(m,resident);resident=next;
  const raw=createLigamentContactPush(fields),push=AnatomyLigaments.contactQueryScope(raw),report=m.report,h=m.history||{};
  let out=mesh;
  if(fields.length){out=AnatomyLigaments.autoContactPacked(mesh,m.N,m.S,push,report);if(!report.after?.unknownSamples&&(out!==mesh||h.previous))out=AnatomyLigaments.stabilizeContactPacked(mesh,out,m.N,m.S,push,h,report);}else{report.status='no-local-fields';h.previous=null;}
  report.sharedQueryCache=push.contactScopeStats();
  const packed=out instanceof Float32Array?out:new Float32Array(out);
  self.postMessage({id:m.id,mesh:packed,report,history:h.previous&&!report.after?.unknownSamples?h:null},[packed.buffer]);
 }catch(error){self.postMessage({id:m?.id,error:String(error.message||error)});}
};
