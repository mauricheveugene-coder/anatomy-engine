const assert=require('node:assert/strict'),S=require('../ligament-study-v1.js');for(const id of Object.keys(S.profiles)){const b={id,side:'left',A:{now:[0,0,0]},B:{now:[0,0,35]},axis:{now:[10,0,0]},bow:2},m=S.create(b);assert.equal(m.v.length,1642);assert.equal(m.f.length,3280);assert(m.v.flat().every(Number.isFinite));const edges=new Map();for(const f of m.f){assert.equal(new Set(f).size,3);for(let i=0;i<3;i++){const a=f[i],b=f[(i+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);edges.set(k,(edges.get(k)||0)+1)}}assert([...edges.values()].every(n=>n===2));}console.log('PASS 4 closed ligament study profiles');

for(const side of ['left','right'])for(const id of Object.keys(S.profiles)){const b={id,side,A:{now:[0,0,0]},B:{now:[1,3,35]},axis:{now:[10,0,0]},bow:2};const packed=S.packed(b);assert.equal(packed.length,3280*18);assert(packed.every(Number.isFinite));for(let i=3;i<packed.length;i+=6)assert(Math.abs(Math.hypot(...packed.slice(i,i+3))-1)<1e-5);const audit=require('../ligament-engine.js').auditTopology(packed);assert(audit.closed,JSON.stringify(audit));}console.log('PASS bilateral packed study meshes and normals');


 // MP76 exact legacy packing reference, independent of the optimized loop.
function legacyPack(b,N,sections){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
 const g=S.create(b,N,sections),normals=g.v.map(()=>[0,0,0]),faces=g.f.map(f=>cross(sub(g.v[f[1]],g.v[f[0]]),sub(g.v[f[2]],g.v[f[0]])));
 for(let i=0;i<2*N*sections;i++)for(const j of g.f[i])normals[j]=add(normals[j],faces[i]);
 const out=new Float32Array(g.f.length*18);let o=0;
 for(let i=0;i<g.f.length;i++)for(const j of g.f[i]){out.set(g.v[j],o);const face=unit(faces[i]),smooth=unit(i<2*N*sections?normals[j]:faces[i]);out.set(dot(face,smooth)>0?smooth:face,o+3);o+=6;}
 return out;
}
let parity=0;
for(const side of ['left','right'])for(const id of Object.keys(S.profiles))for(const [N,K,B,axis,bow] of [[40,40,[0,0,35],[10,0,0],2],[40,40,[12,3,21],[2,4,0],4],[12,10,[1,2,56],[1,2,56],-2],[2,3,[0,0,0],[0,0,0],0]]){
 const b={id,side,A:{now:[0,0,0]},B:{now:B},axis:{now:axis},bow,restLength:35};
 const before=legacyPack(b,N,K),after=S.packed(b,N,K);
 assert.equal(after.length,before.length);
 assert(after.every((v,i)=>Object.is(v,before[i])),'MP76 exact packing parity '+id+' '+side+' '+N);
 parity++;
}
console.log('PASS MP76 bitwise packing parity: '+parity+' fixtures');
