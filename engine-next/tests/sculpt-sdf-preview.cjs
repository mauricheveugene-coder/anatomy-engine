const assert=require('node:assert/strict'),F=require('../studio/surface-fit.js'),G=require('../studio/geometry-guard.js'),{rebuildSdfPreview}=require('../studio/sdf-preview.js');
const vertices=[[0,0,0],[4,0,0],[4,4,0],[0,4,0],[0,0,4],[4,0,4],[4,4,4],[0,4,4]],tri=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7],mesh={revision:'cube',vertices,tri};
const before=JSON.stringify(mesh),r=rebuildSdfPreview(mesh,F,G);assert.equal(r.samples.length,343);assert.equal(r.inside,1);assert.equal(r.surface,26);assert.equal(r.readyForCommit,false);assert.equal(JSON.stringify(mesh),before);
for(let z=0,i=0;z<r.dims[2];z++)for(let y=0;y<r.dims[1];y++)for(let x=0;x<r.dims[0];x++,i++){const p=[x,y,z].map((x,k)=>r.origin[k]+x*2),q=p.map(x=>Math.abs(x-2)-2),d=Math.hypot(...q.map(x=>Math.max(x,0)))+Math.min(Math.max(...q),0);assert(Math.abs(r.samples[i]*.125-d)<=.06250001);}
assert.throws(()=>rebuildSdfPreview({...mesh,tri:tri.slice(3)},F,G));assert.throws(()=>rebuildSdfPreview(mesh,F,G,{maxSamples:10}));assert.throws(()=>rebuildSdfPreview(mesh,F,G,{maxSignWork:10}));assert.throws(()=>rebuildSdfPreview(mesh,F,G,{quantizationMm:100}));assert.throws(()=>rebuildSdfPreview(mesh,F,G,{quantizationMm:.000001}));
assert.equal(r.windingSamples,1);assert.equal(r.boundsSkipped,316);assert.equal(r.signWork,12);
const exactBudget=rebuildSdfPreview(mesh,F,G,{maxSignWork:12});assert.deepEqual(exactBudget.samples,r.samples);
for(const scale of [1,2,3])for(const paddingMm of [4,6,8]){
 const scaled={...mesh,vertices:vertices.map(p=>p.map(x=>x*scale))},f=rebuildSdfPreview(scaled,F,G,{paddingMm}),half=2*scale;
 assert.equal(f.windingSamples+f.boundsSkipped+f.surface,f.samples.length);assert.equal(f.signWork,f.windingSamples*12);
 for(let z=0,i=0;z<f.dims[2];z++)for(let y=0;y<f.dims[1];y++)for(let x=0;x<f.dims[0];x++,i++){const p=[x,y,z].map((x,k)=>f.origin[k]+x*2),q=p.map(x=>Math.abs(x-half)-half),d=Math.hypot(...q.map(x=>Math.max(x,0)))+Math.min(Math.max(...q),0);assert(Math.abs(f.samples[i]*.125-d)<=.06250001);}
}
const reverse=tri.map((x,i)=>i%3===1?tri[i+1]:i%3===2?tri[i-1]:x);assert.deepEqual(rebuildSdfPreview({...mesh,tri:reverse},F,G).samples,r.samples);
console.log('PASS 343 analytic SDF samples, reversed winding, immutable source, fail-closed budgets and quantization');

const {Worker}=require('node:worker_threads'),path=require('node:path'),{createSculptWorkerClient,runSdfPreview}=require('../studio/sculpt-worker-client.js');
(async()=>{
 const factory=()=>createSculptWorkerClient(new Worker(path.join(__dirname,'../studio/sculpt-worker.js')),{timeoutMs:10000});
 const w=await runSdfPreview(mesh,factory);assert(w.ok,JSON.stringify(w));assert.deepEqual(w.samples,r.samples);assert.equal(w.signWork,r.signWork);assert.equal(w.sourceRevision,mesh.revision);assert.equal(w.readyForCommit,false);
 const bad=await runSdfPreview({...mesh,tri:tri.slice(3)},factory);assert.equal(bad.ok,false);assert.equal(bad.reason,'worker-error');
 const controller=new AbortController();controller.abort();assert.equal((await runSdfPreview(mesh,()=>{throw Error('must not start');},{signal:controller.signal})).reason,'cancelled');
 const pending=new AbortController(),job=runSdfPreview(mesh,factory,{signal:pending.signal});pending.abort();assert.equal((await job).reason,'cancelled');
 for(const patch of [{sourceRevision:'stale'},{readyForCommit:true},{samples:new Int16Array(1)},{surface:0},{stepMm:3}]){
  let closed=false;const result=await runSdfPreview(mesh,()=>({request:async()=>({...r,...patch}),close(){closed=true;}}));assert.equal(result.ok,false);assert(closed);
 }
 assert.equal(JSON.stringify(mesh),before);console.log('PASS SDF worker parity, rejection, cancellation, stale response and ownership');
})().catch(e=>{console.error(e);process.exitCode=1;});
