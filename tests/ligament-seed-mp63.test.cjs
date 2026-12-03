const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js'),start=src.indexOf('// MP63: metadata mirror'),end=src.indexOf('function mp54ContactSlots(',start);
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.col+"\n"+src.l+"\n"+src.study+"\n"+src.w+"\n"+src.dir+"\nreturn {AnatomyLigaments,AnatomyLigamentStudyV1,mp63SeedStore,mp63SeedDirectory};")(self,()=>{});
 const L=api.AnatomyLigaments,S=api.AnatomyLigamentStudyV1,a=p=>({now:p.slice(),rest:p.slice()}),band={id:'ACL',side:'left',A:a([0,0,0]),B:a([0,0,24]),axis:a([1,0,0]),restLength:24,bow:0,width:2,depth:1};
 const n=[9,9,29],o=[-4,-4,-2],d=new Int16Array(n[0]*n[1]*n[2]);let k=0;
 for(let x=0;x<n[0];x++)for(let y=0;y<n[1];y++)for(let z=0;z<n[2];z++)d[k++]=Math.round(8*(Math.hypot(x-4-1.6,y-4,z-14)-3));
 const field={token:"1:0",id:1,n,o,d,step:1,quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],worldBounds:[[-4,4],[-4,4],[-2,26]]};
 let id=0;
 for(const mode of ['band','study']){
  const N=mode==='study'?40:12,T=mode==='study'?40:10,input=mode==='study'?S.packed(band,N,T):L.mesh(band,N,T),seedId=++id;
  self.onmessage({data:{kind:'geometry',id:seedId,band,N,S:T,mode,retainMesh:true,seedLimit:4*1024*1024}});
  const q=result.at(-1);assert(!q.error,q.error);assert.equal(q.seedId,seedId);assert(q.seedIds.includes(seedId));
  const contact=(args)=>{self.onmessage({data:{kind:'contact',id:++id,N,S:T,arrayInput:mode!=='study',fields:[field],report:{},history:{},...args}});const r=result.at(-1);assert(!r.error,r.error);return r;};
  const reference=contact({mesh:mode==='study'?input.slice():new Float64Array(input)});
  const first=contact({seedId});const second=contact({seedId,fields:[{...field,d:undefined}]});assert(first.mesh.every((x,i)=>Object.is(x,reference.mesh[i])));assert(second.mesh.every((x,i)=>Object.is(x,reference.mesh[i])));assert.equal(second.report.after.penetratingSamples,reference.report.after.penetratingSamples);
  const clear=contact({seedId,fields:[],retain:[]});assert(clear.mesh.every((x,i)=>Object.is(x,Math.fround(input[i]))));
 }
 const store=api.mp63SeedStore(2),mesh=new Float64Array(4);assert(store.put(1,mesh,1,3,64));assert(store.put(2,mesh,1,3,64));assert(store.put(3,mesh,1,3,64));assert(!store.get(1,1,3));assert(store.get(3,1,3));assert(!store.get(3,2,3));assert.equal(store.stats().bytes,64);
 const dir=api.mp63SeedDirectory();dir.sync([1],{id:1,b:band,geometryKey:'a',geometryMode:'band',size:4});assert(dir.find(band,'a'));assert(!dir.find(band,'b'));dir.sync([],null);assert(!dir.find(band,'a'));assert.equal(dir.stats().bytes,0);
 const cache=L.createPackedCache(),entry={key:'a',size:18,signature:'1',build:()=>new Float32Array(18)};cache.update([entry],{clock:()=>0});assert(cache.isCurrent('a',18,'1'));assert(!cache.isCurrent('a',18,'2'));assert(!cache.isCurrent('a',36,'1'));
}
verify({col:read('colliders.js'),l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),w:read('ligament-contact-worker.js'),dir:src.slice(start,end)},assert);
console.log('PASS repeated cached seed contact with SDF, exact output, eviction and packed-current detection');
