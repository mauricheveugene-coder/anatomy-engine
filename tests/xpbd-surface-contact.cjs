const assert=require('node:assert/strict');const {createXPBD}=require('../xpbd-tissue.js');const {createContactTrial}=require('../xpbd-muscle-demo.js');
function verify(createXPBD,createContactTrial){
 const checks=[],rows=[];
 for(const curved of [false,true]){const trial=createContactTrial(createXPBD,curved);let r,all=true,peak=0,maxSamples=0,maxDeficit=0;for(let i=1;i<=240;i++){r=trial.advance(Math.min(1,i/120));all=all&&r.ok;peak=Math.max(peak,r.maxRelativeVolumeError);maxSamples=Math.max(maxSamples,r.contactSamples);maxDeficit=Math.max(maxDeficit,r.maxPenetration,r.surfacePenetration,r.sweepPenetration);if(!r.ok)break}rows.push({curved,...r,peak,maxSamples,maxDeficit});checks.push(all,r.inverted===0,peak<.01,maxSamples>0,maxDeficit<=1e-5,Math.abs(r.volumeRatio-1)<.001);for(let i=1;i<=240;i++){r=trial.advance(Math.max(0,1-i/120));all=all&&r.ok&&r.surfacePenetration<=1e-5&&r.sweepPenetration<=1e-5}checks.push(all,Math.abs(r.lengthRatio-1)<.025)}
 const rest=[0,0,0,1,0,0,0,1,0,0,0,1],tet=[0,1,2,3],fixed=[0,0,0,0];
 for(const center of [[.5,0,0],[.25,.25,0]]){const sdf=(x,y,z)=>Math.hypot(x-center[0],y-center[1],z-center[2])-.12;const legacy=createXPBD(rest,tet,fixed,{sdf}),s=createXPBD(rest,tet,fixed,{sdf,surfaceSamples:4});const r=s.step();checks.push(legacy.step().ok,!r.ok,r.maxPenetration===0,r.surfacePenetration>.1,s.positions.every((v,i)=>v===rest[i]))}
 const shifted=rest.map((v,i)=>i%3===0?v-2:v),anchors=fixed.map((_,i)=>({i,p:shifted.slice(i*3,i*3+3).map((v,k)=>k===0?v+4:v)})),sdf=(x,y,z)=>Math.hypot(x,y,z)-.2;const legacy=createXPBD(shifted,tet,fixed,{sdf}),s=createXPBD(shifted,tet,fixed,{sdf,surfaceSamples:4,sweepSamples:3}),r=s.step(1/60,{anchors});checks.push(legacy.step(1/60,{anchors}).ok,!r.ok,r.sweepPenetration>.19,s.positions.every((v,i)=>v===shifted[i]));
 return {checks,rows};
}
const result=verify(createXPBD,createContactTrial);assert(result.checks.every(Boolean));console.log(result);
