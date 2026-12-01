const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const S=require('../costal-c18-sdf-audit.js'),G=require('../costal-c18-rib-guard.js'),E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),fix=require('../costal-c18-clearance-trial.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData'),nodes=E.create(d.meshes,src),manifest=require('../sdf-regions/manifest.json'),fields=[];
for(const region of ['ribsLeft','ribsRight','sternum','thoracic'])for(const row of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[region].file)))fields.push(S.decodeField(row,manifest));
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
function boneMesh(id){const b=bones[id],map=new Map(),points=[],tri=[];for(let i=b[4];i<b[4]+b[5];i++){let j=b[6]+index.readUInt16LE(i*2);if(!map.has(j)){map.set(j,points.length);points.push([0,1,2].map(k=>packed.readInt16LE((j*3+k)*2)/10));}tri.push(map.get(j));}return {id,points,tri};}
const b11=boneMesh(49),b12=boneMesh(50),byId=new Map(fields.map(f=>[f.id,boneMesh(f.id)])),f11=fields.find(f=>f.id===49),f12=fields.find(f=>f.id===50),node=nodes.find(n=>n.mesh.id==='COSTAL-left-12'),m=node.mesh;
const report=[];let svg='';
function cartilage(q,angle,blend){let deep=0,min=null,unknown=0,hot=[];for(let i=0;i<q.length;i+=3){let s=S.sample(f11,G.transform(angle,49,Array.from(q.slice(i,i+3)),true,blend));if(s===null){unknown++;continue;}if(s<-.5){deep++;hot.push(i/3);}min=min===null?s:Math.min(min,s);}return {deep,min,unknown,hot};}
function other(blend,angle){let deep=0,covered=0;const pairs={};for(let f of fields){if(f.id===49||f.id===50)continue;const rr=[G.directed(b12.points,50,f.id,f,angle,blend),G.directed(byId.get(f.id).points,f.id,50,f12,angle,blend)];for(let i=0;i<2;i++){let r=rr[i];deep+=r.deep;covered+=r.covered;pairs[f.id+':'+i]=r.deep;}}return {deep,covered,pairs};}
const noWorse=(base,next)=>Object.keys(next.pairs).every(k=>next.pairs[k]<=base.pairs[k]);
function multiGuard(angle){
 const old=G.guard(b11.points,b12.points,f11,f12,angle),base=other(1,angle);
 if(old.accepted&&noWorse(base,other(old.blend,angle)))return old;
 // Search smaller relative poses; never accept an improvement that creates a
 // new deep contact with a different bone. No continuous guarantee.
 for(let i=1;i<=64;i++){
  const t=old.blend*(1-i/64),a=G.pair(b11.points,b12.points,f11,f12,angle,t);
  if(a.every(r=>r.covered>0&&r.min>=.25)&&noWorse(base,other(t,angle)))return {blend:t,baseline:old.baseline,after:a,accepted:true};
 }
 return {...old,accepted:false};
}
for(const angle of [-10,-9,-8,-7.5,-5,-2.5,0,2.5,5,7.5,10]){
 const guard=multiGuard(angle),t=guard.blend;
 const pose=b=>E.pose(nodes,(id,p)=>G.transform(angle,id,p,false,b),true,(n,p)=>fix(n,p,V.compensateCostalVolume,angle));
 const a=pose(1).get(m.id),b=pose(t).get(m.id),before=cartilage(a,angle,1),after=cartilage(b,angle,t);
 let anchor=0,rigidity=0;
 for(let i=0;i<b.length;i+=3){let q=G.transform(angle,50,m.v.slice(i/3*4,i/3*4+3),false,t);anchor=Math.max(anchor,Math.hypot(...q.map((v,k)=>v-b[i+k])));}
 for(let i=0;i<b12.points.length;i+=7){let p=b12.points[i],q=b12.points[0],u=G.transform(angle,50,p,false,t),v=G.transform(angle,50,q,false,t);rigidity=Math.max(rigidity,Math.abs(Math.hypot(...p.map((x,k)=>x-q[k]))-Math.hypot(...u.map((x,k)=>x-v[k]))));}
 const volPct=100*Math.abs(V.costalVolume(b,m.tri)/V.costalVolume(a,m.tri)-1),othersBefore=other(1,angle),othersAfter=other(t,angle);
 const row={angle,blend:t,accepted:guard.accepted,boneBefore:guard.baseline,boneAfter:guard.after,cartBefore:{...before,hot:undefined},cartAfter:{...after,hot:undefined},othersBefore,othersAfter,anchor,rigidity,volPct};report.push(row);console.log(JSON.stringify(row));
 if(angle===-10){
  const geom=(blend,q)=>[...([b11,b12].map(m=>({points:m.points.map(p=>G.transform(angle,m.id,p,false,blend)),tri:m.tri,col:'#d3c8ae'}))),{points:Array.from({length:q.length/3},(_,i)=>Array.from(q.slice(i*3,i*3+3))),tri:m.tri,col:'#60c4d5'}];
  const g=[geom(1,a),geom(t,b)],all=g.flatMap(a=>a.flatMap(m=>m.points)),lo=[1,2].map(k=>Math.min(...all.map(p=>p[k]))),hi=[1,2].map(k=>Math.max(...all.map(p=>p[k]))),scale=Math.min(250/(hi[0]-lo[0]),170/(hi[1]-lo[1]));let panels='';
  for(let i=0;i<2;i++){let x=10+i*300,paths='',pt=p=>[x+15+(p[1]-lo[0])*scale,213-(p[2]-lo[1])*scale],stat=i?after:before;
   for(let m of g[i]){let path='';for(let j=0;j<m.tri.length;j+=3)path+='M'+m.tri.slice(j,j+3).map(k=>pt(m.points[k]).map(t=>t.toFixed(1)).join(',')).join('L')+'Z';paths+='<path d="'+path+'" stroke="'+m.col+'" stroke-width=".4" opacity=".65" fill="none"/>';}
   for(let j of stat.hot){let [cx,cy]=pt(g[i][2].points[j]);paths+='<circle cx="'+cx+'" cy="'+cy+'" r="1.5" fill="#ef6262"/>';}
   panels+='<rect x="'+x+'" y="10" width="280" height="232" rx="8" fill="#19222e"/><text x="'+(x+12)+'" y="30" fill="white" font-size="13">'+(i?'AFTER':'BEFORE')+'</text>'+paths+'<text x="'+(x+12)+'" y="232" fill="'+(stat.deep?'#ef6262':'#4bd18b')+'" font-size="12">'+stat.deep+' deep cartilage samples</text>';
  }svg='<svg xmlns="http://www.w3.org/2000/svg" width="600" height="270"><rect width="600" height="270" fill="#101620"/><g font-family="Arial">'+panels+'<text x="12" y="260" fill="#aab7c8" font-size="11">Actual meshes · left ribs 11/12 · synthetic motion only · same scale</text></g></svg>';
 }
}
fs.mkdirSync('costal-multiguard-report',{recursive:true});fs.writeFileSync('costal-multiguard-report/audit.json',JSON.stringify({scope:'sampled synthetic relative rigid pose guard; not physiological or continuous collision validation',report},null,2));fs.writeFileSync('costal-multiguard-report/comparison.svg',svg);
assert(report.every(r=>r.accepted&&r.boneAfter.every(x=>x.deep===0&&x.min>=.25)),'pair clearance');
assert(report.every(r=>r.anchor<1e-8&&r.rigidity<1e-8&&r.volPct<.001),'rigid and attachment constraints');
assert(report.every(r=>r.cartAfter.deep<=r.cartBefore.deep),'cartilage worsened');
assert(report.every(r=>noWorse(r.othersBefore,r.othersAfter)),'other bone contacts worsened');
