const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),C=require('../larynx-c18-collision.js'),fix=require('../costal-c18-clearance-trial.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
const report=(function(E,V,C,nodes,fix){
 const tr=ang=>(id,p)=>{let a=ang*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+ang*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
 const mesh=(p,n)=>({id:n.mesh.id,v:Array.from(p.get(n.mesh.id)),tri:n.mesh.tri});
 const rest=E.pose(nodes,tr(0),true,V.compensateCostalVolume),a=C.create([]).audit(nodes.map(n=>mesh(rest,n)),true);
 const expand=(id,ids)=>{let t=nodes.find(n=>n.mesh.id===id).mesh.tri,vs=new Set(),out=new Set(ids);for(let i of ids)for(let k=0;k<3;k++)vs.add(t[i*3+k]);for(let i=0;i<t.length;i+=3)if(t.slice(i,i+3).some(v=>vs.has(v)))out.add(i/3);return out;};
 const zones=new Map(a.pairs.map(p=>[p.a+"|"+p.b,[expand(p.a,new Set(p.contacts.map(x=>x[0]))),expand(p.b,new Set(p.contacts.map(x=>x[1])))]]));
 const report=[];
 for(let ang of [-10,-9.5,-9,-8.5,-8,-7.5,-5,-2.5,0,2.5,5,7.5,10]){
 const p=E.pose(nodes,tr(ang),true,(n,p)=>fix(n,p,V.compensateCostalVolume,ang));let a=C.create([]).audit(nodes.map(n=>mesh(p,n)),true),outside=0,volume=0,anchor=0;
 for(let pair of a.pairs){let z=zones.get(pair.a+"|"+pair.b);outside+=pair.contacts.filter(([i,j])=>!z||!z[0].has(i)||!z[1].has(j)).length;}
 for(let n of nodes){let m=n.mesh;if(/-7$/.test(m.id))continue;let q=p.get(m.id),v=V.costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri);volume=Math.max(volume,Math.abs(V.costalVolume(q,m.tri)/v-1));for(let i=0;i<m.v.length/4;i++){let w=m.v[4*i+3],r=m.v.slice(4*i,4*i+3),b=tr(ang)(m.bone,r);if(w===0)anchor=Math.max(anchor,Math.hypot(...b.map((x,k)=>x-q[3*i+k])));if(w===1&&n.parent){let j=n.map[i],s=n.parent.mesh.v.slice(j*4,j*4+3),a=tr(ang)(m.sternum,r),b=tr(ang)(m.sternum,s),z=p.get(n.parent.mesh.id);anchor=Math.max(anchor,Math.hypot(...a.map((x,k)=>q[3*i+k]-z[3*j+k]-(x-b[k]))));}}}
 report.push({ang,outside,volumePct:volume*100,anchor});
 }return report;
})(E,V,C,E.create(d.meshes,src),fix);
console.log(JSON.stringify(report,null,2));
assert(report.every(r=>r.outside===0&&r.volumePct<.0001&&r.anchor<1e-8));
