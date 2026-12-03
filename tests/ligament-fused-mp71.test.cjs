const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.col+"\n"+src.l+"\n"+src.study+"\n"+src.w+"\nreturn {mp60Region,mp71Envelope,mp71Contains,mp71ExactFields};")(self,()=>{});
 const a=p=>({now:p.slice(),rest:p.slice()}),band={id:'ACL',side:'left',A:a([0,0,0]),B:a([0,0,24]),axis:a([1,0,0]),restLength:24,bow:0,width:2,depth:1};
 const n=[9,9,29],o=[-4,-4,-2],d=new Int16Array(n[0]*n[1]*n[2]);let k=0;
 for(let x=0;x<n[0];x++)for(let y=0;y<n[1];y++)for(let z=0;z<n[2];z++)d[k++]=Math.round(8*(Math.hypot(x-5.6,y-4,z-14)-3));
 const field={token:'f',id:1,n,o,d,step:1,quant:.125,contactOrigin:[0,0,0],contactAxes:[[1,0,0],[0,1,0],[0,0,1]],worldBounds:[[-4,4],[-4,4],[-2,26]]};
 let id=0,comparisons=0;
 const send=m=>{self.onmessage({data:{...m,id:++id}});const q=result.at(-1);assert(!q.error,q.error);return q;};
 for(const mode of ['band','study']){
  const N=mode==='study'?40:12,S=mode==='study'?40:10;
  for(const delta of [0,.5,2]){
   band.B.now=[delta,0,24];const geom={kind:'geometry',band,N,S,mode,retainMesh:true,seedLimit:4194304};
   const g=send(geom),reference=send({kind:'contact',N,S,geometryId:g.id,arrayInput:mode==='band',fields:[field],report:{nearFields:1},history:{}});
   const exact=api.mp60Region(band,g.bounds),envelope=api.mp71Envelope(band);
   assert(api.mp71Contains(envelope,exact),'fixture must fit predicted bounds');
   const x=exact.max[0]+exact.pad+.01,extra={...field,token:'extra',id:2,worldBounds:[[x,x+.01],[-1,1],[0,1]]};
   assert(api.mp71ExactFields([field,extra],exact).length===1);
   const fused=send({...geom,fusion:{envelope,fields:[field,extra],report:{},history:{}}});
   // MP78: the unseeded path consumes its private mesh; the seeded path must retain an unmodified seed.
   const unseeded=send({...geom,seedLimit:0,fusion:{envelope,fields:[field,extra],report:{},history:{}}});
   assert(unseeded.fused);assert.equal(unseeded.seedId,null);assert(unseeded.mesh.every((v,i)=>Object.is(v,reference.mesh[i])));
   assert.equal(unseeded.report.after.penetratingSamples,reference.report.after.penetratingSamples);
   assert(fused.seedId!==null);
   const fromSeed=send({kind:'contact',N,S,seedId:fused.seedId,arrayInput:mode==='band',fields:[field],report:{nearFields:1},history:{}});
   assert(fromSeed.mesh.every((v,i)=>Object.is(v,reference.mesh[i])));
   assert(fused.fused);assert.equal(fused.report.nearFields,1);assert.equal(fused.report.after.penetratingSamples,reference.report.after.penetratingSamples);assert(fused.mesh.every((v,i)=>Object.is(v,reference.mesh[i])));comparisons++;
   const fallback=send({...geom,fusion:{envelope:{min:[0,0,0],max:[0,0,0],pad:0},fields:[field],report:{},history:{}}});assert(!fallback.fused&&!fallback.mesh);
   const recovered=send({kind:'contact',N,S,geometryId:fallback.id,arrayInput:mode==='band',fields:[{...field,d:undefined}],report:{nearFields:1},history:{}});assert(recovered.mesh.every((v,i)=>Object.is(v,reference.mesh[i])));
  }
 }
 return comparisons;
}
console.log('PASS fused and split contact bitwise parity, exact field filtering and safe envelope fallback',verify({col:read('colliders.js'),l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),w:read('ligament-contact-worker.js')},assert));
