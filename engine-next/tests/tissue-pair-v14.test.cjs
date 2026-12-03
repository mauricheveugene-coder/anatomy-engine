const assert=require('node:assert/strict'),A=require('../anatomy-tissue-audit.js'),V=require('../surface-audit-v120.js');
const a=new Float32Array([0,0,0,0,0,1,2,0,0,0,0,1,0,2,0,0,0,1]),b=new Float32Array([.5,.5,-1,.5,.5,1,1,.5,0]),before=[...a];
const x=A.descriptor('a','ligament',a,6),y=A.descriptor('b','muscle',b,3,new Uint16Array([0,1,2]));
assert.equal(A.auditPair(x,y,V).status,'surface-contact');assert.equal(A.auditPair(x,y,V,{maxWork:0}).status,'unresolved');assert.equal(A.auditPair(x,y,V,{maxTriangles:1}).status,'budget-exceeded');assert.deepEqual([...a],before);
const z=A.descriptor('c','muscle',Float32Array.from(b,(v,i)=>i%3===0?v+10:v),3);assert.equal(A.auditPair(x,z,V).status,'separate-bounds');
console.log('PASS read-only indexed and packed tissue surface contact, bounds, budget and immutability');