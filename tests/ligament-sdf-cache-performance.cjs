const assert=require('node:assert/strict'),A=require('../ligament-engine.js');const N=12,S=10;
let calls=0,referenceCalls=0,cacheCalls=0,cases=0;
for(const bow of [0,2,5])for(const offset of [-2,.5,2])for(const tolerance of [.1,.5]){
 const model={id:'synthetic',side:'left',A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},restLength:35,width:3,depth:1,bow},before=A.mesh(model),candidate=before.slice();
 for(let i=0;i<candidate.length;i+=6)candidate[i]+=offset;
 const sample=p=>{calls++;return {distanceMm:p[0]-1+Math.sin(p[2])*.1,boneId:1};};
 const a=A.auditSurfacePair(before,candidate,N,S,sample,tolerance),x=A.selectSafeSurface(before,candidate,N,S,sample,tolerance);referenceCalls+=calls;calls=0;
 const memo=A.createSurfaceSampleCache(sample),b=A.auditSurfacePair(before,candidate,N,S,memo.sample,tolerance),y=A.selectSafeSurface(before,candidate,N,S,memo.sample,tolerance);cacheCalls+=calls;calls=0;
 assert.deepEqual(b,a);assert.deepEqual(y,x);assert(memo.stats().hits>0);assert(memo.stats().entries<=12000);cases++;
}
const unknown=A.createSurfaceSampleCache(()=>null,1);assert.equal(unknown.sample([0,0,0]),null);assert.equal(unknown.sample([0,0,0]),null);assert.equal(unknown.stats().hits,1);unknown.sample([1,0,0]);assert.equal(unknown.stats().entries,1);assert.equal(unknown.stats().bypassed,1);
const precision=A.createSurfaceSampleCache(p=>p[0],4);assert.equal(precision.sample([0,0,0]),0);assert.equal(precision.sample([1e-12,0,0]),1e-12);assert(Object.is(precision.sample([-0,0,0]),-0));assert.equal(precision.stats().entries,3);
assert(cacheCalls<referenceCalls*.65);console.log('LIGAMENT_SDF_CACHE_V13_10 '+JSON.stringify({cases,referenceCalls,cacheCalls,saved:referenceCalls-cacheCalls,exactResults:true,bounded:true}));
