// C18.15: diagnose constrained contacts and bone pose, not a production correction.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),fix=require('../costal-c18-clearance-trial.js'),project=require('../costal-c18-floating-trial.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData'),nodes=E.create(d.meshes,src),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic'])for(const row of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[region].file)))fields.push(S.decodeField(row,manifest));
const node=nodes.find(n=>n.mesh.id==='COSTAL-left-12'),m=node.mesh,own=fields.find(f=>f.id===50),target=fields.find(f=>f.id===49);
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
function bonePoints(id){const b=bones[id],ids=new Set();for(let i=b[4];i<b[4]+b[5];i++)ids.add(b[6]+index.readUInt16LE(i*2));return [...ids].map(i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10));}
const locked=new Set([0,1,2,3,4]);for(let r=0;r<33;r++)for(let j=0;j<28;j++){const v=m.v.slice((r*28+j)*4,(r*28+j)*4+3),s=S.sample(own,v);if(s!==null&&s<1)locked.add(r);}
const last=Math.max(...locked);const isLocked=i=>i===924||(i<924&&Math.floor(i/28)<=last);
function measure(points,from,to,angle){let n=0,deep=0,min=null;const field=fields.find(f=>f.id===to);for(let p of points){let q=S.poseTransform(angle,from,p),s=S.sample(field,S.poseTransform(angle,to,q,true));if(s===null)continue;n++;if(s<-.5)deep++;min=min===null?s:Math.min(min,s);}return {covered:n,deep,min};}
const b11=bonePoints(49),b12=bonePoints(50),report=[];console.log(JSON.stringify({bone11:bones[49][0],bone12:bones[50][0],lockedThroughRing:last,lockedVertices:28*(last+1)+1,boneVertices:[b11.length,b12.length]}));
function split(q,angle){let out={locked:0,free:0,lockedMin:null,freeMin:null,unknown:0};for(let i=0;i<q.length;i+=3){let s=S.sample(target,S.poseTransform(angle,49,Array.from(q.slice(i,i+3)),true));if(s===null){out.unknown++;continue;}let k=isLocked(i/3)?'locked':'free';if(s<-.5)out[k]++;let z=k+'Min';out[z]=out[z]===null?s:Math.min(out[z],s);}return out;}
for(const angle of [-10,-9,-8,-7.5,-5,0,5,10]){
 const base=E.pose(nodes,(id,p)=>S.poseTransform(angle,id,p),true,(n,p)=>fix(n,p,V.compensateCostalVolume,angle)),a=base.get(m.id),b=project(node,a,fields,angle,V.costalVolume);
 const row={angle,before:split(a,angle),after:split(b,angle),bone12into11:measure(b12,50,49,angle),bone11into12:measure(b11,49,50,angle)};
 report.push(row);console.log(JSON.stringify(row));
}
fs.mkdirSync('costal-constraint-report',{recursive:true});fs.writeFileSync('costal-constraint-report/audit.json',JSON.stringify({scope:'synthetic poses; diagnosis only; sampled vertex SDF not exact solid collision',last,report},null,2));
assert(report.every(r=>r.after.locked===r.before.locked),'locked contacts changed');
