const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),C=require('../larynx-c18-collision.js'),fix=require('../costal-c18-clearance-trial.js'),project=require('../costal-c18-sdf-project.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData'),nodes=E.create(d.meshes,src),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic'])for(const row of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[region].file)))fields.push(S.decodeField(row,manifest));
const mesh=(p,n)=>({id:n.mesh.id,v:Array.from(p.get(n.mesh.id)),tri:n.mesh.tri});
function evaluate(p,angle){
 let deep=0,covered=0,volumePct=0,anchor=0,worst=null;const pairs=[];
 for(const n of nodes){let m=n.mesh,q=p.get(m.id);if(/-7$/.test(m.id))continue;
  const rest=V.costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri);volumePct=Math.max(volumePct,100*Math.abs(V.costalVolume(q,m.tri)/rest-1));
  for(let i=0;i<q.length;i+=3){let w=m.v[i/3*4+3],r=m.v.slice(i/3*4,i/3*4+3),b=S.poseTransform(angle,m.bone,r);if(w===0)anchor=Math.max(anchor,Math.hypot(...b.map((x,k)=>x-q[i+k])));if(w===1&&n.parent){let j=n.map[i/3],s=n.parent.mesh.v.slice(j*4,j*4+3),a=S.poseTransform(angle,m.sternum,r),b=S.poseTransform(angle,m.sternum,s),z=p.get(n.parent.mesh.id);anchor=Math.max(anchor,Math.hypot(...a.map((x,k)=>q[i+k]-z[3*j+k]-(x-b[k]))));}}
  for(const f of fields){if(f.id===m.bone)continue;let count=0,min=null;
   for(let i=0;i<q.length;i+=3){const v=Array.from(q.slice(i,i+3)),s=S.sample(f,S.poseTransform(angle,f.id,v,true));if(s===null)continue;covered++;if(s<-.5){count++;deep++;}if(min===null||s<min)min=s;if(worst===null||s<worst)worst=s;}
   if(count)pairs.push({mesh:m.id,bone:f.id,count,min});
  }
 }
 const contacts=C.create([]).audit(nodes.map(n=>mesh(p,n)),true);
 return {deep,covered,worst,volumePct,anchor,pairs,contacts:contacts.pairs.map(x=>({a:x.a,b:x.b,hits:x.hits}))};
}
const records=[];
for(const angle of [-10,-9,-7.5,-5,0,5,7.5,10]){
 const tr=(id,p)=>S.poseTransform(angle,id,p),old=E.pose(nodes,tr,true,(n,p)=>fix(n,p,V.compensateCostalVolume,angle)),next=E.pose(nodes,tr,true,(n,p)=>project(n,fix(n,p,V.compensateCostalVolume,angle),fields,angle,V.compensateCostalVolume));
 const before=evaluate(old,angle),after=evaluate(next,angle);
 records.push({angle,before,after});console.log(JSON.stringify({angle,before,after}));
}
fs.mkdirSync('costal-sdf-report',{recursive:true});fs.writeFileSync('costal-sdf-report/projection.json',JSON.stringify({scope:'experimental synthetic projection, not acceptance',records},null,2));
assert(records.every(r=>r.after.anchor<1e-8),'anchor constraint');
assert(records.every(r=>r.after.volumePct<.001),'volume constraint');
assert(records.every(r=>r.after.deep<=r.before.deep),'penetration count increased');
