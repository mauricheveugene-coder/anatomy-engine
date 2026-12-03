// Anatomy Sculpt 2.7: conservative offline local self-contact relaxation, mm.
// Original implementation; no dependencies, no runtime changes or automatic commit.
function proposeLocalRepair(mesh,G,C,options={}){
 const {maxMoveMm=.1,maxVolumeChangeFraction=.005,maxTrials=96,maxPairs=500000,stepMm=.025,protection=null}=options;
 const fail=(reason,extra={})=>({ok:false,reason,previewOnly:true,readyForCommit:false,sourceRevision:mesh?.revision,...extra});
 if(!mesh||typeof mesh.revision!=='string'||!mesh.revision||!Array.isArray(mesh.vertices)||!Array.isArray(mesh.tri)||mesh.vertices.length>300000||mesh.tri.length>600000||!Number.isFinite(maxMoveMm)||maxMoveMm<=0||maxMoveMm>.3||!Number.isFinite(stepMm)||stepMm<=0||stepMm>maxMoveMm||!Number.isFinite(maxVolumeChangeFraction)||maxVolumeChangeFraction<0||maxVolumeChangeFraction>.01||!Number.isSafeInteger(maxTrials)||maxTrials<1||maxTrials>256||!Number.isSafeInteger(maxPairs)||maxPairs<1||maxPairs>500000)throw Error('Invalid local repair settings');
 const v=mesh.vertices,t=mesh.tri,pins=new Set();
 if(protection!==null){
  if(protection.sourceRevision!==mesh.revision||!Array.isArray(protection.vertexIds)||!Array.isArray(protection.faceIds))return fail('invalid-or-stale-protection');
  for(const id of protection.vertexIds){if(!Number.isInteger(id)||id<0||id>=v.length)return fail('invalid-protected-vertex');pins.add(id);}
  for(const id of protection.faceIds){if(!Number.isInteger(id)||id<0||id>=t.length/3)return fail('invalid-protected-face');for(const i of t.slice(id*3,id*3+3))pins.add(i);}
 }
 const guard=G.createGeometryGuard(v,t,{maxVertexMoveMm:maxMoveMm,maxVolumeChangeFraction,pins:[...pins]});
 const parent=Int32Array.from(v,(_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i;};
 for(let k=0;k<t.length;k+=3){const a=root(t[k]);parent[root(t[k+1])]=a;parent[root(t[k+2])]=a;}
 const components=Array.from({length:t.length/3},(_,i)=>root(t[i*3]));
 const collision=C.createCollisionGuard(t,[],{maxPairs});
 function scan(vertices){
  const a=collision.audit(vertices,{maxExamples:4096});
  if(!a.complete||a.examples.length!==a.contactPairs)return null;
  const intra=[],inter=[],keys=new Set();
  for(const e of a.examples){const key=e.face+':'+e.otherFace;keys.add(key);(components[e.face]===components[e.otherFace]?intra:inter).push(e);}
  return {intra,inter,keys};
 }
 const before=scan(v);
 if(!before)return fail('contact-audit-incomplete');
 const summary=r=>({withinShell:r.intra.length,betweenShell:r.inter.length,total:r.keys.size});
 const initial=summary(before);
 if(!before.intra.length)return fail('no-within-shell-contact',{before:initial,after:initial,trials:0});
 // Only vertices incident to a within-shell defect may move. Protect all supplied face anchors.
 const counts=new Map();
 for(const e of before.intra)for(const f of [e.face,e.otherFace])for(const i of t.slice(f*3,f*3+3))if(!pins.has(i))counts.set(i,(counts.get(i)||0)+1);
 const ids=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||a-b);
 if(!ids.length)return fail('all-defect-vertices-protected',{before:initial,after:initial,trials:0});
 let current=v.map(p=>p.slice()),report=before,trials=0,accepted=0;
 const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 // Greedy, deterministic search; no new nonadjacent pairs anywhere, no topology edit.
 for(const id of ids){
  if(!report.intra.length||trials>=maxTrials)break;
  if(!report.intra.some(e=>[e.face,e.otherFace].some(f=>t.slice(f*3,f*3+3).includes(id))))continue;
  let best=null;
  for(const d of directions){
   if(trials>=maxTrials)break;
   trials++;
   const candidate=current.slice();candidate[id]=current[id].map((x,k)=>x+stepMm*d[k]);
   if(!guard.check(candidate).ok)continue;
   const next=scan(candidate);
   if(!next||next.intra.length>=report.intra.length||[...next.keys].some(k=>!report.keys.has(k)))continue;
   if(!best||next.intra.length<best.report.intra.length||next.intra.length===best.report.intra.length&&next.keys.size<best.report.keys.size)best={vertices:candidate,report:next};
  }
  if(best){current=best.vertices;report=best.report;accepted++;}
 }
 const after=summary(report);
 if(!accepted)return fail('no-safe-improvement',{before:initial,after,trials,accepted});
 const checked=guard.check(current);
 if(!checked.ok)return fail('final-geometry-guard',{before:initial,after,trials,accepted});
 const changedVertexIds=ids.filter(i=>current[i].some((x,k)=>x!==v[i][k])).sort((a,b)=>a-b);
 return {ok:true,previewOnly:true,readyForCommit:false,sourceRevision:mesh.revision,before:initial,after,trials,accepted,changedVertexIds,protectedVertices:pins.size,protectionProvided:protection!==null,attachmentInventoryVerified:false,topologyChanged:false,anatomyVerified:false,voidClearanceVerified:false,selfIntersectionsVerified:false,sdfRebuildRequired:true,...checked,candidate:{...mesh,revision:mesh.revision+':local-repair-v27',vertices:current,tri:t.slice()}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={proposeLocalRepair};else globalThis.AnatomyLocalRepair={proposeLocalRepair};
