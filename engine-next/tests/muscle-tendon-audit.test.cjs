const assert=require('node:assert/strict');
const M=require('../muscle-core.js'),T=require('../tendon-core.js'),A=require('../muscle-tendon-audit.js'),S=require('../anatomy-mobile-scheduler.js');
async function run(){
 const pose={del:false,bic:true,shoulderFlex:30,shoulderAbduction:45,elbowFlex:90},input={role:'biceps',restLength:100,length:112,activation:.6,prev:{time:950,ratio:1.04},now:1000};
 const adaptive=T.adaptiveTendon(pose,M.tendonProfile(input.role)),full={...input,adaptive};
 const expected=M.solve(full),cache=M.createCache(2),first=cache.solve(full);
 assert.deepEqual(first,expected);first.groups[0].tension=999;
 const next={...full,now:1017};assert.deepEqual(cache.solve(next),M.solve(next));assert.equal(cache.stats().hits,1);
 cache.solve({...full,length:113});cache.solve({...full,length:114});assert.equal(cache.stats().entries,2);assert.equal(cache.stats().evicted,1);
 const rows=[{id:'biceps',pose,input,expected}];assert.equal(A.compare(rows,A.solveBatch(rows,M,T)).matched,1);
 const scheduler=S.create({clock:()=>0});let worker,release;
 const client=A.create({scheduler,workerFactory:()=>worker={postMessage(job){this.job=job;},terminate(){this.terminated=true;}}});
 scheduler.submit('ligament',done=>{release=done;});
 const result=client.run(rows,'7:3');assert.equal(scheduler.stats().pending[0],'muscle-tendon-audit');assert.equal(worker,undefined);
 release();assert.equal(scheduler.stats().active[0],'muscle-tendon-audit');
 worker.onmessage({data:{revision:worker.job.revision,results:A.solveBatch(worker.job.rows,M,T)}});
 assert.equal((await result).matched,1);assert(worker.terminated);assert.equal(scheduler.stats().active.length,0);
 const cancelled=client.run(rows,'8:3');client.cancel();assert.equal((await cancelled).status,'cancelled');assert.equal(scheduler.stats().active.length,0);
 const wrong=client.run(rows,'9:3');worker.onmessage({data:{revision:'8:3',results:[]}});assert.equal((await wrong).status,'error');
 console.log('PASS equilibrium cache, worker batch parity, queue arbitration, cancellation and revision rejection');
}
module.exports=run();