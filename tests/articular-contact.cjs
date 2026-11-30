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
