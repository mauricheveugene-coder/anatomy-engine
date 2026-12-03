const assert=require('node:assert/strict');const {createGeometryGuard,createSculptSession}=require('../studio/geometry-guard.js');
const v=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],f=[0,2,1,0,1,3,0,3,2,1,2,3],clone=v=>v.map(p=>p.slice());
assert(createGeometryGuard(v,f).check(v).ok);
let c=clone(v);c[0][0]=.01;assert.equal(createGeometryGuard(v,f,{pins:[0]}).check(c).reason,'landmark-moved');
assert.equal(createGeometryGuard(v,f).check(v.map(p=>[p[0]+.31,p[1],p[2]])).reason,'cumulative-displacement');
c=clone(v);c[3][2]=.95;assert.equal(createGeometryGuard(v,f).check(c).reason,'component-volume');
assert(createGeometryGuard(v,f).check(v.map(p=>[p[0]+.1,p[1],p[2]])).ok);
assert.throws(()=>createGeometryGuard(v,f.slice(3)));
const fit={step:current=>({ok:true,vertices:current.map(p=>[p[0]+.4,p[1],p[2]]),before:{symmetricRms:2},after:{symmetricRms:1}})};
const s=createSculptSession(fit,v,f);assert(!s.step().ok);assert.deepEqual(s.vertices,v);
console.log('PASS 7 geometry guard cases');

const {runSculptBatch}=require('../studio/geometry-guard.js');const {createSurfaceFit}=require('../studio/surface-fit.js');const ref=v.map(p=>[p[0]+.1,p[1],p[2]]),realFit=createSurfaceFit(ref,f);const jobs=[{id:'valid',vertices:v,tri:f,fit:realFit,options:{maxVolumeChangeFraction:.25}},{id:'invalid',vertices:v,tri:f.slice(3),fit:realFit}];const reports=runSculptBatch(jobs,{maxSteps:3});assert(reports[0].steps.length>0);assert(reports[0].steps.every(x=>x.fitAfter<x.fitBefore));assert.equal(reports[1].stop,'invalid-job');assert.throws(()=>runSculptBatch([jobs[0],jobs[0]]));assert.throws(()=>runSculptBatch(jobs,{maxSteps:101}));assert.deepEqual(v,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]]);console.log('PASS isolated batch, real fit and immutable input');

// MP29a: immutable baseline normal cache must not drift after repeated checks.
{
 const base=clone(v),guard=createGeometryGuard(base,f,{maxVertexMoveMm:4,maxVolumeChangeFraction:2});
 const expected=guard.check(base);
 assert.equal(expected.ok,true);
 const moved=clone(base);moved[3][2]=-1;
 assert.equal(guard.check(moved).reason,'face-orientation-or-area');
 const collapsed=clone(base);collapsed[3][2]=.1;
 assert.equal(guard.check(collapsed).reason,'face-orientation-or-area');
 for(let i=0;i<100;i++){
   const shift=base.map(p=>[p[0]+i/1000,p[1],p[2]]);
   assert.equal(guard.check(shift).ok,true);
   assert.deepEqual(guard.check(base),expected);
 }
 base[3][2]=7;
 assert.deepEqual(guard.check(v),expected);
 console.log('PASS MP29a cached baseline orientation, area, repeated checks and snapshot isolation');
}

// MP29b: local edits must not bypass orientation checks or component-volume limits.
{
 const base=[...clone(v),...v.map(p=>[p[0]+3,p[1],p[2]])],faces=[...f,...f.map(i=>i+4)];
 const guard=createGeometryGuard(base,faces,{maxVolumeChangeFraction:.1});
 assert(guard.check(base).ok);
 assert.deepEqual(guard.workStats(),{checks:1,facesChecked:0,facesReused:8,componentsChecked:0,componentsReused:2});
 const local=clone(base);local[3][2]=.95;
 assert(guard.check(local).ok);
 assert.deepEqual(guard.workStats(),{checks:2,facesChecked:3,facesReused:13,componentsChecked:1,componentsReused:3});
 local[3][2]=.8;
 assert.equal(guard.check(local).reason,'component-volume');
 assert(guard.check(base).ok);
 const inverted=clone(base);inverted[7][2]=-1;
 const wide=createGeometryGuard(base,faces,{maxVertexMoveMm:3,maxVolumeChangeFraction:2});
 assert.equal(wide.check(inverted).reason,'face-orientation-or-area');
 const pinned=createGeometryGuard(base,faces,{pins:[7]});
 const moved=clone(base);moved[7][2]+=.01;
 assert.equal(pinned.check(moved).reason,'landmark-moved');
 console.log('PASS MP29b local geometry, component volume, invalidation and landmark checks');
}
