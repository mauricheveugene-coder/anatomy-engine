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


const id=199,b=bones[id],endV=bones[id+1][6],endI=b[4]+b[5],oldV=endV-b[6],oldI=b[5];
const extract=id=>{const b=bones[id];return {v:Array.from({length:bones[id+1][6]-b[6]},(_,i)=>point(b[6]+i)),f:Array.from({length:b[5]/3},(_,i)=>[0,1,2].map(k=>index.readUInt16LE((b[4]+3*i+k)*2)))};};
const old=extract(id),sac=extract(195);
const top=old.v.filter(p=>p[2]>=b[3][2]-2),avg=k=>top.reduce((s,p)=>s+p[k],0)/top.length;
assert(top.length>0);
const center=[(sac.v.reduce((s,p)=>s+p[0],0)/sac.v.length),avg(1),b[3][2]];
const rings=[[0,0,3.8,2.1],[2,1.0,4.0,2.4],[5,2.6,3.4,2.2],[9,5.1,2.8,1.8],[13,8.2,2.0,1.25],[16,11.0,1.1,.75],[18,13.2,.5,.35]];
const N=12,F=[],base=[];
for(const [d,front,rx,ry] of rings)for(let k=0;k<N;k++){const a=2*Math.PI*k/N;base.push([center[0]+rx*Math.cos(a),center[1]-front+ry*Math.sin(a),center[2]-d]);}
base.push([center[0],center[1],center[2]+.3],[center[0],center[1]-14.0,center[2]-19]);
// Shorten the longitudinal centerline by 28%, keeping the proximal anchor and widths.
for(const p of base){p[1]=center[1]+(p[1]-center[1])*.72;p[2]=center[2]+(p[2]-center[2])*.72;}

for(let k=0;k<N;k++){const n=(k+1)%N;F.push([rings.length*N,k,n]);for(let j=0;j<rings.length-1;j++){const a=j*N+k,bb=j*N+n,c=a+N,d=bb+N;F.push([a,c,bb],[bb,c,d]);}F.push([rings.length*N+1,(rings.length-1)*N+n,(rings.length-1)*N+k]);}
const volume=(V)=>F.reduce((s,[a,b,c])=>{const u=sub(V[a],V[0]),v=sub(V[b],V[0]),w=sub(V[c],V[0]);return s+dot(u,[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]])/6},0);
if(volume(base)<0)F.forEach(f=>[f[1],f[2]]=[f[2],f[1]]);
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const row=JSON.parse(fs.readFileSync('sdf-regions/sacral.json','utf8')).find(r=>r[0]===195),[,so,sn,encoded,ss=2,sqnt=.125]=row,bytes=Buffer.from(encoded,'base64'),sd=new Int16Array(bytes.length/2);for(let i=0;i<sd.length;i++)sd[i]=bytes.readInt16LE(i*2);
const field={o:so,n:sn,d:sd,step:ss,quant:sqnt};
let V=null;
for(let shift=0;shift<=5;shift+=.25){const q=base.map(p=>p.map((x,k)=>Math.round(10*(x-(k===2?shift:0)))/10));const min=Math.min(...q.map(p=>sdfSample(field,...p)));if(min>=.35){V=q;break;}}
assert(V,'No safe attachment');assert(volume(V)>0);
const prior=JSON.parse(JSON.stringify(bones));
b[2]=[0,1,2].map(k=>Math.min(...V.map(q=>q[k])));b[3]=[0,1,2].map(k=>Math.max(...V.map(q=>q[k])));
const vbuf=Buffer.alloc(V.length*6),ibuf=Buffer.alloc(F.length*6);V.forEach((q,i)=>q.forEach((x,k)=>vbuf.writeInt16LE(Math.round(x*10),(i*3+k)*2)));F.flat().forEach((x,i)=>ibuf.writeUInt16LE(x,i*2));
const nr=Buffer.concat([packed.subarray(0,b[6]*6),vbuf,packed.subarray(endV*6)]).toString('base64'),ni=Buffer.concat([index.subarray(0,b[4]*2),ibuf,index.subarray(endI*2)]).toString('base64');
b[5]=F.length*3;for(let i=id+1;i<bones.length;i++){bones[i][4]+=b[5]-oldI;bones[i][6]+=V.length-oldV;}
let output=source.replace(raw,nr).replace(ix,ni);const re=/(const\s+bones\s*=\s*)\[[\s\S]*?\](?=\s*;)/;assert(re.test(output),'bones declaration');output=output.replace(re,(_,a)=>a+JSON.stringify(bones));fs.writeFileSync('skeleton-data.js',output);
const check=vm.runInNewContext(output+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});assert.equal(check.bones[id][5],F.length*3);assert.equal(check.raw,nr);assert.equal(check.ix,ni);

const pv=Buffer.from(check.raw,'base64'),pi=Buffer.from(check.ix,'base64');for(let i=0;i<bones.length;i++){if(i===id)continue;const a=prior[i],bb=check.bones[i];assert(packed.subarray(a[6]*6,(prior[i+1]?.[6]??packed.length/6)*6).equals(pv.subarray(bb[6]*6,(check.bones[i+1]?.[6]??pv.length/6)*6)));assert(index.subarray(a[4]*2,(a[4]+a[5])*2).equals(pi.subarray(bb[4]*2,(bb[4]+bb[5])*2)));}
const ts=F.map(f=>{const v=f.map(i=>V[i]);return {v,lo:[0,1,2].map(k=>Math.min(...v.map(q=>q[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(q=>q[k])))};});const tree=build(ts),step=.5,quant=.0625,o=tree.box.map(([a])=>Math.floor(a/step)*step-2),n=tree.box.map(([,b],k)=>Math.ceil((b-o[k])/step)+5),count=n.reduce((a,b)=>a*b,1),data=Buffer.alloc(count*2);let negative=0,ambiguous=0;
for(let j=0;j<n[1];j++)for(let k=0;k<n[2];k++){const y=o[1]+step*j,z=o[2]+step*k,ray=[];hits(y+.000137,z+.000271,tree,ray);ray.sort((a,b)=>a-b);const unique=ray.filter((x,i)=>!i||x-ray[i-1]>1e-6);if(unique.length%2)ambiguous++;for(let i=0;i<n[0];i++){const x=o[0]+step*i,inside=unique.length%2===0&&unique.filter(a=>a>x).length%2===1,d=Math.sqrt(nearest([x,y,z],tree))*(inside?-1:1);if(d<0)negative++;data.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(d/quant))),((i*n[1]+j)*n[2]+k)*2);}}
assert(negative>0&&ambiguous<n[1]*n[2]*.03);const path='sdf-regions/sacral.json',rows=JSON.parse(fs.readFileSync(path,'utf8'));const k=rows.findIndex(r=>r[0]===id);assert(k>=0);rows[k]=[id,o,n,data.toString('base64'),step,quant];fs.writeFileSync(path,JSON.stringify(rows));const mp='sdf-regions/manifest.json',manifest=JSON.parse(fs.readFileSync(mp,'utf8'));manifest.regions.sacral.decodedBytes=rows.reduce((s,r)=>s+Buffer.from(r[3],'base64').length,0);fs.writeFileSync(mp,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({oldVertices:oldV,newVertices:V.length,oldTriangles:oldI/3,newTriangles:F.length,bounds:tree.box,negative,ambiguous,grid:n,step}));

fs.mkdirSync('comparison',{recursive:true});fs.writeFileSync('comparison/meshes.json',JSON.stringify({sac,old,after:{v:V,f:F}}));
let h=fs.readFileSync('index.html','utf8').replaceAll('2.3.3','2.3.5').replace('· C13','· Short coccyx');fs.writeFileSync('index.html',h);
fs.writeFileSync('sw.js',fs.readFileSync('sw.js','utf8').replace('anatomy-2.3.3-c13','anatomy-2.3.5-short-coccyx'));
fs.writeFileSync('tools/audit-coccyx.cjs',fs.readFileSync('tools/audit-coccyx.cjs','utf8').replace('assert.equal(b.ts.length,1856)','assert.equal(b.ts.length,'+F.length+')'));
fs.writeFileSync('tests/browser-smoke.cjs',fs.readFileSync('tests/browser-smoke.cjs','utf8').replace('2\\.3\\.3 · C13','2\\.3\\.5 · Short coccyx'));
