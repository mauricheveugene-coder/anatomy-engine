function createSculptWorkerClient(worker,{timeoutMs=120000}={}){
 if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error("Invalid worker timeout");
 let seq=0,closed=false;const pending=new Map();
 function close(reason="Worker closed"){if(closed)return;closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error(reason));}pending.clear();worker.terminate();}
 function message(m){const p=pending.get(m?.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.ok)p.resolve(m.result);else p.reject(Error(m.error||"Worker request failed"));}
 if(typeof worker.on==="function"){worker.on("message",message);worker.on("error",e=>close(e.message));worker.on("exit",()=>close("Worker exited"));worker.on("messageerror",()=>close("Worker message error"));}
 else{worker.addEventListener("message",e=>message(e.data));worker.addEventListener("error",e=>close(e.message||"Worker error"));worker.addEventListener("messageerror",()=>close("Worker message error"));}
 return {request(type,payload){if(closed)return Promise.reject(Error("Worker closed"));return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>close("Sculpt worker timed out"),timeoutMs);pending.set(id,{resolve,reject,timer});try{worker.postMessage({id,type,payload});}catch(e){pending.delete(id);clearTimeout(timer);reject(e);}});},close};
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
 let client=null,generation=0,ready=false,closed=false,active=null,queued=null;
 const cancelled=()=>({ok:false,reason:'superseded'});
 function reset(reason){
  generation++;ready=false;
  if(queued){queued.resolve({ok:false,reason});queued=null;}
  if(active){active.resolve({ok:false,reason});active=null;}
  const old=client;client=null;if(old)old.close(reason);
 }
 async function init(payload){
  if(closed)return {ok:false,reason:'controller-closed'};
  reset('superseded');const g=generation;
  try{
   const c=makeClient();client=c;
   const result=await c.request('attachment-init',payload);
   if(g!==generation)return cancelled();
   ready=result.ok===true;
   if(!ready)reset('initialization-rejected');
   return result;
  }catch(e){if(g!==generation)return cancelled();reset('worker-error');return {ok:false,reason:'worker-error',error:String(e.message||e)};}
 }
 function pump(){
  if(!ready||active||!queued||!client)return;
  const task=queued;queued=null;active=task;const g=generation,c=client;
  (async()=>{
   try{
    const result=await c.request('attachment-preview',task.patch);
    if(g===generation&&active===task)task.resolve(queued?cancelled():result);
   }catch(e){if(g===generation&&active===task){task.resolve({ok:false,reason:'worker-error',error:String(e.message||e)});active=null;reset('worker-error');}}
   finally{if(g===generation&&active===task){active=null;pump();}}
  })();
 }
 function preview(patch){
  if(closed||!ready)return Promise.resolve({ok:false,reason:closed?'controller-closed':'not-initialized'});
  // Snapshot at enqueue time: a later brush update cannot mutate the queued input.
  let snapshot;
  try{snapshot=structuredClone(patch);}catch(e){return Promise.resolve({ok:false,reason:'invalid-patch'});}
  return new Promise(resolve=>{if(queued)queued.resolve(cancelled());queued={patch:snapshot,resolve};pump();});
 }
 return {init,preview,cancel(){if(!closed)reset('cancelled');},close(){if(!closed){closed=true;reset('controller-closed');}}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSculptWorkerClient,runParallelSculptJobs,createAttachmentWorkerController};else globalThis.AnatomySculptWorkers={createSculptWorkerClient,runParallelSculptJobs,createAttachmentWorkerController};
