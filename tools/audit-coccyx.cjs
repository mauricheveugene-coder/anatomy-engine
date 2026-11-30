// Offline, dependency-free sampled distance fields from existing licensed bone meshes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('skeleton-data.js','utf8');
const {raw,ix,bones}=vm.runInNewContext(source+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),add=(a,b,t)=>a.map((x,k)=>x+t*b[k]),sq=a=>dot(a,a);
function segment(p,a,b){const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/(sq(d)||1)));return sq(sub(p,add(a,d,t)));}
function triangleDistance(p,t){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),w=sub(p,a),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),uw=dot(u,w),vw=dot(v,w),d=uu*vv-uv*uv;if(d>1e-12){const s=(vv*uw-uv*vw)/d,q=(uu*vw-uv*uw)/d;if(s>=0&&q>=0&&s+q<=1)return sq(sub(w,add(u.map(x=>s*x),v,q)));}return Math.min(segment(p,a,b),segment(p,b,c),segment(p,c,a));}
function bounds(ts){return [0,1,2].map(k=>[Math.min(...ts.map(t=>t.lo[k])),Math.max(...ts.map(t=>t.hi[k]))]);}
function build(ts){const box=bounds(ts);if(ts.length<=8)return {box,ts};const widths=box.map(([a,b])=>b-a),k=widths.indexOf(Math.max(...widths));ts.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);const mid=ts.length>>1;return {box,children:[build(ts.slice(0,mid)),build(ts.slice(mid))]};}
function boxDistance(p,box){return box.reduce((s,[a,b],k)=>s+Math.max(a-p[k],p[k]-b,0)**2,0);}
function nearest(p,node,best=Infinity){if(boxDistance(p,node.box)>=best)return best;if(node.ts){for(const t of node.ts)best=Math.min(best,triangleDistance(p,t));return best;}const kids=node.children.slice().sort((a,b)=>boxDistance(p,a.box)-boxDistance(p,b.box));for(const child of kids)best=nearest(p,child,best);return best;}
function hits(y,z,node,out){const [[,],[yl,yh],[zl,zh]]=node.box;if(y<yl||y>yh||z<zl||z>zh)return;if(node.children){for(const c of node.children)hits(y,z,c,out);return;}for(const t of node.ts){const [a,b,c]=t.v,u=sub(b,a),v=sub(c,a),dy=y-a[1],dz=z-a[2],d=u[1]*v[2]-u[2]*v[1];if(Math.abs(d)<1e-10)continue;const s=(dy*v[2]-dz*v[1])/d,q=(u[1]*dz-u[2]*dy)/d;if(s>=0&&q>=0&&s+q<=1)out.push(a[0]+s*u[0]+q*v[0]);}}

// B1: inspect the native sacrum/coccyx meshes before changing anatomy.
const meshes=new Map();
for(const id of [195,199]){const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}const tree=build(ts);meshes.set(id,{ts,tree});console.log(JSON.stringify({id,name:b[0],triangles:ts.length,boundsMm:tree.box}));}
const a=meshes.get(195),b=meshes.get(199);let best=Infinity,closest=null;
for(const t of b.ts)for(const p of t.v){const d=nearest(p,a.tree);if(d<best){best=d;closest=p;}}
const profiles=[];const [lo,hi]=b.tree.box[2];for(let z=lo;z<=hi;z+=2){const ps=b.ts.flatMap(t=>t.v).filter(p=>Math.abs(p[2]-z)<=1);if(ps.length)profiles.push({z,meanX:ps.reduce((s,p)=>s+p[0],0)/ps.length,meanY:ps.reduce((s,p)=>s+p[1],0)/ps.length,width:Math.max(...ps.map(p=>p[0]))-Math.min(...ps.map(p=>p[0]))});}
console.log(JSON.stringify({minimumVertexToSacrumMm:Math.sqrt(best),closestCoccyxPoint:closest,profiles}));
assert(Number.isFinite(best)&&b.ts.length>0);

const vertices=new Map(),edges=new Map(),adj=new Map();const key=p=>p.join(',');
for(const t of b.ts){const ks=t.v.map(key);for(let i=0;i<3;i++){const k=ks[i],l=ks[(i+1)%3];vertices.set(k,t.v[i]);if(!adj.has(k))adj.set(k,new Set());if(!adj.has(l))adj.set(l,new Set());adj.get(k).add(l);adj.get(l).add(k);const e=[k,l].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}}
const seen=new Set(),components=[];for(const seed of adj.keys()){if(seen.has(seed))continue;const q=[seed];seen.add(seed);for(let i=0;i<q.length;i++)for(const k of adj.get(q[i]))if(!seen.has(k)){seen.add(k);q.push(k);}const pts=q.map(k=>vertices.get(k));components.push({vertices:pts.length,bounds:[0,1,2].map(k=>[Math.min(...pts.map(p=>p[k])),Math.max(...pts.map(p=>p[k]))]),center:[0,1,2].map(k=>pts.reduce((a,p)=>a+p[k],0)/pts.length)});}
console.log(JSON.stringify({components,uniqueVertices:vertices.size,openEdges:[...edges.values()].filter(n=>n===1).length,nonManifoldEdges:[...edges.values()].filter(n=>n>2).length}));

const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const rows=JSON.parse(fs.readFileSync('sdf-regions/sacral.json','utf8'));
const decode=id=>{const [i,o,n,b64,step=2,quant=.125]=rows.find(r=>r[0]===id);const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let k=0;k<d.length;k++)d[k]=bytes.readInt16LE(k*2);return {id:i,o,n,d,step,quant};};
const sac=decode(195),coc=decode(199);
function sample(f,p){if(p.some((v,i)=>v<f.o[i]||v>f.o[i]+(f.n[i]-1)*f.step))return 100;return sdfSample(f,...p);}
let minSac=Infinity,minCoc=Infinity,deepSac=0,deepCoc=0;
for(const p of vertices.values()){const d=sample(sac,p);minSac=Math.min(minSac,d);if(d<-.5)deepSac++;}
for(const t of a.ts)for(const p of t.v){const d=sample(coc,p);minCoc=Math.min(minCoc,d);if(d<-.5)deepCoc++;}
console.log(JSON.stringify({contactAudit:{minSacMm:minSac,minCocMm:minCoc,deepSacVertices:deepSac,deepCocSamples:deepCoc,coccyxStep:coc.step}}));
assert.equal(coc.step,.5);assert.equal(b.ts.length,1856);assert(minSac>=-.5&&minCoc>=-.5,'sacrococcygeal penetration exceeds .5 mm');
