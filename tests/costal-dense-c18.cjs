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

// C18.19 fixed axis, smooth saturating relative motion; no pose-dependent axis switch.
// The curve is a conservative synthetic trial, NOT a calibrated breathing model.
function blendAt(angle,limit){const x=1.5*angle;if(Math.abs(x)<1e-10)return 1;return limit*Math.tanh(x/limit)/x;}
function expand(id,ids){const t=byId.get(Number(id)).tri,vs=new Set(),out=new Set(ids);for(let i of ids)for(let k=0;k<3;k++)vs.add(t[i*3+k]);for(let i=0;i<t.length;i+=3)if(t.slice(i,i+3).some(v=>vs.has(v)))out.add(i/3);return out;}
const zones=new Map(rest.pairs.map(p=>[p.a+'|'+p.b,[expand(p.a,new Set(p.contacts.map(x=>x[0]))),expand(p.b,new Set(p.contacts.map(x=>x[1])))]]));
function zoneAudit(tr){const r=triAudit(tr);let outside=0,pairHits=0;for(let p of r.pairs){if(p.a==='49'&&p.b==='50')pairHits+=p.hits;if(p.a!=='50'&&p.b!=='50')continue;const z=zones.get(p.a+'|'+p.b);outside+=p.contacts.filter(([i,j])=>!z||!z[0].has(i)||!z[1].has(j)).length;}return {outside,pairHits};}
function cartilageAudit(tr,angle){
 const q=E.pose(nodes,(id,p)=>tr(id,p,false),true,(n,p)=>fix(n,p,V.compensateCostalVolume,angle)),a=q.get(m.id);let deep=0,ownDeep=0,unknown=0,anchor=0,min=null;
 for(let i=0;i<a.length;i+=3){let v=Array.from(a.slice(i,i+3)),r=tr(50,m.v.slice(i/3*4,i/3*4+3),false);anchor=Math.max(anchor,Math.hypot(...v.map((x,k)=>x-r[k])));
  for(let f of fields){let s=S.sample(f,tr(f.id,v,true));if(s===null){unknown++;continue;}if(s<-.5){if(f.id===50)ownDeep++;else deep++;}if(f.id!==50)min=min===null?s:Math.min(min,s);}
 }
 const volPct=100*Math.abs(V.costalVolume(a,m.tri)/V.costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri)-1);
 const collision=C.create([]).audit(nodes.map(n=>({id:n.mesh.id,tri:n.mesh.tri,v:Array.from(q.get(n.mesh.id))})));
 return {deep,ownDeep,unknown,anchor,min,volPct,newCartilagePairs:collision.pairs.filter(p=>(p.a===m.id||p.b===m.id)&&p.hits).length};
}

const P=require('../costal-c18-smooth-pose.js'),model=P.create(pivot);
const allIds=fields.map(f=>f.id).filter(id=>id!==50);
function meshAt(id,tr){const m=byId.get(id);return {id:String(id),tri:m.tri,v:m.points.flatMap(p=>tr(id,p,false))};}
function auditRibAgainstAll(tr){
 const r=meshAt(50,tr),fixed=allIds.map(id=>meshAt(id,tr));
 return C.create(fixed).audit([r],true);
}
const restAll=auditRibAgainstAll((id,p)=>p);
const allZones=new Map(restAll.pairs.map(p=>[p.a+'|'+p.b,[expand(p.a,new Set(p.contacts.map(x=>x[0]))),expand(p.b,new Set(p.contacts.map(x=>x[1])))]]));
const report=[];let svg='';
for(let i=0;i<=80;i++){
 const angle=-10+i*.25,tr=(id,p,inv)=>model.transform(angle,id,p,inv),all=sampleAll(tr),cart=cartilageAudit(tr,angle),ex=auditRibAgainstAll(tr);let outside=0,unexpected=[];
 for(const p of ex.pairs){const z=allZones.get(p.a+'|'+p.b),n=p.contacts.filter(([a,b])=>!z||!z[0].has(a)||!z[1].has(b)).length;outside+=n;if(n)unexpected.push({a:p.a,b:p.b,n});}
 let roundtrip=0,rigidity=0;
 const ref=b12.points[0],world=tr(50,ref,false);
 for(let j=0;j<b12.points.length;j+=5){const p=b12.points[j],q=tr(50,p,false),r=tr(50,q,true);roundtrip=Math.max(roundtrip,Math.hypot(...p.map((x,k)=>x-r[k])));rigidity=Math.max(rigidity,Math.abs(Math.hypot(...p.map((x,k)=>x-ref[k]))-Math.hypot(...q.map((x,k)=>x-world[k]))));}
 const a=tr(50,pivot,false),b=tr(3,pivot,false),anchor=Math.hypot(...a.map((x,k)=>x-b[k]));
 const pass=all.deep===0&&outside===0&&cart.deep===0&&cart.newCartilagePairs===0&&cart.anchor<1e-8&&anchor<1e-8&&cart.volPct<.001&&roundtrip<1e-8&&rigidity<1e-8;
 report.push({angle,relativeDegrees:P.relativeDegrees(angle),deep:all.deep,outside,unexpected,cart,anchor,roundtrip,rigidity,pass});
 if(angle===-10){
  const geom=fn=>[3,49,50].map(id=>meshAt(id,fn));const poses=[geom((id,p)=>S.poseTransform(angle,id,p)),geom(tr)],pts=poses.flatMap(ms=>ms.flatMap(m=>Array.from({length:m.v.length/3},(_,i)=>m.v.slice(i*3,i*3+3)))),lo=[1,2].map(k=>Math.min(...pts.map(p=>p[k]))),hi=[1,2].map(k=>Math.max(...pts.map(p=>p[k]))),scale=Math.min(245/(hi[0]-lo[0]),170/(hi[1]-lo[1]));let panels='';
  for(let n=0;n<2;n++){const x=10+n*300,ms=poses[n],audit=C.create([]).audit(ms,true),pair=audit.pairs.find(p=>p.a==='49'&&p.b==='50'),hot=new Map([['49',new Set(pair?.contacts.map(p=>p[0])||[])],['50',new Set(pair?.contacts.map(p=>p[1])||[])]]);let paths='';
   for(const m of ms){let wire='',red='';for(let j=0;j<m.tri.length;j+=3){let path='M'+m.tri.slice(j,j+3).map(k=>[x+15+(m.v[k*3+1]-lo[0])*scale,213-(m.v[k*3+2]-lo[1])*scale].map(v=>v.toFixed(1)).join(',')).join('L')+'Z';if(hot.get(m.id)?.has(j/3))red+=path;else wire+=path;}paths+='<path d="'+wire+'" fill="none" stroke="'+(m.id==='50'?'#65c7d7':'#d6ceba')+'" stroke-width=".45" opacity=".65"/><path d="'+red+'" fill="#ef6262" stroke="#ef6262" stroke-width=".6"/>';}
   panels+='<rect x="'+x+'" y="10" width="280" height="232" rx="8" fill="#19222e"/><text x="'+(x+12)+'" y="30" fill="white" font-size="13">'+(n?'AFTER':'BEFORE')+'</text>'+paths+'<text x="'+(x+12)+'" y="232" fill="'+(pair?.hits?'#ef6262':'#4bd18b')+'" font-size="12">'+(pair?.hits||0)+' intersecting rib triangle pairs</text>';
  }svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="270"><rect width="600" height="270" fill="#101620"/><g font-family="Arial">'+panels+'<text x="12" y="260" fill="#aab7c8" font-size="11">Actual T12 / left ribs 11–12 · synthetic -10 pose · same scale</text></g></svg>';
 }
}
const passed=report.filter(r=>r.pass).length;
console.log(JSON.stringify({passed,total:report.length,regionalBones:fields.length,maxOutside:Math.max(...report.map(r=>r.outside)),maxDeep:Math.max(...report.map(r=>r.deep)),failed:report.filter(r=>!r.pass)}));
fs.mkdirSync('costal-dense-report',{recursive:true});fs.writeFileSync('costal-dense-report/audit.json',JSON.stringify({scope:'81 discrete poses, exact surface intersections against 37 regional bones; no swept or clinical guarantee',report},null,2));fs.writeFileSync('costal-dense-report/comparison.svg',svg);
assert.equal(passed,report.length,'strict expanded regional test failed');
