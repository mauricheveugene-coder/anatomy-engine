const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('function mp48LigamentLocalCache(){'),end=src.indexOf('\nconst mp48bEnabled=',start);
function verify(src,assert){
 const L=new Function(src.l+"\nreturn AnatomyLigaments;")(),make=new Function(src.helper+"\nreturn mp48LigamentLocalCache;")();
 const cache=make(),band={},field={worldBounds:[[0,1],[0,1],[0,1]],d:new Int16Array(8),quant:.125},region={min:[0,0,0],max:[1,1,1],pad:2},report={after:{penetratingSamples:0,unknownSamples:0}};
 let fields=[field];const query=()=>fields;
 const first=cache.key(band,"anchorA",1,1,query,true);cache.record(band,region,fields,report,true);
 const reused=cache.key(band,"anchorA",2,1,query,true);assert.equal(reused.key,first.key);assert.equal(reused.report,report);
 field.d=new Int16Array(8);const changed=cache.key(band,"anchorA",3,1,query,true);assert(changed.key!==first.key);
 cache.record(band,region,fields,report,true);fields=[field,{...field}];assert(cache.key(band,"anchorA",4,1,query,true).key!==changed.key);
 cache.record(band,region,fields,report,true);assert(cache.key(band,"anchorB",5,1,query,true).report===null);
 const uv=L.fibreCoordinates(12,10,6,1.5,true,false);assert(uv.slice(-180).every(x=>x===0));assert(uv.slice(0,-180).some(x=>x!==0));
 const packed=L.createPackedCache(),calls=[],entries=Array.from({length:3},(_,i)=>({key:"b"+i,size:18,signature:"a",build(){calls.push(i);return new Float32Array(18).fill(i+1);}}));
 let q=packed.update(entries,{clock:()=>0,maxBuilds:1,priorityKey:"b2"});assert.equal(calls[0],2);assert.equal(q.readyTriangles,1);assert.equal(q.readyRanges[0].first,6);
 q=packed.update(entries,{clock:()=>0});assert.equal(q.pending,0);assert.equal(q.data[36],3);
}
verify({l:fs.readFileSync(path.join(__dirname,'../ligament-engine.js'),'utf8'),helper:src.slice(start,end)},assert);
console.log('PASS local clear reuse, changed grids rejected, cap masks and priority handoff');
