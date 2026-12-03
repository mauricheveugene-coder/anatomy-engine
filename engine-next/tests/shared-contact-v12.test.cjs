const assert=require('node:assert/strict'),A=require('../anatomy-shared-engines.js');
let pr=1,fr=1,preps=0;const f={id:0,o:[0,0,0],n:[5,5,5],step:1,contactOrigin:[10,20,30],contactAxes:[[0,1,0],[-1,0,0],[0,0,1]]};
const sample=(_,x,y,z)=>x<0||y<0||z<0||x>=4||y>=4||z>=4?100:x+y+z-5,contains=()=>true;
const c=A.createCollision({fields:()=>[f],prepare:()=>preps++,contains,sample,push:()=>[1,0,0],poseRevision:()=>pr,fieldRevision:()=>fr});
for(let n=0;n<1000;n++)assert.equal(c.query(0,9,22,31).distanceMm,-1);
assert.equal(preps,1);pr++;c.query(0,9,22,31);assert.equal(preps,2);fr++;c.query(0,9,22,31);assert.equal(preps,3);
const r=c.audit([0,1],[[9,22,31],[11,22,31]]);assert(!r.complete);assert.equal(r.penetrating,1);assert.equal(r.unknown,3);assert.equal(r.outside,1);assert.equal(r.missing,2);
assert(!c.audit([0],[[9,22,31]],{maxQueries:0}).complete);assert(c.audit([0],[[9,22,31]]).complete);
for(let n=0;n<1000;n++){const p=[8+Math.sin(n)*3,22+Math.cos(n)*3,30+n%6],q=p.map((x,k)=>x-f.contactOrigin[k]),legacy=sample(f,...f.contactAxes.map(a=>a.reduce((v,x,k)=>v+x*q[k],0)));assert.equal(A.sampleWorld(f,...p,sample,contains),legacy);}
console.log('PASS revision-prepared SDF, strict unknown coverage, budget and 1000 legacy sampler comparisons');