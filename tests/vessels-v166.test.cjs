'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const V=require('../vessels-v166.js'),{spec}=V;
const {bones}=new Function(fs.readFileSync('skeleton-data.js','utf8')+';return {bones}')();
const center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2);
const edges=require('../vascular-v90.js').layout(bones,center,[4,6,9,12,15],[5,7,10,13,16,18,20,21,22,1,2,3]).edges;
assert.deepEqual(spec.ids,edges.map(e=>e.id));
assert.equal(new Set(spec.ids).size,92);
const chunks=spec.crc.map((_,i)=>fs.readFileSync('vessels-v166-0'+i+'.bin'));
chunks.forEach(V.verify);
const corrupt=Buffer.from(chunks[3]);corrupt[150]^=1;
assert.throws(()=>V.verify(corrupt,3),/checksum/);
const parts=V.decode(Uint8Array.from(Buffer.concat(chunks)).buffer);
const all=new Set(),full=V.plan(parts,all,false),paired=V.plan(parts,all,true);
assert.equal(full.count,286400);assert.equal(paired.count,249274);
assert.equal(full.batches.flatMap(b=>b.spans).length,6);
assert.equal(paired.triangles[0]+paired.triangles[1],0);
assert(paired.triangles[9]>0&&paired.triangles[9]<full.triangles[9]);
assert(full.triangles.every(n=>n>0));
const vertex=new Map(),base=1e6;
const remap=parts.map(p=>{
 assert(p.rest.every(Number.isFinite));
 assert(p.tri.every(i=>i<p.n));
 const ids=new Uint32Array(p.n);
 for(let i=0;i<p.n;i++){
  const k=6*i,n=Math.hypot(p.rest[k+3],p.rest[k+4],p.rest[k+5]);
  assert(Math.abs(n-1)<1e-5);
  const a=27*p.n+i*4,w=p.bytes.subarray(a,a+4);
  assert(w.reduce((l,r)=>l+r,0)<=255&&w.subarray(p.bones.length).every(x=>!x));
  const key=p.rest[k]+','+p.rest[k+1]+','+p.rest[k+2];
  if(!vertex.has(key))vertex.set(key,vertex.size);
  ids[i]=vertex.get(key);
 }
 return ids;
});
// Every oriented boundary edge has a reverse, including single-vessel cuts.
function closure(view){
 const boundary=new Set();
 function edge(i,j){
  assert.notEqual(i,j);
  if(!boundary.delete(j*base+i)){
   assert(!boundary.has(i*base+j));boundary.add(i*base+j);
  }
 }
 view.batches.forEach(({spans},i)=>{
  const t=parts[i].tri,m=remap[i];
  for(const [a,n] of spans)for(let k=a;k<a+n;k+=3){
   const x=m[t[k]],y=m[t[k+1]],z=m[t[k+2]];
   edge(x,y);edge(y,z);edge(z,x);
  }
 });
 assert.equal(boundary.size,0);
}
closure(full);
for(const [i,id] of spec.ids.entries()){
 const one=V.plan(parts,new Set([id]),true);
 assert(one.count>=full.triangles[i]);assert.equal(one.count,one.triangles[i]);
 closure(one);
}
closure(V.plan(parts,new Set(spec.ids.slice(0,8)),false));
let serial=0,writes=0,broken=true,triangles=0,anchors=[],buffers=new Set(),bindings={};
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,UNSIGNED_BYTE:4,UNSIGNED_SHORT:5,TRIANGLES:6,
 getParameter:()=>1,getAttribLocation:(p,n)=>n==='vesselWeights'?3:2,getUniformLocation:(p,n)=>n,
 createBuffer(){buffers.add(++serial);return serial;},deleteBuffer(i){buffers.delete(i);},
 bindBuffer(t,b){assert(buffers.has(b));bindings[t]=b;},bufferData(t,data,mode){assert.equal(mode,3);writes++;},
 uniformMatrix4fv(n,tr,m){assert.equal(m.length,64);assert(m.every(Number.isFinite));},
 uniform1i(){},vertexAttrib3f(){},vertexAttrib4f(){},vertexAttribPointer(){},enableVertexAttribArray(){},disableVertexAttribArray(){},
 drawElements(t,count){triangles+=count/3;}};
global.AnatomyRenderer={drawOrganSurface(gl,key,draw){assert.equal(key,'vessel');draw();}};
const opts={gl,center,render(){},bindOffset(){},anchor(id,p){const a={id,now:p.slice()};anchors.push(a);return a;},
 vesselFetch:async f=>({ok:true,arrayBuffer:async()=>Uint8Array.from(broken&&f.endsWith('03.bin')?corrupt:fs.readFileSync(f)).buffer})};
const hd=V.create(opts,edges,{begin(){},end(){},positions:x=>x.slice()});
const finish=()=>new Promise(r=>setImmediate(r));
(async()=>{
 assert.equal(hd.stats().requests,0);
 hd.show(true);await finish();
 assert.match(hd.stats().error,/checksum/);assert(!hd.ready());assert.equal(writes,0);
 broken=false;hd.show(false);hd.show(true);await finish();
 assert(hd.ready());assert.equal(hd.stats().error,'');
 assert.equal(hd.draw(all,false),6);assert.equal(triangles,full.count);assert.equal(writes,12);
 const pick=new Set([spec.ids.at(-1)]);
 const sample=()=>hd.audit(pick,false)[0].geometry.vertices.map(v=>v[0]);
 const before=sample();
 for(const a of anchors)a.now[0]+=5;
 const after=sample();
 assert(after.some((v,i)=>Math.abs(v-before[i])>1));
 assert.equal(hd.draw(all,true),6);assert(hd.draw(pick,false)>0);assert.equal(writes,12);
 hd.show(false);assert.equal(hd.stats().residentBytes,0);assert.equal(buffers.size,0);
 hd.show(true);hd.show(false);await finish();assert(!hd.ready());
 console.log('PASS V166: 92 sealed filters, shared boundaries, V161 overlay, motion, static uploads, corruption, retry and release');
})().catch(e=>{console.error(e);process.exitCode=1;});
