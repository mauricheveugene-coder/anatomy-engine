// C19 rest-pose registration/contact diagnostic. No corrections or runtime changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8'));
const root=process.argv[2]||'c19-tracheal-candidates',audit={meshes:JSON.parse(fs.readFileSync(root+'/tracheal-rings.json','utf8')).meshes.map(m=>({sourceId:m.id,geometrySha256:m.id,anatomicalRole:m.id,geometryGate:true}))};
const fields=[];
for(const region of ['hyoid','cervical','thoracic','sternum','clavicles','ribsLeft','ribsRight']){
 const r=manifest.regions[region];assert(r,region);
 for(const [id,o,n,encoded,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+r.file,'utf8'))){
  const b=Buffer.from(encoded,'base64');assert.equal(b.length,2*n.reduce((a,x)=>a*x,1));
  const d=new Int16Array(b.length/2);for(let i=0;i<d.length;i++)d[i]=b.readInt16LE(i*2);
  fields.push({region,id,o,n,d,step,quant});
 }
}
function covered(f,p){return p.every((x,k)=>x>=f.o[k]&&x<f.o[k]+f.step*(f.n[k]-1));}
function load(id){
 const v=[],t=[];
 for(const line of fs.readFileSync(root+'/'+id+'.obj','utf8').split(/\r?\n/)){
  const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));
  if(q[0]==='f'){const a=q.slice(1).map(s=>Number(s.split('/')[0]));assert.equal(a.length,3);t.push(a.map(x=>x>0?x-1:v.length+x));}
 }
 assert(v.length&&t.length&&v.flat().every(Number.isFinite));
 assert(t.flat().every(i=>Number.isInteger(i)&&i>=0&&i<v.length));
 return {v,t};
}
function samplePoints({v,t}){
 const p=v.slice(),edges=new Set();
 for(const tri of t){
  p.push([0,1,2].map(k=>tri.reduce((s,j)=>s+v[j][k],0)/3));
  for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))continue;edges.add(key);p.push(v[a].map((x,k)=>(x+v[b][k])/2));}
 }return p;
}
function contact(f,p){
 let min=Infinity,inside=0,negative=0,below=0,worst=null;
 for(const x of p){if(!covered(f,x))continue;inside++;const d=sdfSample(f,...x);if(d<min){min=d;worst=x;}if(d<0)negative++;if(d<-.3)below++;}
 return {region:f.region,boneId:f.id,stepMm:f.step,coveredSamples:inside,totalSamples:p.length,minMm:inside?min:null,negativeSamples:negative,belowDiagnosticThreshold:below,worst};
}


// C19 thyroid registration diagnostic only: no mesh modification.
// SDF coverage and clearance are sampled, not an exact joint-contact criterion.
assert.equal(audit.meshes.length,1);const id=audit.meshes[0].sourceId;assert.equal(id,'thyroid-original');
const points=samplePoints(load(id));
const lo=[0,1,2].map(k=>points.reduce((s,p)=>Math.min(s,p[k]),Infinity)-1.5),hi=[0,1,2].map(k=>points.reduce((s,p)=>Math.max(s,p[k]),-Infinity)+1.5);
const active=fields.filter(f=>lo.every((x,k)=>x<f.o[k]+f.step*(f.n[k]-1)&&hi[k]>=f.o[k]));
const measure=d=>{const p=points.map(v=>v.map((x,k)=>x+d[k]));const c=active.map(f=>contact(f,p)).filter(c=>c.coveredSamples);return {shiftMm:d,distanceMm:Math.hypot(...d),minMm:c.length?Math.min(...c.map(x=>x.minMm)):null,negativeSamples:c.reduce((s,x)=>s+x.negativeSamples,0),coveredFields:c.map(x=>x.boneId).sort((a,b)=>a-b),contacts:c};};
const before=measure([0,0,0]),rows=[before];
for(let axis=0;axis<3;axis++)for(const d of [-1,-.75,-.5,-.25,.25,.5,.75,1]){const v=[0,0,0];v[axis]=d;rows.push(measure(v));}
const eligible=rows.filter(r=>r.minMm!==null&&r.minMm>=.025&&r.negativeSamples===0&&before.coveredFields.every(id=>r.coveredFields.includes(id))).sort((a,b)=>a.distanceMm-b.distanceMm);
const best=eligible[0]||null;
const result={status:'diagnostic only; no anatomical registration accepted or mesh moved',samples:points.length,before,best,rows};
fs.writeFileSync(root+'/thyroid-registration-diagnostic.json',JSON.stringify(result,null,2));
console.log('C19_THYROID_DIAGNOSTIC '+JSON.stringify({samples:points.length,baseline:before,best,candidates:rows.length,passing:eligible.length}));
assert.equal(rows.length,25);assert(before.coveredFields.length>0);assert(rows.every(r=>Number.isFinite(r.negativeSamples)));
