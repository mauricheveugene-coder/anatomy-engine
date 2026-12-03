// Offline conservative gallbladder-fossa study. No runtime or atlas replacement.
const assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../abdominal-v50.js'),audit=require('../surface-audit-v120.js');
const parts=A.hepaticPreview(),l=parts.find(p=>p.id==='liver').mesh,g=parts.find(p=>p.id==='gallbladder').mesh;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a);
const lo=[0,1,2].map(d=>Math.min(...g.vertices.map(v=>v[d]))),hi=[0,1,2].map(d=>Math.max(...g.vertices.map(v=>v[d])));
const faces=[];for(let i=0;i<g.tri.length;i+=3){const a=g.vertices[g.tri[i]],b=g.vertices[g.tri[i+1]],c=g.vertices[g.tri[i+2]];faces.push([a,sub(b,a),sub(c,a)]);}
const dirs=[[1,.173,.319],[.219,1,.147],[.327,.213,1]];
function inside(p){if(p.some((v,i)=>v<=lo[i]||v>=hi[i]))return false;let votes=[];for(const dir of dirs){let hits=0,ambiguous=false;for(const [a,e1,e2] of faces){const h=cross(dir,e2),det=dot(e1,h);if(Math.abs(det)<1e-10)continue;const s=sub(p,a),u=dot(s,h)/det;if(u<0||u>1)continue;const q=cross(s,e1),v=dot(dir,q)/det;if(v<0||u+v>1)continue;const t=dot(e2,q)/det;if(t<1e-7)continue;if(Math.min(u,v,1-u-v)<1e-7){ambiguous=true;break;}hits++;}if(!ambiguous)votes.push(hits%2===1);}return votes.length>=2&&votes.every(x=>x===votes[0])?votes[0]:null;}
const protectedPoints=parts.filter(p=>['falciform','round-ligament','cystic-duct-stump'].includes(p.id)).flatMap(p=>p.mesh.vertices);
const baseline=l.vertices.map(inside),overlap=baseline.filter(x=>x===true).length,ambiguous=baseline.filter(x=>x===null).length;
const protectedAt=p=>protectedPoints.some(q=>dot(sub(p,q),sub(p,q))<16);
const movable=baseline.map((x,i)=>x===true&&l.normals[i][2]<-.2&&!protectedAt(l.vertices[i]));
let accepted=null,attempts=[];
for(const step of [.5,.25,.125]){
 const v=l.vertices.map((p,i)=>movable[i]?p.map((x,d)=>x-step*l.normals[i][d]):p.slice());
 const flags=v.map(inside),newInside=flags.filter(x=>x===true).length,newAmb=flags.filter(x=>x===null).length;
 let flipped=0,small=0;for(let k=0;k<l.tri.length;k+=3){const [i,j,h]=Array.from(l.tri.slice(k,k+3));const n=cross(sub(l.vertices[j],l.vertices[i]),sub(l.vertices[h],l.vertices[i])),m=cross(sub(v[j],v[i]),sub(v[h],v[i]));if(dot(n,m)<=0)flipped++;if(length(m)<length(n)*.7)small++;}
 const mesh=A.mesh(v,Array.from(l.tri)),volumeDelta=Math.abs(mesh.volume-l.volume)/l.volume;
 const newlyInside=flags.filter((x,i)=>x===true&&baseline[i]!==true).length;
 const q=audit.audit([{id:'liver',system:'hepatic',geometry:mesh,...audit.bounds(mesh.vertices)}],{includeWithinSystem:true,maxWork:2000000}).quality[0];
 const topology=['nonfinite','invalid','degenerate','duplicates','boundary','nonmanifold','winding'].every(k=>q[k]===0);
 const pass=newInside<overlap&&newlyInside===0&&newAmb<=ambiguous&&flipped===0&&small===0&&volumeDelta<.002&&topology&&mesh.tri.every((x,i)=>x===l.tri[i]);
 attempts.push({step,newInside,newAmb,newlyInside,flipped,small,volumeDelta,topology,pass});
 if(pass){accepted={vertices:v,tri:Array.from(l.tri),step};break;}
}
const result={baselineInside:overlap,baselineAmbiguous:ambiguous,eligible:movable.filter(Boolean).length,attempts,accepted:!!accepted,limitations:'Vertex-in-solid samples only; no exhaustive triangle collision or clinical registration. No changes applied to production.'};
fs.mkdirSync('hepatic-study',{recursive:true});fs.writeFileSync('hepatic-study/metrics.json',JSON.stringify(result,null,2));if(accepted)fs.writeFileSync('hepatic-study/candidate.json',JSON.stringify(accepted));console.log(JSON.stringify(result));assert.equal(l.vertices.length,17138);assert.equal(l.tri.length/3,34272);assert(accepted===null||attempts.at(-1).pass);
