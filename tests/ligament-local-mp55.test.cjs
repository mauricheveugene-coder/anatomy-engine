const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('function mp48LigamentLocalCache(){'),end=src.indexOf('\nconst mp48bEnabled=',start);
function verify(src,assert){
 const make=new Function(src.helper+"\nreturn mp48LigamentLocalCache;")(),cache=make(),band={},field={worldBounds:[[0,1],[0,1],[0,1]],d:new Int16Array(8),quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],o:[0,0,0],n:[2,2,2],step:1},region={min:[0,0,0],max:[1,1,1],pad:2},report={after:{penetratingSamples:0,unknownSamples:0}};
 let fields=[field];const query=()=>fields;
 const first=cache.key(band,"anchorA",1,1,query,true);cache.record(band,region,fields,report,true);
 assert.equal(cache.key(band,"anchorA",2,2,query,true).key,first.key);
 assert.equal(cache.stats().regionalRevisionReused,1);
 field.contactOrigin[0]=1;const changed=cache.key(band,"anchorA",3,2,query,true);assert(changed.key!==first.key);
 cache.begin(band,region,fields,changed.key);
 assert.equal(cache.key(band,"anchorA",4,3,query,true).key,changed.key);assert(cache.current(band,changed.key,query));
 fields=[field,{...field}];assert(cache.key(band,"anchorA",5,4,query,true).key!==changed.key);assert(!cache.current(band,changed.key,query));
 cache.finish();fields=[field];const next=cache.key(band,"anchorA",6,4,query,true);cache.begin(band,region,fields,next.key);
 assert(cache.key(band,"anchorB",7,4,query,true).key!==next.key);assert(!cache.current(band,next.key,query));
 const S=new Function(src.study+"\nreturn AnatomyLigamentStudyV1;")();
 for(const id of Object.keys(S.profiles)){const b={id,side:"left",A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},bow:2};assert(S.create(b).v.flat().every(Number.isFinite));const q=S.packed(b);assert(q.every(Number.isFinite));}
}
verify({helper:src.slice(start,end),study:fs.readFileSync(path.join(__dirname,'../ligament-study-v1.js'),'utf8')},assert);
console.log('PASS regional revision reuse, in-flight snapshot validation, changed fields/anchors rejected and finite study geometry');
