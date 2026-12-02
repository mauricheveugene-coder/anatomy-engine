const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const {createSkeletonAdapter,sdfRebuildPlan}=require('../studio/sculpt-skeleton-adapter.js');
const {bones,raw,ix}=new Function(fs.readFileSync(path.join(root,'skeleton-data.js'),'utf8')+'\nreturn {bones,raw,ix};')();
const decode=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer;
const packed=new Int16Array(decode(raw)),positions=new Float32Array(packed.length*2);for(let i=0;i<packed.length/3;i++)for(let j=0;j<3;j++)positions[i*6+j]=packed[i*3+j]/10;
const indices=new Uint16Array(decode(ix)),ligaments=require('../ligament-engine.js'),manifest=require('../sdf-regions/manifest.json');
const embeddedIds=new Function(fs.readFileSync(path.join(root,'lower-body-field-data.js'),'utf8')+'\nreturn lowerBodyFieldData.map(x=>x[0]);')();
function tests(adapterFactory,plan,assets){
 const {bones,positions,indices,ligaments,manifest,embeddedIds}=assets;
 const adapter=adapterFactory(bones,positions,indices,{revision:'fixture'}),bands=ligaments.create(bones,positions,(id,p)=>({rest:p.slice(),now:p.slice()})),a=adapter.kneePins(bands);
 let n=0;const eq=(x,label)=>{if(!x)throw Error(label);n++;};
 eq(bands.length===8,'eight real bands');eq(a.rows.length===16&&a.ok,'16 exact endpoint maps');eq(Object.keys(a.pinsByBone).length===6,'six bones');
 eq(a.rows.every(r=>r.distanceMm===0&&r.localIndices.length),'exact coordinate match');
 const m=adapter.extract(74);eq(m.tri.length===bones[74][5]&&m.tri.every(i=>i<m.vertices.length),'local triangles');
 const same={vertices:m.vertices.map(p=>p.slice()),tri:m.tri.slice()};eq(adapter.reviewPatch(74,same,a).ok,'unchanged allowed');
 const pin=a.pinsByBone[74][0];same.vertices[pin][0]+=.001;eq(adapter.reviewPatch(74,same,a).reason==='knee-anchor-moved','pin veto');same.vertices[pin][0]=m.vertices[pin][0];
 const free=m.vertices.findIndex((p,i)=>!a.pinsByBone[74].includes(i));same.vertices[free][0]+=.001;const review=adapter.reviewPatch(74,same,a);eq(review.ok&&review.requiresSdfRebuild&&review.requiresDependentReview,'unpinned change requires review');
 eq(adapter.reviewPatch(74,same,{...a,sourceRevision:'wrong'}).ok===false,'stale audit');
 same.tri[0]=same.tri[0]===0?1:0;eq(adapter.reviewPatch(74,same,a).reason==='topology-changed','topology veto');
 const tamper=a.pinsByBone[74].slice();a.pinsByBone[74]=[free];same.tri=m.tri.slice();same.vertices=m.vertices.map(p=>p.slice());same.vertices[pin][0]+=.001;eq(adapter.reviewPatch(74,same,a).reason==='knee-anchor-moved','audit pin tampering cannot bypass');a.pinsByBone[74]=tamper;
 const p=plan(Object.keys(a.pinsByBone).map(Number),{manifest,embeddedIds,sourceRevision:'fixture',targetRevision:'next'});
 eq(p.rows.length===6&&p.rows.every(r=>r.embedded)&&p.missing.length===0,'real embedded SDF mapping');eq(!p.readyForCommit&&!p.cacheClearOnlySufficient,'no false freshness');
 const q=plan([999],{manifest,embeddedIds,sourceRevision:'fixture',targetRevision:'next'});eq(q.missing[0]===999&&!q.readyForCommit,'missing field veto');
 return {assertions:n,bones:p.rows.length,bands:bands.length,attachments:a.rows.length,exactMatches:a.rows.filter(r=>r.distanceMm===0).length,pins:Object.values(a.pinsByBone).reduce((s,x)=>s+x.length,0),selectedBoneTriangles:m.tri.length/3,readyForCommit:p.readyForCommit};
}
console.log(JSON.stringify(tests(createSkeletonAdapter,sdfRebuildPlan,{bones,positions,indices,ligaments,manifest,embeddedIds})));
