// Original bounded dispatcher for optional background compute jobs. No worker per module.
(()=>{'use strict';
function createScheduler({clock=()=>performance.now(),limit=1}={}){
 if(!Number.isInteger(limit)||limit<1||limit>2)throw Error('Invalid mobile job limit');
 const pending=new Map(),active=new Map();let suspended=false,draining=false,serial=0;
 const metrics={submitted:0,replaced:0,started:0,completed:0,cancelled:0,failed:0,peakActive:0};
 function drain(){
  if(draining||suspended)return;draining=true;
  try{while(!suspended&&active.size<limit){
   const next=[...pending.values()].filter(x=>!active.has(x.owner)).sort((a,b)=>a.order-b.order)[0];if(!next)break;
   pending.delete(next.owner);const token=++serial,started=clock();active.set(next.owner,{token,started});metrics.started++;metrics.peakActive=Math.max(metrics.peakActive,active.size);
   const release=()=>{if(active.get(next.owner)?.token!==token)return false;active.delete(next.owner);metrics.completed++;drain();return true;};
   try{next.start(release);}catch(e){metrics.failed++;release();next.onError?.(e);}
  }}finally{draining=false;}
 }
 return Object.freeze({
  submit(owner,start,onError){if(typeof owner!=='string'||!owner||typeof start!=='function')throw Error('Invalid mobile job');metrics.submitted++;const old=pending.get(owner);if(old)metrics.replaced++;pending.set(owner,{owner,start,onError,order:old?.order??++serial});drain();},
  cancel(owner){if(pending.delete(owner))metrics.cancelled++;},
  suspend(value){suspended=!!value;if(suspended){metrics.cancelled+=pending.size;pending.clear();}else drain();},
  stats(){return {limit,suspended,active:[...active.keys()],pending:[...pending.keys()],oldestActiveMs:Math.max(0,...[...active.values()].map(x=>clock()-x.started)),...metrics};}
 });
}
const api=Object.freeze({create:createScheduler});if(typeof window!=='undefined')window.AnatomyMobileScheduler=api;if(typeof module!=='undefined')module.exports=api;
})();
