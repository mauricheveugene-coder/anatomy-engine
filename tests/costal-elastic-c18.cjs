const fs=require('node:fs'),vm=require('node:vm');
const E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
console.log(JSON.stringify((function(E,V,d,src){
 const nodes=E.create(d.meshes,src),stats=[];
 for(const ang of [0,2,5,-5,10,-10]){
 const tr=(id,p)=>{let a=ang*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+ang*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
 let old=E.pose(nodes,tr,true),now=E.pose(nodes,tr,true,V.compensateCostalVolume),before=0,after=0,anchor=0,floating=0;
 for(const n of nodes){let m=n.mesh;if(/-7$/.test(m.id))continue;let r=V.costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri),a=old.get(m.id),b=now.get(m.id);before=Math.max(before,Math.abs(V.costalVolume(a,m.tri)/r-1));after=Math.max(after,Math.abs(V.costalVolume(b,m.tri)/r-1));for(let i=0;i<m.v.length/4;i++){let w=m.v[i*4+3],q=m.v.slice(i*4,i*4+3);if(w===0)anchor=Math.max(anchor,Math.hypot(...tr(m.bone,q).map((x,k)=>x-b[i*3+k])));if(w===1&&n.parent){let j=n.map[i],r=n.parent.mesh.v.slice(j*4,j*4+3),p=now.get(n.parent.mesh.id),u=tr(m.sternum,q),v=tr(m.sternum,r);anchor=Math.max(anchor,Math.hypot(...u.map((x,k)=>b[i*3+k]-p[j*3+k]-(x-v[k]))));}if(/-(11|12)$/.test(m.id))floating=Math.max(floating,Math.hypot(...q.map((_,k)=>a[i*3+k]-b[i*3+k])));}}
 if(after>1e-6||anchor>1e-8||floating>1e-8)throw Error(JSON.stringify({ang,before,after,anchor,floating}));
 stats.push({ang,beforePct:before*100,afterPct:after*100,anchor,floating});
 }return stats;
})(E,V,d,src),null,2));
