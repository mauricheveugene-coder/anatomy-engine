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



const find=rx=>{const ids=bones.map((b,i)=>({name:b[0],id:i})).filter(x=>rx.test(x.name));assert.equal(ids.length,1,JSON.stringify(ids));return ids[0].id;};
const mandible=find(/^mandible$/i),sternum=find(/^sternum$/i);
const center=t=>t.v[0].map((x,k)=>(x+t.v[1][k]+t.v[2][k])/3);
const pairs=[];
for(const side of ['left','right']){
 const temporal=find(new RegExp('^'+side+' temporal bone$','i')),clavicle=find(new RegExp('^'+side+' clavicle$','i'));
 pairs.push({region:'jaw',joint:'temporomandibular',side,a:mandible,b:temporal},{region:'clavicle',joint:'sternoclavicular',side,a:clavicle,b:sternum});
}
const patches=[],rejected=[];
for(const pair of pairs){
 const s=pair.side==='left'?1:-1,m=mesh(pair.a),target=mesh(pair.b),box=m.tree.box;
 // Restrict TMJ to the posterior superior mandibular process; SC to medial clavicle.
 const local=m.ts.filter(t=>{const c=center(t);
 if(pair.joint==='temporomandibular')return s*c[0]>Math.max(10,Math.abs(box[0][s===1?1:0])*.45)&&c[1]>box[1][0]+.65*(box[1][1]-box[1][0])&&c[2]>box[2][1]-17;
 const medial=box[0][s===1?0:1];return s*(c[0]-medial)<18;
 });
 if(!local.length){rejected.push({...pair,reason:'empty anatomical window'});continue;}
 const lt=build(local.slice()),near=target.ts.filter(t=>boxDistance(center(t),lt.box)<=64);
 if(!near.length){rejected.push({...pair,reason:'empty opposing window'});continue;}
 const rt=build(near.slice()),pa=[];
 for(const [id,other,faces,tree] of [[pair.a,pair.b,local,rt],[pair.b,pair.a,near,lt]]){
  const ds=faces.map(t=>({v:t.v,gap:Math.sqrt(nearest(center(t),tree))})).sort((a,b)=>a.gap-b.gap);
  const candidates=ds.filter(t=>t.gap<=5);
  console.log('C16_PATCH '+JSON.stringify({joint:pair.joint,side:pair.side,id,name:bones[id][0],minGap:ds[0]?.gap,faces:candidates.length,localBounds:lt.box}));
  if(candidates.length>=3)pa.push({...pair,id,other,candidates,triangles:candidates.length,gapMedian:candidates[Math.floor(candidates.length/2)].gap});
 }
 if(pa.length===2)patches.push(...pa);else rejected.push({...pair,reason:'insufficient bilateral candidate faces'});
}
fs.mkdirSync('articular-c16-candidates',{recursive:true});fs.writeFileSync('articular-c16-candidates/patches.json',JSON.stringify({method:'posterior superior mandibular condyle and medial clavicle local surfaces; experimental candidate geometry',units:'mm',patches,rejected,counts:{pairs:pairs.length,accepted:patches.length/2}}));console.log('C16_AUDIT '+JSON.stringify({pairs:pairs.length,accepted:patches.length/2,rejected}));assert(patches.length>0);
