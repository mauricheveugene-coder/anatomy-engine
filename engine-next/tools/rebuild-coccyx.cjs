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

const id=199,b=bones[id],endV=bones[id+1][6],endI=b[4]+b[5],oldV=endV-b[6],oldI=b[5],p=[],faces=[],keys=new Map();
function vertex(q){const k=q.join(',');if(!keys.has(k)){keys.set(k,p.length);p.push(q);}return keys.get(k);}
for(let i=b[4];i<endI;i+=3)faces.push([0,1,2].map(k=>vertex(point(b[6]+index.readUInt16LE((i+k)*2)))));
const orig=b.slice(2,4).map(q=>q.slice());
let V=p,F=faces;
for(let level=0;level<(faces.length===116?2:0);level++){const edges=new Map(),adj=V.map(()=>new Set());for(const [a,b,c] of F)for(const [x,y,z] of [[a,b,c],[b,c,a],[c,a,b]]){adj[x].add(y);adj[y].add(x);const k=Math.min(x,y)+':'+Math.max(x,y);if(!edges.has(k))edges.set(k,{x,y,op:[]});edges.get(k).op.push(z);}
const next=V.map((q,i)=>{const a=[...adj[i]],beta=a.length===3?3/16:3/(8*a.length);return q.map((x,k)=>x*(1-beta*a.length)+beta*a.reduce((s,j)=>s+V[j][k],0));});for(const e of edges.values()){assert.equal(e.op.length,2);e.i=next.length;next.push(V[e.x].map((x,k)=>.375*(x+V[e.y][k])+.125*(V[e.op[0]][k]+V[e.op[1]][k])));}
const mid=(a,b)=>edges.get(Math.min(a,b)+':'+Math.max(a,b)).i;const nf=[];for(const [a,b,c] of F){const x=mid(a,b),y=mid(b,c),z=mid(c,a);nf.push([a,x,z],[x,b,y],[z,y,c],[x,y,z]);}V=next;F=nf;}
// Restore source bounding dimensions after smoothing; preserve native alignment.
const lim=[0,1,2].map(k=>[Math.min(...V.map(q=>q[k])),Math.max(...V.map(q=>q[k]))]);
V=V.map(q=>q.map((x,k)=>Math.round(10*(orig[0][k]+(x-lim[k][0])/(lim[k][1]-lim[k][0])*(orig[1][k]-orig[0][k])))/10));
// Preserve the distal tip; shorten only the proximal region until the
// reconstructed surface clears the sacrum, using reciprocal sampled checks.
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const sacRow=JSON.parse(fs.readFileSync('sdf-regions/sacral.json','utf8')).find(r=>r[0]===195);
const [,so,sn,s64,ss=2,sqnt=.125]=sacRow,sbytes=Buffer.from(s64,'base64'),sd=new Int16Array(sbytes.length/2);for(let i=0;i<sd.length;i++)sd[i]=sbytes.readInt16LE(i*2);
const sac={o:so,n:sn,d:sd,step:ss,quant:sqnt};
const sacBone=bones[195],sacPts=[];for(let i=sacBone[4];i<sacBone[4]+sacBone[5];i++)sacPts.push(point(sacBone[6]+index.readUInt16LE(i*2)));
const makeTriangles=vs=>F.map(f=>{const v=f.map(i=>vs[i]);return {v,lo:[0,1,2].map(k=>Math.min(...v.map(q=>q[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(q=>q[k])))};});
const signed=(p,t)=>{const ray=[];hits(p[1]+.000137,p[2]+.000271,t,ray);ray.sort((a,b)=>a-b);const u=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);return Math.sqrt(nearest(p,t))*(u.length%2===0&&u.filter(x=>x>p[0]).length%2===1?-1:1);};
const original=V;let chosen=null;
for(let shift=0;shift<=9;shift+=.5){const candidate=original.map(q=>{const t=Math.max(0,Math.min(1,(q[2]-763)/20));return [q[0],q[1],Math.round((q[2]-shift*t*t*(3-2*t))*10)/10];});const tree=build(makeTriangles(candidate));let a=Infinity,b=Infinity;for(const p of candidate){if(p.some((v,i)=>v<so[i]||v>so[i]+(sn[i]-1)*ss))continue;a=Math.min(a,sdfSample(sac,...p));}for(const p of sacPts){if(p.some((v,i)=>v<tree.box[i][0]-2||v>tree.box[i][1]+2))continue;b=Math.min(b,signed(p,tree));}
console.log(JSON.stringify({proximalShiftMm:shift,minSacMm:a,minCocMm:b}));if(a>=.35&&b>=.35){chosen=candidate;break;}}
assert(chosen,'no acceptable proximal correction');V=chosen;
b[2]=[0,1,2].map(k=>Math.min(...V.map(q=>q[k])));b[3]=[0,1,2].map(k=>Math.max(...V.map(q=>q[k])));
const vbuf=Buffer.alloc(V.length*6),ibuf=Buffer.alloc(F.length*6);V.forEach((q,i)=>q.forEach((x,k)=>vbuf.writeInt16LE(Math.round(x*10),(i*3+k)*2)));F.flat().forEach((x,i)=>ibuf.writeUInt16LE(x,i*2));
const nr=Buffer.concat([packed.subarray(0,b[6]*6),vbuf,packed.subarray(endV*6)]).toString('base64'),ni=Buffer.concat([index.subarray(0,b[4]*2),ibuf,index.subarray(endI*2)]).toString('base64');
b[5]=F.length*3;for(let i=id+1;i<bones.length;i++){bones[i][4]+=b[5]-oldI;bones[i][6]+=V.length-oldV;}
let output=source.replace(raw,nr).replace(ix,ni);const re=/(const\s+bones\s*=\s*)\[[\s\S]*?\](?=\s*;)/;assert(re.test(output),'bones declaration');output=output.replace(re,(_,a)=>a+JSON.stringify(bones));fs.writeFileSync('skeleton-data.js',output);
const check=vm.runInNewContext(output+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});assert.equal(check.bones[id][5],F.length*3);assert.equal(check.raw,nr);assert.equal(check.ix,ni);
const ts=F.map(f=>{const v=f.map(i=>V[i]);return {v,lo:[0,1,2].map(k=>Math.min(...v.map(q=>q[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(q=>q[k])))};});const tree=build(ts),step=.5,quant=.0625,o=tree.box.map(([a])=>Math.floor(a/step)*step-2),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/step)+5),count=n.reduce((a,b)=>a*b,1),data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){const y=o[1]+step*j,z=o[2]+step*k,ray=[];hits(y+.000137,z+.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;for(let i=0;i<n[0];i++){const x=o[0]+step*i,inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1,d=Math.sqrt(nearest([x,y,z],tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(d/quant))),((i*n[1]+j)*n[2]+k)*2);}}
assert(negative>0&&ambiguous<n[1]*n[2]*.03);const path='sdf-regions/sacral.json',rows=JSON.parse(fs.readFileSync(path,'utf8'));const k=rows.findIndex(r=>r[0]===id);assert(k>=0);rows[k]=[id,o,n,data.toString('base64'),step,quant];fs.writeFileSync(path,JSON.stringify(rows));const mp='sdf-regions/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));manifest.regions.sacral.decodedBytes=rows.reduce((s,r)=>s+Buffer.from(r[3],'base64').length,0);fs.writeFileSync(mp,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({oldVertices:p.length,newVertices:V.length,oldTriangles:faces.length,newTriangles:F.length,bounds:tree.box,negative,ambiguous,grid:n,step}));
