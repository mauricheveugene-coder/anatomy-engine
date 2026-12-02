// Engine Sculpt Bridge 0.1.0; original, offline, shared world-space snapshots in mm.
function createSculptBridge(snapshot,options={}){
 const {smartRelax=(typeof module!=='undefined'&&module.exports?require('./smart-relax.js').smartRelax:globalThis.AnatomySmartRelax.smartRelax)}=options;
 const kinds=new Set(['skeleton','muscle','tendon','ligament','cartilage','organ','vessel','nerve','lymph','fat']);
 const nonempty=x=>typeof x==='string'&&x.trim().length>0;
 function normalize(s){
 if(!s||s.units!=='mm'||s.space!=='world'||!nonempty(s.poseId)||!nonempty(s.revision)||!Array.isArray(s.meshes)||!s.meshes.length||!Array.isArray(s.attachments)||!Array.isArray(s.contacts))throw Error('Invalid shared snapshot');
 const meshes=new Map();
 for(const m of s.meshes){
 if(!m||!nonempty(m.id)||meshes.has(m.id)||!kinds.has(m.kind)||!nonempty(m.revision)||!Array.isArray(m.vertices)||!m.vertices.length||!m.vertices.every(p=>p&&p.length===3&&Array.from(p).every(Number.isFinite)))throw Error('Invalid shared mesh');
 const v=m.vertices.map(p=>Array.from(p)),t=Array.from(m.tri||[]);
 if(!t.length||t.length%3||!t.every(i=>Number.isInteger(i)&&i>=0&&i<v.length))throw Error('Invalid shared triangles');
 meshes.set(m.id,{id:m.id,kind:m.kind,revision:m.revision,vertices:v,tri:t});
 }
 const anchors=s.attachments.map(a=>{
 if(!a||!meshes.has(a.owner)||!meshes.has(a.target)||a.owner===a.target||!Array.isArray(a.vertices)||!a.vertices.length||!a.vertices.every(i=>Number.isInteger(i)&&i>=0&&i<meshes.get(a.target).vertices.length))throw Error('Invalid attachment');
 if(!Array.isArray(a.ownerVertices)||!a.ownerVertices.length||!a.ownerVertices.every(i=>Number.isInteger(i)&&i>=0&&i<meshes.get(a.owner).vertices.length))throw Error('Missing or invalid owner attachment vertices');
 return {owner:a.owner,target:a.target,vertices:[...new Set(a.vertices)],ownerVertices:[...new Set(a.ownerVertices)]};
 });
 const contacts=s.contacts.map(c=>{
 if(!c||!meshes.has(c.a)||!meshes.has(c.b)||c.a===c.b||!['attachment','articular','nested','other'].includes(c.kind))throw Error('Invalid anatomical contact');
 return {a:c.a,b:c.b,kind:c.kind};
 });
 return {poseId:s.poseId,revision:s.revision,meshes,anchors,contacts};
 }
 const baseline=normalize(snapshot);
 const fingerprint=s=>JSON.stringify([s.poseId,s.revision,[...s.meshes.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(m=>[m.id,m.kind,m.revision,m.vertices,m.tri]),s.anchors,s.contacts]);
 // One captured scene at a time; no mutable engine-owned objects escape.
 const signature=fingerprint(baseline),issued=new WeakMap();
 function propose(id,settings={}){
 const mesh=baseline.meshes.get(id);if(!mesh)throw Error('Unknown sculpt target');
 const pins=[...new Set([...baseline.anchors.filter(a=>a.target===id).flatMap(a=>a.vertices),...baseline.anchors.filter(a=>a.owner===id).flatMap(a=>a.ownerVertices),...(settings.pins||[])])];
 const others=[...baseline.meshes.values()].filter(m=>m.id!==id),related=baseline.contacts.filter(c=>c.a===id||c.b===id);
 // Contact semantics are recorded, not used as collision exemptions: no depth proof yet.
 const {passes,strength,protectRings,maxVertexMoveMm,maxVolumeChangeFraction,collisionOptions}=settings;
 const config={pins,obstacles:others.map(m=>({vertices:m.vertices.map(p=>p.slice()),tri:m.tri.slice()}))};
 for(const [k,v] of Object.entries({passes,strength,protectRings,maxVertexMoveMm,maxVolumeChangeFraction,collisionOptions}))if(v!==undefined)config[k]=v;
 let result;
 try{result=smartRelax(mesh.vertices.map(p=>p.slice()),mesh.tri.slice(),config);}
 catch(e){return {ok:false,reason:String(e.message||e),target:id,declaredContacts:related.map(c=>({...c})),runtimeIntegration:false};}
 if(!result.acceptedSteps)return {ok:false,reason:'no-safe-improvement',target:id,declaredContacts:related.map(c=>({...c})),runtimeIntegration:false};
 const proposal={ok:true,target:id,kind:mesh.kind,sourceRevision:baseline.revision,poseId:baseline.poseId,pinnedVertices:pins.slice(),affectedEngines:[...new Set([mesh.kind,...baseline.anchors.filter(a=>a.target===id||a.owner===id).map(a=>baseline.meshes.get(a.target===id?a.owner:a.target).kind),...related.map(c=>baseline.meshes.get(c.a===id?c.b:c.a).kind)])],declaredContacts:related.map(c=>({...c})),report:{before:result.before,after:result.after,maxMoveMm:result.maxMoveMm,maxVolumeChangeFraction:result.maxVolumeChangeFraction,containmentVerified:false,sweptVerified:false},runtimeIntegration:false};
 issued.set(proposal,{target:id,vertices:result.vertices.map(p=>p.slice()),tri:result.tri.slice()});
 return proposal;
 }
 function prepareCommit(proposal,current){
 const payload=issued.get(proposal);if(!payload)return {ok:false,reason:'unknown-proposal'};
 let fresh;try{fresh=normalize(current);}catch(e){return {ok:false,reason:'invalid-current-snapshot'};}
 if(fingerprint(fresh)!==signature)return {ok:false,reason:'stale-snapshot'};
 // A patch for explicit engine review, never a live mutation.
 return {ok:true,target:payload.target,vertices:payload.vertices.map(p=>p.slice()),tri:payload.tri.slice(),requiresEngineReview:true,requiresContactAndPoseValidation:true};
 }
 return {propose,prepareCommit};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSculptBridge};else globalThis.AnatomySculptBridge={createSculptBridge};
