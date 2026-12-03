const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('// MP56: reuse immutable fibre-coordinate templates'),end=src.indexOf('const mp56Fibres=',start);
function verify(src,assert){
 const L=new Function(src.l+"\nreturn AnatomyLigaments;")(),api=new Function(src.helper+"\nreturn {mp56FibreTemplates,mp56UploadLigaments};")();
 const cache=L.createPackedCache(),calls=[];const item=(key,signature,size=18)=>({key,signature,size,build(){calls.push(key);return new Float32Array(size).fill(key.charCodeAt(0));}});
 const run=(a,opts={})=>cache.update(a,{clock:()=>0,...opts});
 let q=run([item("a","1"),item("b","1"),item("c","1")]);assert.equal(q.rebuilt,3);
 q=run([item("c","1"),item("a","1"),item("d","1")],{maxBuilds:1});assert(q.full);assert.equal(q.rebuilt,1);assert.equal(q.pending,0);assert.equal(q.data[0],99);assert.equal(q.data[18],97);assert.equal(q.data[36],100);assert.equal(cache.stats().layoutReused,2);
 q=run([item("a","2"),item("c","1"),{...item("e","1"),build:()=>null}],{maxBuilds:1});assert(q.full);assert.equal(q.pending,1);assert.equal(q.readyTriangles,2);assert.equal(q.data[18],99);assert.equal(q.data[36],0);
 q=run([item("a","2",36),item("c","1")]);assert.equal(q.rebuilt,1);assert.equal(q.data[36],99);
 const fake={ARRAY_BUFFER:1,DYNAMIC_DRAW:2,log:[],bufferData(t,data){this.log.push(["allocate",typeof data==="number"?data:data.byteLength]);},bufferSubData(t,offset,data){this.log.push(["sub",offset,data.byteLength]);}};
 const data=new Float32Array(54);let r=api.mp56UploadLigaments(fake,data,[],[{first:3,count:3}],true,2);
 assert.equal(r.bytes,72);assert.equal(r.allocations,1);assert.equal(r.calls,2);assert.equal(fake.log[1][1],72);
 fake.log=[];r=api.mp56UploadLigaments(fake,data,[{start:0,count:18}],[],false,0);assert.equal(r.bytes,72);assert.equal(r.calls,1);
 fake.log=[];r=api.mp56UploadLigaments(fake,data,[],[],true,0);assert.equal(r.bytes,216);assert.equal(r.fullUploads,1);
 let n=0;const fibres=api.mp56FibreTemplates(()=>{n++;return new Float32Array(4);},32);
 const a=fibres.get([1]);assert.equal(fibres.get([1]),a);fibres.get([2]);fibres.get([3]);assert.equal(fibres.stats().bytes,32);assert.equal(fibres.stats().evictions,1);assert.equal(n,3);fibres.clear();assert.equal(fibres.stats().bytes,0);
}
verify({l:fs.readFileSync(path.join(__dirname,'../ligament-engine.js'),'utf8'),helper:src.slice(start,end)},assert);
console.log('PASS retained layout, stale geometry exclusion, ready-only GPU upload and bounded fibre cache');
