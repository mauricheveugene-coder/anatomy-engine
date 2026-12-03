'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const D=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
const raw=Buffer.from(D.raw,'base64'),ind=Buffer.from(D.ix,'base64');
const p=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2);
const ix=new Uint16Array(ind.buffer,ind.byteOffset,ind.byteLength/2);
const meshes=D.bones.map((b,i)=>{
  const n=(D.bones[i+1]?.[6]??p.length/3)-b[6],v=new Float32Array(n*3);
  assert(n>0&&b[5]%3===0&&b[4]+b[5]<=ix.length,b[0]);
  const ids=ix.slice(b[4],b[4]+b[5]);assert(ids.every(j=>j<n),b[0]);
  for(let k=0;k<n*3;k++)v[k]=p[b[6]*3+k]/10;
  const packed=S.packVertices(v,ids);
  assert(packed.every(Number.isFinite),b[0]);
  const anchor=Array.from(packed.slice(0,3));
  for(let k=0;k<packed.length;k+=6)for(let j=0;j<3;j++)packed[k+j]-=anchor[j];
  return {label:b[0],packed,ix:ids,anchor};
});
assert.equal(meshes.length,206);
const skull=meshes.filter(e=>/mandible|maxilla|zygomatic|nasal bone|lacrimal|frontal|sphenoid|ethmoid|palatine|concha|vomer|parietal|temporal|occipital|malleus|incus|stapes/i.test(e.label));
assert.equal(skull.length,28);
(async()=>{
 const report={bones:meshes.length,vertices:p.length/3,triangles:ix.length/3,skull:[],shaft:[]};
 for(const e of skull){
  const before=e.packed.slice();
  if(!S.face2Eligible(e.label)){assert.equal(S.bodyShaftNormals(e.label,e.packed,e.ix),null);continue;}
  const mask=await S.face2ContactMask(e,skull),g=await S.face2Geometry(e.packed,e.ix,async()=>{},mask),n=S.face2Normals(g?.packed??e.packed,e.ix,mask),after=n?.packed??g?.packed??e.packed;
  assert.deepEqual(e.packed,before);
  for(let i=0;i<mask.length;i++){
   const k=i*6;const delta=Math.hypot(...[0,1,2].map(j=>after[k+j]-before[k+j]));
   assert(delta<=.0351,e.label);if(mask[i])for(let j=0;j<6;j++)assert.equal(after[k+j],before[k+j],e.label);
  }
  report.skull.push({bone:e.label,geometry:g?.changed??0,normals:n?.changed??0});
 }
 for(const e of meshes){
  const eligible=/^(Left|Right) (humerus|radius|ulna|femur|tibia|fibula)$/.test(e.label);
  const a=S.bodyShaftNormals(e.label,e.packed,e.ix);
  if(!eligible){assert.equal(a,null,e.label);continue;}
  report.shaft.push({bone:e.label,normals:a?.changed??0});if(!a)continue;
  for(let k=0;k<e.packed.length;k+=6){
   for(let j=0;j<3;j++)assert.equal(a.packed[k+j],e.packed[k+j],e.label);
   const p=e.packed[k+a.axis];if(p<=a.lower||p>=a.upper)for(let j=3;j<6;j++)assert.equal(a.packed[k+j],e.packed[k+j],e.label);
  }
 }
 assert.equal(report.skull.length,4);assert.equal(report.shaft.length,12);
 assert(report.shaft.some(x=>x.normals>0),'Shaft pass produced no eligible output');
 console.log('SCULPT_REAL_MESH '+JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
