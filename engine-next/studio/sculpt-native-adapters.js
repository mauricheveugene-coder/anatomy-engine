// Native Sculpt adapters 0.9.0; renderer local indices, xyz+normal stride, world mm.
function boneSnapshot(bones,v,indices,id,revision){
 if(!Number.isInteger(id)||id<0||id>=bones.length||!revision||!v||v.length%6||!indices)throw Error('Invalid bone snapshot input');
 const b=bones[id],start=b[6],end=bones[id+1]?.[6]??v.length/6,first=b[4],count=b[5];
 if(![start,end,first,count].every(Number.isSafeInteger)||start<0||end<=start||end>v.length/6||first<0||count<=0||count%3||first+count>indices.length)throw Error('Invalid bone ranges');
 const vertices=Array.from({length:end-start},(_,i)=>Array.from(v.slice((start+i)*6,(start+i)*6+3))),tri=Array.from(indices.slice(first,first+count));
 if(!vertices.every(p=>p.every(Number.isFinite))||!tri.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length))throw Error('Invalid bone geometry');
 return {id:'bone:'+id,kind:'skeleton',revision,vertices,tri,boneId:id,name:b[0]};
}
function surfaceAnchorPins(bone,anchor,point,tolerance){
 if(!anchor||anchor.revision!==bone.revision||!Number.isSafeInteger(anchor.face)||anchor.face<0||anchor.face>=bone.tri.length/3||!Array.isArray(anchor.weights)||anchor.weights.length!==3||!anchor.weights.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||Math.abs(anchor.weights.reduce((a,b)=>a+b,0)-1)>1e-8||!Number.isFinite(tolerance)||tolerance<0||tolerance>.1||!point||point.length!==3||!Array.from(point).every(Number.isFinite))return null;
 const ids=bone.tri.slice(anchor.face*3,anchor.face*3+3),v=ids.map(i=>bone.vertices[i]);
 if(new Set(ids).size!==3||!v.every(p=>p&&p.length===3&&p.every(Number.isFinite)))return null;
 const a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i]);
 const area=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
 if(!Number.isFinite(area)||area<=1e-12)return null;
 const p=[0,1,2].map(k=>v.reduce((sum,q,i)=>sum+q[k]*anchor.weights[i],0));
 const distanceMm=Math.hypot(...p.map((x,k)=>x-point[k]));
 return Number.isFinite(distanceMm)&&distanceMm<=tolerance?{vertices:ids,distanceMm}:null;
}
function attachmentFootprintPins(bone,anchor){
 const faces=anchor?.footprintFaces;
 if(!anchor||anchor.revision!==bone.revision||!Array.isArray(faces)||faces.length<1||faces.length>4096||!faces.includes(anchor.face)||new Set(faces).size!==faces.length)return null;
 const edges=new Map(),adj=new Map(),pins=new Set(),triangles=new Set();
 for(const face of faces){
  if(!Number.isSafeInteger(face)||face<0||face>=bone.tri.length/3)return null;
  const ids=Array.from(bone.tri.slice(face*3,face*3+3));
  if(new Set(ids).size!==3||!ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<bone.vertices.length))return null;
  const key=ids.slice().sort((a,b)=>a-b).join(':');
  if(triangles.has(key))return null;triangles.add(key);
  const v=ids.map(i=>bone.vertices[i]);if(!v.every(p=>p&&p.length===3&&p.every(Number.isFinite)))return null;
  const a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i]);
  const area=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);if(!Number.isFinite(area)||area<=1e-12)return null;
  adj.set(face,[]);for(const i of ids)pins.add(i);
  for(let i=0;i<3;i++){const u=ids[i],v=ids[(i+1)%3],edge=u<v?u+':'+v:v+':'+u;
   if(!edges.has(edge)){edges.set(edge,{face,u,v,count:1});continue;}
   const prior=edges.get(edge);if(prior.count!==1||prior.u===u)return null;prior.count++;adj.get(face).push(prior.face);adj.get(prior.face).push(face);
  }
 }
 const visited=new Set([anchor.face]),stack=[anchor.face];while(stack.length){for(const next of adj.get(stack.pop()))if(!visited.has(next)){visited.add(next);stack.push(next);}}
 if(visited.size!==faces.length)return null;
 return {vertices:[...pins].sort((a,b)=>a-b),faces:faces.slice().sort((a,b)=>a-b)};
}
function proposeAttachmentFootprint(bone,anchor,point,{radiusMm,maxNormalAngleDeg=60,maxFaces=4096}={}){
 const fail=reason=>({ok:false,reason});
 if(!Number.isFinite(radiusMm)||radiusMm<=0||radiusMm>100||!Number.isFinite(maxNormalAngleDeg)||maxNormalAngleDeg<0||maxNormalAngleDeg>90||!Number.isSafeInteger(maxFaces)||maxFaces<1||maxFaces>4096)return fail('invalid-options');
 if(!bone?.tri||!bone?.vertices||!bone.revision||bone.tri.length%3||bone.tri.length/3>200000)return fail('mesh-budget-or-format');
 if(!surfaceAnchorPins(bone,anchor,point,.001))return fail('invalid-anchor');
 const count=bone.tri.length/3,normal=(ids)=>{
  if(new Set(ids).size!==3||!ids.every(i=>Number.isSafeInteger(i)&&i>=0&&i<bone.vertices.length))return null;
  const [a,b,c]=ids.map(i=>bone.vertices[i]);if(![a,b,c].every(p=>p&&p.length===3&&p.every(Number.isFinite)))return null;
  const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n);
  return Number.isFinite(l)&&l>1e-12?n.map(x=>x/l):null;
 };
 const idsAt=f=>Array.from(bone.tri.slice(f*3,f*3+3)),seedNormal=normal(idsAt(anchor.face)),cos=Math.cos(maxNormalAngleDeg*Math.PI/180);
 if(!seedNormal)return fail('invalid-seed');
 const eligible=new Set(),edges=new Map();
 const edgeKey=(u,v)=>u<v?u+':'+v:v+':'+u;
 for(let f=0;f<count;f++){
  const ids=idsAt(f),n=normal(ids);
  if(!n)return fail('invalid-mesh-face');
  if(n.reduce((s,x,k)=>s+x*seedNormal[k],0)+1e-12<cos||!ids.every(i=>Math.hypot(...bone.vertices[i].map((x,k)=>x-point[k]))<=radiusMm))continue;
  eligible.add(f);
  for(let j=0;j<3;j++){const k=edgeKey(ids[j],ids[(j+1)%3]);if(!edges.has(k))edges.set(k,[]);}
 }
 if(!eligible.has(anchor.face))return fail('seed-outside-radius');
 for(let f=0;f<count;f++){const ids=idsAt(f);for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],list=edges.get(edgeKey(u,v));if(list&&list.length<3)list.push({f,u,v});}}
 const visited=new Set([anchor.face]),stack=[anchor.face];
 while(stack.length){const f=stack.pop(),ids=idsAt(f);for(let j=0;j<3;j++){
  const u=ids[j],v=ids[(j+1)%3],list=edges.get(edgeKey(u,v));
  if(list.length>2)return fail('non-manifold-edge');
  if(list.length!==2)continue;
  const other=list.find(x=>x.f!==f);
  if(!other||other.u!==v||other.v!==u)return fail('inconsistent-winding');
  if(!eligible.has(other.f)||visited.has(other.f))continue;
  if(visited.size>=maxFaces)return fail('footprint-budget');
  visited.add(other.f);stack.push(other.f);
 }}
 const proposed={revision:bone.revision,face:anchor.face,weights:anchor.weights.slice(),footprintFaces:[...visited].sort((a,b)=>a-b)};
 const pins=attachmentFootprintPins(bone,proposed);
 return pins?{ok:true,proposalOnly:true,anchor:proposed,vertices:pins.vertices,radiusMm,maxNormalAngleDeg}:fail('invalid-footprint');
}
function attachmentTransition(bone,pins,{widthMm,maxVisited=50000}={}){
 const fail=reason=>({ok:false,reason});
 if(!Number.isFinite(widthMm)||widthMm<=0||widthMm>100||!Number.isSafeInteger(maxVisited)||maxVisited<1||maxVisited>200000)return fail('invalid-options');
 const v=bone?.vertices,t=bone?.tri;
 if(!bone?.revision||!Array.isArray(v)||!Array.isArray(t)||!v.length||v.length>300000||!t.length||t.length%3||t.length/3>200000)return fail('mesh-budget-or-format');
 if(!Array.isArray(pins)||!pins.length||pins.length>maxVisited||!pins.every(i=>Number.isSafeInteger(i)&&i>=0&&i<v.length))return fail('invalid-pins');
 if(!v.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))return fail('invalid-vertex');
 const adj=new Map(),add=(a,b,d)=>{if(!adj.has(a))adj.set(a,new Map());adj.get(a).set(b,d)};
 for(let i=0;i<t.length;i+=3){
  const ids=[t[i],t[i+1],t[i+2]];
  if(new Set(ids).size!==3||!ids.every(j=>Number.isSafeInteger(j)&&j>=0&&j<v.length))return fail('invalid-face');
  const a=v[ids[0]],b=v[ids[1]],c=v[ids[2]],u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);
  const area=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]);
  if(!Number.isFinite(area)||area<=1e-12)return fail('degenerate-face');
  for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3];if(adj.get(a)?.has(b))continue;const d=Math.hypot(...v[a].map((x,k)=>x-v[b][k]));if(!Number.isFinite(d)||d<=0)return fail('invalid-edge');add(a,b,d);add(b,a,d);}
 }
 const heap=[],dist=new Map(),done=new Set();
 const push=x=>{let i=heap.length;heap.push(x);while(i>0){const p=(i-1)>>1;if(heap[p][0]<=x[0])break;heap[i]=heap[p];i=p;}heap[i]=x;};
 const pop=()=>{const top=heap[0],x=heap.pop();if(heap.length){let i=0;while(2*i+1<heap.length){let j=2*i+1;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=x[0])break;heap[i]=heap[j];i=j;}heap[i]=x;}return top;};
 for(const i of new Set(pins)){dist.set(i,0);push([0,i]);}
 while(heap.length){
  const [d,i]=pop();if(done.has(i)||d!==dist.get(i))continue;
  done.add(i);
  for(const [j,l] of adj.get(i)||[]){const nd=d+l;if(nd>=widthMm||nd>=(dist.get(j)??Infinity))continue;if(!dist.has(j)&&dist.size>=maxVisited)return fail('transition-budget');dist.set(j,nd);push([nd,j]);}
 }
 const weights=[...dist].sort((a,b)=>a[0]-b[0]).map(([vertex,distanceMm])=>{const x=distanceMm/widthMm;return {vertex,distanceMm,weight:x*x*(3-2*x)};});
 return {ok:true,revision:bone.revision,widthMm,weights};
}
function previewAttachmentTransition(bone,patch,pins,options){
 const fail=reason=>({ok:false,reason});
 if(!bone||!patch||patch.sourceRevision!==bone.revision||!Array.isArray(patch.vertices)||!Array.isArray(patch.tri)||!Array.isArray(bone.vertices)||!Array.isArray(bone.tri)||patch.vertices.length!==bone.vertices.length||patch.tri.length!==bone.tri.length||patch.tri.some((x,i)=>x!==bone.tri[i])||!patch.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))return fail('invalid-patch');
 const transition=attachmentTransition(bone,pins,options);
 if(!transition.ok)return transition;
 const weights=new Map(transition.weights.map(x=>[x.vertex,x.weight])),vertices=[];
 for(let i=0;i<bone.vertices.length;i++){const w=weights.get(i)??1,a=bone.vertices[i],b=patch.vertices[i],p=w===0?a.slice():w===1?b.slice():a.map((x,k)=>x+(b[k]-x)*w);if(!p.every(Number.isFinite))return fail('invalid-displacement');vertices.push(p);}
 return {ok:true,previewOnly:true,sourceRevision:bone.revision,vertices,tri:bone.tri.slice(),transition};
}
function createAttachmentSession(bone,pins,options={}){
 const fail=reason=>({ok:false,reason});
 const {widthMm,maxVisited=50000,minAreaRatio=.25,maxAreaRatio=4,maxEdgeRatio=2,minEdgeRatio=.5,minNormalDot=.1}=options;
 if(![minAreaRatio,maxAreaRatio,maxEdgeRatio,minEdgeRatio,minNormalDot].every(Number.isFinite)||minAreaRatio<=0||minAreaRatio>1||maxAreaRatio<1||minEdgeRatio<=0||minEdgeRatio>1||maxEdgeRatio<1||minNormalDot<0||minNormalDot>1)return fail('invalid-guard-options');
 if(!bone?.revision||!Array.isArray(bone.vertices)||bone.vertices.length>300000||!Array.isArray(bone.tri)||bone.tri.length>600000)return fail('mesh-budget-or-format');
 // Own the baseline; no caller mutation can corrupt cached data.
 const transition=attachmentTransition(bone,pins,{widthMm,maxVisited});
 if(!transition.ok)return transition;
 const revision=bone.revision,vertices=bone.vertices.map(p=>p.slice()),tri=bone.tri.slice(),weights=new Float64Array(vertices.length);weights.fill(1);
 for(const x of transition.weights)weights[x.vertex]=x.weight;
 function metrics(v,i){
  const a=v(tri[i]),b=v(tri[i+1]),c=v(tri[i+2]),u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],area=Math.hypot(...n);
  return {area,n,edges:[Math.hypot(...u),Math.hypot(...w),Math.hypot(...c.map((x,k)=>x-b[k]))]};
 }
 const baseline=Array.from({length:tri.length/3},(_,f)=>metrics(j=>vertices[j],3*f));
 // Compact CSR vertex-to-face incidence, built once per immutable baseline.
 let offsets=new Uint32Array(vertices.length+1),incident=new Uint32Array(tri.length);
 for(const j of tri)offsets[j+1]++;
 for(let j=1;j<offsets.length;j++)offsets[j]+=offsets[j-1];
 const cursor=offsets.slice();
 for(let i=0;i<tri.length;i++)incident[cursor[tri[i]]++]=Math.floor(i/3);
 function faceGuard(f,at){
   const a=baseline[f],b=metrics(at,f*3),ratio=b.area/a.area;
   if(!Number.isFinite(ratio)||b.area<=1e-12||ratio<minAreaRatio||ratio>maxAreaRatio)return {ok:false,reason:'face-area-limit',face:f};
   const dot=a.n.reduce((s,x,k)=>s+(x/a.area)*(b.n[k]/b.area),0);
   if(!Number.isFinite(dot)||dot<minNormalDot)return {ok:false,reason:'face-orientation-limit',face:f};
   if(b.edges.some((x,k)=>!Number.isFinite(x/a.edges[k])||x/a.edges[k]<minEdgeRatio||x/a.edges[k]>maxEdgeRatio))return {ok:false,reason:'edge-length-limit',face:f};
   return null;
 }
 let disposed=false;
 function preview(patch){
  if(disposed)return fail('session-disposed');
  if(!patch||patch.sourceRevision!==revision||!Array.isArray(patch.vertices)||patch.vertices.length!==vertices.length||!Array.isArray(patch.tri)||patch.tri.length!==tri.length||patch.tri.some((x,i)=>x!==tri[i])||!patch.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))return fail('invalid-patch');
  const out=vertices.map((a,i)=>{const w=weights[i],b=patch.vertices[i];return w===0?a.slice():w===1?b.slice():a.map((x,k)=>x+(b[k]-x)*w)});
  if(!out.every(p=>p.every(Number.isFinite)))return fail('invalid-displacement');
  for(let f=0;f<baseline.length;f++){
   const i=f*3;
   if([tri[i],tri[i+1],tri[i+2]].every(j=>out[j].every((x,k)=>x===vertices[j][k])))continue;
   const failure=faceGuard(f,j=>out[j]);if(failure)return failure;
  }
  return {ok:true,previewOnly:true,sourceRevision:revision,vertices:out,tri:tri.slice()};
 }
 function previewSparse(patch){
  if(disposed)return fail('session-disposed');
  const ids=patch?.indices,xyz=patch?.xyz;
  if(patch?.sourceRevision!==revision||!(ids instanceof Uint32Array)||!(xyz instanceof Float64Array)||ids.length>vertices.length||xyz.length!==ids.length*3)return fail('invalid-patch');
  const changed=new Map(),faces=new Set(),out=new Float64Array(xyz.length);
  for(let k=0;k<ids.length;k++){
   const j=ids[k],b=[xyz[3*k],xyz[3*k+1],xyz[3*k+2]];
   if(j>=vertices.length||(k&&j<=ids[k-1])||!b.every(Number.isFinite))return fail('invalid-patch');
   const a=vertices[j],w=weights[j],p=w===0?a.slice():w===1?b:a.map((x,i)=>x+(b[i]-x)*w);
   if(!p.every(Number.isFinite))return fail('invalid-displacement');out.set(p,k*3);
   if(p.every((x,i)=>x===a[i]))continue;
   changed.set(j,p);for(let i=offsets[j];i<offsets[j+1];i++)faces.add(incident[i]);
  }
  const at=j=>changed.get(j)??vertices[j];
  for(const f of [...faces].sort((a,b)=>a-b)){const failure=faceGuard(f,at);if(failure)return failure;}
  return {ok:true,previewOnly:true,sourceRevision:revision,indices:ids.slice(),xyz:out,checkedFaces:faces.size};
 }
 return {ok:true,revision,protectedVertices:transition.weights.length,preview,previewSparse,dispose(){disposed=true;vertices.length=0;tri.length=0;baseline.length=0;weights.fill(0);offsets=null;incident=null;}};
}
function ligamentBonePins(bone,bands,{maxDistanceMm=.001}={}){
 if(!Number.isFinite(maxDistanceMm)||maxDistanceMm<0||maxDistanceMm>.1||!Array.isArray(bands))throw Error('Invalid anchor input');
 const pins=new Set(),unresolved=[],matched=[];
 for(const band of bands){
 if(!Array.isArray(band.bones)||band.bones.length!==2)throw Error('Invalid ligament bones');
 for(const [j,key] of ['A','B'].entries()){
 if(band.bones[j]!==bone.boneId)continue;
 if(key==='B'&&(band.softTissueEndpoint||Number.isFinite(band.cartilageWeight))){unresolved.push({id:band.id,endpoint:key,reason:'soft-tissue-endpoint'});continue;}
 const p=band[key]?.now;
 if(!p||p.length!==3||!Array.from(p).every(Number.isFinite)){unresolved.push({id:band.id,endpoint:key,reason:'missing-anchor'});continue;}
 if(band[key].surfaceAnchor!==undefined){
 const hit=surfaceAnchorPins(bone,band[key].surfaceAnchor,p,maxDistanceMm);
 if(!hit){unresolved.push({id:band.id,endpoint:key,reason:'invalid-surface-anchor'});continue;}
 const explicit=band[key].surfaceAnchor;
 if(explicit.footprintFaces!==undefined){
  const footprint=attachmentFootprintPins(bone,explicit);
  if(!footprint){unresolved.push({id:band.id,endpoint:key,reason:'invalid-attachment-footprint'});continue;}
  for(const i of footprint.vertices)pins.add(i);matched.push({id:band.id,endpoint:key,...hit,...footprint});continue;
 }
 for(const i of hit.vertices)pins.add(i);matched.push({id:band.id,endpoint:key,...hit});continue;
 }
 let nearest=Infinity,ids=[];for(let i=0;i<bone.vertices.length;i++){const q=bone.vertices[i],d=Math.hypot(...q.map((x,k)=>x-p[k]));if(d<nearest)nearest=d;if(d<=maxDistanceMm)ids.push(i);}
 if(!ids.length){unresolved.push({id:band.id,endpoint:key,reason:'anchor-not-on-vertex',distanceMm:nearest});continue;}
 for(const i of ids)pins.add(i);matched.push({id:band.id,endpoint:key,vertices:ids,distanceMm:nearest});
 }}
 return {complete:unresolved.length===0,pins:[...pins].sort((a,b)=>a-b),matched,unresolved};
}
function sdfInvalidationPlan(manifest,boneId){
 if(!Number.isInteger(boneId)||boneId<0||!manifest?.regions)throw Error('Invalid SDF manifest');
 const regions=[];for(const [key,r] of Object.entries(manifest.regions)){if(!Array.isArray(r.ids)||!r.ids.every(Number.isInteger))throw Error('Invalid SDF region');if(r.ids.includes(boneId))regions.push(key);}
 return {boneId,regions,regionalCoverage:regions.length>0,requiresFieldRebuild:true,requiresLegacyFieldAudit:true,cacheClearAloneSufficient:false};
}
function createBoneReview({bone,bands,manifest}){
 const anchors=ligamentBonePins(bone,bands),plan=sdfInvalidationPlan(manifest,bone.boneId);
 function skeleton(c){if(c.target!==bone.id)return {ok:false,reason:'wrong-target'};const p=c.patch;if(!p||p.vertices.length!==bone.vertices.length||p.tri.length!==bone.tri.length||p.tri.some((x,i)=>x!==bone.tri[i])||!p.vertices.every(x=>x.length===3&&x.every(Number.isFinite)))return {ok:false,reason:'topology-changed'};return {ok:true,sourceRevision:c.sourceRevision,poseId:c.poseId};}
 function ligament(c){if(c.target!==bone.id||!anchors.complete)return {ok:false,reason:'unresolved-attachments'};if(anchors.pins.some(i=>!c.patch.vertices[i]||c.patch.vertices[i].some((x,k)=>x!==bone.vertices[i][k])))return {ok:false,reason:'attachment-moved'};return {ok:true,sourceRevision:c.sourceRevision,poseId:c.poseId};}
 // Old field data cannot authorize geometry edits; a future candidate-specific
 // field generator and validator must replace this conservative gate.
 function sdf(){return {ok:false,reason:'candidate-field-rebuild-required',plan};}
 return {anchors,plan,reviewers:{skeleton,ligament,sdf}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview,surfaceAnchorPins,attachmentFootprintPins,proposeAttachmentFootprint,attachmentTransition,previewAttachmentTransition,createAttachmentSession};else globalThis.AnatomySculptNative={boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview,surfaceAnchorPins,attachmentFootprintPins,proposeAttachmentFootprint,attachmentTransition,previewAttachmentTransition,createAttachmentSession};
