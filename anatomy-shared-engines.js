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
function createCollision({fields,prepare,contains,sample,push,poseRevision,fieldRevision}){
 let index=new Map(),indexed=-1;
 function refresh(){prepare();const rev=fieldRevision();if(rev!==indexed){index=new Map(fields().map(f=>[f.id,f]));indexed=rev;}}
 function query(id,x,y,z,out={}){
  if(!Number.isInteger(id)||![x,y,z].every(Number.isFinite))throw Error('Invalid collision query');
  refresh();out.distanceMm=null;out.status='missing-field';const f=index.get(id);if(!f)return out;
  out.status='outside-grid';if(!contains(f,x,y,z))return out;
  const o=f.contactOrigin,a=f.contactAxes,dx=x-o[0],dy=y-o[1],dz=z-o[2];
  const d=sample(f,dx*a[0][0]+dy*a[0][1]+dz*a[0][2],dx*a[1][0]+dy*a[1][1]+dz*a[1][2],dx*a[2][0]+dy*a[2][1]+dz*a[2][2]);
  out.status=Number.isFinite(d)?'sampled':'invalid-sample';if(Number.isFinite(d))out.distanceMm=d;return out;
 }
 return Object.freeze({query,push(id,x,y,z){refresh();const f=index.get(id);return f&&contains(f,x,y,z)?push(f,x,y,z):null;},coverage(){refresh();return {poseRevision:poseRevision(),fieldRevision:fieldRevision(),loadedIds:[...index.keys()]};}});
}
const api=Object.freeze({createSkeleton,createCollision});if(typeof window!=='undefined')window.AnatomySharedEngines=api;if(typeof module!=='undefined')module.exports=api;
})();
