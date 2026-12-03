const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js'),start=src.indexOf('// MP58: explicit immutable inputs'),end=src.indexOf('const mp59Mode=',start);
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.l+"\n"+src.study+"\n"+src.worker+"\n"+src.helper+"\nreturn {AnatomyLigaments,AnatomyLigamentStudyV1,mp58StudySnapshot,mp58ApplyFootprints};")(self,()=>{});
 const L=api.AnatomyLigaments,anchor=p=>({rest:p.slice(),now:p.slice()}),frame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(anchor);
 const plane=[[[-20,-20,0],[20,-20,0],[20,20,0]],[[-20,-20,0],[20,20,0],[-20,20,0]]];
 let count=0;
 for(const angle of [0,.3,.9])for(const mode of ['band','ring','legacy','nuchal']){
  const b={id:mode==='nuchal'?'NUCH':'test',side:'left',A:anchor([0,0,0]),B:anchor([0,0,35]),axis:anchor([10,0,0]),bow:2,restLength:35,width:5,depth:2,attachmentFrames:[{frame,normal:[0,0,1],surfaceTriangles:plane},null]};
  b.B.now=[Math.sin(angle)*35,0,Math.cos(angle)*35];
  let N=12,S=10,expected;
  if(mode==='ring'){b.path=Array.from({length:7},(_,i)=>anchor([4*Math.sin(i/6*2),0,i*3]));b.origin=anchor([0,0,0]);N=6;expected=()=>L.ringMesh(b);}
  else if(mode==='legacy'){S=8;expected=()=>L.legacyVisualMesh(b);}
  else if(mode==='nuchal'){N=28;S=20;b.nuchalNodes=Array.from({length:8},(_,i)=>anchor([0,-4*Math.sin(i/7*Math.PI),i*5]));b.nuchalBackRefs=b.nuchalNodes.map(q=>anchor([q.now[0],q.now[1]+1,q.now[2]]));expected=()=>L.mesh(b,N,S);}
  else{b.surfaceProfile={widthA:3,widthB:5,depthA:1,depthB:2,continuous:true};expected=()=>L.mesh(b,N,S);}
  const snapshot=api.mp58StudySnapshot(b);
  const a=expected();
  self.onmessage({data:{kind:'geometry',id:++count,band:snapshot,N,S,mode:mode==='nuchal'?'band':mode}});
  const q=result.at(-1);assert(!q.error,q.error);assert(q.mesh instanceof Float64Array);assert.equal(q.mesh.length,a.length);assert(q.mesh.every((v,i)=>Object.is(v,a[i])),mode+" exact Float64 parity");
  assert(q.mesh.every(Number.isFinite));
 }
 self.onmessage({data:{kind:'geometry',id:++count,band:{},N:12,S:10,mode:'unknown'}});assert(!!result.at(-1).error);
 return count;
}
verify({l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),worker:read('ligament-contact-worker.js'),helper:src.slice(start,end)},assert);
console.log('PASS 12 exact Float64 worker mesh fixtures and unsupported mode rejection');
