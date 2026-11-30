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




const {meshes:shells}=JSON.parse(fs.readFileSync('articular-c16-shells/articular-data.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','sternum','clavicles'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){if(![94,188,102,198,60,167].includes(id))continue;const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
const result=[],omitted=[];
for(const joint of ['temporomandibular','sternoclavicular'])for(const side of ['left','right']){try{
 const lower=joint==='temporomandibular'?102:198,upper=joint==='temporomandibular'?(side==='left'?94:188):(side==='left'?60:167);
 const ids=[lower,upper],sign=side==='left'?1:-1;
 const norm=p=>p.map(x=>x/Math.hypot(...p)),cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const N=40,R=4,L=4;
 const normals=joint==='temporomandibular'?[[0,0,1]]:[];
 if(joint==='sternoclavicular')for(const y of [0,-.25,.25,-.5,.5,-1,1])for(const z of [0,-.25,.25,-.5,.5,-1,1])normals.push(norm([sign,y,z]));
 let chosen=null;
 for(const n of normals){
 const u=joint==='temporomandibular'?[1,0,0]:norm(cross3([0,0,1],n)),w=cross3(n,u),basis=[n,u,w];
 const local=p=>basis.map(a=>dot(a,p)),world=p=>[0,1,2].map(k=>basis.reduce((sum,a,i)=>sum+a[k]*p[i],0));
 function outer(id){const m=shells.find(m=>m.bone===id&&m.joint===joint&&m.side===side);assert(m,'missing shell '+id);const ts=[];for(let i=0;i<m.tri.length;i+=3){const ii=m.tri.slice(i,i+3);if(ii.some(k=>k<m.baseVertexCount))continue;const v=ii.map(k=>local(m.v.slice(k*3,k*3+3)));ts.push({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});}return build(ts);}
 const a=outer(lower),b=outer(upper);
 const clear=p=>Math.min(...ids.map(id=>sdfSample(fields.get(id),...world(p))));
 function gap(y,z){const aa=[],bb=[];hits(y,z,a,aa);hits(y,z,b,bb);let best=null;
 for(const x of aa)for(const h of bb){const lo=x+.06,hi=h-.06,d=hi-lo;if(d<.35||d>8)continue;let ok=true;for(let q=0;q<=4;q++)if(clear([lo+(hi-lo)*q/4,y,z])<-.20){ok=false;break;}if(ok&&(!best||d<best[1]-best[0]))best=[lo,hi];}return best;}
 const min=[1,2].map(k=>Math.max(a.box[k][0],b.box[k][0])),max=[1,2].map(k=>Math.min(a.box[k][1],b.box[k][1])),valid=[];
 for(let y=min[0]+.1;y<max[0];y+=.35)for(let z=min[1]+.1;z<max[1];z+=.35)if(gap(y,z))valid.push([y,z]);
 if(valid.length<10)continue;
 const mean=[0,1].map(k=>valid.reduce((s,p)=>s+p[k],0)/valid.length),centers=valid.slice().sort((a,b)=>sq(sub(a,mean))-sq(sub(b,mean)));
 for(const [y,z] of centers.slice(0,100)){
 const ring=[];for(let j=0;j<N;j++){const t=2*Math.PI*j/N,dy=Math.cos(t),dz=Math.sin(t);let r=0;for(let h=.2;h<20;h+=.2){if(!gap(y+h*dy,z+h*dz))break;r=h;}ring.push(r*.9);}
 const area=ring.reduce((s,r)=>s+r*r,0);if(Math.min(...ring)<.6||chosen&&area<=chosen.best.area)continue;
 let interior=true;for(let r=1;r<=R&&interior;r++)for(let j=0;j<N;j++){const t=2*Math.PI*j/N,h=ring[j]*r/R;if(!gap(y+h*Math.cos(t),z+h*Math.sin(t))){interior=false;break;}}
 if(interior)chosen={best:{y,z,ring,area},gap,world,valid,normal:n};
 }
 }
 assert(chosen,'no contiguous footprint in tested joint planes');
 const {best,gap,world,valid,normal}=chosen;
 console.log('C16_DISC_PLANE '+JSON.stringify({joint,side,normal,areaEstimate:best.area*Math.PI/N}));
 const v=[],weights=[],tri=[],stride=N*R+1;
 function vertex(y,z,w){const g=gap(y,z);assert(g,'interior footprint gap');v.push(...world([g[0]+w*(g[1]-g[0]),y,z]));weights.push(w);}
 for(let l=0;l<=L;l++){for(let r=1;r<=R;r++)for(let j=0;j<N;j++){const t=2*Math.PI*j/N,h=best.ring[j]*r/R;vertex(best.y+h*Math.cos(t),best.z+h*Math.sin(t),l/L);}vertex(best.y,best.z,l/L);}
 const idx=(l,r,j)=>l*stride+(r-1)*N+(j+N)%N;
 for(let l=0;l<L;l++)for(let j=0;j<N;j++){const a=idx(l,R,j),b=idx(l,R,j+1),c=idx(l+1,R,j+1),d=idx(l+1,R,j);tri.push(a,b,c,a,c,d);}
 for(const l of [0,L]){const face=(a,b,c)=>l===0?tri.push(a,c,b):tri.push(a,b,c);for(let j=0;j<N;j++){face(l*stride+R*N,idx(l,1,j),idx(l,1,j+1));for(let r=1;r<R;r++){face(idx(l,r,j),idx(l,r+1,j),idx(l,r+1,j+1));face(idx(l,r,j),idx(l,r+1,j+1),idx(l,r,j+1));}}}
 const used=[...new Set(tri)],mapping=new Map(used.map((id,i)=>[id,i])),vv=used.flatMap(i=>v.slice(i*3,i*3+3)),ww=used.map(i=>weights[i]);for(let i=0;i<tri.length;i++)tri[i]=mapping.get(tri[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],origin=vv.slice(0,3),pt=i=>vv.slice(i*3,i*3+3);let vol=0,residual=0;
 const edges=new Map();for(let i=0;i<tri.length;i+=3){const t=tri.slice(i,i+3),p=t.map(pt);vol+=dot(sub(p[0],origin),cross(sub(p[1],origin),sub(p[2],origin)))/6;
 for(const q of [...p,p[0].map((x,k)=>(x+p[1][k]+p[2][k])/3)])residual=Math.max(residual,...ids.map(id=>-sdfSample(fields.get(id),...q)));
 for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}}
 assert([...edges.values()].every(([n,w])=>n===2&&w===0),'disc topology');if(vol<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];vol=-vol;}
 assert(vol>0&&vv.every(Number.isFinite));assert(residual<=.3,'disc SDF residual '+residual);
 const id=joint+':'+side;result.push({id,joint,side,bone:lower,other:upper,v:vv,tri,weights:ww,restVolume:vol});console.log('C16_DISC '+JSON.stringify({id,vertices:vv.length/3,triangles:tri.length/3,volumeMm3:vol,residualMm:residual,footprintSamples:valid.length}));
 }catch(e){omitted.push({joint,side,reason:e.message});}}
fs.writeFileSync('articular-c16-shells/joint-discs.json',JSON.stringify({method:'experimental contiguous gap envelope between articular shells',units:'mm',meshes:result,omitted}));
console.log('C16_DISCS '+JSON.stringify({accepted:result.length,omitted}));assert.equal(result.length,4,'incomplete disc inventory');
