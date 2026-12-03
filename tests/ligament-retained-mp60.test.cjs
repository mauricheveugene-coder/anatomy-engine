const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js'),start=src.indexOf('// MP60: exact mesh bounds'),end=src.indexOf('const mp59Mode=',start);
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.col+"\n"+src.l+"\n"+src.study+"\n"+src.worker+"\n"+src.helper+"\nreturn {AnatomyLigaments,AnatomyLigamentStudyV1,mp60Region,mp60ValidBounds};")(self,()=>{});
 const L=api.AnatomyLigaments,S=api.AnatomyLigamentStudyV1,anchor=p=>({now:p.slice(),rest:p.slice()});
 let id=0;
 for(const mode of ['study','band','ring','legacy']){
  const b={id:'ACL',side:'left',A:anchor([0,0,0]),B:anchor([0,0,35]),axis:anchor([10,0,0]),bow:2,restLength:35,width:5,depth:2};
  let N=mode==='study'?40:12,T=mode==='study'?40:mode==='legacy'?8:10,expected;
  if(mode==='ring'){b.path=Array.from({length:7},(_,i)=>anchor([4*Math.sin(i/6*2),0,i*3]));b.origin=anchor([0,0,0]);N=6;expected=L.ringMesh(b);}
  else expected=mode==='study'?S.packed(b,N,T):mode==='legacy'?L.legacyVisualMesh(b):L.mesh(b,N,T);
  const gid=++id;
  self.onmessage({data:{kind:'geometry',id:gid,band:b,N,S:T,mode,retainMesh:true}});
  const q=result.at(-1);assert(!q.error,q.error);assert(!q.mesh);assert(api.mp60ValidBounds(q.bounds,expected.length));
  const region=api.mp60Region(b,q.bounds);
  for(let k=0;k<3;k++){let min=Math.min(b.A.now[k],b.B.now[k]),max=Math.max(b.A.now[k],b.B.now[k]);for(let i=k;i<expected.length;i+=6){min=Math.min(min,expected[i]);max=Math.max(max,expected[i]);}assert.equal(region.min[k],min);assert.equal(region.max[k],max);}
  self.onmessage({data:{kind:'contact',id:++id,geometryId:gid,N,S:T,arrayInput:mode!=='study',fields:[],retain:[],report:{},history:{}}});
  const done=result.at(-1);assert(!done.error,done.error);assert.equal(done.report.status,'no-local-fields');assert(done.mesh.every((x,i)=>Object.is(x,Math.fround(expected[i]))));
  self.onmessage({data:{kind:'contact',id:++id,geometryId:gid,N,S:T,arrayInput:mode!=='study',fields:[],report:{}}});assert(!!result.at(-1).error);
 }
}
verify({l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),worker:read('ligament-contact-worker.js'),col:read('colliders.js'),helper:src.slice(start,end)},assert);
console.log('PASS retained mesh protocol, exact bounds and output parity, consumed lease rejection');
