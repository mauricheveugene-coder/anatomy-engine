'use strict';
// Static exterior meshes plus the application's actual layer dispatch and shader bindings.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const api=require('../viscera-v163.js');
const read=f=>fs.readFileSync(f,'utf8');
const data=Buffer.concat(Array.from({length:Math.ceil(api.size/api.block)},(_,i)=>{
 const b=fs.readFileSync('viscera-v163-'+String(i).padStart(2,'0')+'.bin');
 api.verify(b,i);return b;
}));
const corrupt=Uint8Array.from(data.subarray(0,api.block));corrupt[10]^=1;
assert.throws(()=>api.verify(corrupt,0),/checksum/);
assert.throws(()=>api.decode(new ArrayBuffer(16)),/length/);
const meshes=api.decode(Uint8Array.from(data).buffer);
assert.equal(meshes.length,16);
assert.equal(meshes.reduce((s,p)=>s+p.tri.length/3,0),541566);
for(const p of meshes){
 assert(p.n<65536&&p.rest.every(Number.isFinite));
 assert(p.bytes.subarray(p.n*24).some((c,i,a)=>i>3&&c!==a[i%3]));
 const edges=new Map();
 for(let i=0;i<p.tri.length;i+=3)for(let k=0;k<3;k++){
  const a=p.tri[i+k],b=p.tri[i+(k+1)%3];
  assert(a<p.n&&a!==b);
  const key=Math.min(a,b)*65536+Math.max(a,b);
  if(!edges.has(key))edges.set(key,a<b?1:-1);
  else{assert.equal(edges.get(key),a<b?-1:1);edges.set(key,0);}
 }
 for(const v of edges.values())assert.equal(v,0);
 assert.equal(p.n-edges.size+p.count/3,p.id==='diaphragm'?-2:2);
}
const ctx=vm.createContext({console,atob,URLSearchParams,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,Uint8Array,Math,Promise,Set,Map});
for(const f of ['abdominal-v45.js','abdominal-v50.js','thoracic-v60.js','thorax-v161.js','viscera-v163.js','thoracic-v70.js','intestine-v2.js','digestive-v70.js','vascular-v90.js','nervous-v100.js','lymphatic-v110.js'])
 vm.runInContext(read(f),ctx,{filename:f});
const engine=vm.runInContext('AnatomyOrgansV70',ctx);
const bones=new Function(read('skeleton-data.js')+';return bones')();
const center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2);
const file=async path=>({ok:true,arrayBuffer:async()=>Uint8Array.from(fs.readFileSync(path)).buffer});
async function run(gpu){
 let serial=0,layer=null,requests=0,fail=true;
 const anchors=[],draws=[],bound={},buffers=new Map(),uniforms={};
 const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,TRIANGLES:5,UNSIGNED_SHORT:6,UNSIGNED_BYTE:7,
 createBuffer(){buffers.set(++serial,null);return serial;},deleteBuffer(b){assert(buffers.delete(b));},
 bindBuffer(k,b){bound[k]=b;},bufferData(k,x){buffers.set(bound[k],x.byteLength);},
 bufferSubData(k,off,x){assert(off+x.byteLength<=buffers.get(bound[k]));assert(x.every(Number.isFinite));},
 getParameter(){return 1;},getAttribLocation(){return 2;},getUniformLocation(p,n){return gpu||n==='organVertexColor'?n:null;},
 uniformMatrix4fv(n,tr,m){assert(m.every(Number.isFinite));},uniform1i(n,x){uniforms[n]=x;},uniform3fv(){},
 enableVertexAttribArray(){},disableVertexAttribArray(){},vertexAttrib3f(){},vertexAttribPointer(){},
 drawElements(mode,count,type,start){assert(start+count*2<=buffers.get(bound[2]));draws.push([layer,count/3,start,uniforms.organVertexColor||0]);}};
 ctx.AnatomyRenderer={drawOrganSurface(gl,id,fn){layer=id;fn();}};
 const e=engine.create({gl,bones,center,lumbar:[4,6,9,12,15],thoracic:[5,7,10,13,16,18,20,21,22,1,2,3],
 anchor:(id,p)=>{const a={id,rest:p,now:p.slice()};anchors.push(a);return a;},restore(){},tint:{},render(){},bindOffset(){},
 breathingEnabled:false,intestineFetch:file,thoraxFetch:file,visceraFetch:async url=>{requests++;return fail?{ok:false,status:404}:file(url);}});
 const settle=async()=>{for(let i=0;i<60;i++){
  const d=e.diagnostics();
  if(!d.v163.loading&&!d.thorax.v161.loading&&!d.digestive.v2.loading)return;
  await new Promise(r=>setImmediate(r));
 }throw Error('load timed out');};
 const draw=()=>{draws.length=0;e.draw();const d=e.diagnostics();assert.equal(d.error+d.thorax.error+d.digestive.error,'');return d;};
 draw();assert.equal(requests,0);assert.equal(draws.length,0);
 e.setSelection(['heart'],true);await settle();draw();assert.equal(requests,0);
 e.setSelection(['liver'],true);await settle();assert.match(draw().v163.error,/404/);
 assert.equal(draws.length,5);assert(draws.every(q=>!q[3]));
 e.setVisible(false);fail=false;
 e.setVisible(true);await settle();const d=draw();
 assert.equal(d.v163.loaded,true,d.v163.error);assert.equal(d.v163.gpu,gpu);
 assert.equal(draws.length,5);assert(draws.every(q=>q[3]));assert.equal(draws[0][1],103000);
 const req=requests;
 e.setSelection(['stomach'],true);draw();assert.deepEqual(draws,[['stomach',70763,0,1]]);
 e.setSelection(['esophagus'],true);await settle();draw();assert.deepEqual(draws,[['esophagus',46237,424578,1]]);
 e.setSelection(['diaphragm'],true);draw();assert.deepEqual(draws,[['diaphragm',117998,0,1]]);
 e.setSelection([]);await settle();const full=draw();
 assert(full.digestive.activeV2&&full.thorax.v161.loaded);
 assert.equal(draws.reduce((s,q)=>s+q[1],0),541566+642730+130164);
 assert.equal(draw().v163.uploads,full.v163.uploads);
 assert.equal(uniforms.organVertexColor,0);if(gpu)assert.equal(uniforms.rigidEnabled,0);
 e.setSelection(['stomach','esophagus','right-ureter','bladder','liver']);
 const before=e.auditBounds();assert(before.some(q=>q.id==='stomach'&&q.hi[2]<1170));
 assert(before.some(q=>q.id==='esophagus'&&q.hi[2]>1430));
 for(const a of anchors)if(a.id===195)a.now[0]+=9;
 draw();const after=e.auditBounds();
 for(const id of ['bladder','right-ureter','stomach','esophagus','liver']){
  const a=before.find(q=>q.id===id).geometry.vertices,b=after.find(q=>q.id===id).geometry.vertices;
  let changed=0,rest=0;
  a.forEach((v,i)=>{const diff=b[i][0]-v[0];if(Math.abs(diff-9)<.001)changed++;if(Math.abs(diff)<.001)rest++;});
  if(id==='bladder')assert.equal(changed,a.length);
  else if(id==='stomach'||id==='right-ureter')assert(changed&&rest);
  else assert.equal(rest,a.length);
 }
 e.setVisible(false);e.setThoraxVisible(false);e.setDigestiveVisible(false);
 assert.equal(draw().v163.residentBytes,0);assert.equal(draws.length,0);
 e.setVisible(true);draw();assert.equal(requests,req);
}
(async()=>{await run(true);await run(false);console.log('PASS V163: 16 exterior meshes, 541566 triangles, lazy fetch, fallback/retry, filters, pose, fit and buffer reuse');})().catch(err=>{console.error(err);process.exitCode=1;});
