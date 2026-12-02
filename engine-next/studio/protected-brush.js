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
function createProtectedBrushPreview(bone,controller,onFrame){
 if(!bone?.revision||!Array.isArray(bone.vertices)||!bone.vertices.length||!bone.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!controller||typeof onFrame!=='function')throw Error('Invalid brush session');
 const baseline=bone.vertices.map(p=>p.slice()),revision=bone.revision;
 const index=createBrushIndex(baseline);
 const displayed=baseline.map(p=>p.slice());let previous=[],sequence=0,closed=false;
 function restore(){for(const i of previous)displayed[i]=baseline[i].slice();previous=[];}
 function emit(){onFrame(displayed.map(p=>p.slice()));}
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
  for(let k=0;k<ids.length;k++)displayed[ids[k]]=[r.xyz[k*3],r.xyz[k*3+1],r.xyz[k*3+2]];
  emit();return r;
 }
 return {brush,reset(){if(closed)return;sequence++;restore();emit();},close(){if(closed)return;sequence++;closed=true;restore();emit();controller.close();}};
}
function protectedBrushFixture(){
 const vertices=[],tri=[],pins=[],size=21,step=2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const px=(x-10)*step,py=(y-10)*step;vertices.push([px,py,0]);if(Math.hypot(px,py)<=4)pins.push(y*size+x);}
 for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const a=y*size+x;tri.push(a,a+1,a+size,a+1,a+size+1,a+size);}
 return {bone:{revision:'protected-brush-fixture-v1',vertices,tri},pins};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createProtectedBrushPreview,protectedBrushFixture,createBrushIndex};else globalThis.AnatomyProtectedBrush={createProtectedBrushPreview,protectedBrushFixture,createBrushIndex};
