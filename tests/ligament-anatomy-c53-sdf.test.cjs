// C53: offline SDF/footprint audit of the unmerged C52 candidate. No runtime changes.
// Run: node tests/ligament-anatomy-c53-sdf.test.cjs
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

const {refreshSdfFrame,sdfWorldSample,sdfContainsWorld}=new Function(src('colliders.js')+';return {refreshSdfFrame,sdfWorldSample,sdfContainsWorld};')();
const manifest=JSON.parse(src('sdf-regions/manifest.json'));
const fields=['cervical','thoracic','lumbar','sacral'].flatMap(region=>JSON.parse(src('sdf-regions/'+manifest.regions[region].file)).map(([id,o,n,encoded,step=manifest.stepMm,quant=manifest.quantizationMm])=>{
 const bytes=Uint8Array.from(Buffer.from(encoded,'base64'));
 assert.equal(bytes.length,n.reduce((a,b)=>a*b,1)*2);
 const dv=new DataView(bytes.buffer),d=Int16Array.from({length:bytes.length/2},(_,i)=>dv.getInt16(i*2,true));
 return {id,o,n,d,step,quant};
}));
assert.equal(fields.length,26);
const distance=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
const point=(data,k)=>Array.from(data.slice(k,k+3));
const rim=(data,end)=>Array.from({length:10},(_,j)=>point(data,end?(11*10+j)*36+12:j*36));
function footprint(data,end){
 const r=rim(data,end);
 return {diam:r.slice(0,5).map((p,j)=>distance(p,r[j+5])),perimeter:r.reduce((s,p,j)=>s+distance(p,r[(j+1)%10]),0)};
}
function transform(id,p,angle){
 const pivot=bones[id][2].map((x,k)=>(x+bones[id][3][k])/2),t=angle*Math.PI/180*Math.sin(id*.23),c=Math.cos(t),s=Math.sin(t),[x,y,z]=p.map((x,k)=>x-pivot[k]);
 return [pivot[0]+x,pivot[1]+y*c-z*s,pivot[2]+y*s+z*c];
}
function scan(data,b){
 const samples=[];
 // Interior ring vertices and side-face centroids. Cap faces excluded; owner contact separate.
 for(let i=1;i<12;i++)for(let j=0;j<10;j++)samples.push(point(data,(i*10+j)*36));
 for(let k=0;k<12*10*36;k+=18)samples.push([0,1,2].map(j=>(data[k+j]+data[k+6+j]+data[k+12+j])/3));
 return samples.map(p=>{
  const ds=[0,0];let coverage=0;
  for(const f of fields)if(sdfContainsWorld(f,...p)){const d=sdfWorldSample(f,...p);assert(Number.isFinite(d));if(d===100)continue;coverage++;const owner=b.bones.includes(f.id)?0:1;ds[owner]=Math.max(ds[owner],-d);}
  return {owner:ds[0],foreign:ds[1],coverage};
 });
}
function run(source){
 const m={exports:{}};new Function('module','exports',source)(m,m.exports);const L=m.exports;
 const anchors=bones.map(()=>[]),anchor=(id,p)=>{const a={rest:p.slice(),now:p.slice()};anchors[id].push(a);return a;};
 const spine=L.createSpine(bones,v,anchor,[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195]);
 L.registerAttachments([['spine','',spine]],bones,v,anchor,indices);
 const out=[];
 for(const angle of [0,5,10,15,20]){
  for(let id=0;id<bones.length;id++)for(const a of anchors[id])a.now=transform(id,a.rest,angle);
  const bands=[];
  for(const b of spine.bands){
   const data=L.mesh(b,12,10),q=L.auditTopology(data);
   assert(q.closed&&!q.invalid&&!q.nonUnitNormals&&!q.reversedNormals);
   const state=[0,1].map(end=>b.attachmentFrames?.[end]?.lastFootprint||'unregistered');
   bands.push({id:b.id,side:b.side,bones:b.bones,state,data,foot:[0,1].map(end=>footprint(data,end))});
  }
  out.push({angle,bands});
  const seam=L.spinalSeamAudit(spine);assert.equal(seam.seams,60);assert(seam.maxGapMm<=1e-6);
 }
 return out;
}
const baseline=run(baseSource),candidate=run(trialSource);
let total=0,changed=0,worse=0,unknown=0,checks=0,ownerWorse=0,foreignWorse=0;
for(let i=0;i<baseline.length;i++){
 const a=baseline[i],b=candidate[i],changes=[],failed=[];
 for(const f of fields){f.frame=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>({now:transform(f.id,p,a.angle)}));refreshSdfFrame(f,new WeakMap());}
 assert.equal(a.bands.length,b.bands.length);
 for(let j=0;j<a.bands.length;j++){
  const x=a.bands[j],y=b.bands[j];assert.equal(x.id,y.id);checks+=2;
  for(let e=0;e<2;e++){if(x.state[e]==='fitted')assert.equal(y.state[e],'fitted');if(y.state[e]==='fallback')failed.push({id:y.id,side:y.side,end:e,bone:y.bones[e]});}
  if(x.data.every((v,k)=>v===y.data[k]))continue;
  changed++;
  const xs=scan(x.data,x),ys=scan(y.data,y),stats={owner:0,foreign:0,ownerWorse:0,foreignWorse:0,uncovered:0};
  assert.equal(xs.length,350);total+=xs.length;
  for(let k=0;k<xs.length;k++){
   const u=xs[k],v=ys[k];if(!u.coverage||!v.coverage)stats.uncovered++;
   for(const type of ['owner','foreign']){const d=v[type]-u[type];stats[type]=Math.max(stats[type],d);if(d>1e-5)stats[type+'Worse']++;}
  }
  ownerWorse+=stats.ownerWorse;foreignWorse+=stats.foreignWorse;
  if(stats.ownerWorse||stats.foreignWorse)worse++;if(stats.uncovered)unknown++;
  changes.push({id:x.id,side:x.side,from:x.state,to:y.state,stats,footprintRatio:x.foot.map((f,e)=>({diam:y.foot[e].diam.map((d,k)=>d/f.diam[k]),perimeter:y.foot[e].perimeter/f.perimeter}))});
 }
 assert(failed.length<=71);
 console.log(JSON.stringify({angle:a.angle,failedCount:failed.length,failedAtNeutral:i===0?failed:undefined,changes}));
}
assert.equal(checks,1640);
assert(changed>0);
console.log(JSON.stringify({pairedSamples:total,changed,worse,unknown,checks,ownerWorse,foreignWorse,fields:fields.length,productionAccepted:false}));
