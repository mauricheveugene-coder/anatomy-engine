// Non-destructive topology repair candidate for the packed skeletal index mesh.
// Coordinates are integer tenths of a millimetre. Exact zero-area test avoids
// removing small but valid anatomical triangles. No vertex welding or hole fill.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function zeroArea(v,base,a,b,c){
 const A=(base+a)*3,B=(base+b)*3,C=(base+c)*3;
 const x=v[B]-v[A],y=v[B+1]-v[A+1],z=v[B+2]-v[A+2];
 const u=v[C]-v[A],q=v[C+1]-v[A+1],w=v[C+2]-v[A+2];
 return y*w-z*q===0&&z*u-x*w===0&&x*q-y*u===0;
}
function audit(v,base,n,indices){
 const edges=new Map(),weld=new Map(),faces=new Map(),duplicates={same:0,opposite:0};let degenerate=0;
 const canonical=Array.from({length:n},(_,i)=>{const key=[v[(base+i)*3],v[(base+i)*3+1],v[(base+i)*3+2]].join(',');if(!weld.has(key))weld.set(key,i);return weld.get(key);});
 const weldedEdges=new Map();const add=(map,a,b)=>{const key=Math.min(a,b)*n+Math.max(a,b),e=map.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;map.set(key,e);};
 for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];assert(a<n&&b<n&&c<n);const tri=[a,b,c];
  if(zeroArea(v,base,a,b,c))degenerate++;
  else{const sorted=tri.slice().sort((x,y)=>x-y),key=sorted.join(','),parity=((a>b)+(a>c)+(b>c))%2,prior=faces.get(key);if(prior!==undefined){duplicates[prior===parity?'same':'opposite']++;}else faces.set(key,parity);
   const p=tri.map(i=>canonical[i]);for(let k=0;k<3;k++)add(weldedEdges,p[k],p[(k+1)%3]);}
  for(let k=0;k<3;k++)add(edges,tri[k],tri[(k+1)%3]);
 }
 const counts=map=>{let boundary=0,nonmanifold=0,inconsistent=0;for(const [count,dir] of map.values()){if(count===1)boundary++;else if(count!==2)nonmanifold++;else if(dir!==0)inconsistent++;}return {boundary,nonmanifold,inconsistent};};
 return {degenerate,duplicateFaces:duplicates,coincidentVertices:n-weld.size,indexEdges:counts(edges),weldedNondegenerateEdges:counts(weldedEdges)};
}
function repair(v,base,n,original){
 const kept=[],removed=[];for(let i=0;i<original.length;i+=3){const a=original[i],b=original[i+1],c=original[i+2];assert(a<n&&b<n&&c<n);
  if(zeroArea(v,base,a,b,c)){removed.push({triangle:i/3,indices:[a,b,c]});continue;}kept.push(a,b,c);}
 const result=Uint16Array.from(kept);let j=0;for(let i=0;i<original.length;i+=3){if(zeroArea(v,base,original[i],original[i+1],original[i+2]))continue;for(let k=0;k<3;k++)assert.equal(result[j++],original[i+k]);}assert.equal(j,result.length);
 return {result,removed,before:audit(v,base,n,original),after:audit(v,base,n,result)};
}
// Regression: collinear, repeated indices and coincident coordinates are removed;
// valid tiny quantized triangles and original winding/order remain unchanged.
const sample=Int16Array.from([0,0,0,1,0,0,0,1,0,2,0,0,0,0,0]);
const test=repair(sample,0,5,Uint16Array.from([0,1,2,0,1,3,0,0,2,4,0,2,2,1,0]));
assert.deepEqual(Array.from(test.result),[0,1,2,2,1,0]);assert.equal(test.removed.length,3);assert.equal(test.after.degenerate,0);assert.equal(test.after.duplicateFaces.opposite,1);
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})');
const v=new Int16Array(Uint8Array.from(Buffer.from(raw,'base64')).buffer),indices=new Uint16Array(Uint8Array.from(Buffer.from(ix,'base64')).buffer);
const rows=[],candidate=new Uint16Array(indices.length),candidateBones=[];let offset=0;
for(let id=0;id<bones.length;id++){const b=bones[id],end=id+1<bones.length?bones[id+1][6]:v.length/3,n=end-b[6],original=indices.subarray(b[4],b[4]+b[5]);const x=repair(v,b[6],n,original);
 assert.equal(x.after.degenerate,0);assert.equal(x.result.length+x.removed.length*3,original.length);assert.deepEqual(x.before.weldedNondegenerateEdges,x.after.weldedNondegenerateEdges);assert.deepEqual(x.before.duplicateFaces,x.after.duplicateFaces);
 const copy=Array.from(b);copy[4]=offset;copy[5]=x.result.length;candidateBones.push(copy);candidate.set(x.result,offset);offset+=x.result.length;
 rows.push({id,name:b[0],removed:x.removed,before:x.before,after:x.after});
}
const count=(f)=>rows.reduce((n,r)=>n+f(r),0),removed=count(r=>r.removed.length);
assert.equal(offset+removed*3,indices.length);assert.equal(bones.length,candidateBones.length);
const fingerprint=(()=>{let h=2166136261;for(const s of [raw,ix])for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16);})();
const report={scope:'candidate only; exact integer zero-area removal; welded counts diagnostic, not welded output; no anatomy, SDF, or source changes',fingerprint,bones:bones.length,beforeTriangles:indices.length/3,afterTriangles:offset/3,removed,remainingDegenerate:count(r=>r.after.degenerate),coincidentVertices:count(r=>r.before.coincidentVertices),duplicateSame:count(r=>r.before.duplicateFaces.same),duplicateOpposite:count(r=>r.before.duplicateFaces.opposite),weldedBoundary:count(r=>r.after.weldedNondegenerateEdges.boundary),weldedNonmanifold:count(r=>r.after.weldedNondegenerateEdges.nonmanifold),weldedInconsistent:count(r=>r.after.weldedNondegenerateEdges.inconsistent),affected:rows.filter(r=>r.removed.length).map(r=>({id:r.id,name:r.name,count:r.removed.length})),rows};
fs.mkdirSync('c20-render-audit',{recursive:true});fs.writeFileSync('c20-render-audit/topology-repair-report.json',JSON.stringify(report,null,2));fs.writeFileSync('c20-render-audit/skeleton-repair-candidate.json',JSON.stringify({format:'anatomy-skeleton-repair-candidate-v1',sourceFingerprint:fingerprint,ix:Buffer.from(candidate.subarray(0,offset).buffer,0,offset*2).toString('base64'),bones:candidateBones,removed}));console.log('C20_TOPOLOGY_REPAIR '+JSON.stringify({...report,rows:undefined}));
