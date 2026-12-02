// Protected brush preview 1.0; baseline-relative; no anatomy commit.
// Immutable baseline axis index; exact radius filtering and original vertex order.
function createBrushIndex(vertices){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const p of vertices)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 const widths=hi.map((x,k)=>x-lo[k]),axis=widths.indexOf(Math.max(...widths));
 const order=Uint32Array.from(vertices,(_,i)=>i);
 order.sort((a,b)=>vertices[a][axis]-vertices[b][axis]||a-b);
 function bound(x,upper){let l=0,h=order.length;while(l<h){const m=l+Math.floor((h-l)/2),v=vertices[order[m]][axis];if(v<x||(upper&&v===x))l=m+1;else h=m;}return l;}
 return {query(center,radius){
  // Conservative floating-point padding ensures the interval cannot exclude a valid vertex.
  const pad=4*Number.EPSILON*Math.max(1,Math.abs(center[axis]),radius);
  const l=bound(center[axis]-radius-pad,false),h=bound(center[axis]+radius+pad,true),ids=[];
  for(let k=l;k<h;k++){const i=order[k],p=vertices[i];if(Math.hypot(...p.map((x,j)=>x-center[j]))<radius)ids.push(i);}
  ids.sort((a,b)=>a-b);return {ids,visited:h-l};
 }};
}
function createProtectedBrushPreview(bone,controller,onFrame,{sparseFrames=false}={}){
 if(!bone?.revision||!Array.isArray(bone.vertices)||!bone.vertices.length||!bone.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!controller||typeof onFrame!=='function')throw Error('Invalid brush session');
 const baseline=bone.vertices.map(p=>p.slice()),revision=bone.revision;
 const index=createBrushIndex(baseline);
 const displayed=baseline.map(p=>p.slice());let previous=[],sequence=0,closed=false;
 const dirty=new Set();
 function restore(){for(const i of previous){displayed[i]=baseline[i].slice();if(sparseFrames)dirty.add(i);}previous=[];}
 function emit(){if(!sparseFrames){onFrame(displayed.map(p=>p.slice()));return;}const ids=Uint32Array.from([...dirty].sort((a,b)=>a-b)),xyz=new Float64Array(3*ids.length);for(let k=0;k<ids.length;k++)xyz.set(displayed[ids[k]],3*k);dirty.clear();onFrame({indices:ids,xyz});}
 async function brush({center,radiusMm,displacement}={}){
  if(closed)return {ok:false,reason:'brush-closed'};
  const ticket=++sequence;
  if(!Array.isArray(center)||center.length!==3||!center.every(Number.isFinite)||!Array.isArray(displacement)||displacement.length!==3||!displacement.every(Number.isFinite)||!Number.isFinite(radiusMm)||radiusMm<=0||radiusMm>100){restore();emit();return {ok:false,reason:'invalid-brush'};}
  const ids=[],xyz=[];
  for(const i of index.query(center,radiusMm).ids){
   const p=baseline[i],d=Math.hypot(...p.map((x,k)=>x-center[k]));
   if(d>=radiusMm)continue;
   const t=1-d/radiusMm,w=t*t*(3-2*t);
   const v=p.map((x,k)=>x+displacement[k]*w);
   if(!v.every(Number.isFinite)){restore();emit();return {ok:false,reason:'invalid-brush'};}
   if(v.every((x,k)=>x===p[k]))continue;
   ids.push(i);xyz.push(...v);
  }
  let r;try{r=await controller.previewSparse({sourceRevision:revision,indices:new Uint32Array(ids),xyz:new Float64Array(xyz)});}catch(e){r={ok:false,reason:'worker-error'};}
  if(closed||ticket!==sequence)return {ok:false,reason:'superseded'};
  restore();
  if(!r?.ok){emit();return r||{ok:false,reason:'worker-error'};}
  if(r.sourceRevision!==revision||!(r.indices instanceof Uint32Array)||!(r.xyz instanceof Float64Array)||r.indices.length!==ids.length||r.xyz.length!==3*ids.length||!r.indices.every((j,k)=>j===ids[k])||!r.xyz.every(Number.isFinite)){emit();return {ok:false,reason:'invalid-preview'};}
  previous=ids;
  for(let k=0;k<ids.length;k++){displayed[ids[k]]=[r.xyz[k*3],r.xyz[k*3+1],r.xyz[k*3+2]];if(sparseFrames)dirty.add(ids[k]);}
  emit();return r;
 }
 return {brush,reset(){if(closed)return;sequence++;restore();emit();},close(){if(closed)return;sequence++;closed=true;restore();emit();controller.close();}};
}
// Projection and incidence cache for a fixed-topology preview; never mutates source geometry.
// Bounded dynamic screen-space grid. Oversized faces/queries fall back conservatively.
function createFaceGrid(count,{cellSize=32,maxCells=256}={}){
 const cells=new Map(),members=new Array(count),boxes=new Array(count),large=new Set();
 const range=b=>b.map(x=>Math.floor(x/cellSize));
 const manageable=r=>r.every(Number.isSafeInteger)&&(r[2]-r[0]+1)*(r[3]-r[1]+1)<=maxCells;
 function keys(r){const out=[];for(let y=r[1];y<=r[3];y++)for(let x=r[0];x<=r[2];x++)out.push(x+':'+y);return out;}
 function update(id,b){
  for(const key of members[id]||[]){const set=cells.get(key);set.delete(id);if(!set.size)cells.delete(key);}
  large.delete(id);boxes[id]=b;const r=range(b);
  if(!manageable(r)){members[id]=[];large.add(id);return;}
  members[id]=keys(r);for(const key of members[id]){let set=cells.get(key);if(!set)cells.set(key,set=new Set());set.add(id);}
 }
 function query(rect,pad=6){
  const r=range([rect[0]-pad,rect[1]-pad,rect[2]+pad,rect[3]+pad]);let ids;
  if(!manageable(r))ids=Array.from({length:count},(_,i)=>i);
  else{const candidates=new Set(large);for(const key of keys(r))for(const id of cells.get(key)||[])candidates.add(id);ids=[...candidates];}
  const visited=ids.length;
  return {visited,ids:ids.filter(i=>{const b=boxes[i];return b[0]-pad<=rect[2]&&b[2]+pad>=rect[0]&&b[1]-pad<=rect[3]&&b[3]+pad>=rect[1];})};
 }
 return {update,query};
}
function createBrushRenderCache(bone,project){
 const base=bone.vertices.map(p=>p.slice()),p=base.map(project),changed=new Uint8Array(base.length),adj=Array.from(base,()=>[]),faces=[];
 for(let i=0;i<bone.tri.length;i+=3){const ids=bone.tri.slice(i,i+3),id=faces.length;faces.push({id,ids,depth:ids.reduce((s,j)=>s+p[j][2],0),changed:false});for(const j of ids)adj[j].push(id);}
 const grid=createFaceGrid(faces.length),bounds=ids=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const j of ids){const [x,y]=p[j];x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}return [x0,y0,x1,y1];};
 for(const f of faces)grid.update(f.id,bounds(f.ids));
 function apply({indices,xyz}){
  if(!(indices instanceof Uint32Array)||!(xyz instanceof Float64Array)||xyz.length!==indices.length*3||!xyz.every(Number.isFinite)||!indices.every((j,k)=>j<base.length&&(!k||j>indices[k-1])))throw Error('Invalid render delta');
  const touched=new Set();
  for(const j of indices)for(const id of adj[j])touched.add(id);
  let dirtyBounds=null;const include=id=>{for(const j of faces[id].ids){const [x,y]=p[j];if(!dirtyBounds)dirtyBounds=[x,y,x,y];else{dirtyBounds[0]=Math.min(dirtyBounds[0],x);dirtyBounds[1]=Math.min(dirtyBounds[1],y);dirtyBounds[2]=Math.max(dirtyBounds[2],x);dirtyBounds[3]=Math.max(dirtyBounds[3],y);}}};
  for(const id of touched)include(id);
  for(let k=0;k<indices.length;k++){const j=indices[k],v=Array.from(xyz.subarray(k*3,k*3+3));p[j]=project(v);changed[j]=Number(v.some((x,l)=>x!==base[j][l]));for(const f of adj[j])touched.add(f);}
  for(const id of touched){const f=faces[id];f.depth=f.ids.reduce((s,j)=>s+p[j][2],0);f.changed=f.ids.some(j=>changed[j]);grid.update(id,bounds(f.ids));}
  for(const id of touched)include(id);
  return {vertices:indices.length,faces:touched.size,dirtyBounds};
 }
 const queryFaces=(rect,pad=6)=>{const q=grid.query(rect,pad);return {visited:q.visited,faces:q.ids.map(i=>faces[i]).sort((a,b)=>a.depth-b.depth||a.id-b.id)};};
 return {p,apply,queryFaces,orderedFaces:(rect=null,pad=6)=>rect?queryFaces(rect,pad).faces:faces.slice().sort((a,b)=>a.depth-b.depth||a.id-b.id)};
}
// Integer pixel region covering old and new projected triangles; 6px covers lab strokes and pin radius.
function brushDirtyRect(bounds,width,height,pad=6){
 if(!bounds)return null;
 const x0=Math.max(0,Math.floor(bounds[0]-pad)),y0=Math.max(0,Math.floor(bounds[1]-pad)),x1=Math.min(width,Math.ceil(bounds[2]+pad)),y1=Math.min(height,Math.ceil(bounds[3]+pad));
 return x1>x0&&y1>y0?[x0,y0,x1,y1]:null;
}
function protectedBrushFixture(){
 const vertices=[],tri=[],pins=[],size=21,step=2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const px=(x-10)*step,py=(y-10)*step;vertices.push([px,py,0]);if(Math.hypot(px,py)<=4)pins.push(y*size+x);}
 for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const a=y*size+x;tri.push(a,a+1,a+size,a+1,a+size+1,a+size);}
 return {bone:{revision:'protected-brush-fixture-v1',vertices,tri},pins};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createProtectedBrushPreview,protectedBrushFixture,createBrushIndex,createBrushRenderCache,brushDirtyRect,createFaceGrid};else globalThis.AnatomyProtectedBrush={createProtectedBrushPreview,protectedBrushFixture,createBrushIndex,createBrushRenderCache,brushDirtyRect,createFaceGrid};
