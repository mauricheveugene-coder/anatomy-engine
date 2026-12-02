const assert=require('node:assert/strict');const {smartRemesh}=require('../studio/smart-remesh.js');
const v=[[0,0,0],[3,0,0],[3,1,0],[0,3,0],[1,1,2]],f=[0,3,1,1,3,2,0,1,4,1,2,4,2,3,4,3,0,4],baseline=JSON.stringify([v,f]);
const r=smartRemesh(v,f,{qualityLimit:.5});assert.equal(r.flips,1);assert(r.after.min>r.before.min);assert(r.after.low<r.before.low);assert.equal(r.tri.length,f.length);assert.equal(JSON.stringify([v,f]),baseline);
assert.equal(smartRemesh(v,f,{qualityLimit:.5,pins:[0]}).flips,0);
const bent=v.map(p=>p.slice());bent[3][2]=.01;assert.equal(smartRemesh(bent,f,{qualityLimit:.5,planeToleranceMm:1e-7}).flips,0);
assert.throws(()=>smartRemesh(v,f.slice(3)));assert.equal(r.selfIntersectionsVerified,false);
console.log('PASS planar edge flip, quality, topology, pin, nonplanar, immutability');

const adaptive=smartRemesh(bent,f,{qualityLimit:.5});assert.equal(adaptive.flips,1);assert(adaptive.maxPlaneDeviationMm<=.02);const obstruction=bent.concat([[.99,.49,-.05],[1.01,.49,-.05],[1,.51,-.05],[1,.5,.05]]),faces=f.concat([5,7,6,5,6,8,6,7,8,7,5,8]);const blocked=smartRemesh(obstruction,faces,{qualityLimit:.5});assert.equal(blocked.flips,0);assert.equal(blocked.contactVetoes,1);console.log('PASS adaptive and local contact veto');
