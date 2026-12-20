'use strict';
// Reference tests for the four poses, continuity, rigid world motion and the
// static-buffer contract. The two real shader paths are covered in browser CI.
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
 getParameter(){return 1;},getAttribLocation(){return 2;},getUniformLocation(p,n){return n;},
 uniformMatrix4fv(n,tr,m){assert.equal(n,'organBendFrame[0]');assert(!tr);assert.equal(m.length,96);assert(m.every(Number.isFinite));pose=m.slice();},
 uniform1i(n,x){if(n==='organBendOn')enabled=x;},uniform3fv(){},enableVertexAttribArray(){},disableVertexAttribArray(){},vertexAttrib3f(){},vertexAttribPointer(){},
 drawElements(mode,count,type,start){assert(start+count*2<=buffers.get(bound[2]));draws++;}};
const ctx=vm.createContext({console,atob,URLSearchParams,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,Uint8Array,Math,Promise,Set,Map,
 AnatomyOrganBendV165:elastic,AnatomyRenderer:{drawOrganSurface(gl,id,fn){fn();}}});
for(const f of ['abdominal-v45.js','abdominal-v50.js','thoracic-v60.js','thorax-v161.js','viscera-v163.js','thoracic-v70.js','intestine-v2.js','digestive-v70.js','vascular-v90.js','nervous-v100.js','lymphatic-v110.js'])vm.runInContext(read(f),ctx,{filename:f});
const engine=vm.runInContext('AnatomyOrgansV70',ctx);
const file=async path=>({ok:true,arrayBuffer:async()=>Uint8Array.from(fs.readFileSync(path)).buffer});
const opts={gl,bones,center,lumbar,thoracic,anchor:(id,p)=>{const a={id,rest:p,now:p.slice()};controls.push(a);return a;},
 restore(){},render(){},bindOffset(){},tint:{},breathingEnabled:false,intestineFetch:file,thoraxFetch:file,visceraFetch:file};
assert.equal(elastic.create(opts),null); // Program without the extension uses prior bindings.
elastic.register(gl,1);
const e=engine.create(opts);
function move(x,y,shift=[0,0,0]){
 for(const a of controls){
  const [u,v,z]=a.rest,h=z-970;
  const w=a.id===195?0:Math.min(1,Math.max(0,(center(a.id)[2]-855)/370));
  const ax=x*w,ay=y*w,dy=v+65;
  const b=dy*Math.cos(ax)-h*Math.sin(ax),c=dy*Math.sin(ax)+h*Math.cos(ax);
  a.now=[u*Math.cos(ay)+c*Math.sin(ay),b-65,c*Math.cos(ay)-u*Math.sin(ay)+970].map((n,k)=>n+shift[k]);
 }
}
function draw(){
 draws=0;e.draw();const d=e.diagnostics();
 assert.equal(d.error+d.thorax.error+d.digestive.error,'');
 assert.equal(enabled,0,'leaked organ uniforms');
 return d;
}
function mapped(p){return elastic.transform(p,[],pose);}
function near(a,b,tol=1.e-4){assert.equal(a.length,b.length);assert(Math.hypot(...a.map((v,i)=>v-b[i]))<tol,JSON.stringify([a,b]));}
(async()=>{
 draw();assert.equal(transfers,0);
 e.setVisible(true);e.setThoraxVisible(true);e.setDigestiveVisible(true);
 for(let i=0;i<60;i++){
  const d=e.diagnostics();
  if(d.v163.loaded&&d.thorax.v161.loaded&&d.digestive.v2.loaded)break;
  await new Promise(r=>setImmediate(r));
 }
 const rest=draw();
 assert.equal(draws,26);assert(rest.v165.neutral);assert.equal(rest.v165.uploads,0);
 const total=transfers;
 for(const [x,y,key] of [[.28,0,'forward'],[-.48,0,'backward'],[0,.33,'left'],[0,-.33,'right'],[-.3,.24,'left']]){
  move(x,y);const d=draw();assert.equal(draws,26);
  assert(d.v165.weights[key]>.25);assert(!d.v165.neutral);
  if(x&&y)assert(d.v165.weights.backward>0);
  assert.equal(d.v165.bytesPerPose,384);assert.equal(transfers,total);
  assert.equal(d.v163.uploads,rest.v163.uploads);assert.equal(d.thorax.v161.uploads,rest.thorax.v161.uploads);
  assert.equal(d.digestive.uploads,rest.digestive.uploads);
  const once=pose;const idle=draw();assert.equal(pose,once);assert.equal(idle.v165.uploads,d.v165.uploads);
  assert.equal(idle.v165.revision,d.v165.revision);
  near(mapped([0,-90,820]),[0,-90,820]);
  for(let z=840;z<=1458;z+=103){
   const f=t=>mapped([18,-140,t]),a=f(z-.01),b=f(z),c=f(z+.01);
   assert(Math.hypot(...b.map((v,i)=>(2*v-a[i]-c[i])/.01))<.001,'kink at '+z);
  }
  near(e.heartPoint([4,-75,1240]),mapped([4,-75,1240]));
 }
 // A non-bending translation must not introduce a stretch.
 move(0,0,[10,-12,7]);draw();near(mapped([10,-110,990]),[20,-122,997]);
 move(-.3,.15);draw();assert.equal(transfers,total);const q=mapped([23,-128,1089]);
 e.setSelection(['stomach','duodenum']);draw();assert.equal(draws,2);
 const audit=e.auditBounds();assert(audit.some(p=>p.id==='small-intestine'));
 assert(audit.some(p=>p.id==='stomach'));
 e.setSelection([]);move(0,0);assert(draw().v165.neutral);
 move(-.3,.15);draw();near(mapped([23,-128,1089]),q);
 assert.equal(transfers,total+8); // Re-enabled three thorax meshes and diaphragm, two buffers each.
 e.setVisible(false);e.setDigestiveVisible(false);e.setThoraxVisible(false);
 const hidden=draw();assert.equal(draws,0);assert.equal(buffers.size,0);
 move(0,.15);assert.equal(draw().v165.uploads,hidden.v165.uploads);
 console.log('PASS V165: 4 directions + combined, translation, continuity, shared fit, static uploads and release');
})().catch(err=>{console.error(err);process.exitCode=1;});
