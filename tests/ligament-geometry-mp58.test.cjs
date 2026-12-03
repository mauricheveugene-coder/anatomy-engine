const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('engine.js'),start=src.indexOf('// MP58: explicit immutable inputs'),end=src.indexOf('const mp58Enabled=',start);
function verify(src,assert){
 const result=[],self={postMessage(q){result.push(q);}};
 const api=new Function("self","importScripts",src.l+"\n"+src.study+"\n"+src.worker+"\n"+src.helper+"\nreturn {AnatomyLigamentStudyV1,mp58StudySnapshot,mp58ApplyFootprints};")(self,()=>{});
 const S=api.AnatomyLigamentStudyV1,anchor=p=>({rest:p.slice(),now:p.slice()}),frame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(anchor);
 const plane=[[[-20,-20,0],[20,-20,0],[20,20,0]],[[-20,-20,0],[20,20,0],[-20,20,0]]];
 for(const side of ['left','right'])for(const id of Object.keys(S.profiles)){
  const band={id,side,A:anchor([0,0,0]),B:anchor([0,0,35]),axis:anchor([10,0,0]),bow:2,restLength:35,width:5,depth:2,attachmentFrames:[{frame,normal:[0,0,1],surfaceTriangles:plane},null],unrelated:()=>{}};
  const snapshot=api.mp58StudySnapshot(band);assert(!('unrelated' in snapshot));assert(api.mp58StudySnapshot(band,1)===null);
  const expected=S.packed(band,40,40);
  self.onmessage({data:{kind:'geometry',id:result.length+1,band:snapshot,N:40,S:40}});
  const q=result.at(-1);assert(!q.error,q.error);assert.equal(q.mesh.length,59040);assert(q.mesh.every((x,i)=>Object.is(x,expected[i])));assert(q.mesh.every(Number.isFinite));
  api.mp58ApplyFootprints(band,q.footprints);assert.equal(band.attachmentFrames[0].lastFootprint,q.footprints[0].lastFootprint);
 }
 self.onmessage({data:{kind:'geometry',id:99,band:{id:'ACL'},N:12,S:10}});assert(!!result.at(-1).error);
}
verify({l:read('ligament-engine.js'),study:read('ligament-study-v1.js'),worker:read('ligament-contact-worker.js'),helper:src.slice(start,end)},assert);
console.log('PASS 8 bilateral exact knee geometry worker fixtures, attachment data and invalid request rejection');
