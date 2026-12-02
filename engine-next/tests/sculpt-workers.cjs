const assert=require('node:assert/strict');
const path=require('node:path');
const {Worker}=require('node:worker_threads');
const {createSculptWorkerClient,runParallelSculptJobs}=require('../studio/sculpt-worker-client.js');
const {createSurfaceFit}=require('../studio/surface-fit.js');
const {runSculptBatch}=require('../studio/geometry-guard.js');
const v=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],tri=[0,2,1,0,1,3,0,3,2,1,2,3],reference=v.map(p=>[p[0]+.1,p[1],p[2]]);
const job={id:'a',vertices:v,tri,reference,options:{maxVolumeChangeFraction:.25}},settings={maxSteps:3};
const factory=()=>createSculptWorkerClient(new Worker(path.join(__dirname,'../studio/sculpt-worker.js')));
(async()=>{
 const c=factory();try{
   await assert.rejects(c.request('step',{}),/not initialized/);
   const init=await c.request('init',job);assert.deepEqual(init.vertices,v);
   const r=await c.request('step',{maxMove:.1});assert(r.report.ok);assert(r.report.fitAfter<r.report.fitBefore);
   const reset=await c.request('init',job);assert.deepEqual(reset.vertices,v);
 }finally{c.close();}
 const jobs=[job,{...job,id:'b'},{...job,id:'invalid',tri:tri.slice(3)}];
 const reports=await runParallelSculptJobs(jobs,factory,{concurrency:2,settings});
 const serial=runSculptBatch([{...job,fit:createSurfaceFit(reference,tri)}],settings)[0];
 assert.deepEqual(reports[0],serial);assert.deepEqual(reports[1].vertices,serial.vertices);assert.equal(reports[2].stop,'invalid-job');
 const controller=new AbortController();controller.abort();assert((await runParallelSculptJobs(jobs,factory,{signal:controller.signal})).every(x=>x.stop==='cancelled'));
 await assert.rejects(runParallelSculptJobs([job,job],factory));
 assert.deepEqual(v,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]]);
 console.log('PASS real worker threads, serial equivalence, reset, invalid job isolation, cancellation, duplicate IDs and immutable source');
})().catch(e=>{console.error(e);process.exitCode=1;});
