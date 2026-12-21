'use strict';
// Native layer integration, sealed exterior geometry, lazy loading and static buffers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8');
const {bones}=new Function(read('skeleton-data.js')+';return {bones}')();
const center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2);
const lumbar=[4,6,9,12,15],thoracic=[5,7,10,13,16,18,20,21,22,1,2,3];
const elastic=require('../organ-bend-v165.js');
let serial=0,transfers=0,draws=0,enabled=0,pose=null;
const controls=[],buffers=new Map(),bound={};
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,TRIANGLES:5,UNSIGNED_SHORT:6,UNSIGNED_BYTE:7,
 createBuffer(){buffers.set(++serial,0);return serial;},deleteBuffer(id){assert(buffers.delete(id));},
 bindBuffer(target,id){bound[target]=id;},bufferData(target,data){transfers++;buffers.set(bound[target],data.byteLength);},
 bufferSubData(){assert.fail('Bend pose cannot rewrite a vertex buffer');},
 getParameter(){return 1;},getAttribLocation(p,n){return n==="vesselWeights"?3:2;},getUniformLocation(p,n){return n;},
 uniformMatrix4fv(n,tr,m){if(n==='vesselFrame[0]'){assert(m.every(Number.isFinite));return;}assert(!tr);assert.equal(m.length,96);assert(m.every(Number.isFinite));pose=m.slice();},
 uniform1i(n,x){if(n==='organBendOn')enabled=x;},uniform3fv(){},enableVertexAttribArray(){},disableVertexAttribArray(){},vertexAttrib3f(){},vertexAttrib4f(){},vertexAttribPointer(){},
 drawElements(mode,count,type,start){assert(start+count*2<=buffers.get(bound[2]));draws++;}};
const ctx=vm.createContext({console,atob,URLSearchParams,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,Uint8Array,Math,Promise,Set,Map,
 AnatomyOrganBendV165:elastic,AnatomyRenderer:{drawOrganSurface(gl,id,fn){fn();}}});
for(const f of ['abdominal-v45.js','abdominal-v50.js','thoracic-v60.js','thorax-v161.js','viscera-v163.js','thoracic-v70.js','intestine-v2.js','digestive-v70.js','vessels-v166.js','regional-v169.js','vascular-v90.js','nerves-v167.js','brain-v168.js','nervous-v100.js','lymphatic-v110.js'])vm.runInContext(read(f),ctx,{filename:f});
const engine=vm.runInContext('AnatomyLymphaticV110',ctx);
const file=async path=>({ok:true,arrayBuffer:async()=>Uint8Array.from(fs.readFileSync(path)).buffer});
const opts={gl,bones,center,lumbar,thoracic,anchor:(id,p)=>{const a={id,rest:p,now:p.slice()};controls.push(a);return a;},
 restore(){},render(){},bindOffset(){},tint:{},breathingEnabled:false,intestineFetch:file,thoraxFetch:file,visceraFetch:file};
assert.equal(elastic.create(opts),null); // Program without the extension uses prior bindings.
elastic.register(gl,1);
const q=read('engine.js').split('growthVisual();const joints=')[1];opts.joints=JSON.parse(q.slice(0,q.indexOf('];')+1));

const V=require('../vessels-v166.js'),R=require('../regional-v169.js');
assert.equal(R.extra.length,4);
const old=engine.layout(bones,center,lumbar,thoracic,opts.joints);
for(const id of [...old.edges.map(p=>p.id),...Object.keys(old.nodes).filter(k=>old.nodes[k].r>0)])assert(R.lymph.spec.ids.includes(id));
for(const [layer,prefix,number,total] of [[V,'vessels-v166-',92,267402],[R.face,'face-v169-',12,70672],[R.lymph,'lymph-v169-',82,214536]]){
 const spec=layer.spec;
 assert.equal(new Set(spec.ids).size,number);
 const data=spec.crc.map((_,i)=>fs.readFileSync(prefix+String(i).padStart(2,'0')+'.bin'));
 data.forEach(layer.verify);
 const bad=Buffer.from(data[0]);bad[0]^=1;assert.throws(()=>layer.verify(bad,0),/checksum/);
 const parts=layer.decode(Uint8Array.from(Buffer.concat(data)).buffer);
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
   const key=layer!==V?vertex.size:p.rest[k]+','+p.rest[k+1]+','+p.rest[k+2];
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
 const omit=layer===V?R.replaced:null;
 const view=layer.plan(parts,new Set(),false,omit);
 assert.equal(view.count,total);closure(view);
 if(layer===V){
  assert.equal(layer.plan(parts,new Set(),true,omit).count,230276);
  for(const [i,id] of spec.ids.entries())assert.equal(view.triangles[i]===0,omit.has(id));
 }else{
  assert(view.triangles.every(n=>n>0));
  for(const [i,id] of spec.ids.entries()){
   const single=layer.plan(parts,new Set([id]),false);
   assert.equal(single.count,view.triangles[i]);closure(single);
  }
 }
}
let corrupt=true;
const maybe=async f=>{
 const data=fs.readFileSync(f);
 if(corrupt&&f.endsWith('02.bin'))data[3]^=1;
 return {ok:true,arrayBuffer:async()=>Uint8Array.from(data).buffer};
};
Object.assign(opts,{faceFetch:maybe,lymphFetch:maybe,vesselFetch:file});
const layer=engine.create(opts);
async function ready(){
 for(let i=0;i<60;i++){
  const {vascular:v,lymph:l}=layer.diagnostics();
  if(!v.v166.loading&&!v.v169.loading&&!l.v169.loading){layer.draw();return layer.diagnostics();}
  await new Promise(setImmediate);
 }
 assert.fail('loader did not settle');
}
(async()=>{
 const cold=layer.diagnostics();assert.equal(cold.lymph.v169.requests+cold.vascular.v169.requests,0);
 layer.setVascularVisible(true);layer.setLymphSelection(['cisterna'],true);
 const broken=await ready();
 assert.match(broken.lymph.v169.error,/checksum/);assert.match(broken.vascular.v169.error,/checksum/);
 assert.equal(broken.vascular.v166.triangles,286400);
 assert.equal(broken.lymph.drawCalls,1);
 layer.setVascularVisible(false);layer.setLymphVisible(false);corrupt=false;
 layer.setLymphSelection([],false);layer.setLymphVisible(true);layer.setVascularVisible(true);
 const {lymph:l,vascular:v}=await ready();
 assert.equal(l.error+v.error+v.v169.error+l.v169.error,'');
 assert.equal(v.v166.triangles,267402);assert.equal(v.v169.triangles,70672);
 assert.equal(l.v169.triangles,214536);assert.equal(l.v169.uploads,6);assert.equal(v.v169.uploads,2);
 for(const [obj,count] of [[l,82],[v,96]]){
  assert.equal(new Set(obj.parts.map(p=>p.id)).size,count);assert.equal(obj.parts.length,count);
  assert(obj.parts.every(p=>p.triangles>0));
 }
 const writes=transfers;
 layer.setLymphSelection(['left-submandibular']);layer.setVascularSelection(['right-facial-vein']);
 const picked=await ready();
 assert.equal(picked.lymph.drawCalls,1);assert.equal(picked.vascular.drawCalls,1);
 assert.equal(picked.vascular.v166.triangles,0);
 const points=()=>layer.auditBounds().filter(p=>p.system==='lymph'||p.system==='vascular');
 const before=points();assert.equal(before.length,2);
 assert(before.find(p=>p.system==='lymph').hi[2]<1425);
 for(const a of controls)if(a.id===102)a.now[2]-=6;
 const after=points();assert(Math.abs(before.find(p=>p.system==='lymph').lo[2]-after.find(p=>p.system==='lymph').lo[2]-6)<.01);
 layer.setVascularSelection(['right-facial-artery','left-brachiocephalic-vein']);
 layer.setLymphSelection(['thoracic-duct','right-lymphatic-duct']);
 const mixed=await ready();assert.equal(mixed.vascular.parts.filter(p=>p.triangles>0).length,2);
 assert.equal(mixed.lymph.parts.filter(p=>p.triangles>0).length,2);assert.equal(transfers,writes);
 layer.setVascularVisible(false);layer.setLymphVisible(false);
 const hidden=await ready();assert.equal(hidden.vascular.v169.residentBytes+hidden.lymph.v169.residentBytes+hidden.vascular.v166.residentBytes,0);
 console.log('PASS V169: 94 sealed filters, V166 replacement, jaw motion, mixed selections, fallback, retry and release');
})().catch(err=>{console.error(err);process.exitCode=1;});
