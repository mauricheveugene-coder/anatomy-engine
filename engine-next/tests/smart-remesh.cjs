const assert=require('node:assert/strict');const {smartRemesh}=require('../studio/smart-remesh.js');
const v=[[0,0,0],[3,0,0],[3,1,0],[0,3,0],[1,1,2]],f=[0,3,1,1,3,2,0,1,4,1,2,4,2,3,4,3,0,4],baseline=JSON.stringify([v,f]);
const r=smartRemesh(v,f,{qualityLimit:.5});assert.equal(r.flips,1);assert(r.after.min>r.before.min);assert(r.after.low<r.before.low);assert.equal(r.tri.length,f.length);assert.equal(JSON.stringify([v,f]),baseline);
assert.equal(smartRemesh(v,f,{qualityLimit:.5,pins:[0]}).flips,0);
const bent=v.map(p=>p.slice());bent[3][2]=.01;assert.equal(smartRemesh(bent,f,{qualityLimit:.5}).flips,0);
assert.throws(()=>smartRemesh(v,f.slice(3)));assert.equal(r.selfIntersectionsVerified,false);
console.log('PASS planar edge flip, quality, topology, pin, nonplanar, immutability');
