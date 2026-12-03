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
    const adaptive=e.label==='Occipital bone';
    const r=S.face2Normals(p0,e.ix,mask,0.965925826,adaptive),p=r?.packed??p0;
    if(adaptive){
      const baseline=S.face2Normals(p0,e.ix,mask),q=baseline?.packed??p0;
      assert(r&&r.changed>=baseline.changed);
      let before=0,after=0;const edges=new Set(),n=mask.length;
      const angle=(a,i,j)=>{const x=i*6+3,y=j*6+3;const l=Math.hypot(a[x],a[x+1],a[x+2])*Math.hypot(a[y],a[y+1],a[y+2]);return Math.acos(Math.max(-1,Math.min(1,(a[x]*a[y]+a[x+1]*a[y+1]+a[x+2]*a[y+2])/l)))};
      for(let j=0;j<e.ix.length;j+=3)for(let k=0;k<3;k++){const a=e.ix[j+k],b=e.ix[j+(k+1)%3];if(!mask[a]&&!mask[b])edges.add(Math.min(a,b)*n+Math.max(a,b))}
      for(const key of edges){const i=Math.floor(key/n),j=key%n;before+=angle(q,i,j)**2;after+=angle(p,i,j)**2;}
      assert(after<before,'Occipital normal roughness must improve');
      for(let i=0;i<n;i++){const j=i*6+3,l=Math.hypot(p0[j],p0[j+1],p0[j+2])*Math.hypot(p[j],p[j+1],p[j+2]);if(l>1e-8)assert((p0[j]*p[j]+p0[j+1]*p[j+1]+p0[j+2]*p[j+2])/l>=0.9993907,'Normal rotation exceeds cap');}
    }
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
