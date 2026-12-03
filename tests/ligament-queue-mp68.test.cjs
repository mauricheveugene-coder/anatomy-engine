const assert=require('node:assert/strict'),L=require('../ligament-engine.js');
function verify(L,assert){
 const cache=L.createPackedCache(),reference=L.createPackedCache();let ready=new Set(),calls=0;
 const plan=Array.from({length:500},(_,i)=>({key:'b'+i,size:18,signature:'a',build(){calls++;return ready.has(i)?new Float32Array(18).fill(i+1):null;}}));
 const options={clock:()=>0,maxBuilds:8,maxAttempts:8,skipWaiting:true,immutablePlan:true};
 let q=cache.update(plan,options);assert.equal(q.pending,500);const first=q.readyRanges;
 for(let i=0;i<20;i++){q=cache.update(plan,options);assert.equal(q.readyRanges,first);}
 assert.equal(cache.stats().planScans,1);assert.equal(cache.stats().readyScans,1);
 for(let i=0;i<500;i++)ready.add(i);
 for(let i=0;i<64;i++){q=cache.update(plan,options);assert.equal(q.pending,Math.max(0,500-(i+1)*8));}
 const r=reference.update(plan,{clock:()=>0});assert(q.data.every((x,i)=>Object.is(x,r.data[i])));assert.deepEqual(q.readyRanges,r.readyRanges);
 assert.equal(cache.stats().planScans,1);assert.equal(q.readyTriangles,500);
 const completed=q.readyRanges;for(let i=0;i<30;i++)assert.equal(cache.update(plan,options).readyRanges,completed);
 const next=plan.map((p,i)=>i===17?{...p,signature:'b',build:()=>new Float32Array(18).fill(999)}:p);
 q=cache.update(next,options);assert.equal(q.data[17*18],999);assert.equal(q.pending,0);assert.equal(cache.stats().planScans,2);
 assert(cache.isCurrent('b17',18,'b'));assert(!cache.isCurrent('b17',18,'a'));
 // An unready entry is not drawn, even if it has old data.
 const stale=next.map((p,i)=>i===17?{...p,signature:'c',build:()=>null}:p);
 q=cache.update(stale,{...options,priorityKey:'b17'});assert.equal(q.pending,1);assert(!q.readyRanges.some(r=>17*3>=r.first&&17*3<r.first+r.count));
 cache.clear();q=cache.update(plan,options);assert(q.full);assert.equal(q.pending,492);
 // No opt-in: mutable arrays still get revalidated on every update.
 const mutable=[{key:'x',size:18,signature:'1',build:()=>new Float32Array(18).fill(1)}];const legacy=L.createPackedCache();legacy.update(mutable,{clock:()=>0});mutable[0].signature='2';mutable[0].build=()=>new Float32Array(18).fill(2);assert.equal(legacy.update(mutable,{clock:()=>0}).data[0],2);

 // MP79: cyclic scheduling keeps explicit priority, wraparound and skip-waiting behavior.
 const orderCache=L.createPackedCache(),attempts=[],available=new Set();
 const work=Array.from({length:7},(_,i)=>({key:'q'+i,size:18,signature:'p',build(){attempts.push(i);return available.has(i)?new Float32Array(18).fill(i+1):null;}}));
 const opt={clock:()=>0,maxBuilds:2,maxAttempts:3,skipWaiting:true,immutablePlan:true};
 orderCache.update(work,{...opt,priorityKey:'q5'});assert.deepEqual(attempts.splice(0),[5,6,0]);
 available.add(2);available.add(3);orderCache.update(work,opt);assert.deepEqual(attempts.splice(0),[1,2,3]);
 orderCache.update(work,{...opt,priorityKey:'q2'});assert.deepEqual(attempts.splice(0),[4,5,6]);
 available.add(0);available.add(1);orderCache.update(work,opt);assert.deepEqual(attempts.splice(0),[0,1]);
 assert.equal(orderCache.stats().pending,3);

 return {calls,scans:cache.stats().planScans,planReuses:cache.stats().planReuses,readyReuses:cache.stats().readyReuses};
}
console.log('PASS 500-entry immutable plan, ready-range reuse, exact output, stale exclusion and mutable fallback',verify(L,assert));
