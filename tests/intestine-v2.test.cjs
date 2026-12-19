const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../intestine-v2.js');
const chunks=Array.from({length:Math.ceil(A.size/A.chunkSize)},(_,i)=>fs.readFileSync('intestine-v2-'+i+'.bin'));
const buf=Buffer.concat(chunks);assert.equal(buf.length,A.size);
const meshes=A.decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
for(const p of meshes){
 const edges=new Map();let volume=0;
 const r=p.rest;
 for(let i=0;i<p.tri.length;i+=3){
  const [a,b,c]=p.tri.subarray(i,i+3);
  for(const [x,y] of [[a,b],[b,c],[c,a]]){const key=Math.min(x,y)*65536+Math.max(x,y),q=edges.get(key)||[0,0];q[0]++;q[1]+=x<y?1:-1;edges.set(key,q);}
  const x=r.subarray(a*6,a*6+3),y=r.subarray(b*6,b*6+3),z=r.subarray(c*6,c*6+3);
  volume+=x[0]*(y[1]*z[2]-y[2]*z[1])+x[1]*(y[2]*z[0]-y[0]*z[2])+x[2]*(y[0]*z[1]-y[1]*z[0]);
 }
 assert(volume>0);for(const q of edges.values())assert.deepEqual(q,[2,0]);
}
assert.throws(()=>A.decode(new ArrayBuffer(8)),/размер/);
const context=vm.createContext({console,atob,URLSearchParams,ArrayBuffer,Float32Array,Uint16Array,Uint8Array,Math,Promise,Set,Map});
for(const p of ['abdominal-v45.js','abdominal-v50.js','thoracic-v60.js','thoracic-v70.js','intestine-v2.js','digestive-v70.js'])vm.runInContext(fs.readFileSync(p,'utf8'),context);
const engine=vm.runInContext('AnatomyOrgansV70',context);
const {bones}=new Function(fs.readFileSync('skeleton-data.js','utf8')+';return {bones}')();
const anchors=[],draws=[],buffers=new Set();let serial=0,fetches=0,renders=0;
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,TRIANGLES:5,UNSIGNED_SHORT:6,createBuffer(){const h=++serial;buffers.add(h);return h;},deleteBuffer(h){assert(buffers.delete(h));},bindBuffer(){},bufferData(){},uniform3fv(){},drawElements(mode,count,type,offset){assert.equal(mode,5);assert.equal(type,6);assert.equal(offset,0);draws.push(count/3);}};
const opts={gl,bones,center:i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2),lumbar:[4,6,9,12,15],thoracic:[5,7,10,13,16,18,20,21,22,1,2,3],anchor:(id,p)=>{const a={id,rest:p,now:p.slice()};anchors.push(a);return a;},bindOffset(){},restore(){},tint:{},render(){renders++;},breathingEnabled:false,intestineFetch:async url=>{fetches++;const b=chunks[Number(url.match(/-(\d+)\.bin/)[1])];return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};}};
(async()=>{
const e=engine.create(opts);
e.draw();assert.equal(fetches,0);assert.equal(draws.length,0);
e.setDigestiveVisible(true);
for(let i=0;i<100&&!e.diagnostics().digestive.v2.loaded;i++)await new Promise(r=>setImmediate(r));
assert.equal(e.diagnostics().digestive.v2.loaded,true);
e.draw();assert(draws.includes(54180)&&draws.includes(74000)&&draws.includes(1984));assert.equal(e.diagnostics().digestive.parts.length,4);assert.equal(e.diagnostics().digestive.activeV2,true);
const upload=e.diagnostics().digestive.uploads;draws.length=0;e.draw();assert.equal(e.diagnostics().digestive.uploads,upload);
e.setSelection(['rectum'],false);draws.length=0;e.draw();assert.deepEqual(draws,[54180]);
e.setSelection(['duodenum'],false);draws.length=0;e.draw();assert.deepEqual(draws,[74000]);
e.setSelection(['appendix'],false);draws.length=0;e.draw();assert.deepEqual(draws,[1984]);
e.setSelection([],false);for(const a of anchors)if(a.id===195)a.now=[a.rest[0]+23,a.rest[1]-14,a.rest[2]+9];e.draw();assert(e.diagnostics().digestive.uploads>upload);
e.setDigestiveVisible(false);draws.length=0;e.draw();assert.equal(draws.length,0);
e.setDigestiveVisible(true);e.draw();assert.equal(fetches,chunks.length);
e.setPackingV158(true);draws.length=0;e.draw();assert.equal(e.diagnostics().digestive.activeV2,false);assert(!draws.includes(74000));
const fail=engine.create({...opts,intestineFetch:async()=>({ok:false,status:404})});fail.setDigestiveVisible(true);for(let i=0;i<20&&!fail.diagnostics().digestive.v2.error;i++)await new Promise(r=>setImmediate(r));assert(fail.diagnostics().digestive.v2.error);draws.length=0;fail.draw();assert(draws.length>0&&!draws.includes(74000));
console.log('PASS intestine V2: 130164 faces, closed oriented meshes, lazy load, layer selection, no duplicate, pelvis motion, hide/show, fallback');
})().catch(e=>{console.error(e);process.exitCode=1;});
