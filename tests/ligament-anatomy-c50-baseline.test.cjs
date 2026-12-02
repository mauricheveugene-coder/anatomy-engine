// C50 baseline: repository skeleton geometry, CPU-only, five controlled bone transforms.
// This is a geometry regression, not a clinical or collision-clearance validation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const L=require('../ligament-engine.js');
const {bones,raw,ix}=new Function(src('skeleton-data.js')+';return {bones,raw,ix};')();
const R=new Function('atob',src('renderer.js')+';return AnatomyRenderer;')(s=>Buffer.from(s,'base64').toString('latin1'));
const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
const anchors=bones.map(()=>[]),anchor=(id,p)=>{const a={rest:p.slice(),now:p.slice()};anchors[id].push(a);return a;};
const chain=[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195];
const spine=L.createSpine(bones,v,anchor,chain),hips=L.createHips(bones,v,anchor,[[87.8,-78.9,811.2],[-87.4,-79,811.4]]),knee={bands:L.create(bones,v,anchor),errors:[]};
const groups=[['spine','',spine],['hip','',hips],['knee','',knee]];
L.registerAttachments(groups,bones,v,anchor,indices);
for(const [name,,g] of groups)assert.equal(g.errors.length,0,name);
let cases=0;
const maxFallback={0:[101,2,3],5:[107,4,3],10:[112,5,5],15:[115,7,8],20:[112,7,9]};
for(const angle of [0,5,10,15,20]){
 for(let id=0;id<bones.length;id++){
  const pivot=bones[id][2].map((x,k)=>(x+bones[id][3][k])/2),t=angle*Math.PI/180*Math.sin(id*.23),c=Math.cos(t),sn=Math.sin(t);
  for(const a of anchors[id]){const [x,y,z]=a.rest.map((x,k)=>x-pivot[k]);a.now=[pivot[0]+x,pivot[1]+y*c-z*sn,pivot[2]+y*sn+z*c];}
 }
 for(const [name,,g] of groups)for(const b of g.bands){
  const data=L.mesh(b,12,10),q=L.auditTopology(data);
  assert(q.closed&&q.invalid===0&&q.nonUnitNormals===0&&q.reversedNormals===0,JSON.stringify({name,id:b.id,angle,q}));
  cases++;
 }
 const coverage=L.enthesisCoverage(groups);
 for(let i=0;i<coverage.length;i++){const q=coverage[i];assert.equal(q.ends,q.fitted+q.fallback+q.notRendered+q.continuous+q.soft+q.unregistered+q.noSurface);assert.equal(q.notRendered+q.unregistered+q.noSurface,0);assert(q.fallback<=maxFallback[angle][i],JSON.stringify({angle,...q}));}
 console.log(JSON.stringify({angle,coverage}));
 const seam=L.spinalSeamAudit(spine);assert.equal(seam.seams,60);assert(seam.maxGapMm<=1e-6);
}
assert.equal(cases,920);
console.log('920 anatomical mesh geometry checks passed (not collision or IK validation)');
