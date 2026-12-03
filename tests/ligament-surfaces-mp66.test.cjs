const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js'),start=src.indexOf('// MP66: mirror worker attachment'),end=src.indexOf('function mp54ContactSlots(',start);
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.col+"\n"+src.l+"\n"+src.study+"\n"+src.w+"\n"+src.helper+"\nreturn {AnatomyLigaments,AnatomyLigamentStudyV1,mp66SurfaceStore,mp66SurfaceDirectory};")(self,()=>{});
 const S=api.AnatomyLigamentStudyV1,a=p=>({now:p.slice(),rest:p.slice()}),frame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(a);
 const triangles=[[[-20,-20,0],[20,-20,0],[20,20,0]],[[-20,-20,0],[20,20,0],[-20,20,0]]];
 const band={id:'ACL',side:'left',A:a([0,0,0]),B:a([0,0,35]),axis:a([10,0,0]),bow:2,restLength:35,width:5,depth:2,attachmentFrames:[{frame,normal:[0,0,1],surfaceTriangles:triangles},null]};
 const dir=api.mp66SurfaceDirectory();
 for(let i=0;i<5;i++){
  band.B.now=[i*.2,0,35];const snapshot={...band,attachmentFrames:band.attachmentFrames.map(f=>f?{...f}:null)};
  const plan=dir.prepare(snapshot);if(i===0)assert.equal(plan.band.attachmentFrames[0].surfaceTriangles,triangles);else assert.equal(plan.band.attachmentFrames[0].surfaceTriangles,undefined);
  self.onmessage({data:{kind:'geometry',id:i+1,band:plan.band,N:40,S:40,mode:'study',surfaceLimit:4096}});plan.commit();
  const q=result.at(-1);assert(!q.error,q.error);dir.sync(q.surfaceIds);const expected=S.packed({...band,attachmentFrames:band.attachmentFrames.map(f=>f?{...f,footprintCache:undefined,triangleData:undefined,spatialIndex:undefined}:null)},40,40);
  assert(q.mesh.every((x,j)=>Object.is(x,expected[j])),'exact mesh after surface reuse');
 }
 assert.equal(dir.stats().trianglesSent,2);assert.equal(dir.stats().trianglesReused,8);
 const store=api.mp66SurfaceStore(1),f1={surfaceToken:1,surfaceTriangles:triangles},f2={surfaceToken:2,surfaceTriangles:triangles};
 let q=store.bind({attachmentFrames:[f1]},2);f1.triangleData={example:true};q.commit();
 const f3={surfaceToken:1};q=store.bind({attachmentFrames:[f3]},2);assert.equal(f3.triangleData,f1.triangleData);q.commit();
 q=store.bind({attachmentFrames:[f2]},2);assert.deepEqual(q.commit(),[2]);assert.equal(store.stats().triangles,2);
 assert.throws(()=>store.bind({attachmentFrames:[{surfaceToken:1}]},2));
 dir.sync([]);assert.equal(dir.prepare(band).band.attachmentFrames[0].surfaceTriangles,triangles);
}
verify({col:read('colliders.js'),l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),w:read('ligament-contact-worker.js'),helper:src.slice(start,end)},assert);
console.log('PASS exact geometry across 5 poses, persistent triangle/BVH data, bounded eviction and missing-token rejection');
