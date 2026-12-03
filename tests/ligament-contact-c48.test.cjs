// C48: exact sample cache is bounded and scoped to one call.
const assert=require('node:assert/strict');
const L=require('../ligament-engine.js');
const anchor=p=>({rest:p.slice(),now:p.slice()}),band={id:'TEST',A:anchor([0,0,0]),B:anchor([0,0,24]),axis:anchor([1,0,0]),restLength:24,bow:0,width:2,depth:1,bones:[0,1]};
for(const [N,S] of [[12,8],[12,10],[28,20],[40,40]]){
 const data=new Float32Array(L.mesh(band,N,S));
 let calls=0,gap=3;
 const push=p=>{const d=Math.max(0,Math.abs(p[0])-gap);return Math.abs(p[2]-12)<2.6?[-Math.sign(p[0])*d,0,0]:[0,0,0];};
 push.penetration=p=>{calls++;return Math.abs(p[2]-12)<2.6?Math.max(0,Math.abs(p[0])-gap):0;};
 const clear={},a=L.autoContactPacked(data,N,S,push,clear);assert.equal(a,data);assert.equal(clear.queries,calls);assert(clear.sampleCache.hits>0);
 gap=.82;calls=0;const hit={},b=L.autoContactPacked(data,N,S,push,hit);
 assert(hit.before.penetratingSamples>0);assert.equal(hit.after.penetratingSamples,0);assert.equal(hit.queries,calls);
 assert(hit.sampleCache.hits>0);assert(hit.sampleCache.peakEntries<=8192);
 assert.deepEqual(b.slice(N*S*36),data.slice(N*S*36));
 gap=3;calls=0;const again={},c=L.autoContactPacked(data,N,S,push,again);
 assert.equal(c,data);assert.equal(again.queries,calls);assert.equal(again.before.penetratingSamples,0);
}
console.log('4/4 cache isolation and bounds fixtures passed');

// MP77: deterministic normal packing preserves geometry and contact reports.
for(const [N,S] of [[12,8],[28,20],[40,40]]){
 const data=new Float32Array(L.mesh(band,N,S)),x=Math.cos(.5),y=Math.sin(.5),proj=p=>p[0]*x+p[1]*y;
 const push=p=>{const d=proj(p),v=Math.max(0,Math.abs(d)-.65);return Math.abs(p[2]-12)<4.1?[-Math.sign(d)*v*x,-Math.sign(d)*v*y,0]:[0,0,0];};
 push.penetration=p=>Math.abs(p[2]-12)<4.1?Math.max(0,Math.abs(proj(p))-.65):0;
 const ra={},rb={},a=L.autoContactPacked(data,N,S,push,ra),b=L.autoContactPacked(data,N,S,push,rb);
 assert.deepEqual(a,b);assert.deepEqual(ra,rb);assert.deepEqual(a.slice(N*S*36),data.slice(N*S*36));assert(a.every(Number.isFinite));
}
console.log('PASS MP77 deterministic contact packing');
