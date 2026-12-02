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



const left=mesh(101),right=mesh(0);
const shells=JSON.parse(fs.readFileSync('articular-c15-shells/articular-data.json','utf8')).meshes.filter(m=>m.joint==='pubic-symphysis');
assert.equal(shells.length,2);
function outer(m){const v=m.v,ts=[];for(let i=0;i<m.tri.length;i+=3){const ids=m.tri.slice(i,i+3);if(ids.some(id=>id<m.baseVertexCount))continue;const p=ids.map(id=>v.slice(id*3,id*3+3));ts.push({v:p,lo:[0,1,2].map(k=>Math.min(...p.map(a=>a[k]))),hi:[0,1,2].map(k=>Math.max(...p.map(a=>a[k])))});}return build(ts);}
const lt=outer(shells.find(m=>m.bone===101)),rt=outer(shells.find(m=>m.bone===0));
function gap(y,z){const l=[],r=[],lb=[],rb=[];hits(y,z,lt,l);hits(y,z,rt,r);hits(y,z,left.tree,lb);hits(y,z,right.tree,rb);if(!l.length||!r.length||!lb.length||!rb.length)return null;
const a=Math.max(...r)+.06,b=Math.min(...l)-.06;
if(a<Math.max(...rb)-.08||b>Math.min(...lb)+.08||b-a<.6||b-a>14||Math.abs(a)>18||Math.abs(b)>18)return null;return [a,b];}
const y0=Math.max(lt.box[1][0],rt.box[1][0]),y1=Math.min(lt.box[1][1],rt.box[1][1]),z0=Math.max(lt.box[2][0],rt.box[2][0]),z1=Math.min(lt.box[2][1],rt.box[2][1]);
const valid=[];for(let y=y0+.1;y<y1;y+=.5)for(let z=z0+.1;z<z1;z+=.5)if(gap(y,z))valid.push([y,z]);
assert(valid.length>=12,'insufficient opposing cartilage footprint '+valid.length);
const mean=[0,1].map(k=>valid.reduce((s,p)=>s+p[k],0)/valid.length);
const sorted=valid.slice().sort((a,b)=>sq(sub(a,mean))-sq(sub(b,mean)));
const N=48;let best=null;
for(const [y,z] of sorted.slice(0,40)){const ring=[];for(let j=0;j<N;j++){const t=2*Math.PI*j/N,dy=Math.cos(t),dz=Math.sin(t);let r=0;for(let h=.25;h<=35;h+=.25){if(!gap(y+h*dy,z+h*dz))break;r=h;}ring.push(r*.92);}const min=Math.min(...ring);const area=ring.reduce((s,r)=>s+r*r,0);if(min>=1&&(!best||area>best.area))best={y,z,ring,min,area};}
assert(best,'no contiguous symphyseal footprint');
const v=[],tri=[],weights=[],layers=4,R=5;
for(let side=0;side<=layers;side++){
 const w=side/layers;
 for(let r=1;r<=R;r++)for(let j=0;j<N;j++){const t=2*Math.PI*j/N,h=best.ring[j]*r/R,y=best.y+h*Math.cos(t),z=best.z+h*Math.sin(t),g=gap(y,z);assert(g,'interior footprint gap');v.push(g[0]+w*(g[1]-g[0]),y,z);weights.push(w);}
 const g=gap(best.y,best.z);v.push(g[0]+w*(g[1]-g[0]),best.y,best.z);weights.push(w);
}
const stride=R*N+1,idx=(l,r,j)=>l*stride+(r-1)*N+(j+N)%N;
for(let l=0;l<layers;l++)for(let j=0;j<N;j++){const a=idx(l,R,j),b=idx(l,R,j+1),c=idx(l+1,R,j+1),d=idx(l+1,R,j);tri.push(a,b,c,a,c,d);}
for(const l of [0,layers]){const face=(a,b,c)=>{if(l===0)tri.push(a,c,b);else tri.push(a,b,c);};for(let j=0;j<N;j++){face(l*stride+R*N,idx(l,1,j),idx(l,1,j+1));for(let r=1;r<R;r++){face(idx(l,r,j),idx(l,r+1,j),idx(l,r+1,j+1));face(idx(l,r,j),idx(l,r+1,j+1),idx(l,r,j+1));}}}
 // Strip unreferenced internal vertices.
const used=[...new Set(tri)],mapping=new Map(used.map((id,i)=>[id,i])),vv=used.flatMap(i=>v.slice(i*3,i*3+3)),ww=used.map(i=>weights[i]);for(let i=0;i<tri.length;i++)tri[i]=mapping.get(tri[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
let vol=0;const origin=vv.slice(0,3),pt=i=>sub(vv.slice(i*3,i*3+3),origin);for(let i=0;i<tri.length;i+=3){const [a,b,c]=tri.slice(i,i+3).map(pt);vol+=dot(a,cross(b,c))/6;}if(vol<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];vol=-vol;}
const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}assert([...edges.values()].every(([n,w])=>n===2&&w===0),'disc topology');assert(vol>0&&vv.every(Number.isFinite));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})'),{lowerBodyFieldData}=vm.runInNewContext(fs.readFileSync('lower-body-field-data.js','utf8')+'\n;({lowerBodyFieldData})');
const fields=lowerBodyFieldData.filter(f=>[0,101].includes(f[0])).map(([id,o,n,b64,step=2,quant=.125])=>{const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);return {id,o,n,d,step,quant};});assert.equal(fields.length,2);
let residual=0;for(let i=0;i<tri.length;i+=3){const a=vv.slice(tri[i]*3,tri[i]*3+3),b=vv.slice(tri[i+1]*3,tri[i+1]*3+3),c=vv.slice(tri[i+2]*3,tri[i+2]*3+3);for(const p of [a,b,c,a.map((x,k)=>(x+b[k]+c[k])/3)])for(const f of fields)residual=Math.max(residual,-sdfSample(f,...p));}
assert(residual<=.3,'disc SDF residual '+residual);
fs.writeFileSync('articular-c15-shells/pubic-disc.json',JSON.stringify({method:'opposing cartilage ray envelope; experimental fibrocartilage geometry',units:'mm',mesh:{id:'pubic-disc',bone:0,other:101,v:vv,tri,weights:ww,restVolume:vol},audit:{residualMm:residual,footprintSamples:valid.length}}));
console.log('C15_DISC '+JSON.stringify({vertices:vv.length/3,triangles:tri.length/3,volumeMm3:vol,residualMm:residual,footprintSamples:valid.length}));
