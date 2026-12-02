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

const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}const m={ts,tree:build(ts)};meshes.set(id,m);return m;}


const left=101,right=0,sacrum=195;
assert(/left.*hip bone/i.test(bones[left][0])&&/right.*hip bone/i.test(bones[right][0])&&/sacrum/i.test(bones[sacrum][0]));
const center=t=>t.v[0].map((x,k)=>(x+t.v[1][k]+t.v[2][k])/3);
const pairs=[{region:'pelvis',joint:'sacroiliac',side:'left',a:left,b:sacrum},{region:'pelvis',joint:'sacroiliac',side:'right',a:right,b:sacrum},{region:'pelvis',joint:'pubic-symphysis',side:'midline',a:left,b:right}];
const patches=[],rejected=[];
for(const pair of pairs){
 const pa=[];
 for(const [id,other] of [[pair.a,pair.b],[pair.b,pair.a]]){
 const m=mesh(id),target=mesh(other),selected=[];
 for(const t of m.ts){
 const c=center(t),box=mesh(sacrum).tree.box;
 if(pair.joint==='pubic-symphysis'){
  const b=m.tree.box; if(Math.abs(c[0])>18||c[1]>b[1][0]+.48*(b[1][1]-b[1][0]))continue;
 }else{
  const side=pair.side==='left'?1:-1,mid=(box[0][0]+box[0][1])/2;
  if(side*(c[0]-mid)<5||c[2]<box[2][0]-5||c[2]>box[2][1]+5||c[1]<box[1][0]-8||c[1]>box[1][1]+8)continue;
 }
 const d=Math.sqrt(nearest(c,target.tree));if(d<=(pair.joint==='pubic-symphysis'?12:5))selected.push({v:t.v,gap:d});
 }
 const gaps=selected.map(t=>t.gap).sort((a,b)=>a-b);
 console.log('C15_PATCH '+JSON.stringify({joint:pair.joint,side:pair.side,id,faces:selected.length,medianGap:gaps[Math.floor(gaps.length/2)],bounds:m.tree.box}));
 if(selected.length>=3)pa.push({...pair,id,other,candidates:selected,triangles:selected.length,gapMedian:gaps[Math.floor(gaps.length/2)]});
 }
 if(pa.length===2)patches.push(...pa);else rejected.push(pair);
}
fs.mkdirSync('articular-c15-candidates',{recursive:true});fs.writeFileSync('articular-c15-candidates/patches.json',JSON.stringify({method:'pelvic joint local geometry; candidate only, not anatomical segmentation',units:'mm',patches,rejected,counts:{pairs:pairs.length,accepted:patches.length/2}}));console.log('C15_AUDIT '+JSON.stringify({pairs:pairs.length,accepted:patches.length/2,rejected}));assert(patches.length>0);
