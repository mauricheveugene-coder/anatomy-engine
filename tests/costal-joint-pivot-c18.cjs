const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),G=require('../costal-c18-rib-guard.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),fix=require('../costal-c18-clearance-trial.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData'),nodes=E.create(d.meshes,src),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic'])for(const row of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[region].file)))fields.push(S.decodeField(row,manifest));
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
function boneMesh(id){const b=bones[id],map=new Map(),points=[],tri=[];for(let i=b[4];i<b[4]+b[5];i++){let j=b[6]+index.readUInt16LE(i*2);if(!map.has(j)){map.set(j,points.length);points.push([0,1,2].map(k=>packed.readInt16LE((j*3+k)*2)/10));}tri.push(map.get(j));}return {id,points,tri};}
const b11=boneMesh(49),b12=boneMesh(50),byId=new Map(fields.map(f=>[f.id,boneMesh(f.id)])),f11=fields.find(f=>f.id===49),f12=fields.find(f=>f.id===50),node=nodes.find(n=>n.mesh.id==='COSTAL-left-12'),m=node.mesh;

// C18.18: independent triangle checks + trial rotation around a rest contact proxy.
// Not an anatomical joint-center calibration; no runtime modifications.
const C=require('../larynx-c18-collision.js');
const vertebra=byId.get(3),f3=fields.find(f=>f.id===3);
const candidates=b12.points.map(p=>({p,d:S.sample(f3,p)})).filter(x=>x.d!==null).sort((a,b)=>Math.abs(a.d)-Math.abs(b.d));
assert(candidates.length>0,'missing joint-region samples');
const close=candidates.filter(x=>Math.abs(x.d)<=Math.abs(candidates[0].d)+.5).slice(0,30);
const pivot=[0,1,2].map(k=>close.reduce((s,x)=>s+x.p[k],0)/close.length);
console.log(JSON.stringify({bone3:bones[3][0],bone12:bones[50][0],pivot,nearSamples:close.length,nearestMm:candidates[0].d}));
function transform(angle,id,p,inverse,blend=1,axis='x'){
 if(id!==50)return S.poseTransform(angle,id,p,inverse);
 const a=angle*Math.PI/180*((50%5)-2)/2,b=angle*Math.PI/180*((3%5)-2)/2;
 const theta=(a-b)*blend,cs=Math.cos(theta),sn=Math.sin(theta);
 const rotate=(q,rev)=>{const [x,y,z]=q,ss=rev?-sn:sn;return axis==='x'?[x,y*cs-z*ss,y*ss+z*cs]:axis==='y'?[x*cs+z*ss,y,-x*ss+z*cs]:[x*cs-y*ss,x*ss+y*cs,z];};
 if(inverse){const q=S.poseTransform(angle,3,p,true);return rotate(q.map((x,k)=>x-pivot[k]),true).map((x,k)=>x+pivot[k]);}
 return S.poseTransform(angle,3,rotate(p.map((x,k)=>x-pivot[k]),false).map((x,k)=>x+pivot[k]));
}
const ids=[3,49,50];
function triAudit(tr){const ms=ids.map(id=>({id:String(id),tri:byId.get(id).tri,v:byId.get(id).points.flatMap(p=>tr(id,p,false))}));return C.create([]).audit(ms,true);}
const rest=triAudit((id,p)=>p);
const restPairs=new Map(rest.pairs.map(r=>[r.a+'|'+r.b,new Set(r.contacts.map(x=>x.join(':')))]));
function exact(tr){const r=triAudit(tr);return r.pairs.map(p=>({a:p.a,b:p.b,hits:p.hits,novel:p.contacts.filter(x=>!restPairs.get(p.a+'|'+p.b)?.has(x.join(':'))).length}));}
function samplePair(id,other,tr){let deep=0,min=null,covered=0;const f=fields.find(f=>f.id===other);for(let p of byId.get(id).points){const v=S.sample(f,tr(other,tr(id,p,false),true));if(v===null)continue;covered++;if(v<-.5)deep++;min=min===null?v:Math.min(min,v);}return {deep,min,covered};}
function sampleAll(tr){let deep=0;const pairs={};for(const f of fields){if(f.id===50)continue;for(const [a,b] of [[50,f.id],[f.id,50]]){let r=samplePair(a,b,tr);deep+=r.deep;pairs[a+':'+b]=r;}}return {deep,pairs};}
const noWorse=(base,next)=>Object.keys(next.pairs).every(k=>next.pairs[k].deep<=base.pairs[k].deep);
const report=[];
for(const angle of [-10,-9,-8,-7.5,-5,-2.5,0,2.5,5,7.5,10]){
 const base=(id,p,inv)=>S.poseTransform(angle,id,p,inv),old=G.guard(b11.points,b12.points,f11,f12,angle),guarded=(id,p,inv)=>G.transform(angle,id,p,inv,old.blend);
 const baseAll=sampleAll(base),guardAll=sampleAll(guarded),baseExact=exact(base),guardExact=exact(guarded);
 let candidate=null;
 for(const axis of ['x','y','z'])for(const blend of [1,.75,.5,.25,0]){
  const tr=(id,p,inv)=>transform(angle,id,p,inv,blend,axis);
  const a=samplePair(50,49,tr),b=samplePair(49,50,tr);if(a.deep||b.deep||a.covered===0||b.covered===0)continue;
  const all=sampleAll(tr);if(!noWorse(baseAll,all))continue;
  const ex=exact(tr);
  if(ex.some(p=>p.a==='49'&&p.b==='50'&&p.hits))continue;
  // Do not increase exact triangle hits at the vertebral attachment over rest or baseline.
  const allowed=Math.max(rest.pairs.find(p=>p.a==='3'&&p.b==='50')?.hits||0,baseExact.find(p=>p.a==='3'&&p.b==='50')?.hits||0);
  if(ex.some(p=>p.a==='3'&&p.b==='50'&&p.hits>allowed))continue;
  let q=tr(50,pivot,false),ref=tr(3,pivot,false);
  const item={axis,blend,deep:all.deep,pair:[a,b],exact:ex,anchor:Math.hypot(...q.map((x,k)=>x-ref[k]))};
  if(!candidate||item.blend>candidate.blend||item.blend===candidate.blend&&item.deep<candidate.deep)candidate=item;
 }
 const r={angle,baseDeep:baseAll.deep,guardDeep:guardAll.deep,baseExact,guardExact,candidate};report.push(r);console.log(JSON.stringify(r));
}
fs.mkdirSync('costal-joint-report',{recursive:true});fs.writeFileSync('costal-joint-report/audit.json',JSON.stringify({scope:'independent static triangle intersection and experimental rest contact pivot; not a validated anatomical pivot or continuous collision check',bone3:bones[3][0],pivot,rest:rest.pairs.map(x=>({a:x.a,b:x.b,hits:x.hits})),report},null,2));
assert(report.every(r=>r.candidate&&r.candidate.anchor<1e-8),'no feasible rest-pivot candidate for every sampled pose');
