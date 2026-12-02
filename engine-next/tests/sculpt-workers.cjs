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

const {createAttachmentWorkerController}=require('../studio/sculpt-worker-client.js');
const {createAttachmentSession}=require('../studio/sculpt-native-adapters.js');
async function attachmentTests(){
 const bone={revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],tri:[0,1,2,2,1,3]},pins=[0,1,2],options={widthMm:2},payload={bone,pins,options};
 const patch=z=>({sourceRevision:'r1',tri:bone.tri.slice(),vertices:bone.vertices.map(p=>[p[0],p[1],z])});
 const direct=createAttachmentSession(bone,pins,options),c=factory();
 try{
  assert.equal((await c.request('attachment-preview',patch(.1))).reason,'not-initialized');
  assert.equal((await c.request('attachment-init',payload)).ok,true);
  assert.deepEqual(await c.request('attachment-preview',patch(.1)),direct.preview(patch(.1)));
  assert.equal((await c.request('attachment-preview',{...patch(.1),sourceRevision:'old'})).reason,'invalid-patch');
  assert.equal((await c.request('attachment-init',{...payload,pins:[99]})).ok,false);
  assert.equal((await c.request('attachment-preview',patch(.1))).reason,'not-initialized');
  assert.equal((await c.request('attachment-init',payload)).ok,true);
  assert.equal((await c.request('attachment-dispose',{})).ok,true);
  assert.equal((await c.request('attachment-preview',patch(.1))).reason,'not-initialized');
 }finally{c.close();direct.dispose();}
 const ctl=createAttachmentWorkerController(factory);
 try{
  assert.equal((await ctl.preview(patch(.1))).reason,'not-initialized');
  assert.equal((await ctl.init(payload)).ok,true);
  const a=ctl.preview(patch(.1)),b=ctl.preview(patch(.2)),last=patch(.3),d=ctl.preview(last);
  last.vertices[3][2]=99;
  assert.equal((await a).reason,'superseded');assert.equal((await b).reason,'superseded');
  const r=await d;assert(r.ok);assert(Math.abs(r.vertices[3][2]-.15)<1e-12);
  const pending=ctl.preview(patch(.4));ctl.cancel();assert.equal((await pending).reason,'cancelled');
  assert.equal((await ctl.preview(patch(.1))).reason,'not-initialized');
  assert.equal((await ctl.init(payload)).ok,true);assert((await ctl.preview(patch(.1))).ok);
  const pending2=ctl.preview(patch(.4));ctl.close();assert.equal((await pending2).reason,'controller-closed');
  assert.equal((await ctl.init(payload)).reason,'controller-closed');
 }finally{ctl.close();}
 console.log('PASS attachment worker: real worker serial equivalence, stale revision, failed init, dispose, latest-only queue, immutable queued input, cancellation and close');
}
attachmentTests().catch(e=>{console.error(e);process.exitCode=1;});

 // Exercise the classic-browser loader with a VM importScripts shim (not a real Safari test).
 function classicWorkerSmoke(){
  const vm=require('node:vm'),fs=require('node:fs'),root=path.join(__dirname,'../studio');
  let handler;const responses=[];
  const ctx=vm.createContext({self:{postMessage:m=>responses.push(m),addEventListener:(type,fn)=>{if(type==='message')handler=fn;}}});
  ctx.importScripts=(...names)=>{for(const name of names)vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx,{filename:name});};
  vm.runInContext(fs.readFileSync(path.join(root,'sculpt-worker.js'),'utf8'),ctx,{filename:'sculpt-worker.js'});
  assert.equal(typeof handler,'function');
  const bone={revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0]],tri:[0,1,2]};
  handler({data:{id:1,type:'attachment-init',payload:{bone,pins:[0],options:{widthMm:2}}}});
  assert.equal(responses[0].ok,true);assert.equal(responses[0].result.ok,true);
  handler({data:{id:2,type:'attachment-preview',payload:{sourceRevision:'r1',tri:bone.tri,vertices:bone.vertices.map(p=>[p[0],p[1],.1])}}});
  assert.equal(responses[1].ok,true);assert.equal(responses[1].result.ok,true);
  console.log('PASS classic browser worker importScripts smoke (Node VM)');
 }
 classicWorkerSmoke();

async function packedAttachmentTests(){
 const bone={revision:'packed-r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],tri:[0,1,2,2,1,3]},pins=[0,1,2],options={widthMm:2},payload={bone,pins,options};
 const z=.123456789012345,patch={sourceRevision:bone.revision,tri:bone.tri.slice(),vertices:bone.vertices.map(p=>[p[0],p[1],z])};
 const c=factory(),direct=createAttachmentSession(bone,pins,options);
 try{
  assert.equal((await c.request('attachment-init',payload)).ok,true);
  const xyz=new Float64Array(patch.vertices.flat()),buf=xyz.buffer;
  const pending=c.request('attachment-preview-packed',{sourceRevision:bone.revision,xyz},[buf]);
  assert.equal(buf.byteLength,0,'request buffer transferred rather than cloned');
  const r=await pending,expected=direct.preview(patch);
  assert(r.ok);assert(r.xyz instanceof Float64Array);assert.deepEqual(Array.from(r.xyz),expected.vertices.flat());
  assert.equal('tri' in r,false);
  for(const bad of [{sourceRevision:'stale',xyz:new Float64Array(12)},{sourceRevision:bone.revision,xyz:new Float32Array(12)},{sourceRevision:bone.revision,xyz:new Float64Array(9)},{sourceRevision:bone.revision,xyz:new Float64Array(12).fill(NaN)}]){
   assert.equal((await c.request('attachment-preview-packed',bad)).ok,false);
  }
  assert.equal((await c.request('attachment-dispose',{})).ok,true);
  assert.equal((await c.request('attachment-preview-packed',{sourceRevision:bone.revision,xyz:new Float64Array(12)})).reason,'not-initialized');
 }finally{c.close();direct.dispose();}
 const ctl=createAttachmentWorkerController(factory);
 try{
  assert((await ctl.init(payload)).ok);
  assert.equal((await ctl.preview({...patch,tri:patch.tri.slice().reverse()})).reason,'invalid-patch');
  assert.equal((await ctl.preview({...patch,sourceRevision:'stale'})).reason,'invalid-patch');
  assert.equal((await ctl.preview({...patch,vertices:patch.vertices.slice(1)})).reason,'invalid-patch');
  const r=await ctl.preview(patch);assert(r.ok);assert.equal(r.vertices[3][2],z*.5);
  r.tri[0]=99;assert.deepEqual((await ctl.preview(patch)).tri,bone.tri);
  assert.equal(patch.vertices[3][2],z);
 }finally{ctl.close();}
 console.log('PASS packed Float64 transfer, exact serial equivalence, malformed input, immutable caller geometry and topology cache');
}
packedAttachmentTests().catch(e=>{console.error(e);process.exitCode=1;});

async function sparseAttachmentTests(){
 const bone={revision:'sparse-r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[3,0,0],[4,0,0],[3,1,0]],tri:[0,1,2,2,1,3,4,5,6]},pins=[0,1,2],options={widthMm:2},payload={bone,pins,options};
 const patch=(indices,xyz)=>({sourceRevision:bone.revision,indices:new Uint32Array(indices),xyz:new Float64Array(xyz)});
 const direct=createAttachmentSession(bone,pins,options),c=factory();
 function dense(s){const vertices=bone.vertices.map(p=>p.slice());s.indices.forEach((j,k)=>vertices[j]=Array.from(s.xyz.slice(3*k,3*k+3)));return {sourceRevision:bone.revision,tri:bone.tri.slice(),vertices};}
 try{
  assert((await c.request('attachment-init',payload)).ok);
  for(const s of [patch([3],[1,1,.2]),patch([0,3],[0,0,2,1,1,.3]),patch([4,5,6],[3,0,.1,4,0,.1,3,1,.1]),patch([],[])]){
   const full=direct.preview(dense(s)),local=direct.previewSparse(s);
   assert(full.ok&&local.ok);
   const expected=Array.from(s.indices).flatMap(j=>full.vertices[j]);
   assert.deepEqual(Array.from(local.xyz),expected);
   const ib=s.indices.buffer,xb=s.xyz.buffer,r=await c.request('attachment-preview-sparse',s,[ib,xb]);
   assert.equal(ib.byteLength,0);assert.equal(xb.byteLength,0);assert.deepEqual(r,local);
  }
  const single=direct.previewSparse(patch([3],[1,1,.2]));assert.equal(single.checkedFaces,1);
  assert.equal(direct.previewSparse(patch([0],[0,0,2])).checkedFaces,0);
  const bad=patch([5],[3,0,0]);assert.deepEqual(direct.previewSparse(bad),direct.preview(dense(bad)));
  for(const bad of [patch([3,3],[1,1,.1,1,1,.2]),patch([3,0],[1,1,.1,0,0,0]),patch([99],[0,0,0]),patch([3],[NaN,0,0]),patch([3],[1,1])]){
   assert.equal((await c.request('attachment-preview-sparse',bad)).reason,'invalid-patch');
  }
  assert.equal((await c.request('attachment-preview-sparse',{...patch([3],[1,1,.2]),sourceRevision:'old'})).reason,'invalid-patch');
 }finally{c.close();direct.dispose();}
 const ctl=createAttachmentWorkerController(factory);
 try{
  assert((await ctl.init(payload)).ok);
  const first=ctl.previewSparse(patch([3],[1,1,.1])),middle=ctl.previewSparse(patch([3],[1,1,.2])),s=patch([3],[1,1,.3]),last=ctl.previewSparse(s);
  s.xyz[2]=99;
  assert.equal((await first).reason,'superseded');assert.equal((await middle).reason,'superseded');
  const r=await last;assert(r.ok);assert.equal(r.xyz[2],.15);assert.equal(r.checkedFaces,1);assert.equal(s.xyz.buffer.byteLength,24);
  const empty=await ctl.previewSparse(patch([],[]));assert(empty.ok);assert.equal(empty.checkedFaces,0);
  assert.equal((await ctl.previewSparse(patch([3,3],[1,1,0,1,1,0]))).reason,'invalid-patch');
  const full=await ctl.preview(dense(patch([3],[1,1,.4])));assert(full.ok);assert.equal(full.vertices[3][2],.2);
 }finally{ctl.close();}
 console.log('PASS sparse worker transfer, dense equivalence, incident-face counts, guard equivalence, invalid input, latest-only queue and legacy compatibility');
}
sparseAttachmentTests().catch(e=>{console.error(e);process.exitCode=1;});

async function protectedBrushTests(){
 const {createProtectedBrushPreview,protectedBrushFixture}=require('../studio/protected-brush.js');
 const {bone,pins}=protectedBrushFixture(),ctl=createAttachmentWorkerController(factory);let frame,frames=0;
 assert((await ctl.init({bone,pins,options:{widthMm:6}})).ok);
 const bridge=createProtectedBrushPreview(bone,ctl,v=>{frame=v;frames++;});
 const brush=(x,z=.4)=>({center:[x,0,0],radiusMm:5,displacement:[0,0,z]});
 try{
  const a=await bridge.brush(brush(-12));assert(a.ok&&a.checkedFaces>0);const left=bone.vertices.findIndex(p=>p[0]===-12&&p[1]===0);assert(frame[left][2]>0);
  const b=await bridge.brush(brush(12));assert(b.ok);assert.deepEqual(frame[left],bone.vertices[left]);const right=bone.vertices.findIndex(p=>p[0]===12&&p[1]===0);assert(frame[right][2]>0);
  const pin=await bridge.brush(brush(0));assert(pin.ok);for(const j of pins)assert.deepEqual(frame[j],bone.vertices[j]);
  const pending=bridge.brush(brush(12));bridge.reset();assert.deepEqual(frame,bone.vertices);assert.equal((await pending).reason,'superseded');assert.deepEqual(frame,bone.vertices);
  const p1=bridge.brush(brush(-12)),p2=bridge.brush(brush(12));assert.equal((await p1).reason,'superseded');assert((await p2).ok);assert.deepEqual(frame[left],bone.vertices[left]);
  assert.equal((await bridge.brush({radiusMm:-1})).reason,'invalid-brush');assert.deepEqual(frame,bone.vertices);
  const pending2=bridge.brush(brush(12));bridge.close();assert.equal((await pending2).reason,'superseded');assert.deepEqual(frame,bone.vertices);
  assert.equal((await bridge.brush(brush(12))).reason,'brush-closed');
 }finally{bridge.close();}
 console.log('PASS protected brush fixture, local restoration, fixed pins, latest-only, reset and close; frames='+frames);
}
protectedBrushTests().catch(e=>{console.error(e);process.exitCode=1;});
