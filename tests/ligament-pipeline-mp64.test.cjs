const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('// MP64: memoize the draw plan'),end=src.indexOf('const mp64Plan=',start);
function verify(src,assert){
 const api=new Function(src+"\nreturn {mp64PlanMemo,mp64CanContinue};")(),memo=api.mp64PlanMemo();
 let builds=0;const make=()=>({id:++builds});
 const first=memo.get('p:1',make);for(let i=0;i<500;i++)assert.equal(memo.get('p:1',make),first);
 assert.equal(builds,1);assert.equal(memo.stats().hits,500);assert.notEqual(memo.get('p:2',make),first);
 memo.clear();assert.equal(memo.stats().retained,false);memo.get(null,make);memo.get(null,make);assert.equal(builds,4);
 const job={retainMesh:true,pose:1,fields:2,b:{},geometryMode:'study',N:40,S:40,geometryKey:'key'};
 const ok=(p=1,f=2,sp=1,sf=2,allowed=true,k='key')=>api.mp64CanContinue(job,p,f,sp,sf,allowed,()=>k);
 assert(ok());assert(!ok(3));assert(!ok(1,3));assert(!ok(1,2,3));assert(!ok(1,2,1,3));assert(!ok(1,2,1,2,false));assert(!ok(1,2,1,2,true,'changed'));job.retainMesh=false;assert(!ok());
}
verify(src.slice(start,end),assert);
console.log('PASS 500 plan reuses, revision and control invalidation, fast dispatch freshness gates');
