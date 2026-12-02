// Shared anatomy interfaces: lightweight, revision-aware; no mesh or SDF copies.
(()=>{'use strict';
function createSkeleton({count,frameFor,revision}){
 const valid=id=>Number.isInteger(id)&&id>=0&&id<count;
 function frame(id,out=new Float32Array(12),offset=0){
  if(!valid(id)||!Number.isInteger(offset)||offset<0||out.length<offset+12)throw Error('Invalid bone frame request');
  const f=frameFor(id);if(!f||f.length!==4)return null;
  const o=f[0].now;
  for(let k=0;k<3;k++){out[offset+k]=o[k];for(let j=1;j<4;j++)out[offset+j*3+k]=f[j].now[k]-o[k];}
  return out;
 }
 return Object.freeze({count,revision,frame,snapshot(ids,out=new Float32Array(ids.length*12)){if(out.length<ids.length*12)throw Error('Short frame buffer');const rev=revision();for(let i=0;i<ids.length;i++)if(!frame(ids[i],out,i*12))throw Error('Missing bone frame '+ids[i]);return {revision:rev,units:'mm',layout:'origin,axisX,axisY,axisZ',ids:ids.slice(),frames:out};}});
}
// Preserve legacy exterior sentinel for existing geometry, but never confuse it
// with verified clearance in the strict diagnostic interface.
function sampleWorld(f,x,y,z,sample,contains,strict=false){
 if(!f)return null;if(!contains(f,x,y,z))return strict?null:100;
 const o=f.contactOrigin,a=f.contactAxes,dx=x-o[0],dy=y-o[1],dz=z-o[2];
 const lx=0+a[0][0]*dx+a[0][1]*dy+a[0][2]*dz,ly=0+a[1][0]*dx+a[1][1]*dy+a[1][2]*dz,lz=0+a[2][0]*dx+a[2][1]*dy+a[2][2]*dz,step=f.step||2;
 if(strict&&(lx<f.o[0]||ly<f.o[1]||lz<f.o[2]||lx>=f.o[0]+step*(f.n[0]-1)||ly>=f.o[1]+step*(f.n[1]-1)||lz>=f.o[2]+step*(f.n[2]-1)))return null;
 return sample(f,lx,ly,lz);
}
// Reusable contact selection for legacy muscle solvers. Same ordering and weights.
function strongestPush(fields,x,y,z,contains,push,out){
 let best=0;out[0]=out[1]=out[2]=0;
 for(const f of fields){if(!contains(f,x,y,z))continue;const v=push(f,x,y,z);if(v){const d=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];if(d>best){best=d;out[0]=v[0];out[1]=v[1];out[2]=v[2];}}}return best;
}
function createContactAdapter({sample,contains,push}){const always=()=>true;return Object.freeze({distance:(f,p,checkBounds=true)=>sampleWorld(f,p[0],p[1],p[2],sample,checkBounds?contains:always),strongest:(fields,x,y,z,out)=>strongestPush(fields,x,y,z,contains,push,out)});}
function createCollision({fields,prepare,contains,sample,push,poseRevision,fieldRevision}){
 let index=new Map(),indexed=null,preparedPose=null,preparedField=null,preparations=0,queries=0;
 function refresh(){const p=poseRevision(),f=fieldRevision();if(p!==preparedPose||f!==preparedField){prepare();preparedPose=p;preparedField=f;preparations++;}if(f!==indexed){index=new Map(fields().map(x=>[x.id,x]));indexed=f;}}
 function read(id,x,y,z,out){out.distanceMm=null;out.status='missing-field';const f=index.get(id);if(!f)return out;const d=sampleWorld(f,x,y,z,sample,contains,true);out.status=d===null?'outside-grid':Number.isFinite(d)?'sampled':'invalid-sample';if(Number.isFinite(d))out.distanceMm=d;return out;}
 function query(id,x,y,z,out={}){if(!Number.isInteger(id)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))throw Error('Invalid collision query');refresh();queries++;return read(id,x,y,z,out);}
 function audit(ids,points,{maxQueries=4096,margin=0}={}){
  if(!Array.isArray(ids)||!ids.length||!ids.every(Number.isInteger)||!Array.isArray(points)||!Number.isInteger(maxQueries)||maxQueries<0||maxQueries>65536||!Number.isFinite(margin))throw Error('Invalid contact audit');
  refresh();const pr=poseRevision(),fr=fieldRevision(),unique=[...new Set(ids)],out={poseRevision:pr,fieldRevision:fr,points:points.length,checked:0,penetrating:0,unknown:0,outside:0,missing:0,invalid:0,maxDepthMm:0,complete:true,stale:false};const q={};
  outer:for(const p of points){if(!p||p.length!==3||!Array.from(p).every(Number.isFinite))throw Error('Invalid audit point');for(const id of unique){if(out.checked>=maxQueries){out.complete=false;break outer;}read(id,p[0],p[1],p[2],q);out.checked++;if(q.status==='sampled'){const depth=margin-q.distanceMm;if(depth>0){out.penetrating++;out.maxDepthMm=Math.max(out.maxDepthMm,depth);}}else{out.unknown++;out.complete=false;if(q.status==='outside-grid')out.outside++;else if(q.status==='missing-field')out.missing++;else out.invalid++;}}}
  out.stale=pr!==poseRevision()||fr!==fieldRevision();if(out.stale)out.complete=false;return out;
 }
 return Object.freeze({query,audit,push(id,x,y,z){const q=query(id,x,y,z);return q.status==='sampled'?push(index.get(id),x,y,z):null;},coverage(){refresh();return {poseRevision:poseRevision(),fieldRevision:fieldRevision(),loadedIds:[...index.keys()]};},stats:()=>({preparations,queries,fields:index.size})});
}
const api=Object.freeze({createSkeleton,createCollision,sampleWorld,strongestPush,createContactAdapter});if(typeof window!=='undefined')window.AnatomySharedEngines=api;if(typeof module!=='undefined')module.exports=api;
})();
