// Body9: real reference skull, exact dental preservation and signed relief.
const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const Q=process.env.BODY15_BASELINE?new Function(fs.readFileSync(process.env.BODY15_BASELINE,'utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')():null;
const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
(async()=>{
 const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const source=S.displayEntries({entries:bones.map(b=>({label:b[0],vertices:0,indices:0}))},v,bones,indices);
 assert.equal(source.protectedCount,28);
 const report=[];
 for(const [i,e] of source.entries.entries()){
  if(!e.packed)continue;
  const before=e.packed.slice(),oldIx=e.ix.slice();
  let out=e.packed;
  if(S.face2Eligible(e.label)){
   const contact=await S.face2ContactMask(e,source.entries);
   const mask=await S.body9ReliefMask(out,e.ix,contact);
   for(let j=0;j<mask.length;j++)if(contact[j])assert.equal(mask[j],1);
   const g=await S.face2Geometry(out,e.ix,async()=>{},mask);out=g?.packed??out;
   const n=S.face2Normals(out,e.ix,mask,0.965925826,e.label==='Occipital bone');out=n?.packed??out;
   const a=await S.body7MeshAudit(before,out,e.ix,async()=>{},mask);
   assert(a&&a.protectedChanges===0&&a.flipped===0&&a.degenerateAfter<=a.degenerateBefore&&a.maxMove<=.03502);
   const diagnostics={};
   const ag=await S.face2Geometry(before,e.ix,async()=>{},mask,S.BODY10_SKULL_PROFILE,diagnostics);
   const ap=ag?.packed??before;
   const an=S.face2Normals(ap,e.ix,mask,0.965925826,e.label==='Occipital bone');
   const aq=await S.body7MeshAudit(before,an?.packed??ap,e.ix,async()=>{},mask);
   if(Q){
    for(const [from,to,limit] of [[before,ap,.035],[ap,an?.packed??ap,0]]){
     const old=await Q.body14Accept(from,to,e.ix,async()=>{},mask,limit);
     const now=await S.body14Accept(from,to,e.ix,async()=>{},mask,limit);
     assert.equal(now,old,'Body15 quality decision differs: '+e.label);
    }
   }
   assert(aq&&aq.protectedChanges===0&&aq.flipped===0&&aq.degenerateAfter<=aq.degenerateBefore&&aq.maxMove<=.03502);
   report.push({label:e.label,contact:contact.reduce((a,b)=>a+b,0),locked:mask.reduce((a,b)=>a+b,0),audit:a,adaptiveAudit:aq,adaptiveState:ag?'changed':diagnostics.reason??'rejected'});
  }else{
   const b=bones[i],start=b[6]*6,end=(bones[i+1]?.[6]??v.length/6)*6,expected=v.slice(start,end);
   for(let j=0;j<expected.length;j+=6)for(let k=0;k<3;k++)expected[j+k]-=e.anchor[k];
   assert.deepEqual(out,expected);assert.deepEqual(e.ix,indices.slice(b[4],b[4]+b[5]));
  }
  assert.deepEqual(e.packed,before);assert.deepEqual(e.ix,oldIx);
 }
 assert.equal(report.length,4);
 for(const label of ['Mandible','Left maxilla','Right maxilla'])assert(source.entries.some(e=>e.label===label&&e.packed&&!S.face2Eligible(label)));
 const p=new Float32Array([0,0,-.3,0,0,1,1,0,0,0,0,1,0,1,0,0,0,1]);
 const mask=await S.body9ReliefMask(p,new Uint32Array([0,1,2]),new Uint8Array(3));
 assert.deepEqual(mask,new Uint8Array([1,1,1]));
 const adj=[[1,2,3,4],[],[],[],[]],profile=S.BODY10_SKULL_PROFILE;
 const flat=new Float64Array([.01,.01,.01,.01,.01]),peak=new Float64Array([.05,.01,.01,.01,.01]),higher=new Float64Array([.1,.01,.01,.01,.01]);
 assert.equal(S.body10Strength(0,flat,adj,profile),0);
 assert(S.body10Strength(0,peak,adj,profile)>0);
 assert(S.body10Strength(0,higher,adj,profile)>S.body10Strength(0,peak,adj,profile));
 assert(S.body10Strength(0,higher,adj,profile)<=profile.strength);
 assert.equal(S.body10Strength(0,new Float64Array([-.05,.01,.01,.01,.01]),adj,profile),0);
 assert.equal(S.body10Strength(0,new Float64Array([.05,NaN,.01,.01,.01]),adj,profile),0);
 // Body11: disjoint surfaces, swept contact, incident faces and cancellation.
 const pts=[[0,0,0],[1,0,0],[0,1,0],[0,0,.02],[1,0,.02],[0,1,.02]];
 const faces=[{ids:[0,1,2]},{ids:[3,4,5]}],grid=new Map([['0,0,0',[0,1]]]);
 const candidate=pts.map(p=>p.slice());candidate[0][2]=.01;
 assert.equal(await S.body11CheckSelfContact(faces,pts,candidate,new Set([0]),grid,4,async()=>{}),null);
 candidate[0][2]=.03;
 assert.equal(await S.body11CheckSelfContact(faces,pts,candidate,new Set([0]),grid,4,async()=>{}),'self-contact-risk');
 const bounds=S.body11SweptBounds(faces[0].ids,pts,candidate);
 assert.equal(S.body11ContactRisk([0,1,2],[0,4,5],bounds,bounds),false);
 const abort=new Error('cancel');await assert.rejects(S.body11CheckSelfContact(faces,pts,candidate,new Set([0]),grid,4,async()=>{throw abort}),e=>e===abort);
 assert.equal(pts[0][2],0);
 console.log('BODY11 swept self-contact fixtures passed');
 // Body12: coplanar disjoint triangles with overlapping axis-aligned boxes.
 const d=[[0,0,0],[2,0,0],[0,2,0],[1.2,1.2,0],[2,1.2,0],[1.2,2,0]];
 const d0=[0,1,2],d1=[3,4,5],dc=d.map(p=>p.slice());
 assert(S.body11ContactRisk(d0,d1,S.body11SweptBounds(d0,d,dc),S.body11SweptBounds(d1,d,dc)));
 assert(S.body12Separated(d0,d1,d,dc));
 assert(S.body12Separated(d1,d0,d,dc));
 const dg=new Map([['0,0,0',[0,1]]]);
 assert.equal(await S.body11CheckSelfContact([{ids:d0},{ids:d1}],d,dc,new Set([0]),dg,4,async()=>{}),null);
 // Move one vertex into the second triangle: swept envelopes overlap.
 dc[0]=[1.4,1.4,0];
 assert(!S.body12Separated(d0,d1,d,dc));
 assert.equal(await S.body11CheckSelfContact([{ids:d0},{ids:d1}],d,dc,new Set([0]),dg,4,async()=>{}),'self-contact-risk');
 // Touching is ambiguous, not accepted as separated.
 const touch=[[0,0,0],[1,0,0],[0,1,0],[1,0,0],[2,0,0],[1,1,0]];
 assert(!S.body12Separated(d0,d1,touch,touch));
 console.log('BODY12 conservative separation fixtures passed');
 // Body14: acceptance and rejection fixtures, including invalid normals and masks.
 const base=new Float32Array([0,0,0,0,0,1,1,0,0,0,0,1,0,1,0,0,0,1]),tri=new Uint32Array([0,1,2]),pause=async()=>{};
 assert(await S.body14Accept(base,base,tri,pause));
 const moved14=base.slice();moved14[0]=.005;
 assert(await S.body14Accept(base,moved14,tri,pause,null,.01));
 assert(!await S.body14Accept(base,moved14,tri,pause));
 assert(!await S.body14Accept(base,moved14,tri,pause,new Uint8Array([1,0,0]),.01));
 const collapsed=base.slice();collapsed[6]=0;
 assert(!await S.body14Accept(base,collapsed,tri,pause,null,2));
 const inverted=base.slice();inverted[6]=-1;
 assert(!await S.body14Accept(base,inverted,tri,pause,null,2));
 const bad=base.slice();bad[5]=0;assert(!await S.body14Accept(base,bad,tri,pause));
 bad[5]=NaN;assert(!await S.body14Accept(base,bad,tri,pause));
 const normal14=base.slice();normal14[3]=Math.sin(.01);normal14[5]=Math.cos(.01);
 assert(await S.body14Accept(base,normal14,tri,pause));
 console.log('BODY14 independent quality gates passed');
 if(Q){
  let seed=123456;
  for(let i=0;i<256;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const candidate=base.slice();candidate[seed%9<3?0:seed%9<6?6:12]=(seed%1000-500)/1000;
   for(const limit of [0,.01,1]){
    const old=await Q.body14Accept(base,candidate,tri,pause,null,limit);
    const now=await S.body14Accept(base,candidate,tri,pause,null,limit);
    assert.equal(now,old);
   }
  }
  console.log('BODY15 768 deterministic quality decisions matched Body14; real skull stages compared');
 }
 console.log('BODY9 '+JSON.stringify({referenceBones:28,unchangedBones:24,report}));
})().catch(e=>{console.error(e);process.exitCode=1;});
