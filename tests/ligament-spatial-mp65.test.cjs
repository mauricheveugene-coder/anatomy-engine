const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js');
function verify(src,assert){
 const api=new Function(src.col+"\nreturn {mp65LigamentCandidates,createLigamentContactPush,refreshSdfFrame};")();
 const fields=Array.from({length:64},(_,i)=>({id:i,worldBounds:[[i*10,i*10+5],[-5,5],[-5,5]],d:new Int16Array(27).fill(-16),n:[3,3,3],o:[0,-1,-1],step:1,quant:.125,contactOrigin:[i*10,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]]}));
 const index=api.mp65LigamentCandidates(fields),linear=api.mp65LigamentCandidates(fields,Infinity);
 for(let x=-10;x<650;x+=.5){const p=[x,0,0];assert.deepEqual(index.query(p).map(q=>q.id),linear.query(p).filter(f=>f.worldBounds.every(([a,b],k)=>p[k]>=a&&p[k]<=b)).map(q=>q.id));}
 assert(index.stats().candidates<index.stats().baseline*.02);
 const indexed=api.createLigamentContactPush(fields);
 for(let i=0;i<64;i++){const p=[i*10+1,0,0],ref=api.createLigamentContactPush([fields[i]]);assert.deepEqual(indexed(p),ref(p));assert.equal(indexed.penetration(p),ref.penetration(p));}
 const malformed=api.mp65LigamentCandidates([...fields,{id:99}]);assert.equal(malformed.stats().indexed,false);assert.equal(malformed.query([0,0,0]).length,65);
 const a=p=>({now:p.slice()}),field={frame:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(a),o:[0,0,0],n:[3,3,3],step:1},cache=new WeakMap();assert(api.refreshSdfFrame(field,cache));const bound=field.worldBounds;
 for(const anchor of field.frame)anchor.now=anchor.now.slice();assert.equal(api.refreshSdfFrame(field,cache),false);assert.equal(field.worldBounds,bound);assert.equal(field.contactOrigin,field.frame[0].now);
 field.frame[0].now[0]+=1;assert(api.refreshSdfFrame(field,cache));assert.notEqual(field.worldBounds,bound);
 const make=new Function(src.local+"\nreturn mp48LigamentLocalCache;")(),local=make(),band={},f=fields[0],region={min:[0,0,0],max:[1,1,1],pad:2},report={after:{penetratingSamples:0,unknownSamples:0}},query=()=>[f];
 const old=local.key(band,'a',1,1,query,true);local.record(band,region,[f],report,true);f.worldBounds=f.worldBounds.map(q=>q.slice());assert.equal(local.key(band,'a',2,2,query,true).key,old.key);
 f.worldBounds[0][1]++;assert.notEqual(local.key(band,'a',3,2,query,true).key,old.key);
 return index.stats();
}
console.log('PASS exact point broad phase and stable frame/region cache',verify({col:read('colliders.js'),local:src.slice(src.indexOf('function mp48LigamentLocalCache(){'),src.indexOf('\nconst mp48bEnabled='))},assert));
