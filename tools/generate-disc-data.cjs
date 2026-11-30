// Experimental disc geometry derived from BodyParts3D bone meshes, CC BY 4.0.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const chain=[24,8,11,14,17,19,5,7,10,13,16,18,20,21,22,1,2,3,4,6,9,12,15,195];
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const p=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push(p);}const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const t of ts)for(const p of t)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}const m={ts,lo,hi};meshes.set(id,m);return m;}
function ray(m,x,y){const z=[];for(const [a,b,c] of m.ts){const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],d=ux*vy-uy*vx;if(Math.abs(d)<1e-9)continue;const dx=x-a[0],dy=y-a[1],u=(dx*vy-dy*vx)/d,v=(ux*dy-uy*dx)/d;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)z.push(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));}return z.sort((a,b)=>a-b);}
const out=[],issues=[];
for(let i=0;i<chain.length-1;i++){const upper=chain[i],lower=chain[i+1],a=mesh(upper),b=mesh(lower),x0=Math.max(a.lo[0],b.lo[0]),x1=Math.min(a.hi[0],b.hi[0]),y0=Math.max(a.lo[1],b.lo[1]),y1=Math.min(a.lo[1]+(a.hi[1]-a.lo[1])*.48,b.lo[1]+(b.hi[1]-b.lo[1])*.48),maxGap=i<6?15:i<18?20:30;
function gap(x,y){const u=ray(a,x,y),l=ray(b,x,y);if(!u.length||!l.length)return null;const top=u[0],bottom=l[l.length-1];return top-bottom>.2&&top-bottom<maxGap?[bottom,top]:null;}
const valid=[];for(let x=x0;x<=x1;x+=2)for(let y=y0;y<=y1;y+=2){const g=gap(x,y);if(g)valid.push([x,y,...g]);}
if(valid.length<8){issues.push({upper,lower,valid:valid.length});continue;}
const cx0=valid.reduce((s,p)=>s+p[0],0)/valid.length,cy0=valid.reduce((s,p)=>s+p[1],0)/valid.length;
const centers=valid.slice().sort((a,b)=>(a[0]-cx0)**2+(a[1]-cy0)**2-(b[0]-cx0)**2-(b[1]-cy0)**2);
const N=40;let chosen=null;
for(const center of centers.slice(0,12)){const [cx,cy]=center,ring=[];for(let j=0;j<N;j++){const t=2*Math.PI*j/N,dx=Math.cos(t),dy=Math.sin(t);let last=[cx,cy,...gap(cx,cy)];for(let radius=.75;radius<45;radius+=.75){const x=cx+radius*dx,y=cy+radius*dy;if(y>y1||y<y0||x<x0||x>x1)break;const g=gap(x,y);if(!g)break;last=[x,y,...g];}ring.push(last);}const min=Math.min(...ring.map(p=>Math.hypot(p[0]-cx,p[1]-cy)));if(min>=2&&(!chosen||min>chosen.min))chosen={cx,cy,ring,min};}
if(!chosen){issues.push({upper,lower,valid:valid.length,reason:'no contiguous footprint'});continue;}
const {cx,cy,ring}=chosen,vertices=[],tri=[];
for(let layer=0;layer<=4;layer++){const w=layer/4;for(const p of ring){const x=cx+(p[0]-cx)*.94,y=cy+(p[1]-cy)*.94,g=gap(x,y);if(!g)throw Error('interior registration '+upper+'/'+lower);vertices.push(x,y,g[0]+w*(g[1]-g[0]),w);}}
for(let l=0;l<4;l++)for(let j=0;j<N;j++){const a=l*N+j,b=l*N+(j+1)%N,c=b+N,d=a+N;tri.push(a,b,c,a,c,d);}
const g=gap(cx,cy),bottom=vertices.length/4;vertices.push(cx,cy,g[0],0);const top=vertices.length/4;vertices.push(cx,cy,g[1],1);for(let j=0;j<N;j++)tri.push(bottom,(j+1)%N,j,top,4*N+j,4*N+(j+1)%N);
assert(vertices.every(Number.isFinite));const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}assert([...edges.values()].every(([n,w])=>n===2&&w===0));
out.push({id:bones[upper][0]+'/'+bones[lower][0],bone:lower,sternum:upper,v:vertices,tri,gap:g[1]-g[0]});console.log(JSON.stringify({upper,lower,valid:valid.length,radius:chosen.min,gap:g[1]-g[0]}));}
fs.mkdirSync('disc-output',{recursive:true});fs.writeFileSync('disc-output/disc-data.json',JSON.stringify({method:'experimental anterior-body vertical ray intersection, radial contiguous footprint, not clinical segmentation',units:'mm',meshes:out,issues}));fs.writeFileSync('disc-output/ATTRIBUTION.txt','BodyParts3D, © The Database Center for Life Science, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/; derived experimental intervertebral disc estimates.\n');console.log(JSON.stringify({accepted:out.length,issues}));assert.equal(out.length,23,JSON.stringify(issues));
