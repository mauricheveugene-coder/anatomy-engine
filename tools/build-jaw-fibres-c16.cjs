// Candidate fibre-line biomechanics, not anatomically segmented muscle meshes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js');
const {raw,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const buf=Buffer.from(raw,'base64'),discs=require('../c16-joint-discs.json').meshes,elastic=require('../tmj-disc-elastic.json').meshes;
const cache=new Map(),points=id=>{if(cache.has(id))return cache.get(id);const start=bones[id][6],end=id+1<bones.length?bones[id+1][6]:buf.length/6;const p=Array.from({length:end-start},(_,i)=>[0,1,2].map(k=>buf.readInt16LE(((start+i)*3+k)*2)/10));cache.set(id,p);return p;};
const sub=(a,b)=>a.map((v,k)=>v-b[k]),add=(a,b)=>a.map((v,k)=>v+b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=(a,b)=>Math.hypot(...sub(a,b));
function nearest(id,target,filter=()=>true){let p=null,d=Infinity;for(const v of points(id)){if(!filter(v))continue;const s=length(v,target);if(s<d){p=v;d=s;}}assert(p,'empty attachment region '+id);return {bone:id,p:p.slice(),error:d};}
function rotate(p,o,axis,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}
function state(p,q){if(p.bone===102)return add(rotate(p.p,q.pivot,q.axis,q.angle*Math.PI/180),q.shift);if(p.bone===47)return rotate(p.p,q.pivot,q.axis,q.angle*Math.PI/180*.12);if(p.disc){const m=elastic.find(m=>m.id===p.disc),i=p.vertex*3;return m.path[q.angle].positions.slice(i,i+3);}return p.p;}
const muscles=[];
for(const side of ['left','right']){
 const s=side==='left'?1:-1,z=side==='left'?100:194,par=side==='left'?87:182,tem=side==='left'?94:188;
 const pt=(id,x,y,h,f)=>nearest(id,[s*x,y,h],f||((v)=>s*v[0]>0));
 const disc=discs.find(m=>m.id==='temporomandibular:'+side);assert(disc);
 const vv=Array.from({length:disc.v.length/3},(_,i)=>({i,p:disc.v.slice(3*i,3*i+3)}));
 // Anterior-medial rim candidate, independently fitted geometry.
 const rim=vv.reduce((a,b)=>b.p[1]+.45*s*b.p[0]<a.p[1]+.45*s*a.p[0]?b:a);
 const definitions=[
  ['masseter','close',pt(z,56,-133,1494),pt(102,42,-112,1448)],
  ['temporalis','close',pt(par,66,-84,1557),pt(102,43,-133,1492)],
  ['medial-pterygoid','close',pt(196,24,-132,1484),pt(102,34,-112,1449)],
  ['lateral-pterygoid-inferior','open',pt(196,30,-123,1484),pt(102,41,-105,1494)],
  ['lateral-pterygoid-superior','stabilize',pt(196,36,-118,1512),{disc:disc.id,vertex:rim.i,p:rim.p}],
  ['digastric-anterior','open',pt(102,9,-161,1428),pt(47,11,-113,1432)]
 ];
 for(const [role,action,a,b] of definitions){
  const rest=length(state(a,Jaw.pose(0)),state(b,Jaw.pose(0)));assert(rest>3,role);
  const path=[];
  for(let angle=0;angle<=30;angle++){const q=Jaw.pose(angle),origin=state(a,q),insertion=state(b,q),l=length(origin,insertion);assert(l>0&&Number.isFinite(l));path.push({angle,origin,insertion,lengthMm:l,lengthRatio:l/rest,areaRatio:rest/l});}
  const delta=path.at(-1).lengthMm-rest;
  muscles.push({id:side+':'+role,side,role,action,a,b,restLengthMm:rest,path,deltaMm:delta});
  console.log('C16_FIBER '+JSON.stringify({id:side+':'+role,rest,at30:path.at(-1).lengthMm,delta,originSnapMm:a.error??0,insertionSnapMm:b.error??0,areaAt30:path.at(-1).areaRatio,expectedTrend:action==='open'?delta<0:action==='close'?delta>0:null}));
 }
}
assert.equal(muscles.length,12);fs.writeFileSync('jaw-fibre-candidates.json',JSON.stringify({method:'nearest skeletal landmark candidate fibres, actual calibrated rigid jaw and elastic disc transforms; no muscle force or anatomy validation',sources:['https://www.ncbi.nlm.nih.gov/books/NBK541027/','https://www.ncbi.nlm.nih.gov/books/NBK538486/'],muscles}));
