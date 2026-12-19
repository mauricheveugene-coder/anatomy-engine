'use strict';
// Exercise the same registered assets as the browser, including both rendering paths.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const api=require('../thorax-v161.js');
const read=f=>fs.readFileSync(f,'utf8');
const {bones}=new Function(read('skeleton-data.js')+';return {bones}')();
const center=i=>bones[i][2].map((x,j)=>(x+bones[i][3][j])/2);
const thoracic=[5,7,10,13,16,18,20,21,22,1,2,3],lumbar=[4,6,9,12,15];
const chunks=Array.from({length:Math.ceil(api.size/api.block)},(_,i)=>{
 const b=fs.readFileSync('thorax-v161-'+String(i).padStart(2,'0')+'.bin');api.verify(b,i);return b;
});
const bad=Uint8Array.from(chunks[0]);bad[3]^=1;assert.throws(()=>api.verify(bad,0),/checksum/);
assert.throws(()=>api.decode(new ArrayBuffer(16)),/length/);
const meshes=api.decode(Uint8Array.from(Buffer.concat(chunks)).buffer);
const I=Float32Array.from({length:16},(_,i)=>+(i%5===0));
// Intersect the actual anterior cartilages with the sagittal plane through the
// LV apex. The fifth and sixth bony ribs end lateral to this plane.
function checkLeftFifthInterspace(x,y,z){
 const cartilage=require('../cartilage-engine.js');
 const data=new Function(read('cartilage-data.js')+';return cartilageData')();
 const {raw,ix}=new Function(read('skeleton-data.js')+';return {raw,ix}')();
 const renderer=new Function(read('renderer.js')+';return AnatomyRenderer')();
 const {v}=renderer.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const ends=['Left fifth rib','Left sixth rib'].map(name=>bones.findIndex(b=>b[0]===name));
 const pieces=cartilage.create(data.filter(m=>ends.includes(m.bone)),(id,p)=>({now:p}),bones,v);
 const [upper,lower]=ends.map(b=>{
  const m=pieces.find(q=>q.bone===b),zs=[];
  for(let i=0;i<m.tri.length;i+=3)for(let k=0;k<3;k++){
   const a=m.tri[i+k]*3,c=m.tri[i+(k+1)%3]*3;
   const t=(x-m.rest[a])/(m.rest[c]-m.rest[a]);
   if(t>=0&&t<=1&&m.rest[a+1]+t*(m.rest[c+1]-m.rest[a+1])<y)
    zs.push(m.rest[a+2]+t*(m.rest[c+2]-m.rest[a+2]));
  }
  assert(zs.length>0);
  return [Math.min(...zs),Math.max(...zs)];
 });
 assert(z>lower[1]+1&&z<upper[0]-1,'LV apex outside left fifth interspace');
 console.log('LV apex and interspace (mm)',z,lower[1],upper[0]);
}
let total=0;
for(const p of meshes){
 const edges=new Map(),{vertices,tri}=api.geometry(p,I);
 let volume=0,apex=null;
 for(let j=0;j<p.n;j++){
  const q=vertices[j];
  assert(q.every(Number.isFinite)&&q[2]>1080&&q[2]<1380);
  assert(Math.abs(Math.hypot(...p.rest.subarray(6*j+3,6*j+6))-1)<.00001);
  if(p.id==='heart')continue;
  const side=p.id==='left-lung'?1:-1;
  assert(q[0]*side>0&&q[0]*side<140);
  if(!apex||apex[2]<q[2])apex=q;
 }
 if(apex){
  const clavicle=bones.findIndex(b=>b[0].toLowerCase()===p.id.split('-')[0]+' clavicle');
  assert(clavicle>=0&&apex[2]>center(clavicle)[2]&&apex[2]<center(clavicle)[2]+38);
  assert(Math.abs(apex[0])>20&&Math.abs(apex[0])<50);
 }else{
  // End of LV long axis, left fifth interspace of this skeleton.
  const [x,y,z]=vertices[74261];assert(x>60&&x<74&&y<-140&&z>1155&&z<1188);
  checkLeftFifthInterspace(x,y,z);
 }
 for(let i=0;i<tri.length;i+=3){
  const [a,b,c]=[vertices[tri[i]],vertices[tri[i+1]],vertices[tri[i+2]]];
  assert(a&&b&&c);
  volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
  for(let j=0;j<3;j++){
   const x=tri[i+j],y=tri[i+(j+1)%3];assert.notEqual(x,y);
   const k=Math.min(x,y)*p.n+Math.max(x,y);
   const prev=edges.get(k);
   if(prev===undefined)edges.set(k,x<y?1:-1);
   else{assert.equal(prev,x<y?-1:1);edges.set(k,0);}
  }
 }
 assert(Math.abs(volume-p.volume)<.1);
 for(const n of edges.values())assert.equal(n,0);
 assert.equal(p.n-edges.size+tri.length/3,2*({'right-lung':3,'left-lung':2,heart:55}[p.id]));
 total+=tri.length/3;
}
assert.equal(total,642730);
const context=vm.createContext({console,atob,URLSearchParams,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,Uint8Array,Math,Promise,Set,Map});
for(const f of ['abdominal-v45.js','abdominal-v50.js','thoracic-v60.js','thorax-v161.js','thoracic-v70.js','digestive-v70.js','vascular-v90.js'])
 vm.runInContext(read(f),context,{filename:f});
const engine=vm.runInContext('AnatomyVascularV90',context);
context.AnatomyRenderer={drawOrganSurface(gl,id,draw){draw();}};
async function exercise(gpu){
 let seq=0,requests=0,pose=null,sub=null,fail=true,base=0;
 const anchors=[],draws=[],buffers=new Set(),uniforms={};
 const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,TRIANGLES:5,UNSIGNED_SHORT:6,UNSIGNED_BYTE:7,
  createBuffer(){buffers.add(++seq);return seq;},deleteBuffer(h){assert(buffers.delete(h));},
  bindBuffer(){},bufferData(){},bufferSubData(t,offset,v){sub=v.slice(0,6);},getParameter(){return {};},
  getAttribLocation(){return 2;},getUniformLocation(p,n){return gpu||n==='organVertexColor'?n:null;},
  uniformMatrix4fv(n,tr,m){pose=Array.from(m);},uniform1i(n,x){uniforms[n]=x;},uniform3fv(){},
  enableVertexAttribArray(){},disableVertexAttribArray(){},vertexAttrib3f(){},vertexAttribPointer(){},
  drawElements(t,count,type,start){assert.equal(type,6);draws.push([base,count,start]);}};
 const opts={gl,bones,center,lumbar,thoracic,breathingEnabled:false,
  anchor:(id,p)=>{const a={id,rest:p.slice(),now:p.slice()};anchors.push(a);return a;},
  bindOffset(n){base=n;},restore(){base=0;},render(){},
  thoraxFetch:async url=>{
   requests++;if(fail)return {ok:false,status:404};
   const b=chunks[Number(url.match(/-(\d+)\.bin$/)[1])];
   return {ok:true,arrayBuffer:async()=>Uint8Array.from(b).buffer};
  }};
 const e=engine.create(opts),settle=async()=>{for(let i=0;i<100&&e.diagnostics().thorax.v161.loading;i++)await new Promise(r=>setImmediate(r));};
 e.draw();assert.equal(requests,0);assert.equal(draws.length,0);
 e.setSelection(['heart'],true);await settle();e.draw();
 assert.match(e.diagnostics().thorax.v161.error,/404/);assert.equal(draws.length,1);
 e.setThoraxVisible(false);fail=false;draws.length=0;
 e.setThoraxVisible(true);await settle();e.draw();
 let info=e.diagnostics().thorax;
 assert.equal(info.error,'');assert.equal(info.v161.loaded,true,info.v161.error);
 assert.equal(e.setPulse(1),false);
 assert.equal(info.v161.gpu,gpu);assert.equal(draws.length,4);
 assert.equal(draws.reduce((n,r)=>n+r[1]/3,0),453310);
 assert.equal(uniforms.organVertexColor,0);if(gpu)assert.equal(uniforms.rigidEnabled,0);
 const old=info.v161.uploads;
 e.draw();assert.equal(e.diagnostics().thorax.v161.uploads,old);
 for(const a of anchors)if(a.id===thoracic[3])a.now=[-a.rest[1]+13,a.rest[0]-7,a.rest[2]+11];
 e.draw();
 const original=meshes[2].rest,expected=[-original[1]+13,original[0]-7,original[2]+11];
 const actual=gpu?api.transform(original.subarray(0,6),new Float32Array(6),pose):sub;
 expected.forEach((v,i)=>assert(Math.abs(actual[i]-v)<.001));
 assert.equal(e.diagnostics().thorax.v161.uploads,old+(gpu?0:1));
 for(const [id,count] of [['left-lung',246000],['right-lung',322260]]){
  draws.length=0;e.setSelection([id]);e.draw();assert.deepEqual(draws,[[0,count,0]]);
 }
 e.setSelection([]);draws.length=0;e.draw();
 assert.equal(e.diagnostics().thorax.error,'');
 assert.equal(draws.length,7);assert.equal(e.detailedHeartVisible(),true);
 e.setVascularVisible(true);e.draw();
 const artery=()=>e.diagnostics().vascular.parts.find(p=>p.id==='ascending-aorta');
 assert.equal(e.diagnostics().vascular.error,'');
 assert.equal(artery().triangles,0);
 e.setThoraxVisible(false);e.draw();assert(artery().triangles>0);
 assert.equal(e.diagnostics().thorax.v161.residentBytes,0);
 const n=requests;e.setThoraxVisible(true);e.draw();assert.equal(requests,n);
 assert.equal(e.diagnostics().thorax.v161.triangles,total);
}
(async()=>{
 await exercise(true);await exercise(false);
 console.log('PASS V161 thorax: 5 lobes, 55 heart components, 642730 triangles, pose, selection, vascular overlay, buffers, fallback and retry');
})().catch(e=>{console.error(e);process.exitCode=1;});
