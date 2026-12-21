'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const brain=require('../brain-v168.js'),{spec}=brain;
const nerves=require('../nerves-v167.js'),net=require('../nervous-v100.js');
const read=f=>fs.readFileSync(f,'utf8');
const {bones,raw,ix}=new Function(read('skeleton-data.js')+';return {bones,raw,ix}')();
const renderer=new Function(read('renderer.js')+';return AnatomyRenderer')();
const eye=new Function(read('soft-tissue-engine.js')+';return AnatomySoftTissue')();
function unpack(layer,prefix){
 const blocks=layer.spec.crc.map((_,i)=>fs.readFileSync(prefix+String(i).padStart(2,'0')+'.bin'));
 blocks.forEach(layer.verify);
 const corrupt=Buffer.from(blocks[2]);corrupt[123]^=1;
 assert.throws(()=>layer.verify(corrupt,2),/checksum/);
 return layer.decode(Uint8Array.from(Buffer.concat(blocks)).buffer);
}
const parts=unpack(brain,'brain-v168-');
assert.deepEqual(spec.ids,net.brainNames.map(([id])=>id));
assert.equal(brain.plan(parts,new Set(),false).count,343974);
// Sample the actual cranial triangles on a 1 mm grid. This detects a displaced
// surface independently of the layer's registration metadata or drawing order.
const {v,globalIndices:T}=renderer.prepareMesh({getExtension:()=>true},raw,ix,bones);
const bone=new Set(),cell=(x,y,z)=>Math.round(x)+512*(Math.round(y)+512*Math.round(z));
for(const [,,,hi,start,len] of bones){
 if(hi[2]<1450)continue;
 for(let i=start;i<start+len;i+=3){
  const a=T[i]*6,b=T[i+1]*6,c=T[i+2]*6;
  const u=[0,1,2].map(j=>v[b+j]-v[a+j]),w=[0,1,2].map(j=>v[c+j]-v[a+j]);
  const n=Math.max(1,Math.ceil(1.5*Math.max(Math.hypot(...u),Math.hypot(...w))));
  for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
   bone.add(cell(v[a]+(j*u[0]+k*w[0])/n,v[a+1]+(j*u[1]+k*w[1])/n,v[a+2]+(j*u[2]+k*w[2])/n));
  }
 }
}
// The backup must follow the same cavity and connect to the same endpoints,
// even if the device has never fetched the detailed meshes.
const backup=spec.ids.map(id=>{
 const g=net.brainMesh(id),rest=new Float32Array(6*g.vertices.length);
 for(const [i,v] of g.vertices.entries()){
  rest.set(v,6*i);rest.set(g.normals[i],6*i+3);
 }
 return {rest,tri:g.tri,n:g.vertices.length};
});
for(const [index,p] of [...parts,...backup].entries()){
 const i=index%parts.length,full=index<parts.length;
 const {rest:r,tri:t,n,bytes}=p;
 if(full)assert.deepEqual(p.bones,[46]);
 if(full)assert.equal(brain.plan(parts,new Set([spec.ids[i]]),false).count,t.length/3);
 assert(r.every(Number.isFinite));
 assert(t.every(j=>j<n));
 let front=Infinity,back=-Infinity;
 for(let j=0;j<n;j++){
  const k=j*6,w=n*27+j*4;
  if(full)assert(bytes[w]===255&&!bytes[w+1]&&!bytes[w+2]&&!bytes[w+3]);
  assert(Math.abs(Math.hypot(r[k+3],r[k+4],r[k+5])-1)<1e-5);
  assert(!bone.has(cell(r[k],r[k+1],r[k+2])),spec.ids[i]+' overlaps bone');
  front=Math.min(front,r[k+1]);back=Math.max(back,r[k+1]);
 }
 if(i<2){assert(front>bones[46][2][1]+4);assert(back-front>170);}
 const edges=new Map();
 for(let j=0;j<t.length;j+=3)for(let k=0;k<3;k++){
  const a=t[j+k],b=t[j+(k+1)%3],id=a*65536+b;
  assert(a!==b&&!edges.has(id));
  edges.set(id,1);
 }
 for(const id of edges.keys())assert(edges.has((id%65536)*65536+Math.floor(id/65536)));
 if(!full)continue;
 // Exercise the same rigid weights used by the shader, independent of torso bend.
 for(const angle of [-Math.PI/4,Math.PI/4]){
  const c=Math.cos(angle),s=Math.sin(angle),m=new Float32Array(64);
  m.set([c,s,0,0,-s,c,0,0,0,0,1,0,-65*s,65*(c-1),0,1]);
  const out=brain.positions(p,{positions:v=>new Float32Array(v.length)},m);
  for(let j=0;j<r.length;j+=6){
   assert(Math.abs(out[j]-c*r[j]+s*(r[j+1]+65))<.001);
   assert(Math.abs(out[j+1]-s*r[j]-c*(r[j+1]+65)+65)<.001);
   assert.equal(out[j+2],r[j+2]);
  }
 }
}
// A ray from each connection cap must start inside the closed stem/chiasm.
function insideStem([x,y,z],{rest:r,tri:t}){
 let hits=0;
 for(let i=0;i<t.length;i+=3){
  const a=6*t[i],b=6*t[i+1],c=6*t[i+2];
  const dy=y-r[a+1],dz=z-r[a+2],u=r[b+1]-r[a+1],v=r[b+2]-r[a+2],w=r[c+1]-r[a+1],h=r[c+2]-r[a+2];
  const d=u*h-v*w;if(Math.abs(d)<1e-10)continue;
  const f=(dy*h-dz*w)/d,g=(dz*u-dy*v)/d;
  if(f>=0&&g>=0&&f+g<=1&&r[a]+f*(r[b]-r[a])+g*(r[c]-r[a])>x)hits++;
 }
 return hits%2===1;
}
const neural=unpack(nerves,'nerves-v167-');
const cord=nerves.plan(neural,new Set(['spinal-cord']),false);
let top=[0,0,-Infinity];
cord.batches.forEach(({spans},i)=>{
 const {rest,tri}=neural[i];
 for(const [a,count] of spans)for(let k=a;k<a+count;k++){
  const j=tri[k]*6;if(rest[j+2]>top[2])top=rest.slice(j,j+3);
 }
});
for(const stem of [parts[3],backup[3]]){
 assert(insideStem(top,stem),'medullary junction');
 for(const side of ['left','right']){
  const m=eye.opticMesh(side),c=eye.eyeCenter(side),[x,y,z]=m.v.slice(-3);
  assert.equal(eye.nerveWeight(z),0);
  assert(eye.check(m).volume>0);
  assert(insideStem([c[0]+x,c[1]-z,c[2]+y],stem),side+' optic junction');
 }
}
console.log('PASS V168: cranial surface samples, 4 detailed and 4 fallback meshes, rigid ±45° rotations, cord and both optic junctions');
