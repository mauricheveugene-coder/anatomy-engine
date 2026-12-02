// Original experimental ligament dynamics. Relative indices, not forces or clinical limits.
'use strict';
function createSolver(){
 const state=new Map();let previousTime=null;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // Illustrative dimensionless material classes; not calibrated human tissue values.
 const toe=(e,t)=>e<=0?0:e<t?e*e/(2*t):e-t/2;
 function step({keys,lengths,time,elasticity=1}){
  if(keys.length*2!==lengths.length||!Number.isFinite(time))throw Error('Invalid ligament snapshot');
  const dt=previousTime===null?0:clamp((time-previousTime)/1000,0,.25);
  previousTime=time;const active=new Set(keys),values=new Float32Array(keys.length*5);
  for(const key of state.keys())if(!active.has(key))state.delete(key);
  for(let i=0;i<keys.length;i++){
   const L=lengths[2*i],R=lengths[2*i+1],j=i*5;
   if(!(Number.isFinite(L)&&Number.isFinite(R)&&L>0&&R>0)){values[j+3]=1;state.delete(keys[i]);continue;}
   const e=L/R-1,flavum=/-LF-/.test(keys[i]),threshold=flavum?.14:.06,gain=flavum?.55:1,eq=gain*toe(e,threshold),old=state.get(keys[i]),relaxed=old&&dt>0?eq+(old.relaxed-eq)*Math.exp(-dt/.18):eq;
   const rate=old&&dt>0?clamp((e-old.e)/dt,-10,10):0;
   const tension=e>0?Math.max(0,elasticity*(eq+.65*(eq-relaxed))):0;
   state.set(keys[i],{e,relaxed});
   values[j]=e;values[j+1]=tension;values[j+2]=rate;values[j+3]=clamp(Math.sqrt(R/L),.65,1.3);values[j+4]=Math.round(4*clamp(tension/.09,0,1));
  }return values;
 }
 return {step,reset(){state.clear();previousTime=null;}};
}
function sampleLength(b){
 const path=b.path||b.nuchalNodes||[b.A,b.B];
 const sum=k=>{let total=0;for(let i=1;i<path.length;i++){const a=path[i-1]?.[k],z=path[i]?.[k];if(!a||!z)return NaN;total+=Math.hypot(z[0]-a[0],z[1]-a[1],z[2]-a[2]);}return total;};
 return [sum('now'),sum('rest')];
}
function packedLength(data,N,S){
 if(N<2||S<3||data.length!==2*(N+1)*S*18)return NaN;
 let total=0,x=0,y=0,z=0;
 for(let i=0;i<=N;i++){let a=0,b=0,c=0;for(let j=0;j<S;j++){const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;a+=data[k];b+=data[k+1];c+=data[k+2];}
 a/=S;b/=S;c/=S;if(i)total+=Math.hypot(a-x,b-y,c-z);x=a;y=b;z=c;}
 return total;
}
function createGeometry(api,study){
 const counters={built:0,contact:0,volumeAttempts:0,volumeAccepted:0};
 return {build(b,N,S,{kind='band',correction=null,mechanics=false,autoContact=true,contactFor=null,elasticVolume=false,onReport=null,stabilize=null}={}){
  counters.built++;
  let data=kind==='study'?study.packed(b,N,S):kind==='ring'?api.ringMesh(b):kind==='legacy'?api.legacyVisualMesh(b):api.mesh(b,N,S,correction,mechanics);
  if(!mechanics&&autoContact&&contactFor){const push=contactFor(b,data);const report={nearFields:push?.nearCount||0,status:'no-local-fields'};if(push?.nearCount){report.status='not-audited';const raw=data;data=api.autoContactPacked(raw,N,S,push,report);if(stabilize)data=stabilize(b,raw,data,N,S,push,report,elasticVolume);counters.contact++;
   // Only the ordinary open band has a compatible reference-volume model.
   // Preserve the original footprint and reject worse sampled contact/topology.
   if(elasticVolume&&kind==='band'&&!b.nuchalNodes&&!b.sharedSeams?.length&&!b.surfaceProfile?.continuous){counters.volumeAttempts++;const next=api.refineRoutedVolume(b,data,push,N,S);if(next!==data){counters.volumeAccepted++;data=next;report.status='volume-adjusted-not-fully-audited';delete report.after;}}
  }else if(stabilize)data=stabilize(b,data,data,N,S,push,report,elasticVolume);onReport?.(b,report);}
  return data;
 },stats:()=>({...counters})};
}
function createClient(onResult,onError,{interval=()=>33,scheduler=null}={}){
 let worker=null,enabled=false,pending=null,inFlight=false,waiting=false,timer=null,settleTimer=null,watchdog=null,releaseJob=null,last=-Infinity,generation=0,sequence=0,submitted=0,completed=0,coalesced=0,latest=null;
 const owner='ligament';
 function finish(){if(watchdog!==null)clearTimeout(watchdog);watchdog=null;inFlight=false;const release=releaseJob;releaseJob=null;release?.();}
 function stop(){generation++;scheduler?.cancel(owner);waiting=false;if(settleTimer!==null)clearTimeout(settleTimer);settleTimer=null;if(timer!==null)clearTimeout(timer);timer=null;worker?.terminate();worker=null;pending=null;latest=null;last=-Infinity;finish();}
 function fail(e){enabled=false;stop();onError?.(String(e?.message||e));}
 function startJob(release){
  waiting=false;if(!enabled||!pending){release();return;}releaseJob=release;
  if(!worker){try{worker=new Worker('./ligament-dynamics.js');const epoch=generation;worker.onmessage=e=>{if(epoch!==generation)return;const result=e.data;if(result.error){fail(result.error);return;}finish();completed++;latest=result;try{onResult?.(result);}catch(error){fail(error);return;}pump();};worker.onerror=e=>{if(epoch===generation)fail(e);};}catch(e){fail(e);return;}}
  const job=pending;pending=null;inFlight=true;last=performance.now();submitted++;const epoch=generation;
  watchdog=setTimeout(()=>{if(epoch===generation&&inFlight)fail('Worker timeout');},3000);
  try{worker.postMessage(job,[job.lengths.buffer]);}catch(e){fail(e);}
 }
 function pump(){if(!enabled||!pending||inFlight||waiting)return;const delay=Math.max(0,Math.max(33,interval())-(performance.now()-last));if(delay>0){if(timer===null)timer=setTimeout(()=>{timer=null;pump();},delay);return;}
  if(scheduler){waiting=true;scheduler.submit(owner,startJob,fail);}else startJob(()=>{});
 }
 return {setEnabled(value){enabled=false;stop();enabled=!!value;},submit(keys,lengths,elasticity,revision){if(!enabled)return;if(settleTimer!==null)clearTimeout(settleTimer);const snapshot=lengths.slice();let remaining=3;const enqueue=values=>{if(pending)coalesced++;pending={keys,lengths:values,elasticity,revision,time:performance.now(),sequence:++sequence};pump();};const settle=()=>{settleTimer=null;if(!enabled||remaining--<=0)return;enqueue(snapshot.slice());if(remaining>0)settleTimer=setTimeout(settle,180);};enqueue(lengths);settleTimer=setTimeout(settle,180);},stats(){return {enabled,active:!!worker,inFlight,waiting,submitted,completed,coalesced,latest};}};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){const solver=createSolver();self.onmessage=e=>{try{const {keys,sequence,revision}=e.data,values=solver.step(e.data);self.postMessage({keys,sequence,revision,values},[values.buffer]);}catch(e){self.postMessage({error:String(e.message||e)});}};}
else if(typeof window!=='undefined')window.AnatomyLigamentDynamics=Object.freeze({createClient,sampleLength,packedLength,createGeometry});
if(typeof module!=='undefined')module.exports={createSolver,sampleLength,packedLength,createGeometry};
