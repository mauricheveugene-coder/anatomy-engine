// C18.8: synthetic attachment checks, not a physiological breathing simulation.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../costal-c18-chain.js'),d=require('../costal-c18-lower-refined.json');
const source=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
const nodes=E.create(d.meshes,source);
const report=(function verify(E,nodes,d){
 const dist=(a,b)=>Math.hypot(...a.map((x,k)=>x-b[k]));
 if(nodes.length!==12)throw Error("expected 12 nodes");
 const report=[];
 for(const angle of [0,2,5,-5,10,-10]){
  const trans=(id,p)=>{let a=angle*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+angle*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
  const old=E.pose(nodes,trans,false),fixed=E.pose(nodes,trans,true);
  let before=0,after=0,own=0,count=0,rest=0,floating=0;
  for(const n of nodes){let m=n.mesh;for(let i=0;i<m.v.length;i+=4){let w=m.v[i+3],j=i/4*3,q=m.v.slice(i,i+3),p=Array.from(fixed.get(m.id).slice(j,j+3));if(!angle)rest=Math.max(rest,dist(p,q));if(!w)own=Math.max(own,dist(p,trans(m.bone,q)));if(/-(11|12)$/.test(m.id))floating=Math.max(floating,dist(p,trans(m.bone,q)));if(w!==1||!n.parent)continue;count++;let k=n.map[i/4],v=n.parent.mesh.v.slice(k*4,k*4+3),a=trans(m.sternum,q),b=trans(m.sternum,v),offset=a.map((x,l)=>x-b[l]);for(const [res,key] of [[old,0],[fixed,1]]){let child=res.get(m.id).slice(j,j+3),par=res.get(n.parent.mesh.id).slice(k*3,k*3+3),err=dist(Array.from(child).map((x,l)=>x-par[l]),offset);if(key)after=Math.max(after,err);else before=Math.max(before,err);}}}
  if(count!==174||Math.max(after,own,rest,floating)>1e-8)throw Error(JSON.stringify({angle,count,after,own,rest,floating}));
  report.push({angle,count,before,after,own,rest,floating});
 }
 if(!report.some(x=>x.before>.1))throw Error("baseline must exercise differential motion");
 return report;
})(E,nodes,d);
assert.equal(E.create(d.meshes).length,10,'C18.7 compatibility');
console.log(JSON.stringify(report,null,2));
