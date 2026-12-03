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

// MP63: retain immutable pre-contact meshes, FIFO bounded by actual bytes and entry count.
function mp63SeedStore(maxEntries=64){
 const entries=new Map();let bytes=0;
 function put(id,mesh,N,S,limit){
  if(!Number.isSafeInteger(limit)||limit<0||limit>4*1024*1024)throw Error('Invalid seed budget');
  if(entries.has(id)){bytes-=entries.get(id).mesh.byteLength;entries.delete(id);}
  while(entries.size&&(bytes+mesh.byteLength>limit||entries.size>=maxEntries)){const k=entries.keys().next().value;bytes-=entries.get(k).mesh.byteLength;entries.delete(k);}
  if(mesh.byteLength>limit||!limit)return false;
  entries.set(id,{id,mesh,N,S});bytes+=mesh.byteLength;return true;
 }
 function get(id,N,S){const q=entries.get(id);return q&&q.N===N&&q.S===S?q:null;}
 return {put,get,ids:()=>[...entries.keys()],stats:()=>({entries:entries.size,bytes})};
}
// MP66: bounded rest-surface and derived triangle/BVH cache, isolated from per-pose footprints.
function mp66SurfaceStore(maxEntries=32){
 const entries=new Map();let total=0;
 function bind(b,limit){
  if(!Number.isSafeInteger(limit)||limit<0||limit>4096)throw Error('Invalid attachment surface budget');
  const used=new Map();
  for(const f of b.attachmentFrames||[]){
   if(!f||f.surfaceToken===undefined)continue;
   const id=f.surfaceToken;if(!Number.isSafeInteger(id)||id<1)throw Error('Invalid attachment surface token');
   let q=used.get(id)||entries.get(id);
   if(!q){
    if(!Array.isArray(f.surfaceTriangles)||!f.surfaceTriangles.length||f.surfaceTriangles.length>12000)throw Error('Missing attachment surface');
    q={surfaceTriangles:f.surfaceTriangles};
   }
   f.surfaceTriangles=q.surfaceTriangles;f.triangleData=q.triangleData;f.spatialIndex=q.spatialIndex;used.set(id,q);
  }
  return {commit(){
   for(const f of b.attachmentFrames||[]){const id=f?.surfaceToken,q=used.get(id);if(!q)continue;if(f.triangleData)q.triangleData=f.triangleData;if(f.spatialIndex)q.spatialIndex=f.spatialIndex;}
   for(const [id,q] of used){const old=entries.get(id);if(old){total-=old.surfaceTriangles.length;entries.delete(id);}if(q.surfaceTriangles.length>limit||!limit)continue;
    while(entries.size&&(total+q.surfaceTriangles.length>limit||entries.size>=maxEntries)){const k=entries.keys().next().value;total-=entries.get(k).surfaceTriangles.length;entries.delete(k);}
    entries.set(id,q);total+=q.surfaceTriangles.length;
   }
   return [...entries.keys()];
  }};
 }
 return {bind,stats:()=>({entries:entries.size,triangles:total})};
}
let resident=new Map(),retainedGeometry=null;const mp63Seeds=mp63SeedStore(),mp66Surfaces=mp66SurfaceStore();
function mp60Bounds(mesh){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<mesh.length;i+=6)for(let k=0;k<3;k++){min[k]=Math.min(min[k],mesh[i+k]);max[k]=Math.max(max[k],mesh[i+k]);}return {min,max,size:mesh.length};}
function mp60Region(b,bounds){
 const a=(b.A||b.path?.[0]).now,z=(b.B||b.path?.at(-1)).now,pad=Math.max(b.width,b.depth)+Math.abs(b.bow||0)+(['ACL','PCL','PCL-AL','PCL-PM'].includes(b.id)?14:8);
 return {min:a.map((x,k)=>Math.min(x,z[k],bounds.min[k])),max:a.map((x,k)=>Math.max(x,z[k],bounds.max[k])),pad};
}
// MP71: speculative envelope must contain the entire exact expanded mesh region.
function mp71Envelope(b){
 const anchors=[b.A,b.B,b.origin,...(b.path||[]),...(b.nuchalNodes||[])].filter(Boolean).map(a=>a.now);
 if(!anchors.length||anchors.some(p=>p.length!==3||!p.every(Number.isFinite)))return null;
 const min=[0,1,2].map(k=>Math.min(...anchors.map(p=>p[k]))),max=[0,1,2].map(k=>Math.max(...anchors.map(p=>p[k])));
 const pad=Math.max(b.width,b.depth)+Math.abs(b.bow||0)+(['ACL','PCL','PCL-AL','PCL-PM'].includes(b.id)?14:8)+8;
 return Number.isFinite(pad)?{min,max,pad}:null;
}
function mp71Contains(outer,inner){return !!outer&&!!inner&&[0,1,2].every(k=>Number.isFinite(outer.min[k]-outer.pad)&&Number.isFinite(outer.max[k]+outer.pad)&&Number.isFinite(inner.min[k]-inner.pad)&&Number.isFinite(inner.max[k]+inner.pad)&&inner.min[k]-inner.pad>=outer.min[k]-outer.pad&&inner.max[k]+inner.pad<=outer.max[k]+outer.pad);}
function mp71ExactFields(fields,region){return fields.filter(f=>f.worldBounds&&f.worldBounds.every(([lo,hi],k)=>hi>=region.min[k]-region.pad&&lo<=region.max[k]+region.pad));}
function mp71Solve(mesh,N,S,fields,report,h){
 const raw=createLigamentContactPush(fields),push=AnatomyLigaments.contactQueryScope(raw);
 let out=mesh;
 if(fields.length){out=AnatomyLigaments.autoContactPacked(mesh,N,S,push,report);if(!report.after?.unknownSamples&&(out!==mesh||h.previous))out=AnatomyLigaments.stabilizeContactPacked(mesh,out,N,S,push,h,report);}else{report.status='no-local-fields';h.previous=null;}
 report.sharedQueryCache=push.contactScopeStats();
 return {mesh:out instanceof Float32Array?out:new Float32Array(out),report,history:h.previous&&!report.after?.unknownSamples?h:null};
}
self.onmessage=({data:m})=>{
 try{
  if(m.kind==='discardGeometry'){if(retainedGeometry?.id===m.geometryId)retainedGeometry=null;return;}
  if(m.kind==='geometry'){
   retainedGeometry=null;
   const mode=m.mode||'study',b=m.band,N=m.N,S=m.S;
   if(!Number.isSafeInteger(m.id)||!b||!Number.isInteger(N)||!Number.isInteger(S)||N<1||N>128||S<3||S>40)throw Error('Invalid ligament geometry request');
   const surfacePlan=m.surfaceLimit>0?mp66Surfaces.bind(b,m.surfaceLimit):null;
   let mesh;
   if(mode==='study'){if(N!==40||S!==40||!AnatomyLigamentStudyV1.profiles[b.id])throw Error('Invalid knee geometry request');mesh=AnatomyLigamentStudyV1.packed(b,N,S);}
   else if(mode==='band'){if(!((N===12&&S===10&&!b.nuchalNodes)||(N===28&&S===20&&b.nuchalNodes)))throw Error('Invalid band layout');mesh=new Float64Array(AnatomyLigaments.mesh(b,N,S));}
   else if(mode==='ring'){if(S!==10||b.path?.length!==N+1)throw Error('Invalid ring layout');mesh=new Float64Array(AnatomyLigaments.ringMesh(b));}
   else if(mode==='legacy'){if(N!==12||S!==8)throw Error('Invalid legacy layout');mesh=new Float64Array(AnatomyLigaments.legacyVisualMesh(b));}
   else throw Error('Unknown geometry mode');
   if(mesh.length!==2*(N+1)*S*18||!mesh.every(Number.isFinite))throw Error('Invalid generated ligament mesh');
   const surfaceIds=surfacePlan?.commit();
   const footprints=m.band.attachmentFrames?.map(f=>f?{footprintCache:f.footprintCache,footprintStats:f.footprintStats,lastFootprint:f.lastFootprint,lastFootprintVertices:f.lastFootprintVertices,lastTransitionRings:f.lastTransitionRings,lastDisplacementMm:f.lastDisplacementMm}:null);
   if(m.retainMesh){
    const cached=m.seedLimit>0&&mp63Seeds.put(m.id,mesh,N,S,m.seedLimit),bounds=mp60Bounds(mesh),metadata={id:m.id,bounds,footprints,seedId:cached?m.id:null,seedIds:mp63Seeds.ids(),surfaceIds};
    retainedGeometry={id:m.id,mesh,N,S,cached};
    if(m.fusion){
     const {fields,next}=mp53WorkerFields(m.fusion,resident);resident=next;
     const region=mp60Region(b,bounds);
     if(mp71Contains(m.fusion.envelope,region)){
      const exact=mp71ExactFields(fields,region),report={...m.fusion.report,nearFields:exact.length};
      // MP78: a private unseeded Float32 mesh can be consumed directly; a retained seed stays immutable.
      const result=mp71Solve(mode==='study'?(cached?mesh.slice():mesh):Array.from(mesh),N,S,exact,report,m.fusion.history||{});
      retainedGeometry=null;self.postMessage({...metadata,...result,fused:true},[result.mesh.buffer]);return;
     }
    }
    self.postMessage(metadata);
   }else self.postMessage({id:m.id,mesh,footprints,surfaceIds},[mesh.buffer]);return;
  }
  const lease=retainedGeometry;retainedGeometry=null;
  const seed=m.seedId!==undefined?mp63Seeds.get(m.seedId,m.N,m.S):null;
  const input=m.seedId!==undefined?seed?.mesh:m.geometryId!==undefined?(lease?.id===m.geometryId&&lease.N===m.N&&lease.S===m.S?lease.mesh:null):m.mesh;
  if(m.kind!=='contact'||!Number.isSafeInteger(m.id)||!(input instanceof Float32Array||input instanceof Float64Array)||!Number.isInteger(m.N)||!Number.isInteger(m.S)||!Array.isArray(m.fields))throw Error('Ligament worker request');
  // Preserve the original Array solver arithmetic; quantize only for GPU packing.
  const mesh=m.arrayInput?Array.from(input):(seed||lease?.cached&&input===lease.mesh)?input.slice():input;
  const {fields,next}=mp53WorkerFields(m,resident);resident=next;
  const result=mp71Solve(mesh,m.N,m.S,fields,m.report,m.history||{});
  self.postMessage({id:m.id,...result},[result.mesh.buffer]);
 }catch(error){self.postMessage({id:m?.id,error:String(error.message||error)});}
};
