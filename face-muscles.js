// M21: original low-poly facial muscle proxies. No skin scan or physiological force solver.
// Bone origins sampled from BodyParts3D 4.0 (FJ3287, FJ3392, FJ3269, FJ3375, FJ3289),
// DBCLS, CC BY 4.0. Soft-tissue positions are provisional.
// Anatomy: https://www.ncbi.nlm.nih.gov/sites/books/NBK603755/table/article-156219.table1/
const AnatomyFaceMuscles=(()=>{
 const defs=[
 ['left',1,[50.335,-150.493,1501.04],[37.883,-157.889,1498.91],[17.614,-167.821,1486.34],[23.646,-156.564,1436.24]],
 ['right',-1,[-51.281,-151.038,1500.09],[-38.614,-158.657,1498.41],[-18.893,-168.276,1491.95],[-23.951,-157.217,1435.69]]
 ];
 const profiles=defs.flatMap(([side,sign,major,minor,levator,depressor])=>[
 {id:side+'-zygomaticus-major',group:'cheek',side,sign,A:major,target:'corner',width:4.2,depth:1.55,jaw:0},
 {id:side+'-zygomaticus-minor',group:'cheek',side,sign,A:minor,target:'upper-lateral',width:2.6,depth:1.15,jaw:0},
 {id:side+'-levator-labii',group:'cheek',side,sign,A:levator,target:'upper-medial',width:3.1,depth:1.2,jaw:0},
 {id:side+'-depressor-anguli',group:'cheek',side,sign,A:depressor,target:'corner',width:5.0,depth:1.4,jaw:1}
 ]);
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),scale=(a,w)=>a.map(x=>x*w),mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),length=a=>Math.hypot(...a),unit=a=>scale(a,1/(length(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>x*x*(3-2*x);
 const frame=(F,p)=>F[0].map((x,k)=>x+p[0]*F[1][k]+p[1]*F[2][k]+p[2]*F[3][k]);
 const identity=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
 // Modiolus and lip landmarks shared between strips and perioral ring.
 function landmarks(H,J,smile,pucker=0){
  const u=clamp(smile),q=clamp(pucker),nodes={};for(const [side,sign] of defs){
   const make=(x,y,z,jaw,dx=0,dz=0)=>{const p=[sign*(x+dx*u-x*.19*q),y-u*.6-3.5*q,z+dz*u];return mix(frame(H,p),frame(J,p),jaw);};
   nodes[side]={corner:make(25,-183,1461,.40,4,5), 'upper-lateral':make(16,-185,1465,.08,2,2.4),'upper-medial':make(8,-187,1465,.03,.7,1.8)};
  }
  nodes.top=frame(H,[0,-188-3.5*q,1466+1.5*u+q]);nodes.bottom=frame(J,[0,-186-3.5*q,1457-q]);return nodes;
 }
 function pack(p,f){const n=new Float32Array(p.length),out=new Float32Array(p.length*2);let volume=0;for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3,pa=Array.from(p.subarray(a,a+3)),v=cross(sub(Array.from(p.subarray(b,b+3)),pa),sub(Array.from(p.subarray(c,c+3)),pa));volume+=pa.reduce((s,x,k)=>s+x*v[k],0)/6;for(const j of [a,b,c])for(let k=0;k<3;k++)n[j+k]+=v[k];}const sign=volume<0?-1:1;for(let i=0;i<p.length;i+=3){out.set(p.subarray(i,i+3),i*2);out.set(scale(unit(Array.from(n.subarray(i,i+3))),sign),i*2+3);}return {out,volume:Math.abs(volume)};}
 function indices(R,N,closed){const f=[];for(let i=0;i<(closed?R:R-1);i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=((i+1)%R)*N+j,d=((i+1)%R)*N+(j+1)%N;f.push(a,b,c,b,d,c);}if(!closed)for(let j=0;j<N;j++)f.push(R*N,(j+1)%N,j,R*N+1,(R-1)*N+j,(R-1)*N+(j+1)%N);return new Uint16Array(f);}
 const stripF=indices(13,10,false),ringF=indices(40,10,true);
 function strip(m,H,J,nodes){const a=frame(m.jaw?J:H,m.A),b=nodes[m.side][m.target],axis=unit(sub(b,a)),u=unit(cross(scale(H[2],-1),axis)),v=unit(cross(axis,u)),p=new Float32Array(132*3),rest=landmarks(identity,identity,0)[m.side][m.target],ratio=length(sub(b,a))/Math.max(1,length(sub(rest,m.A))),gain=Math.max(.85,Math.min(1.18,1/Math.sqrt(Math.max(.5,ratio))));
  for(let i=0;i<13;i++){const t=i/12,bulge=Math.sin(Math.PI*t),c=add(mix(a,b,t),scale(H[2],-1.5*bulge));const w=(.22+.78*bulge)*m.width*gain,d=(.40+.60*bulge)*m.depth*gain;
   for(let j=0;j<10;j++){const q=j*2*Math.PI/10;p.set(add(c,add(scale(u,w*Math.cos(q)),scale(v,d*Math.sin(q)))),(i*10+j)*3);}}
  p.set(a,390);p.set(b,393);return {...pack(p,stripF),ratio,a,b};
 }
 function ring(points,width,depth,forward){const p=new Float32Array(400*3);for(let i=0;i<40;i++){const c=points[i],t=unit(sub(points[(i+1)%40],points[(i+39)%40])),u=unit(cross(forward,t)),v=unit(cross(t,u));for(let j=0;j<10;j++){const q=j*2*Math.PI/10;p.set(add(c,add(scale(u,width*Math.cos(q)),scale(v,depth*Math.sin(q)))),(i*10+j)*3);}}return pack(p,ringF);}
 // Interpolate four shared anchors with smooth tangents, no independent corner movement.
 function lipRing(nodes,H=identity){const a=[nodes.left.corner,nodes.top,nodes.right.corner,nodes.bottom],points=[];for(let i=0;i<40;i++){const q=i/10,k=Math.floor(q),t=q-k,p0=a[(k+3)%4],p1=a[k],p2=a[(k+1)%4],p3=a[(k+2)%4];points.push(p1.map((x,j)=>.5*((2*x)+(-p0[j]+p2[j])*t+(2*p0[j]-5*x+4*p2[j]-p3[j])*t*t+(-p0[j]+3*x-3*p2[j]+p3[j])*t*t*t)));}return ring(points,2.9,1.5,scale(H[2],-1));}
 function eyeRing(H,center,closure){const b=clamp(closure),points=Array.from({length:40},(_,i)=>{const q=i*2*Math.PI/40;return frame(H,[center[0]+(17-.8*b)*Math.cos(q),center[1]-10.2,center[2]+(13.2-2*b)*Math.sin(q)]);});return ring(points,3.0,1.25,scale(H[2],-1));}

// M22: front-facing skin patch sampled at 5 mm from BodyParts3D FJ2810 (Skin).
// Original mesh: DBCLS, BodyParts3D 4.0, CC BY 4.0. Modified: ray sampling,
// quantization to 1 mm, cropped patch, omitted orbit gaps and approximate mouth aperture.
// Not a full head, not an anatomically validated skin or elasticity solver.
const skinSamples='/6mak46KhYB5TktJSEhISUtQe4GGi5CUnP////+ak46Jg1pPSkdFQ0NERUdLUX2Fio+VnP////+ak42HXFNNSEVDQkFCQ0ZJTlWAiY+UnP////+ZkoxgV1FNSUZDQkFCREZKTlNZhI2UnP////+ZkmdaVVBNSUZEQ0NDRUdKTlJWXIqUm/////+ZkF5YU1BMSUdFRENERUdKTVBUWWCTm/////+ZYltWUk5LR0RDQUFCQ0VITE9TV1xlm/////9oXlhTUE1KRkJAPz4/QUNHS05RVVlgbP///3NkW1ZRTk1MSENBPz8/QUVJTE1PUlddZ////21hWlRPTUtJRkI/PTw+QENHSkxNUFVcZHL//2pgWVNOS0lGQj48Ozs7PT9DR0lMT1RaYm7//2lfWFJOS0hFQj88Ozs7PT9CRklLT1RaYWz/eWheV1JOS0hGQkA9Ojo7PkBDRklLT1NZYGv/d2deV1FNSkhGQz45NDM3OkBER0hLTlNYYGr/dWddVlFNSkdGQjcyLi4uMzpDRkhLTlJYX2qBdGddVlFNSkhFQTcxLS0uMjlCRkhLTlJYYGp7dGdeV1JOS0lGQjs0Ly4vNj1DR0lMT1NZYGp5c2dfWVRQTUtIRD84MjEzOkFFSUtOUVVaYWp3cmdgWlZSUE5MSEI8NjU3PkNJTE5RU1dcYWp2cmhhXFlVUlFPTUU+ODc5QEhOUFFTV1pdYmp2c2hiXVr/////UUxBOzo8Q05S/////1teY2t2dGlhXVr/////VFBEPj0/R1FW/////1teY2t4dWhfWldVVVRUU05HQUBCSVBTVFVVVVdbYWt6d2ddV1NRUFBQTkxHQ0JDSE1PUFBQUVRYX2t8eGZbVE9NTEtLSkhGRENERklKS0tMTlBWXmp9eGZaUk1KSEdHRkVEQ0NDREVGR0dJS05UXWp+eGZaUkxJRkVERENDQ0NDQ0RERUVHSU1TXGp9eGdaU01JR0VERENDQkJCQ0NEREVHSk9VXWp9d2dcVU9LSEZFRENDQkJCQ0NERUdJTFFWXmp9eGhdV1FNSkhGRERDQ0NDQ0RFRkhLTlNYX2t9eGhfWFNPTElHRUREREREREVGSEpNUFVaYWx9eWpgWlVRTktJR0ZFRUVFRUZHSUxOUldcYm59emxiXFdTT01KSUhHR0dHR0hJS01QVFleZG9+fG9kXllVUU9MSklJSEhISUpLTU9SVlpgZ3J/fnFnYVxXVFFOTEtKSkpKS0tNT1FVWF1iaXSCgXRqY15aVlNQT01NTExMTU5PUVRXW19lbHeFhnhuZmFdWVZTUVBPT05PT1BRU1ZaXmJocHuL';
function skinTopology(){
 const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=[];let acc=0,bits=0;
 for(const c of skinSamples){const n=abc.indexOf(c);if(n<0)continue;acc=(acc<<6)|n;bits+=6;if(bits>=8){bits-=8;bytes.push((acc>>>bits)&255);}}
 if(bytes.length!==27*37)throw Error('M22 skin sample length');
 const f=[],v=[],map=new Map(),W=27,Z=37;
 const point=i=>[-65+5*(i%W),bytes[i]-250,1415+5*Math.floor(i/W)];
 function triangle(a,b,c){if([a,b,c].some(i=>bytes[i]===255))return;
  const p=[a,b,c].map(point),x=p.reduce((n,a)=>n+a[0]/3,0),z=p.reduce((n,a)=>n+a[2]/3,0);
  // Only a narrow artificial aperture, distinct from the original atlas orbit gaps.
  if((x/24)**2+((z-1461)/4.5)**2<1)return;
  if(Math.max(...p.map(a=>a[1]))-Math.min(...p.map(a=>a[1]))>35)return;
  for(const i of [a,b,c]){if(!map.has(i)){map.set(i,v.length/3);v.push(...point(i));}f.push(map.get(i));}
 }
 for(let z=0;z<Z-1;z++)for(let x=0;x<W-1;x++){const a=z*W+x,b=a+1,c=a+W,d=c+1;triangle(a,b,c);triangle(b,d,c);}
 return {v:new Float32Array(v),f:new Uint16Array(f),source:'BodyParts3D FJ2810'};
}
const jawWeight=p=>smooth(clamp((1490-p[2])/60));
function skinControls(){
 const n=landmarks(identity,identity,0),list=[];
 for(const side of ['left','right'])for(const key of ['corner','upper-lateral','upper-medial'])list.push({side,key,p:n[side][key],radius:key==='corner'?34:22});
 list.push({key:'top',p:n.top,radius:20},{key:'bottom',p:n.bottom,radius:25});
 return list;
}
function prepareSkin(top){
 const controls=skinControls(),weights=new Float32Array(top.v.length/3*controls.length),jaw=new Float32Array(top.v.length/3);
 for(let i=0;i<top.v.length;i+=3){const p=Array.from(top.v.subarray(i,i+3));jaw[i/3]=jawWeight(p);let sum=0;
  for(let k=0;k<controls.length;k++){const a=controls[k],d=Math.hypot((p[0]-a.p[0]),(p[1]-a.p[1])*.7,(p[2]-a.p[2]));const w=smooth(clamp(1-d/a.radius));weights[i/3*controls.length+k]=w;sum+=w;}
  if(sum>1)for(let k=0;k<controls.length;k++)weights[i/3*controls.length+k]/=sum;
 }
 // M23: rest-edge constraints and region mobility. Outside the perioral region the
 // previous skinning targets are hard-pinned; near lip contours mobility is reduced.
 const map=new Map(),mobility=new Float32Array(top.v.length/3);
 for(let i=0;i<top.f.length;i+=3)for(let k=0;k<3;k++){let a=top.f[i+k],b=top.f[i+(k+1)%3];if(a>b)[a,b]=[b,a];const key=a+':'+b;if(!map.has(key)){a*=3;b*=3;map.set(key,{a,b,len:Math.hypot(top.v[a]-top.v[b],top.v[a+1]-top.v[b+1],top.v[a+2]-top.v[b+2])});}}
 for(let i=0;i<top.v.length;i+=3){const x=top.v[i],z=top.v[i+2],mouth=Math.hypot(x/45,(z-1461)/39),lip=Math.hypot(x/26,(z-1461)/7);mobility[i/3]=smooth(clamp((1.3-mouth)/.65))*(.5+.5*smooth(clamp((lip-.65)/.7)));}
 // M24: actual aperture boundary, not the entire perioral patch.
 const counts=new Map();for(let i=0;i<top.f.length;i+=3)for(let k=0;k<3;k++){let a=top.f[i+k],b=top.f[i+(k+1)%3];if(a>b)[a,b]=[b,a];const key=a+':'+b,old=counts.get(key)||{a,b,n:0};old.n++;counts.set(key,old);}
 const lipBoundary=[...new Set([...counts.values()].filter(e=>e.n===1).flatMap(e=>[e.a,e.b]))].filter(i=>Math.abs(top.v[i*3])<=30&&Math.abs(top.v[i*3+2]-1461)<=10);
 const lipWeights=new Float32Array(top.v.length/3),foldWeights=new Float32Array(top.v.length/3);
 for(let i=0;i<top.v.length;i+=3){const x=Math.abs(top.v[i]),z=top.v[i+2];let d=Infinity;for(const b of lipBoundary)d=Math.min(d,Math.hypot(top.v[i]-top.v[b*3],top.v[i+2]-top.v[b*3+2]));lipWeights[i/3]=smooth(clamp(1-d/12));
  const t=clamp((1491-z)/28),cx=17+15*t,dx=x-cx,window=Math.sin(Math.PI*t);foldWeights[i/3]=Math.max(0,window)*Math.exp(-.5*(dx/3.5)**2)*smooth(clamp(mobility[i/3]*2));}
 return {...top,controls,weights,jaw,edges:[...map.values()],mobility,lipBoundary,lipWeights,foldWeights};
}
function edgeStats(top,p){let min=Infinity,max=0,over2=0,underHalf=0;for(const {a,b,len} of top.edges){const q=Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])/len;min=Math.min(min,q);max=Math.max(max,q);over2+=q>2;underHalf+=q<.5;}return {min,max,over2,underHalf};}
function faceCross(p,a,b,c){const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2];return [y*Z-z*Y,z*X-x*Z,x*Y-y*X];}
function relaxSkin(top,p){
 const before=edgeStats(top,p),stats={before,after:before,passes:0,maxShift:0,maxLipShift:0,pinned:0,orientationRejected:0,accepted:false};
 for(const w of top.mobility)if(w===0)stats.pinned++;
 if(before.max<=1.5&&before.min>=.65)return stats;
 const target=p.slice(),q=Float64Array.from(p),mob=top.mobility;
 for(let pass=0;pass<24;pass++){
  for(const {a,b,len} of top.edges){const ma=mob[a/3],mb=mob[b/3],sum=ma+mb;if(sum<1e-8)continue;const x=q[b]-q[a],y=q[b+1]-q[a+1],z=q[b+2]-q[a+2],l=Math.hypot(x,y,z),goal=Math.max(.65*len,Math.min(1.5*len,l));if(l<1e-8||Math.abs(l-goal)<1e-5)continue;const k=.8*(l-goal)/l,wa=k*ma/sum,wb=k*mb/sum;q[a]+=x*wa;q[a+1]+=y*wa;q[a+2]+=z*wa;q[b]-=x*wb;q[b+1]-=y*wb;q[b+2]-=z*wb;}
  for(let i=0;i<q.length;i+=3){const x=q[i]-target[i],y=q[i+1]-target[i+1],z=q[i+2]-target[i+2],l=Math.hypot(x,y,z),k=Math.min(.965,14*mob[i/3]/Math.max(1e-8,l));q[i]=target[i]+x*k;q[i+1]=target[i+1]+y*k;q[i+2]=target[i+2]+z*k;}
 }
 stats.passes=24;
 // Reject face-normal reversals relative to the original posed patch, not an
 // absolute clinical self-intersection guarantee. Try a reduced correction.
 for(const blend of [1,.75,.5,.25]){const trial=Float32Array.from(q,(v,i)=>target[i]+(v-target[i])*blend);let bad=0;
  for(let i=0;i<top.f.length;i+=3){const a=top.f[i]*3,b=top.f[i+1]*3,c=top.f[i+2]*3,u=faceCross(target,a,b,c),v=faceCross(trial,a,b,c);if(Math.hypot(...v)<1e-6||u[0]*v[0]+u[1]*v[1]+u[2]*v[2]<=0)bad++;}
  if(bad){stats.orientationRejected+=bad;continue;}const after=edgeStats(top,trial);if(after.max>before.max+1e-6||after.min<before.min-1e-6||after.over2>before.over2)continue;
  p.set(trial);stats.after=after;stats.accepted=true;for(let i=0;i<p.length;i+=3){const d=Math.hypot(p[i]-target[i],p[i+1]-target[i+1],p[i+2]-target[i+2]);stats.maxShift=Math.max(stats.maxShift,d);if(Math.hypot(top.v[i]/26,(top.v[i+2]-1461)/7)<1)stats.maxLipShift=Math.max(stats.maxLipShift,d);}break;
 }
 return stats;
}
// M24: gently return the sampled lip edge toward its kinematic target and
// introduce a shallow bilateral crease in head-local depth. Accept only if
// the previous strain bounds and triangle orientation are preserved.
function facialDetail(top,p,target,H,smile=0,pucker=0){
 const before=edgeStats(top,p),stats={boundary:top.lipBoundary.length,lipBefore:0,lipAfter:0,foldVertices:0,foldDepth:0,accepted:false,blend:0,before,after:before};
 const error=q=>top.lipBoundary.reduce((sum,i)=>sum+Math.hypot(q[i*3]-target[i*3],q[i*3+1]-target[i*3+1],q[i*3+2]-target[i*3+2]),0)/Math.max(1,top.lipBoundary.length);
 stats.lipBefore=stats.lipAfter=error(p);
 const u=clamp(smile)*(1-.6*clamp(pucker)),q=p.slice();
 for(let i=0;i<p.length;i+=3){const m=top.mobility[i/3];if(!m)continue;const d=[target[i]-p[i],target[i+1]-p[i+1],target[i+2]-p[i+2]],l=Math.hypot(...d),w=Math.min(.35*top.lipWeights[i/3],2/Math.max(1e-8,l)),f=.70*u*top.foldWeights[i/3];for(let k=0;k<3;k++)q[i+k]+=d[k]*w+H[2][k]*f;}
 for(const blend of [1,.75,.5,.25,.125]){const trial=Float32Array.from(q,(v,i)=>p[i]+(v-p[i])*blend),after=edgeStats(top,trial);
  if(after.max>Math.min(2,before.max+.035)||after.min<Math.max(.5,before.min-.035)||after.over2>before.over2)continue;
  let bad=false;for(let i=0;i<top.f.length;i+=3){const a=top.f[i]*3,b=top.f[i+1]*3,c=top.f[i+2]*3,n=faceCross(p,a,b,c),v=faceCross(trial,a,b,c);if(Math.hypot(...v)<1e-6||n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<=0){bad=true;break;}}if(bad)continue;
  const e=error(trial);if(e>stats.lipBefore+.02)continue;
  if(!trial.some((v,i)=>v!==p[i]))break;
  p.set(trial);stats.accepted=true;stats.blend=blend;stats.after=after;stats.lipAfter=e;for(const w of top.foldWeights){const f=.70*u*w*blend;if(f>.05)stats.foldVertices++;stats.foldDepth=Math.max(stats.foldDepth,f);}break;
 }
 return stats;
}

// M25: existing bone SDF, bounded correction with strain and normal guards.
function skinBoneContact(top,p,fields){
 const valid=fields.filter(f=>f.contactOrigin&&f.contactAxes&&f.worldBounds),start=p.slice(),q=p.slice(),lip=new Set(top.lipBoundary);
 const stats={fields:valid.length,before:0,after:0,pinnedInside:0,corrected:0,maxBefore:0,maxAfter:0,maxShift:0,accepted:false};
 if(!valid.length)return stats;
 const distance=(f,a)=>{const d=sub(a,f.contactOrigin),v=f.contactAxes.map(ax=>ax.reduce((n,x,k)=>n+x*d[k],0));return sdfSample(f,...v);};
 const nearby=Array.from({length:p.length/3},(_,i)=>valid.filter(f=>f.worldBounds.every(([a,b],k)=>p[i*3+k]>=a-3&&p[i*3+k]<=b+3)));
 function measure(a){let count=0,max=0;for(let i=0;i<a.length;i+=3){const v=Array.from(a.subarray(i,i+3)),d=Math.max(0,...nearby[i/3].map(f=>-distance(f,v)));if(d>.5){count++;max=Math.max(max,d);}}return {count,max};}
 const prior=measure(start);stats.before=stats.after=prior.count;stats.maxBefore=stats.maxAfter=prior.max;
 if(!prior.count)return stats;
 for(let i=0;i<p.length;i+=3){const w=top.mobility[i/3],near=nearby[i/3],a=Array.from(start.subarray(i,i+3)),b=a.slice();if(!near.length)continue;
  const worst=v=>Math.max(0,...near.map(f=>-distance(f,v)));if(worst(a)<=.5)continue;
  if(!w){stats.pinnedInside++;continue;}
  const cap=Math.min(3*w,lip.has(i/3)?1:3);
  for(let pass=0;pass<4;pass++){let best=null,depth=.5;for(const f of near){const d=-distance(f,b);if(d>depth){const push=sdfPush(f,...b);if(push){depth=d;best=push;}}}if(!best)break;
   const candidate=add(b,scale(best,w)),delta=sub(candidate,a),l=length(delta),next=l>cap?add(a,scale(delta,cap/l)):candidate;if(worst(next)>=worst(b)-1e-5)break;for(let k=0;k<3;k++)b[k]=next[k];}
  q.set(b,i);
 }
 const bounds=edgeStats(top,start);
 for(const blend of [1,.75,.5,.25,.125]){const trial=Float32Array.from(q,(v,i)=>start[i]+(v-start[i])*blend),after=edgeStats(top,trial),m=measure(trial);
  if(m.count>prior.count||m.max>prior.max+1e-5||(m.count===prior.count&&m.max>=prior.max-1e-5))continue;
  if(after.max>Math.max(bounds.max,Math.min(2,bounds.max+.025))||after.min<Math.min(bounds.min,Math.max(.5,bounds.min-.025))||after.over2>bounds.over2)continue;
  let bad=false;for(let i=0;i<top.f.length;i+=3){const a=top.f[i]*3,b=top.f[i+1]*3,c=top.f[i+2]*3,u=faceCross(start,a,b,c),v=faceCross(trial,a,b,c);if(length(v)<1e-6||u.reduce((n,x,k)=>n+x*v[k],0)<=0){bad=true;break;}}if(bad)continue;
  p.set(trial);stats.accepted=true;stats.after=m.count;stats.maxAfter=m.max;for(let i=0;i<p.length;i+=3){const d=length(sub(Array.from(p.subarray(i,i+3)),Array.from(start.subarray(i,i+3))));if(d>1e-5){stats.corrected++;stats.maxShift=Math.max(stats.maxShift,d);}}break;
 }return stats;
}
// On-demand non-adjacent transverse triangle intersections. Coplanar excluded.
function segmentTriangle(a,b,p,q,r){const d=sub(b,a),e=sub(q,p),f=sub(r,p),h=cross(d,f),dot=(u,v)=>u.reduce((n,x,k)=>n+x*v[k],0),det=dot(e,h);if(Math.abs(det)<1e-8)return false;const inv=1/det,s=sub(a,p),u=inv*dot(s,h);if(u< -1e-7||u>1+1e-7)return false;const v=inv*dot(d,cross(s,e));if(v< -1e-7||u+v>1+1e-7)return false;const t=inv*dot(f,cross(s,e));return t>1e-7&&t<1-1e-7;}
function skinIntersectionAudit(top,p){
 const tris=[];for(let i=0;i<top.f.length;i+=3){const ids=Array.from(top.f.subarray(i,i+3)),v=ids.map(j=>Array.from(p.subarray(j*3,j*3+3))),lo=[0,1,2].map(k=>Math.min(...v.map(a=>a[k]))),hi=[0,1,2].map(k=>Math.max(...v.map(a=>a[k])));tris.push({id:i/3,ids,v,lo,hi});}
 tris.sort((a,b)=>a.lo[0]-b.lo[0]);let candidates=0,pairs=0;const examples=[];
 for(let i=0;i<tris.length;i++){const a=tris[i];for(let j=i+1;j<tris.length&&tris[j].lo[0]<=a.hi[0]+1e-6;j++){const b=tris[j];if(a.ids.some(k=>b.ids.includes(k))||[1,2].some(k=>a.hi[k]<b.lo[k]-1e-6||b.hi[k]<a.lo[k]-1e-6))continue;candidates++;let hit=false;for(let k=0;k<3&&!hit;k++)hit=segmentTriangle(a.v[k],a.v[(k+1)%3],...b.v)||segmentTriangle(b.v[k],b.v[(k+1)%3],...a.v);if(hit){pairs++;if(examples.length<20)examples.push([a.id,b.id]);}}}
 return {triangles:tris.length,candidates,pairs,examples,method:'nonadjacent transverse triangle intersections; coplanar and adjacent contacts excluded'};
}

function skinBuild(top,H,J,nodes,relax=true,expression=null,fields=[]){
 const delta=top.controls.map(a=>sub(a.side?nodes[a.side][a.key]:nodes[a.key],mix(frame(H,a.p),frame(J,a.p),jawWeight(a.p))));
 const p=new Float32Array(top.v.length);
 for(let i=0;i<p.length;i+=3){const a=Array.from(top.v.subarray(i,i+3)),q=mix(frame(H,a),frame(J,a),top.jaw[i/3]);for(let k=0;k<delta.length;k++){const w=top.weights[i/3*delta.length+k];for(let j=0;j<3;j++)q[j]+=w*delta[k][j];}p.set(q,i);}
 const target=expression?p.slice():null,tension=relax?relaxSkin(top,p):null,detail=expression?facialDetail(top,p,target,H,expression.smile,expression.pucker):null;
 const contact=skinBoneContact(top,p,fields);
 const n=new Float32Array(p.length),out=new Float32Array(p.length*2);let minRatio=Infinity,maxRatio=0,degenerate=0;
 for(let i=0;i<top.f.length;i+=3){const ix=[top.f[i]*3,top.f[i+1]*3,top.f[i+2]*3],a=ix.map(j=>Array.from(p.subarray(j,j+3))),r=ix.map(j=>Array.from(top.v.subarray(j,j+3))),c=cross(sub(a[1],a[0]),sub(a[2],a[0]));if(length(c)<1e-6)degenerate++;for(const j of ix)for(let k=0;k<3;k++)n[j+k]+=c[k];for(let j=0;j<3;j++){const k=(j+1)%3,ratio=length(sub(a[j],a[k]))/Math.max(1e-6,length(sub(r[j],r[k])));minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);}}
 for(let i=0;i<p.length;i+=3){out.set(p.subarray(i,i+3),i*2);out.set(unit(Array.from(n.subarray(i,i+3))),i*2+3);}
 return {out,minRatio,maxRatio,degenerate,tension,detail,contact};
}

 function create({gl,anchor,bindOffset,tint,baseBuffer,baseIndex,revision,lidState,eyeCenter,render,fieldRevision=()=>0,contactFields=()=>[]}){
  const make=id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)),H=make(46),J=make(102),matrix=f=>[f[0].now,...f.slice(1).map(a=>sub(a.now,f[0].now))];
  const meshes=[...profiles.map(p=>({id:p.id,group:p.group,profile:p,f:stripF})),{id:'orbicularis-oris',group:'mouth',f:ringF},...['left','right'].map(side=>({id:side+'-orbicularis-oculi',side,group:'eyes',f:ringF}))];
  let smile=0,pucker=0,localRev=0,last='',lastPose='',updates=0,eyeOnlyUpdates=0,lastNodes=null,skinVisible=false,skin=null,skinVB=null,skinIB=null,skinKey='',skinState=null,skinUpdates=0;
  function setSmile(x){if(!Number.isFinite(x))return false;const v=clamp(x);if(v!==smile||(v>0&&pucker>0)){smile=v;if(v>0)pucker=0;localRev++;render();}return true;}
  function setPucker(x){if(!Number.isFinite(x))return false;const v=clamp(x);if(v!==pucker||(v>0&&smile>0)){pucker=v;if(v>0)smile=0;localRev++;render();}return true;}
  function setSkin(v){skinVisible=!!v;render();return true;}
  function drawSkin(){if(!skinVisible)return;try{const key=revision()+'|'+localRev+'|'+fieldRevision();if(!skin){skin=prepareSkin(skinTopology());skinVB=gl.createBuffer();skinIB=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,skinIB);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,skin.f,gl.STATIC_DRAW);}if(key!==skinKey){const h=matrix(H),j=matrix(J),nodes=landmarks(h,j,smile,pucker);skinState=skinBuild(skin,h,j,nodes,true,{smile,pucker},contactFields());gl.bindBuffer(gl.ARRAY_BUFFER,skinVB);gl.bufferData(gl.ARRAY_BUFFER,skinState.out,gl.DYNAMIC_DRAW);skinKey=key;skinUpdates++;}if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraVisible==='function'&&typeof AnatomyRenderer.packedBounds==='function'){if(skin.cameraKey!==skinKey){skin.cameraBounds=AnatomyRenderer.packedBounds(skinState.out);skin.cameraKey=skinKey;}if(!AnatomyRenderer.cameraVisible(gl,skin.cameraBounds,skin.f.length/3))return;}gl.uniform3f(tint,.71,.50,.40);gl.bindBuffer(gl.ARRAY_BUFFER,skinVB);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,skinIB);gl.drawElements(gl.TRIANGLES,skin.f.length,gl.UNSIGNED_SHORT,0);}finally{gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);bindOffset(0);}}
  function draw(selection){const visible=meshes.filter(m=>!selection.size||selection.has('preview:head')||selection.has('face:'+m.group));if(!visible.length)return;try{
   const lid=lidState(),pose=revision()+'|'+localRev,key=pose+'|'+lid.revision;if(key!==last){const eyeOnly=pose===lastPose;const h=matrix(H),j=matrix(J),nodes=landmarks(h,j,smile,pucker);lastNodes=nodes;
    for(const m of meshes){if(eyeOnly&&m.group!=='eyes')continue;m.state=m.profile?strip(m.profile,h,j,nodes):m.group==='mouth'?lipRing(nodes,h):eyeRing(h,eyeCenter(m.side),lid.visible?lid.closure:0);if(!m.vb){m.vb=gl.createBuffer();m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.f,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,m.state.out,gl.DYNAMIC_DRAW);if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.packedBounds==='function')m.cameraBounds=AnatomyRenderer.packedBounds(m.state.out);}
    last=key;lastPose=pose;updates++;if(eyeOnly)eyeOnlyUpdates++;
   }
   gl.uniform3f(tint,.48,.30,.28);for(const m of visible){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,m.f.length/3))continue;gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.f.length,gl.UNSIGNED_SHORT,0);}
  }finally{gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);bindOffset(0);}}
  function auditSkin(){if(!skin||!skinState)return null;const p=new Float32Array(skin.v.length);for(let i=0;i<p.length;i+=3)p.set(skinState.out.subarray(i*2,i*2+3),i);return skinIntersectionAudit(skin,p);}
  return {draw,drawSkin,auditSkin,setSkin,isSkinVisible:()=>skinVisible,setSmile,setPucker,stats:()=>({models:meshes.length,vertices:8*132+3*400,triangles:8*stripF.length/3+3*ringF.length/3,smile,pucker,updates,eyeOnlyUpdates,nodes:lastNodes,skin:{visible:skinVisible,vertices:skin?skin.v.length/3:0,triangles:skin?skin.f.length/3:0,updates:skinUpdates,minEdgeRatio:skinState?.minRatio??null,maxEdgeRatio:skinState?.maxRatio??null,degenerate:skinState?.degenerate??null,tension:skinState?.tension??null,detail:skinState?.detail??null,contact:skinState?.contact??null,source:'BodyParts3D FJ2810, sampled front patch'},method:'M25 bounded bone SDF contact; on-demand transverse intersection audit; no clinical tissue model'})};
 }
 return {profiles,landmarks,strip,lipRing,eyeRing,stripF,ringF,skinTopology,prepareSkin,skinBuild,relaxSkin,edgeStats,facialDetail,skinBoneContact,skinIntersectionAudit,create};
})();
