// Experimental disc geometry derived from BodyParts3D bone meshes, CC BY 4.0.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const p=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push(p);}const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const t of ts)for(const p of t)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}const m={ts,lo,hi};meshes.set(id,m);return m;}
function ray(m,x,y){const z=[];for(const [a,b,c] of m.ts){const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],d=ux*vy-uy*vx;if(Math.abs(d)<1e-9)continue;const dx=x-a[0],dy=y-a[1],u=(dx*vy-dy*vx)/d,v=(ux*dy-uy*dx)/d;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)z.push(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));}return z.sort((a,b)=>a-b);}

// C11: experimental socket-rim candidates, not segmented clinical labra.
const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
function hit(ts,o,d){let best=Infinity;for(const [a,b,c] of ts){const e=sub(b,a),f=sub(c,a),h=cross(d,f),det=dot(e,h);if(Math.abs(det)<1e-8)continue;const q=sub(o,a),u=dot(q,h)/det;if(u<0||u>1)continue;const g=cross(q,e),v=dot(d,g)/det;if(v<0||u+v>1)continue;const t=dot(f,g)/det;if(t>0&&t<best)best=t;}return best;}
// Shoulder labrum: use the outer closed boundary of the existing scapular
// articular candidate patch, rather than inventing a missing radial sample.
function shoulderBoundary(bone,p,axis,opponent){
 const data=JSON.parse(fs.readFileSync('articular-data.json','utf8')),m=data.meshes.find(x=>x.bone===bone&&x.joint==='shoulder');assert(m,'missing scapular patch');
 const n=m.baseVertexCount,point=i=>m.v.slice(i*3,i*3+3),edges=new Map();
 for(let i=0;i<m.tri.length;i+=3){const t=m.tri.slice(i,i+3);if(t.some(x=>x>=n))continue;for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);if(!edges.has(k))edges.set(k,[]);edges.get(k).push([a,b]);}}
 const graph=new Map();for(const e of edges.values())if(e.length===1){const [a,b]=e[0];for(const [x,y] of [[a,b],[b,a]]){if(!graph.has(x))graph.set(x,[]);graph.get(x).push(y);}}
 assert([...graph.values()].every(x=>x.length===2),'non-manifold patch boundary');
 const seen=new Set(),loops=[];const u=unit(cross([0,0,1],axis)),v=cross(axis,u);
 for(const seed of graph.keys()){if(seen.has(seed))continue;const arr=[];let cur=seed,prev=-1;do{assert(!seen.has(cur),'invalid loop');seen.add(cur);arr.push(point(cur));const next=graph.get(cur).find(x=>x!==prev);prev=cur;cur=next;}while(cur!==seed);const area=Math.abs(arr.reduce((s,a,i)=>{const b=arr[(i+1)%arr.length];return s+dot(sub(a,p),u)*dot(sub(b,p),v)-dot(sub(a,p),v)*dot(sub(b,p),u);},0))/2;loops.push({arr,area});}
 const loop=loops.sort((a,b)=>b.area-a.area)[0];assert(loop&&loop.area>150,'no substantial glenoid boundary');
 const roots=loop.arr,N=roots.length,center=mul(roots.reduce(add,[0,0,0]),1/N),verts=[],tri=[],radii=[];let bad=0;
 for(let j=0;j<N;j++){const root=roots[j],rad=unit(sub(sub(root,center),mul(axis,dot(sub(root,center),axis))));radii.push(Math.hypot(...sub(root,center)));
 // Narrow cross section near the source patch edge. A short ray toward the
 // humeral head bounds the protrusion; report restricted clearances.
 const clear=hit(opponent,add(root,mul(axis,.12)),axis),h=Math.min(2.5,Number.isFinite(clear)?clear-.2:2.5);if(h<.35)bad++;const height=Math.max(.15,h);
 for(const [dr,da] of [[-.5,.06],[.5,.06],[.30,height],[-.35,height*.55]])verts.push(...add(add(root,mul(rad,dr)),mul(axis,da)));
 }
 for(let j=0;j<N;j++)for(let k=0;k<4;k++){const a=j*4,b=((j+1)%N)*4,l=(k+1)%4;tri.push(a+k,b+k,b+l,a+k,b+l,a+l);}
 return {verts,tri,radii,bad,N,area:loop.area};
}
const out=[],issues=[];
for(const [id,bone,opponent,p,side,hip] of [['left:shoulder',92,77,[158,-76,1312],1,false],['right:shoulder',186,172,[-158,-76,1312],-1,false],['left:hip',101,74,[87.8,-78.9,811.2],1,true],['right:hip',0,169,[-87.4,-79,811.4],-1,true]]){
 const A=mesh(bone),B=mesh(opponent),axis=unit([side,hip?-.18:-.1,hip?-.25:0]),u=unit(cross([0,0,1],axis)),v=cross(axis,u),limit=hip?43:39,near=A.ts.filter(t=>t.some(q=>Math.hypot(...sub(q,p))<limit+12)),opp=B.ts.filter(t=>t.some(q=>Math.hypot(...sub(q,p))<limit+12)),N=64;
 let verts=[],tri=[],radii=[],bad=0,sections=N;
 if(!hip){const shell=shoulderBoundary(bone,p,axis,opp);({verts,tri,radii,bad}=shell);sections=shell.N;console.log(JSON.stringify({id,source:'closed scapular patch boundary',sections,projectedAreaMm2:shell.area,lowClearanceSamples:bad}));if(bad>sections*.15){issues.push({id,reason:'insufficient sampled head clearance',bad,sections});continue;}}
 else {
 // Scan socket depth on rays parallel to its outward axis. Rim candidates lie
 // near the transition between recessed socket and surrounding shallower bone.
 const samples=[];for(let j=0;j<N;j++){const t=2*Math.PI*j/N,rad=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),row=[];for(let r=hip?9:2;r<=limit;r+=.5){const o=add(add(p,mul(rad,r)),mul(axis,45)),d=hit(near,o,mul(axis,-1));if(Number.isFinite(d)&&d<85)row.push({r,d,q:add(o,mul(axis,-d))});}samples.push({rad,row});}
 const choices=samples.map(({row})=>{let best=null;for(let j=2;j<row.length-2;j++){const a=row[j-2],b=row[j],c=row[j+2];if(c.r-a.r>3.1||b.r<(hip?13:5)||b.r>(hip?35:30))continue;const score=(a.d-c.d)/3;if(!best||score>best.score)best={...b,score};}return best;});
 if(!hip){
 const known=choices.filter(Boolean).map(q=>q.r).sort((a,b)=>a-b);
 if(known.length<N*.65){issues.push({id,reason:'insufficient observed rim anchors',valid:known.length});continue;}
 const median=known[Math.floor(known.length/2)];
 const surface=near.flat().map(q=>{const d=sub(q,p);return {q,r:Math.hypot(dot(d,u),dot(d,v)),theta:Math.atan2(dot(d,v),dot(d,u)),depth:dot(d,axis)};}).filter(q=>q.r>=Math.max(3,median-9)&&q.r<=median+9&&Math.abs(q.depth)<40);
 const observed=choices.slice();
 for(let j=0;j<N;j++){if(choices[j])continue;
  let left=1,right=1;while(!observed[(j-left+N)%N]&&left<N)left++;while(!observed[(j+right)%N]&&right<N)right++;
  const r=(observed[(j-left+N)%N].r*right+observed[(j+right)%N].r*left)/(left+right),row=samples[j].row;
  const local=row.filter(q=>Math.abs(q.r-r)<=7);
  if(local.length){choices[j]=local.reduce((a,b)=>Math.abs(a.r-r)<Math.abs(b.r-r)?a:b);continue;}
  // Use measured scapular surface vertices, not invented ray intersections.
  const t=2*Math.PI*j/N,delta=q=>Math.abs(Math.atan2(Math.sin(q.theta-t),Math.cos(q.theta-t)));
  const candidates=surface.filter(q=>delta(q)<.55);
  // Search actual triangles in the local angular sector, including edge interiors.
  for(const tri of near){for(let e=0;e<3;e++){const a=tri[e],b=tri[(e+1)%3];for(const w of [.25,.5,.75]){const pt=add(a,mul(sub(b,a),w)),d=sub(pt,p),q={q:pt,r:Math.hypot(dot(d,u),dot(d,v)),theta:Math.atan2(dot(d,v),dot(d,u)),depth:dot(d,axis)};if(delta(q)<.35&&Math.abs(q.r-r)<12&&Math.abs(q.depth)<40)candidates.push(q);}}}
  
  if(candidates.length){const q=candidates.reduce((a,b)=>Math.abs(a.r-r)+20*delta(a)<Math.abs(b.r-r)+20*delta(b)?a:b);choices[j]={r:q.r,q:q.q,d:45-q.depth};}
 }
 // Last isolated missing sector: project the interpolated rim position onto a real local triangle.
 for(let j=0;j<N;j++){if(choices[j])continue;const a=choices[(j+N-1)%N],b=choices[(j+1)%N];if(!a||!b)continue;const target=mul(add(a.q,b.q),.5);let best=null;
 for(const tri of near){const [A,B,C]=tri;for(let i=0;i<=12;i++)for(let k=0;k<=12-i;k++){const pt=add(A,add(mul(sub(B,A),i/12),mul(sub(C,A),k/12))),dist=Math.hypot(...sub(pt,target));if(!best||dist<best.dist)best={pt,dist};}}
 if(best&&best.dist<=8){const d=sub(best.pt,p);choices[j]={q:best.pt,r:Math.hypot(dot(d,u),dot(d,v)),d:45-dot(d,axis)};console.log(JSON.stringify({id,projectedSector:j,projectionDistanceMm:best.dist}));}
 }
 console.log(JSON.stringify({id,observedRays:known.length,recovered:choices.filter(Boolean).length-known.length}));
 }if(choices.some(q=>!q)){issues.push({id,reason:'incomplete rim ray coverage',valid:choices.filter(Boolean).length});continue;}
 const median=choices.map(q=>q.r).sort((a,b)=>a-b)[N/2];
 for(let j=0;j<N;j++){const {rad,row}=samples[j],r=Math.max(median-5,Math.min(median+5,choices[j].r)),q=hip?row.reduce((a,b)=>Math.abs(a.r-r)<Math.abs(b.r-r)?a:b):choices[j];radii.push(q.r);const root=q.q,clear=hit(opp,add(root,mul(axis,.15)),axis),h=Math.min(hip?4:3,Number.isFinite(clear)?clear-.3:hip?4:3);if(h<.35){bad++;}const height=Math.max(.15,h);for(const [dr,da] of [[-.85,.08],[.85,.08],[.45,height],[-.65,height*.55]])verts.push(...add(add(root,mul(rad,dr)),mul(axis,da)));}
 if(bad>N*.15){issues.push({id,reason:'insufficient sampled head clearance',bad});continue;}
 for(let j=0;j<N;j++){const a=j*4,b=((j+1)%N)*4;for(let k=0;k<4;k++){const l=(k+1)%4;tri.push(a+k,b+k,b+l,a+k,b+l,a+l);}}
 }
 let volume=0;const o=verts.slice(0,3);for(let i=0;i<tri.length;i+=3){const a=sub(verts.slice(tri[i]*3,tri[i]*3+3),o),b=sub(verts.slice(tri[i+1]*3,tri[i+1]*3+3),o),c=sub(verts.slice(tri[i+2]*3,tri[i+2]*3+3),o);volume+=dot(a,cross(b,c))/6;}if(volume<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];volume=-volume;}assert(volume>0&&verts.every(Number.isFinite));const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),q=edges.get(key)||[0,0];q[0]++;q[1]+=a<b?1:-1;edges.set(key,q);}assert([...edges.values()].every(([n,w])=>n===2&&w===0));out.push({id,bone,opponent,v:verts,tri,restVolume:volume});console.log(JSON.stringify({id,volume,radius:[Math.min(...radii),Math.max(...radii)],lowClearanceSamples:bad}));
}
fs.mkdirSync('labrum-output',{recursive:true});fs.writeFileSync('labrum-output/labrum-data.json',JSON.stringify({units:'mm',method:'experimental socket-depth transition rim; requires anatomical review',meshes:out,issues}));fs.writeFileSync('labrum-output/ATTRIBUTION.txt','BodyParts3D, © The Database Center for Life Science, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/; derived experimental geometry.\n');console.log(JSON.stringify({accepted:out.length,issues}));assert.equal(out.length,4,JSON.stringify(issues));
