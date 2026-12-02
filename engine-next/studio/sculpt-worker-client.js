function createSculptWorkerClient(worker,{timeoutMs=120000}={}){
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error("Invalid worker timeout");
 let seq=0,closed=false;const pending=new Map();
 function close(reason="Worker closed"){if(closed)return;closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error(reason));}pending.clear();worker.terminate();}
 function message(m){const p=pending.get(m?.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.ok)p.resolve(m.result);else p.reject(Error(m.error||"Worker request failed"));}
 if(typeof worker.on==="function"){worker.on("message",message);worker.on("error",e=>close(e.message));worker.on("exit",()=>close("Worker exited"));worker.on("messageerror",()=>close("Worker message error"));}
 else{worker.addEventListener("message",e=>message(e.data));worker.addEventListener("error",e=>close(e.message||"Worker error"));worker.addEventListener("messageerror",()=>close("Worker message error"));}
 return {request(type,payload,transfer=[]){if(closed)return Promise.reject(Error("Worker closed"));return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>close("Sculpt worker timed out"),timeoutMs);pending.set(id,{resolve,reject,timer});try{worker.postMessage({id,type,payload},transfer);}catch(e){pending.delete(id);clearTimeout(timer);reject(e);}});},close};
}
async function runParallelSculptJobs(jobs,makeClient,{concurrency=2,settings={},signal}={}){
 if(!Array.isArray(jobs)||!Number.isInteger(concurrency)||concurrency<1||concurrency>4||typeof makeClient!=="function")throw Error("Invalid worker pool settings");
 const ids=new Set();for(const j of jobs){if(!j||typeof j.id!=="string"||!j.id||ids.has(j.id))throw Error("Invalid or duplicate job ID");ids.add(j.id);}
 const results=new Array(jobs.length),clients=new Set();let cursor=0;
 const stop=()=>{for(const c of clients)c.close("Batch cancelled");};signal?.addEventListener("abort",stop,{once:true});
 async function lane(){while(!signal?.aborted&&cursor<jobs.length){const i=cursor++,job=jobs[i];let c;try{c=makeClient();clients.add(c);results[i]=await c.request("batch",{job,settings});}catch(e){results[i]={id:job.id,steps:[],stop:signal?.aborted?"cancelled":"worker-error",error:String(e.message||e),selfIntersectionsVerified:false};}finally{if(c){clients.delete(c);c.close();}}}}
 try{await Promise.all(Array.from({length:Math.min(concurrency,jobs.length)},lane));}finally{signal?.removeEventListener("abort",stop);stop();}
 return jobs.map((j,i)=>results[i]||{id:j.id,steps:[],stop:"cancelled",selfIntersectionsVerified:false});
}
function createAttachmentWorkerController(makeClient){
 if(typeof makeClient!=='function')throw Error('Invalid worker factory');
 let client=null,generation=0,ready=false,closed=false,active=null,queued=null,topology=null,vertexCount=0,revision=null;
 const cancelled=()=>({ok:false,reason:'superseded'});
 function reset(reason){
  generation++;ready=false;topology=null;vertexCount=0;revision=null;
  if(queued){queued.resolve({ok:false,reason});queued=null;}
  if(active){active.resolve({ok:false,reason});active=null;}
  const old=client;client=null;if(old)old.close(reason);
 }
 async function init(payload){
  if(closed)return {ok:false,reason:'controller-closed'};
  reset('superseded');const g=generation;
  try{
   const candidateTri=payload?.bone?.tri?.slice(),candidateCount=payload?.bone?.vertices?.length,candidateRevision=payload?.bone?.revision;
   const c=makeClient();client=c;
   const result=await c.request('attachment-init',payload);
   if(g!==generation)return cancelled();
   ready=result.ok===true;
   if(!ready)reset('initialization-rejected');else{topology=candidateTri;vertexCount=candidateCount;revision=candidateRevision;}
   return result;
  }catch(e){if(g!==generation)return cancelled();reset('worker-error');return {ok:false,reason:'worker-error',error:String(e.message||e)};}
 }
 function pump(){
  if(!ready||active||!queued||!client)return;
  const task=queued;queued=null;active=task;const g=generation,c=client;
  (async()=>{
   try{
    const sparse=task.sparse===true;
    const result=await c.request(sparse?'attachment-preview-sparse':'attachment-preview-packed',task.patch,sparse?[task.patch.indices.buffer,task.patch.xyz.buffer]:[task.patch.xyz.buffer]);
    if(g===generation&&active===task){
     if(queued)task.resolve(cancelled());
     else if(!result.ok)task.resolve(result);
     else if(sparse){
      if(result.sourceRevision!==revision||!(result.indices instanceof Uint32Array)||!(result.xyz instanceof Float64Array)||result.indices.length!==task.expected.length||result.xyz.length!==task.expected.length*3||!result.indices.every((j,k)=>j===task.expected[k])||!result.xyz.every(Number.isFinite)||!Number.isSafeInteger(result.checkedFaces)||result.checkedFaces<0||result.checkedFaces>topology.length/3)throw Error('Invalid sparse worker response');
      task.resolve(result);
     }
     else{
      if(!(result.xyz instanceof Float64Array)||result.xyz.length!==vertexCount*3||result.sourceRevision!==revision||!result.xyz.every(Number.isFinite))throw Error('Invalid packed worker response');
      const vertices=Array.from({length:vertexCount},(_,i)=>[result.xyz[3*i],result.xyz[3*i+1],result.xyz[3*i+2]]);
      task.resolve({ok:true,previewOnly:true,sourceRevision:revision,vertices,tri:topology.slice()});
     }
    }
   }catch(e){if(g===generation&&active===task){task.resolve({ok:false,reason:'worker-error',error:String(e.message||e)});active=null;reset('worker-error');}}
   finally{if(g===generation&&active===task){active=null;pump();}}
  })();
 }
 function preview(patch){
  if(closed||!ready)return Promise.resolve({ok:false,reason:closed?'controller-closed':'not-initialized'});
  // Validate topology once per request locally; transfer only privately owned XYZ.
  if(!patch||patch.sourceRevision!==revision||!Array.isArray(patch.tri)||patch.tri.length!==topology.length||patch.tri.some((x,i)=>x!==topology[i])||!Array.isArray(patch.vertices)||patch.vertices.length!==vertexCount)return Promise.resolve({ok:false,reason:'invalid-patch'});
  const xyz=new Float64Array(vertexCount*3);
  for(let i=0;i<vertexCount;i++){const v=patch.vertices[i];if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))return Promise.resolve({ok:false,reason:'invalid-patch'});xyz.set(v,i*3);}
  const snapshot={sourceRevision:revision,xyz};
  return new Promise(resolve=>{if(queued)queued.resolve(cancelled());queued={patch:snapshot,resolve};pump();});
 }
 function previewSparse(patch){
  if(closed||!ready)return Promise.resolve({ok:false,reason:closed?'controller-closed':'not-initialized'});
  const ids=patch?.indices,xyz=patch?.xyz;
  if(patch?.sourceRevision!==revision||!(ids instanceof Uint32Array)||!(xyz instanceof Float64Array)||ids.length>vertexCount||xyz.length!==ids.length*3||!xyz.every(Number.isFinite)||!ids.every((j,k)=>j<vertexCount&&(!k||j>ids[k-1])))return Promise.resolve({ok:false,reason:'invalid-patch'});
  const snapshot={sourceRevision:revision,indices:ids.slice(),xyz:xyz.slice()},expected=ids.slice();
  return new Promise(resolve=>{if(queued)queued.resolve(cancelled());queued={patch:snapshot,expected,sparse:true,resolve};pump();});
 }
 return {init,preview,previewSparse,cancel(){if(!closed)reset('cancelled');},close(){if(!closed){closed=true;reset('controller-closed');}}};
}
// One isolated worker per SDF job; cancellation terminates the worker, not the brush session.
async function runSdfPreview(mesh,makeClient,{options={},signal}={}){
 if(typeof makeClient!=='function')throw Error('Invalid worker factory');
 if(signal?.aborted)return {ok:false,reason:'cancelled'};
 let c;const stop=()=>c?.close('SDF cancelled');
 try{
  c=makeClient();signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted){stop();return {ok:false,reason:'cancelled'};}
  const revision=mesh?.revision,result=await c.request('sdf-preview',{mesh,options});
  if(signal?.aborted)return {ok:false,reason:'cancelled'};
  const n=result?.dims?.reduce?.((a,b)=>a*b,1);
  if(result?.ok!==true||result.previewOnly!==true||result.readyForCommit!==false||result.sourceRevision!==revision||!Array.isArray(result.dims)||result.dims.length!==3||!result.dims.every(x=>Number.isSafeInteger(x)&&x>=3)||!Number.isSafeInteger(n)||n>1000000||!(result.samples instanceof Int16Array)||result.samples.length!==n||!Array.isArray(result.origin)||result.origin.length!==3||!result.origin.every(Number.isFinite)||result.stepMm!==(options.stepMm??2)||result.quantizationMm!==(options.quantizationMm??.125)||result.selfIntersectionsVerified!==false||![result.inside,result.outside,result.surface].every(x=>Number.isSafeInteger(x)&&x>=0)||result.inside+result.outside+result.surface!==n||!Number.isFinite(result.maxQuantizationErrorMm)||result.maxQuantizationErrorMm<0||result.maxQuantizationErrorMm>result.quantizationMm/2+1e-8)throw Error('Invalid SDF worker response');
  let inside=0,outside=0,surface=0;for(const x of result.samples){if(x===-32768)throw Error('Invalid SDF sample');if(x<0)inside++;else if(x>0)outside++;else surface++;}
  if(inside!==result.inside||outside!==result.outside||surface!==result.surface)throw Error('Invalid SDF sample counts');
  return result;
 }catch(e){return {ok:false,reason:signal?.aborted?'cancelled':'worker-error',error:String(e.message||e)};}
 finally{signal?.removeEventListener('abort',stop);c?.close();}
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSculptWorkerClient,runParallelSculptJobs,createAttachmentWorkerController,runSdfPreview};else globalThis.AnatomySculptWorkers={createSculptWorkerClient,runParallelSculptJobs,createAttachmentWorkerController,runSdfPreview};
