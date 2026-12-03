const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sources={colliders:fs.readFileSync(path.join(__dirname,'../colliders.js'),'utf8'),ligaments:fs.readFileSync(path.join(__dirname,'../ligament-engine.js'),'utf8'),worker:fs.readFileSync(path.join(__dirname,'../ligament-contact-worker.js'),'utf8')};
function verify(sources,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",sources.colliders+"\n"+sources.ligaments+"\n"+sources.worker+"\nreturn {AnatomyLigaments,createLigamentContactPush};")(self,()=>{});
 const L=api.AnatomyLigaments,anchor=p=>({rest:p.slice(),now:p.slice()}),band={id:"TEST",A:anchor([0,0,0]),B:anchor([0,0,24]),axis:anchor([1,0,0]),restLength:24,bow:0,width:2,depth:1,bones:[0,1]};
 const N=12,S=10,mesh=L.mesh(band,N,S);
 const n=[9,9,29],o=[-4,-4,-2],d=new Int16Array(n[0]*n[1]*n[2]);let k=0;
 for(let x=0;x<n[0];x++)for(let y=0;y<n[1];y++)for(let z=0;z<n[2];z++)d[k++]=Math.round(8*(Math.hypot(x-4-1.6,y-4,z-14)-3));
 const field={token:"1:0",id:1,n,o,d,step:1,quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],worldBounds:[[-4,4],[-4,4],[-2,26]]};
 const report={},expected=new Float32Array(L.autoContactPacked(mesh,N,S,L.contactQueryScope(api.createLigamentContactPush([field])),report));
 assert(report.before.penetratingSamples>0,"fixture must penetrate");
 for(const [id,grid] of [[1,field],[2,{...field,d:undefined}]]){
  self.onmessage({data:{kind:"contact",id,mesh:new Float64Array(mesh),arrayInput:true,N,S,fields:[grid],report:{},history:{}}});
  const q=result.at(-1);assert(!q.error,q.error);assert.equal(q.mesh.length,expected.length);
  assert(q.mesh.every((v,i)=>Object.is(v,expected[i])),"GPU precision parity");assert.equal(q.report.after.penetratingSamples,report.after.penetratingSamples);
 }
 self.onmessage({data:{kind:"contact",id:3,mesh:new Float64Array(mesh),arrayInput:true,N,S,fields:[{...field,token:"missing",d:undefined}],report:{},history:{}}});
 assert(!!result[2].error,"missing grid");
 const cache=L.createPackedCache();let ready=false;
 const entries=[{key:"one",size:18,signature:"a",build:()=>ready?new Float32Array(18):null}];
 let q=cache.update(entries,{clock:()=>0});assert.equal(q.pending,1);assert.equal(q.readyTriangles,0);ready=true;q=cache.update(entries,{clock:()=>0});assert.equal(q.pending,0);assert.equal(q.readyTriangles,1);
}
verify(sources,assert);
console.log('PASS worker SDF parity, resident grid reuse, missing-grid rejection and async packed-cache handoff');
