const assert=require('node:assert/strict'),A=require('../articular-engine.js'),C=require('../articular-contact.js');
const vm=require('node:vm'),fs=require('node:fs');const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const m={bone:1,opponents:[2],baseVertexCount:3,v:[0,0,0,1,0,0,0,1,0,0,0,1,1,0,1,0,1,1],thickness:[1,1,1],tri:[2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]};
const s=A.create(m),c=C.create(s),toWorld=(id,p)=>p;
const field=limit=>{const n=[5,5,9],o=[-2,-2,-1],step=.25,quant=.001,d=new Int16Array(n.reduce((a,b)=>a*b,1));for(let i=0;i<n[0];i++)for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++)d[(i*n[1]+j)*n[2]+k]=Math.round((limit-(o[2]+k*step))/quant);return {n,o,step,quant,d};};
// Analytic plane first, then sampled field with coordinates inside grid.
let status;for(let i=0;i<80;i++)status=C.update(c,{toWorld,sample:(id,p)=>.9-p[2],dt:.05});assert(status.contacts===3&&status.residualMm<.001);assert(s.strain.every(x=>x>.1&&x<.22));
for(let i=0;i<80;i++)status=C.update(c,{toWorld,sample:(id,p)=>.4-p[2],dt:.05});assert(status.penetrating===3&&status.residualMm>.3);assert(s.strain.every(x=>x<=.220001));
for(let i=0;i<200;i++)status=C.update(c,{toWorld,sample:()=>2,dt:.05});assert(s.strain.every(x=>x===0));assert(status.contacts===0);
status=C.update(c,{toWorld,sample:()=>null});assert(!status.complete&&status.missing.includes(2));
const f=field(.9);assert(Math.abs(sdfSample(f,-1.5,-1.5,.75)-.15)<.001);
console.log('Contact compression, saturation, recovery, missing fields, sampled SDF passed');

// Cached targets must be identical to recomputation, including missing SDF
// fields, margin changes, relaxation and a changed pose/field revision.
const pair={ref:A.create(m),fast:A.create(m)},ref=C.create(pair.ref),fast=C.create(pair.fast);
let refCalls=0,fastCalls=0;
for(let i=0;i<180;i++){
 const phase=Math.floor(i/45),limit=[.9,.4,2,.75][phase],margin=phase===3?.08:.05;
 const get=(id,p)=>phase===2?null:limit-p[2];
 const dt=[.016,.03,.1][i%3];
 const expected=C.update(ref,{toWorld,sample:(id,p)=>{refCalls++;return get(id,p);},dt,margin});
 const actual=C.update(fast,{toWorld,sample:(id,p)=>{fastCalls++;return get(id,p);},dt,margin,loadKey:phase});
 assert.deepEqual(actual,expected);assert.deepEqual(pair.fast.pos,pair.ref.pos);assert.deepEqual(pair.fast.strain,pair.ref.strain);assert.deepEqual(fast.load,ref.load);
}
assert.equal(fast.loadBuilds,4);assert.equal(fast.loadHits,176);assert(fastCalls<refCalls);
const marginRef=C.update(ref,{toWorld,sample:(id,p)=>.75-p[2],margin:.01});
const marginFast=C.update(fast,{toWorld,sample:(id,p)=>.75-p[2],margin:.01,loadKey:3});assert.deepEqual(marginFast,marginRef);assert.equal(fast.loadBuilds,5);
C.update(fast,{toWorld,sample:()=>null});assert.equal(fast.loadBuilds,6);
console.log('C20_CONTACT_CACHE '+JSON.stringify({steps:180,referenceSamples:refCalls,cachedSamples:fastCalls,exact:true}));
