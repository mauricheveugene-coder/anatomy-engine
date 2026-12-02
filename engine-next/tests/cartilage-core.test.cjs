const assert=require('node:assert/strict');
const A=require('../articular-engine.js'),C=require('../cartilage-core.js');
const mesh={baseVertexCount:3,v:[0,0,0,1,0,0,0,1,0,0,0,2,1,0,2,0,1,2],thickness:[2,2,2],tri:[]};
const s=A.create(mesh);let last=0;
for(let i=0;i<100;i++){const r=C.step(s,[1,.5,0],.016);assert(r.maxStrain>=last-1e-7);last=r.maxStrain;assert(last<=.22+1e-7);assert.deepEqual([...s.pos.slice(0,9)],mesh.v.slice(0,9));}
assert(s.pos[11]<2&&s.pos[17]===2);const compressed=s.strain[0];
for(let i=0;i<100;i++)A.step(s,0,.1);
assert(s.strain[0]<compressed&&s.strain[0]<1e-5);assert.equal(s.pos[11],2);
console.log('PASS cartilage core compression, recovery, pinned bone surface and bounded strain');