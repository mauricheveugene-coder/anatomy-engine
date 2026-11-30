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

// Candidate articular patches only: nearest opposing bone within a joint-local window.
// This is an original geometric estimate, not segmented clinical cartilage.
const pairs=[],issues=[];
for(const [side,s] of [['left',1],['right',-1]]){
 const find=term=>{const ids=bones.map((b,id)=>({name:b[0],id})).filter(x=>x.name.toLowerCase()===side+' '+term);assert.equal(ids.length,1,side+' '+term);return ids[0].id;};
 const radiusBone=find('radius'),ulna=find('ulna'),tibia=find('tibia'),fibula=find('fibula'),talus=find('talus'),scaphoid=find('scaphoid'),lunate=find('lunate'),scapula=find('scapula'),clavicle=find('clavicle');
 for(const [joint,a,b,p,radius] of [['radioulnar-proximal',radiusBone,ulna,[s*222,-77,1040],45],['radioulnar-distal',radiusBone,ulna,[s*250,-106,810],35],['wrist',radiusBone,scaphoid,[s*250,-106,810],45],['wrist',radiusBone,lunate,[s*250,-106,810],45],['ankle',tibia,talus,[s*70,-79,-3],55],['ankle',fibula,talus,[s*70,-79,-3],55],['tibiofibular-proximal',tibia,fibula,[s*82,-82,373],55],['acromioclavicular',clavicle,scapula,[s*139,-65,1332],35]])pairs.push({side,joint,a,b,p,radius});
}
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const v=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}const m={ts,tree:build(ts)};meshes.set(id,m);return m;}
const out=[];
for(const pair of pairs){const {a,b,p,radius}=pair;for(const [id,other] of [[a,b],[b,a]]){const m=mesh(id),target=mesh(other),selected=[];for(const t of m.ts){const c=[0,1,2].map(k=>(t.v[0][k]+t.v[1][k]+t.v[2][k])/3);if(sq(sub(c,p))>radius*radius)continue;const d=Math.sqrt(nearest(c,target.tree));if(d<=8)selected.push({v:t.v,gap:d});}if(!selected.length){issues.push({pair,id,reason:'no contact candidates'});continue;}const gaps=selected.map(t=>t.gap).sort((a,b)=>a-b);out.push({...pair,id,other,triangles:selected.length,gapMedian:gaps[Math.floor(gaps.length/2)],candidates:selected});console.log(JSON.stringify({side:pair.side,joint:pair.joint,id,name:bones[id][0],other,triangles:selected.length,gapMedian:gaps[Math.floor(gaps.length/2)]}));}}
fs.mkdirSync('articular-c12-candidates',{recursive:true});fs.writeFileSync('articular-c12-candidates/patches.json',JSON.stringify({method:'joint-local nearest opposing bone, candidate only',units:'mm',patches:out,issues}));

console.log(JSON.stringify({pairs:pairs.length,patches:out.length,issues}));
assert.equal(issues.length,0);
