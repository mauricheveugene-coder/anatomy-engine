// C52 controlled experiment; not enabled in the production renderer.
// Run: node tests/ligament-anatomy-c52-experiment.test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const baseSource=src('ligament-engine.js');
const marker='    return fitted;\n   });';
assert.equal(baseSource.split(marker).length,2,'review experiment insertion after upstream changes');
const insertion=`    // C52 trial: nearest projection from original rim, preserving its angular ordering.
    if(!fitted&&!knee){
     for(const blend of [0,.25,.5,.75]){
      const seed=offsets.map((d,j)=>add(o,add(mul(d,1-blend),mul(rotated[j],blend))));
      const candidate=seed.map(nearestSurface);
      if(candidate.some(p=>!p))continue;
      if(candidate.some((p,j)=>length(sub(p,candidate[(j+1)%S]))<.025))continue;
      const travelLimit=Math.max(.8,Math.min(8,b.restLength*.35,Math.max(b.width,b.depth,major)*1.6));
      if(candidate.some((p,j)=>length(sub(p,cap[j]))>travelLimit))continue;
      if(candidate.some((p,j)=>dot(cross(sub(p,o),sub(candidate[(j+1)%S],o)),n)<1e-7))continue;
      // Opposed diameter proxy only, not clinically validated footprint widths.
      const diam=p=>p.slice(0,Math.floor(S/2)).map((x,j)=>length(sub(x,p[(j+Math.floor(S/2))%S])));
      const d0=diam(cap),d1=diam(candidate);
      if(d1.some((d,j)=>d<.8*d0[j]||d>1.2*d0[j]))continue;
      fitted=candidate;break;
     }
    }
`;
const trialSource=baseSource.replace(marker,insertion+marker);
const {bones,raw,ix}=new Function(src('skeleton-data.js')+';return {bones,raw,ix};')();
const R=new Function('atob',src('renderer.js')+';return AnatomyRenderer;')(s=>Buffer.from(s,'base64').toString('latin1'));
const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
function run(source){
 const m={exports:{}};new Function('module','exports',source)(m,m.exports);const L=m.exports;
 const anchors=bones.map(()=>[]),anchor=(id,p)=>{const a={rest:p.slice(),now:p.slice()};anchors[id].push(a);return a;};
 const spine=L.createSpine(bones,v,anchor,[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195]);
 const hips=L.createHips(bones,v,anchor,[[87.8,-78.9,811.2],[-87.4,-79,811.4]]);
 const groups=[['spine','',spine],['hip','',hips],['knee','',{bands:L.create(bones,v,anchor),errors:[]}]];
 L.registerAttachments(groups,bones,v,anchor,indices);
 let cases=0;const out=[];
 for(const angle of [0,5,10,15,20]){
  for(let id=0;id<bones.length;id++){
   const pivot=bones[id][2].map((x,k)=>(x+bones[id][3][k])/2),t=angle*Math.PI/180*Math.sin(id*.23),c=Math.cos(t),s=Math.sin(t);
   for(const a of anchors[id]){const [x,y,z]=a.rest.map((x,k)=>x-pivot[k]);a.now=[pivot[0]+x,pivot[1]+y*c-z*s,pivot[2]+y*s+z*c];}
  }
  const fitted=[],failed=[];
  for(const [group,,g] of groups)for(const b of g.bands){
   const q=L.auditTopology(L.mesh(b,12,10));cases++;
   assert(q.closed&&!q.invalid&&!q.nonUnitNormals&&!q.reversedNormals,JSON.stringify({group,id:b.id,angle,q}));
   for(let end=0;end<2;end++){
    const f=b.attachmentFrames?.[end],key=group+':'+b.id+':'+b.side+':'+end;
    if(f?.lastFootprint==='fallback')failed.push(key);
    if(f?.lastFootprint==='fitted')fitted.push(key);
   }
  }
  const coverage=L.enthesisCoverage(groups).map(x=>x.fallback),seam=L.spinalSeamAudit(spine);
  assert.equal(seam.seams,60);assert(seam.maxGapMm<=1e-6);
  out.push({angle,fitted,failed,coverage,gap:seam.maxGapMm});
 }
 assert.equal(cases,920);return out;
}
const baseline=run(baseSource),candidate=run(trialSource);
for(let i=0;i<baseline.length;i++){
 const a=baseline[i],b=candidate[i],lost=a.fitted.filter(k=>!b.fitted.includes(k)),gained=b.fitted.filter(k=>!a.fitted.includes(k));
 const recovered=a.failed.filter(k=>!b.failed.includes(k));
 assert.equal(lost.length,0);assert(b.coverage.every((n,j)=>n<=a.coverage[j]));
 assert(b.failed.length<a.failed.length);assert(gained.includes('spine:SP18-LF-L:left:0'));
 console.log(JSON.stringify({angle:a.angle,baseline:a.coverage,candidate:b.coverage,projection:[a.failed.length,b.failed.length],gained,recovered,gap:b.gap}));
}
console.log('C52: 1840 topology checks across baseline and candidate; no SDF, IK or device validation claimed.');
