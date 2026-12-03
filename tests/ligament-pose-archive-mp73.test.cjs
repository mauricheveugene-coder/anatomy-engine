const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js');
function verify(src,assert){
 const api=new Function(src.cache+"\n"+src.l+"\nreturn {mp48LigamentLocalCache,AnatomyLigaments};")();
 const cache=api.mp48LigamentLocalCache(3*18*4),band={},other={},f={worldBounds:[[0,1],[0,1],[0,1]],d:new Int16Array(8),quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],o:[0,0,0],n:[2,2,2],step:1},region={min:[0,0,0],max:[1,1,1],pad:2},query=()=>[f];
 const report={after:{penetratingSamples:3,unknownSamples:2}},packed=api.AnatomyLigaments.createPackedCache();
 const mesh=v=>new Float32Array(18).fill(v);
 const A=cache.key(band,'A',1,1,query,true);const raw=mesh(11);cache.record(band,region,[f],report,true,raw);raw.fill(99);
 const B=cache.key(band,'B',2,1,query,true);cache.record(band,region,[f],report,true,mesh(22));
 const entry=(sig,build)=>({key:'b',size:18,signature:sig,build});
 packed.update([entry(A.key,()=>mesh(11))],{clock:()=>0});packed.update([entry(B.key,()=>mesh(22))],{clock:()=>0});
 const returned=cache.key(band,'A',3,1,query,true);assert.equal(returned.key,A.key);assert(returned.archived);const result=cache.restore(band,returned.key);assert.equal(result.mesh[0],11);assert.equal(result.report.after.penetratingSamples,3);
 let builds=0;const q=packed.update([entry(returned.key,()=>{builds++;return result.mesh;})],{clock:()=>0});assert.equal(q.readyTriangles,1);assert.equal(q.data[0],11);assert.equal(builds,1);
 f.contactOrigin[0]=1;const changed=cache.key(band,'A',4,1,query,true);assert.notEqual(changed.key,A.key);assert.equal(cache.restore(band,A.key),null);f.contactOrigin[0]=0;
 const C=cache.key(other,'C',5,1,query,true);cache.record(other,region,[f],report,true,mesh(33));
 const D=cache.key(other,'D',6,1,query,true);cache.record(other,region,[f],report,true,mesh(44));
 assert.equal(cache.stats().archiveEntries,3);assert.equal(cache.stats().archiveBytes,216);assert.equal(cache.stats().archiveEvictions,1);
 const evicted=cache.key(band,'B',7,1,query,true);assert.notEqual(evicted.key,B.key);
 const reject=cache.key(band,'A',8,1,query,false);assert.notEqual(reject.key,A.key);assert.equal(cache.restore(band,A.key),null);
 cache.clear();assert.equal(cache.stats().archiveBytes,0);assert.equal(cache.stats().archiveEntries,0);
 return {restored:1,evicted:1};
}
console.log('PASS exact A-B-A replay, independent copied mesh, invalidation, bounded LRU and clear',verify({cache:src.slice(src.indexOf('function mp48LigamentLocalCache(){'),src.indexOf('\nconst mp48bEnabled=')),l:read('ligament-engine.js')},assert));
