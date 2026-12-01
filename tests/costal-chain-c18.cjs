// Run from repository root: node tests/costal-chain-c18.cjs
const assert=require('node:assert/strict');
const E=require('../costal-c18-chain.js');
const d=require('../costal-c18-lower-refined.json'),nodes=E.create(d.meshes);
const dist=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
assert.equal(nodes.length,10);
const results=[];
for(const angle of [0,2,5,-5,10,-10]){
 const trans=(id,p)=>{let a=angle*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+angle*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
 const baseline=E.pose(nodes,trans,false),fixed=E.pose(nodes,trans,true);
 let old=0,now=0,count=0,own=0;
 for(const n of nodes){let m=n.mesh;for(let i=0;i<m.v.length;i+=4){let w=m.v[i+3],j=i/4*3,q=m.v.slice(i,i+3);if(w===0)own=Math.max(own,dist(Array.from(fixed.get(m.id).slice(j,j+3)),trans(m.bone,q)));if(w!==1||!n.parent)continue;count++;let k=n.map[i/4],v=n.parent.mesh.v.slice(k*4,k*4+3),a=trans(m.sternum,q),b=trans(m.sternum,v),offset=a.map((x,l)=>x-b[l]);for(const [res,key] of [[baseline,"old"],[fixed,"now"]]){let child=res.get(m.id).slice(j,j+3),par=res.get(n.parent.mesh.id).slice(k*3,k*3+3),err=dist(Array.from(child).map((x,l)=>x-par[l]),offset);if(key==="old")old=Math.max(old,err);else now=Math.max(now,err);}}}
 assert.equal(count,116);assert(now<1e-8);assert(own<1e-8);
 results.push({angle,endpointCount:count,baselineMaxMm:old,correctedMaxMm:now,ownAnchorErrorMm:own});
}
assert(results.some(t=>t.baselineMaxMm>0.1));
console.log(JSON.stringify({scope:'Synthetic transformations; nearest-vertex anchor offset only; not a physiological or collision test',results},null,2));
