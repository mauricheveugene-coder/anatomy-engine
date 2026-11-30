const assert=require('node:assert/strict'),N=require('../nasal-engine.js');
const p=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(now=>({now}));
const data={meshes:[{id:'unit-test-only',v:[0,0,0,2,0,0,0,3,0],tri:[0,1,2]}]};
const s=N.create(data,p),a=N.vertices(s);assert.equal(a.length,18);assert.deepEqual(s[0].center,[2/3,1,0]);assert.deepEqual(Array.from(a.slice(3,6)),[0,0,1]);
for(const q of p){const [x,y,z]=q.now;q.now=[10-y,20+x,30+z];}
const b=N.vertices(s);assert.deepEqual(s[0].center,[9,20+2/3,30]);assert.deepEqual(Array.from(b.slice(0,6),x=>x||0),[10,20,30,0,0,1]);assert.deepEqual(Array.from(b.slice(6,9)),[10,22,30]);assert.deepEqual(Array.from(b.slice(12,15)),[7,20,30]);assert.throws(()=>N.create({meshes:[]},p));console.log('C17 rigid skull-frame transform passed');
