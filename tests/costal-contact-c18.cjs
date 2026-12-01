// Diagnostic only. Rest contact regions are not validated anatomical contact permissions.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const E=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),C=require('../larynx-c18-collision.js'),d=require('../costal-c18-lower-refined.json');
const src=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
const result=(function(E,V,C,nodes){
 const mesh=nodes.map(n=>n.mesh),byId=new Map(mesh.map(m=>[m.id,m]));
 const pose=ang=>{const tr=(id,p)=>{let a=ang*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+ang*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};const p=E.pose(nodes,tr,true,V.compensateCostalVolume);return mesh.map(m=>({id:m.id,v:Array.from(p.get(m.id)),tri:m.tri}));};
 const rest=C.create([]).audit(pose(0),true);
 // Build rest contact regions enlarged by exactly one shared-vertex triangle ring.
 function expand(id,ids){const t=byId.get(id).tri,vertices=new Set(),out=new Set(ids);for(const i of ids)for(let k=0;k<3;k++)vertices.add(t[i*3+k]);for(let i=0;i<t.length;i+=3)if(vertices.has(t[i])||vertices.has(t[i+1])||vertices.has(t[i+2]))out.add(i/3);return out;}
 const zones=new Map(rest.pairs.map(p=>[p.a+"|"+p.b,[expand(p.a,new Set(p.contacts.map(x=>x[0]))),expand(p.b,new Set(p.contacts.map(x=>x[1])))]]));
 const report=[];
 for(const ang of [-10,-7.5,-5,-2.5,0,2.5,5,7.5,10]){
 const a=C.create([]).audit(pose(ang),true);let outside=0,newPairs=0;const details=[];
 for(const p of a.pairs){const z=zones.get(p.a+"|"+p.b);if(!z)newPairs++;const bad=p.contacts.filter(([i,j])=>!z||!z[0].has(i)||!z[1].has(j));outside+=bad.length;if(bad.length)details.push({a:p.a,b:p.b,count:bad.length,examples:bad.slice(0,3)});}
 report.push({ang,checks:a.checks,hits:a.hits,pairs:a.pairs.length,newPairs,outside,details});
 }
 return {restPairs:rest.pairs.length,report};
})(E,V,C,E.create(d.meshes,src));
console.log(JSON.stringify(result,null,2));
assert.equal(result.restPairs,6);assert(result.report.every(r=>r.newPairs===0),'New intersecting mesh pair');
assert(result.report.every(r=>r.outside===0),'Intersections outside expanded rest region');
