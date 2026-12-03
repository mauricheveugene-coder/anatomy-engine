// Real reference geometry regression: all 206 bones, four guarded skull surfaces.
const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
(async()=>{
  const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
  assert.equal(bones.length,206);
  const pack={entries:bones.map(b=>({label:b[0],vertices:0,indices:0}))};
  const source=S.displayEntries(pack,v,bones,indices);
  assert.equal(source.protectedCount,28);
  assert.equal(source.entries.filter(e=>S.face2Eligible(e.label)).length,4);
  assert(!S.face2Eligible('Mandible'));
  for(let i=0;i<bones.length;i++){
    const b=bones[i],end=bones[i+1]?.[6]??v.length/6,n=end-b[6];
    assert(n>0&&b[5]%3===0);
    for(let j=b[4];j<b[4]+b[5];j++)assert(indices[j]<n);
    for(let j=b[6]*6;j<end*6;j++)assert(Number.isFinite(v[j]));
  }
  let changed=0,normal=0;const report=[];
  for(const e of source.entries.filter(e=>S.face2Eligible(e.label))){
    const mask=await S.face2ContactMask(e,source.entries);
    const original=e.packed.slice(),originalIx=e.ix.slice();
    const g=await S.face2Geometry(e.packed,e.ix,async()=>{},mask);
    const p0=g?.packed??e.packed;
    const r=S.face2Normals(p0,e.ix,mask),p=r?.packed??p0;
    for(let i=0;i<mask.length;i++){
      const move=Math.hypot(...[0,1,2].map(k=>p[i*6+k]-original[i*6+k]));
      assert(move<=.03502);
      for(let k=0;k<6;k++){assert(Number.isFinite(p[i*6+k]));if(mask[i])assert.equal(p[i*6+k],original[i*6+k]);}
      for(let k=0;k<3;k++)assert.equal(p[i*6+k],p0[i*6+k]);
    }
    assert.deepEqual(e.packed,original);assert.deepEqual(e.ix,originalIx);
    changed+=g?.changed??0;normal+=r?.changed??0;
    report.push({bone:e.label,locked:mask.reduce((a,b)=>a+b,0),geometry:g?.changed??0,normals:r?.changed??0,maxMove:g?.maxMove??0});
  }
  assert(changed>0&&normal>0);
  console.log('FACE2C '+JSON.stringify({bones:bones.length,protected:source.protectedCount,changed,normal,report}));
})().catch(e=>{console.error(e);process.exitCode=1;});
