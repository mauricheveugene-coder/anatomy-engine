// Generate render-only bone LODs from the actual packed C17 skeleton. No external geometry.
// Keep original vertex buffers and pose transforms; reduce only index lists.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})');
const v=new Int16Array(Uint8Array.from(Buffer.from(raw,'base64')).buffer),indices=new Uint16Array(Uint8Array.from(Buffer.from(ix,'base64')).buffer);
function fingerprint(){let h=2166136261;for(const s of [raw,ix])for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16);}
function topology(t,n){const edges=new Map();for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++){const a=t[i+k],b=t[i+(k+1)%3],key=Math.min(a,b)*n+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}let boundary=0,nonmanifold=0,inconsistent=0;const locked=new Uint8Array(n);for(const [key,[count,dir]] of edges){if(count===1)boundary++;else if(count!==2)nonmanifold++;else if(dir!==0)inconsistent++;if(count!==2||dir!==0){locked[Math.floor(key/n)]=1;locked[key%n]=1;}}return {boundary,nonmanifold,inconsistent,locked};}
function simplify(original,base,n,cellMm,reference){const p=(i,k)=>v[(base+i)*3+k]/10;const parent=Int32Array.from({length:n},(_,i)=>i),cell=Array.from({length:n},(_,i)=>[0,1,2].map(k=>Math.floor(p(i,k)/cellMm)).join(','));function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
for(let i=0;i<original.length;i+=3)for(let k=0;k<3;k++){const a=original[i+k],b=original[i+(k+1)%3];if(!reference.locked[a]&&!reference.locked[b]&&cell[a]===cell[b]){const x=root(a),y=root(b);if(x!==y)parent[Math.max(x,y)]=Math.min(x,y);}}
const result=[],seen=new Set();let errorMm=0,flipped=0;for(let i=0;i<n;i++){const j=root(i);errorMm=Math.max(errorMm,Math.hypot(p(i,0)-p(j,0),p(i,1)-p(j,1),p(i,2)-p(j,2)));}
function normal(a,b,c){const u=[0,1,2].map(k=>p(b,k)-p(a,k)),w=[0,1,2].map(k=>p(c,k)-p(a,k));return [u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];}
for(let i=0;i<original.length;i+=3){const old=[original[i],original[i+1],original[i+2]],t=old.map(root);if(new Set(t).size!==3)continue;const a=normal(...old),b=normal(...t);if(Math.hypot(...b)<1e-8||a.reduce((s,x,k)=>s+x*b[k],0)<=0){flipped++;continue;}const key=t.slice().sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);result.push(...t);}
if(flipped||result.length<12||result.length>original.length*.90)return null;const top=topology(result,n);if(top.boundary>reference.boundary||top.nonmanifold>reference.nonmanifold||top.inconsistent>reference.inconsistent)return null;
return {count:result.length,errorMm,indices:Buffer.from(Uint16Array.from(result).buffer).toString('base64')};}
// Incremental, topology-preserving edge collapse for closed consistent meshes.
// Each collapse keeps one original vertex, maintains the link condition and
// accumulates a conservative displacement bound for all represented vertices.
function collapseLevels(original,base,n,reference){
 if(reference.boundary||reference.nonmanifold||reference.inconsistent)return null;
 const pos=i=>Array.from(v.subarray((base+i)*3,(base+i)*3+3),x=>x/10),points=Array.from({length:n},(_,i)=>pos(i));
 const distance=(a,b)=>Math.hypot(...points[a].map((x,k)=>x-points[b][k]));
 const normal=t=>{const [a,b,c]=t.map(i=>points[i]),u=b.map((x,k)=>x-a[k]),w=c.map((x,k)=>x-a[k]);return [u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];};
 const faces=[],adj=Array.from({length:n},()=>new Set()),err=new Float64Array(n),alive=new Uint8Array(n);alive.fill(1);
 for(let i=0;i<original.length;i+=3){const t=Array.from(original.subarray(i,i+3)),norm=normal(t);if(new Set(t).size!==3||Math.hypot(...norm)<1e-8)return null;const id=faces.length;faces.push(t);for(const j of t)adj[j].add(id);}
 let count=faces.length;
 const neighbors=a=>{const out=new Set();for(const id of adj[a])for(const x of faces[id])if(x!==a)out.add(x);return out;};
 const tryCollapse=(a,b,limit)=>{
  if(!alive[a]||!alive[b]||count<=8)return false;const d=distance(a,b),bound=Math.max(err[a],err[b]+d);if(bound>limit)return false;
  const shared=[...adj[a]].filter(i=>adj[b].has(i));if(shared.length!==2)return false;
  const link=new Set(shared.flatMap(i=>faces[i].filter(x=>x!==a&&x!==b))),A=neighbors(a),B=neighbors(b),common=[...A].filter(x=>B.has(x));if(link.size!==2||common.length!==2||common.some(x=>!link.has(x)))return false;
  const existing=new Set([...adj[a]].filter(i=>!adj[b].has(i)).map(i=>faces[i].slice().sort((x,y)=>x-y).join(','))),updates=[];
  for(const id of adj[b]){const old=faces[id];if(old.includes(a)){updates.push([id,null]);continue;}const t=old.map(x=>x===b?a:x),key=t.slice().sort((x,y)=>x-y).join(',');if(existing.has(key))return false;existing.add(key);const u=normal(old),w=normal(t),length=Math.hypot(...u)*Math.hypot(...w);if(length<1e-12||u.reduce((sum,x,k)=>sum+x*w[k],0)<.85*length)return false;updates.push([id,t]);}
  for(const [id,t] of updates){for(const x of faces[id])adj[x].delete(id);faces[id]=t;if(t)for(const x of t)adj[x].add(id);else count--;}
  alive[b]=0;err[a]=bound;return true;
 };
 const outputs=[];
 for(const limit of [1.2,2.4,4.8]){
  for(let pass=0;pass<6;pass++){const edges=[];for(let a=0;a<n;a++)if(alive[a]&&adj[a].size)for(const b of neighbors(a))if(b>a){const d=distance(a,b);if(d<=limit)edges.push([d,a,b]);}edges.sort((a,b)=>a[0]-b[0]);let changed=0;for(const [,a,b] of edges){if(tryCollapse(a,b,limit)||tryCollapse(b,a,limit))changed++;}if(!changed)break;}
  const result=faces.filter(Boolean).flat(),top=topology(result,n),used=new Set(result);let errorMm=0;for(const i of used)errorMm=Math.max(errorMm,err[i]);const originalUsed=new Set(original),euler0=originalUsed.size-original.length/2+original.length/3,euler1=used.size-result.length/2+result.length/3;
  outputs.push(!top.boundary&&!top.nonmanifold&&!top.inconsistent&&euler0===euler1&&result.length>=24&&result.length<=original.length*.9?{count:result.length,errorMm,indices:Buffer.from(Uint16Array.from(result).buffer).toString('base64')}:null);
 }
 return outputs;
}
const entries=bones.map((b,i)=>{const end=i+1<bones.length?bones[i+1][6]:v.length/3,n=end-b[6],original=indices.slice(b[4],b[4]+b[5]),top=topology(original,n);return {id:i,originalCount:original.length,levels:collapseLevels(original,b[6],n,top)||[1.6,3.2,6.4].map(cell=>simplify(original,b[6],n,cell,top))};});
const report={format:'anatomy-bone-lod-v1',fingerprint:fingerprint(),boneCount:bones.length,entries};
const original=indices.length/3,summary=[0,1,2].map(i=>({level:i+1,eligible:entries.filter(e=>e.levels[i]).length,triangles:entries.reduce((s,e)=>s+(e.levels[i]?.count||e.originalCount)/3,0)}));
assert(entries.some(e=>e.levels.some(Boolean)),'no safe reductions');fs.writeFileSync('bone-lod-c20.json',JSON.stringify(report));console.log('C20_LOD_GENERATED '+JSON.stringify({original,summary,bytes:fs.statSync('bone-lod-c20.json').size,scope:'render-only link-conditioned edge collapse for closed meshes; clustering fallback for other topology; displacement and normal gates; not anatomical validation'}));
