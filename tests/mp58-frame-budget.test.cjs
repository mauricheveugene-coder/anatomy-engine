'use strict';
// Reproducible regression tests for the actual shared frame/worker controllers.
const fs=require('node:fs'),assert=require('node:assert/strict');
const engine=fs.readFileSync(require('node:path').join(__dirname,'..','engine.js'),'utf8');
new Function(engine);
const start=engine.indexOf('function mp55WorkerBudget('),end=engine.indexOf('const mp58Adaptive=',start);
assert(start>=0&&end>start,'controller definitions missing');
const {budget,frame,profile}=new Function(engine.slice(start,end)+';return {budget:mp55WorkerBudget,frame:mp58FrameControl,profile:mp58RenderProfile};')();
async function main(){
 let checks=0;const ck=(condition,message)=>{assert(condition,message);checks++;};
 const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 const auto={mode:'auto',active:650000,zoom:900000,idle:1500000,dpr:2.5};
 ck(profile(auto,0)===auto,'zero pressure uses the configured pixel budget');
 ck(profile(auto,1).active===552500&&profile(auto,1).zoom===765000,'moderate pressure caps active and zoom pixels');
 ck(profile(auto,2).active===455000&&profile(auto,2).zoom===630000,'high pressure caps active and zoom pixels');
 ck(profile(auto,2).idle===auto.idle&&profile(auto,2).dpr===auto.dpr&&auto.active===650000,'idle quality and base profile preserved');
 const manual={...auto,mode:'high'};
 ck(profile(manual,2)===manual,'manual profile overrides pressure');
 const stalled=frame();
 for(let i=0;i<5;i++)stalled.sample(i*140,4,60,true,'ligaments');
 ck(stalled.level(560)===1,'consecutive long delays during motion count as pressure even with low draw CPU');
 stalled.sample(1300,4,60,false,'ligaments');
 ck(stalled.level(1300)===0,'long idle gap resets transient pressure');
 const f=frame();f.start(0);
 for(let i=0;i<8;i++)f.sample(i*17,20,60,true,'skeleton');
 ck(f.level(119)===2,'pressure escalates');ck(f.stats(119).workerLimit===1,'worker limit');
 for(let i=8;i<98;i++)f.sample(i*17,4,60,true,'skeleton');
 ck(f.level(1649)===0,'hysteresis recovery');
 f.sample(2400,4,60,true,'skeleton');f.work('ikSolve',8);f.sample(2417,5,60,false,'cartilage');
 const report=f.stop(2500);ck(report.groups.length===2,'scene grouping');
 ck(report.groups[0].interactiveLongGaps===1&&report.groups[0].interactiveCadenceMs.max===751,'long stall retained');
 ck(report.workMs.ikSolve.p95===8,'IK timing');
 f.start(0);f.reset();ck(f.stop(20).interrupted,'visibility interruption');
 f.start(0);for(let i=0;i<30;i++)for(let j=0;j<800;j++)f.sample((i*800+j)*17,1,60,true,'scene'+i);
 const bounded=f.stop(500000);ck(bounded.groups.length===24&&bounded.omittedFrameSamples===12000,'bounded memory');
 let now=0;const b=budget(2,()=>{},()=>now);
 for(let i=0;i<200;i++){
  const a=b.tryAcquire('ligament'),c=b.tryAcquire('disc');ck(a&&c&&!b.tryAcquire('extra'),'hard cap');
  b.setLimit(1);ck(!b.canAcquire(),'non-preemptive shrink');
  a();a();ck(!b.canAcquire(),'idempotent release');c();ck(b.canAcquire(),'release');b.setLimit(2);
 }
 let order=[],resolve={};const a=b.tryAcquire('a'),c=b.tryAcquire('b');
 const queued=(k,p)=>b.run(k,p,()=>{order.push(k);return new Promise(r=>resolve[k]=r);});
 const low=queued('sdf',10),high=queued('shoulder',100);a();await flush();ck(order.join()==='shoulder','priority');
 c();await flush();ck(order.join()==='shoulder,sdf','next slot');
 resolve.shoulder(1);resolve.sdf(2);ck(await high===1&&await low===2,'results');await flush();
 b.setLimit(1);const hold=b.tryAcquire('hold');let valid=true,ran=false;
 const stale=b.run('shoulder',100,()=>{ran=true;},()=>valid).catch(e=>e.message);
 const next=b.run('sdf',10,()=>{now+=5;return 7;});
 valid=false;now=20;hold();ck(await stale==='Worker job obsolete'&&!ran,'obsolete skipped');
 ck(await next===7,'valid queued job');await flush();
 ck(b.stats().active===0&&b.stats().queued===0&&b.stats().canceled===1&&b.stats().completedByKind.sdf.maxRunMs===5,'leases and timing');
 console.log('MP58 frame/worker regression:',checks,'assertions passed');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
