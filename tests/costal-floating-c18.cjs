const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),C=require('../larynx-c18-collision.js'),fix=require('../costal-c18-clearance-trial.js'),project=require('../costal-c18-floating-trial.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData'),nodes=E.create(d.meshes,src),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic'])for(const row of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[region].file)))fields.push(S.decodeField(row,manifest));
const node=nodes.find(n=>n.mesh.id==='COSTAL-left-12'),m=node.mesh,own=fields.find(f=>f.id===50),target=fields.find(f=>f.id===49);
const report=[];let svg='';
function metric(q,angle){let deep=0,min=null,points=[],unknown=0,ownDeep=0,otherDeep=0;for(let i=0;i<q.length;i+=3){let v=Array.from(q.slice(i,i+3));for(let f of fields){let s=S.sample(f,S.poseTransform(angle,f.id,v,true));if(f===target){if(s===null)unknown++;else{min=min===null?s:Math.min(min,s);if(s<-.5){deep++;points.push(i/3);}}}if(s!==null&&s<-.5){if(f===own)ownDeep++;else if(f!==target)otherDeep++;}}}return {deep,min,unknown,ownDeep,otherDeep,points};}
for(const angle of [-10,-9,-8,-7.5,-5,0,5,10]){
 const base=E.pose(nodes,(id,p)=>S.poseTransform(angle,id,p),true,(n,p)=>fix(n,p,V.compensateCostalVolume,angle)),a=base.get(m.id),b=project(node,a,fields,angle,V.costalVolume);
 const before=metric(a,angle),after=metric(b,angle),volPct=100*Math.abs(V.costalVolume(b,m.tri)/V.costalVolume(a,m.tri)-1);let locked=0,maxMove=0;
 for(let i=0;i<a.length;i+=3){const v=m.v.slice(i/3*4,i/3*4+3),s=S.sample(own,v),move=Math.hypot(...[0,1,2].map(k=>a[i+k]-b[i+k]));maxMove=Math.max(maxMove,move);if(i/3<140||i/3===924||s!==null&&s<1)locked=Math.max(locked,move);}
 const record={angle,before:{...before,points:undefined},after:{...after,points:undefined},volPct,locked,maxMove};report.push(record);console.log(JSON.stringify(record));
 if(angle===-10){const all=[a,b],lo=[0,2].map(k=>Math.min(...all.flatMap(q=>Array.from({length:q.length/3},(_,i)=>q[i*3+k])))),hi=[0,2].map(k=>Math.max(...all.flatMap(q=>Array.from({length:q.length/3},(_,i)=>q[i*3+k])))),s=Math.min(220/(hi[0]-lo[0]),160/(hi[1]-lo[1]));let panels='';
 for(const [q,x,label,stat] of [[a,10,'BEFORE',before],[b,310,'AFTER',after]]){let path='',points='';const pt=i=>[x+25+(q[i*3]-lo[0])*s,210-(q[i*3+2]-lo[1])*s];for(let i=0;i<m.tri.length;i+=3)path+='M'+m.tri.slice(i,i+3).map(j=>pt(j).map(t=>t.toFixed(1)).join(',')).join('L')+'Z';for(let i of stat.points){let [cx,cy]=pt(i);points+='<circle cx="'+cx+'" cy="'+cy+'" r="1.6" fill="#ef6262"/>';}panels+='<rect x="'+x+'" y="10" width="280" height="232" rx="8" fill="#19222e"/><text x="'+(x+12)+'" y="30" fill="white" font-size="13">'+label+'</text><path d="'+path+'" stroke="#65c6d5" stroke-width=".45" fill="none"/>'+points+'<text x="'+(x+12)+'" y="232" fill="'+(stat.deep?'#ef6262':'#4bd18b')+'" font-size="12">'+stat.deep+' vertices below -0.5 mm</text>';}
 svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="270"><rect width="600" height="270" fill="#101620"/><g font-family="Arial">'+panels+'<text x="12" y="260" fill="#aab7c8" font-size="11">Actual left rib 12 cartilage · synthetic -10 pose · red: penetration into rib 11 SDF</text></g></svg>';}
}
fs.mkdirSync('costal-floating-report',{recursive:true});fs.writeFileSync('costal-floating-report/audit.json',JSON.stringify(report,null,2));fs.writeFileSync('costal-floating-report/comparison.svg',svg);
assert(report.every(r=>r.locked<1e-8&&r.volPct<.001),'locked attachment or volume changed');
assert(report.every(r=>r.after.otherDeep<=r.before.otherDeep&&r.after.ownDeep<=r.before.ownDeep),'new deep collision');
assert(report.every(r=>r.after.deep<=r.before.deep),'penetration count increased');
assert(report.some(r=>r.after.deep<r.before.deep),'no actual clearance improvement');
