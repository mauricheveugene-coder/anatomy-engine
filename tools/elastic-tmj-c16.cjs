// Offline constrained elastic correction of the two TMJ disc trajectories.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js'),V=require('../pubic-disc-engine.js');
const {meshes}=JSON.parse(fs.readFileSync('articular-c16-shells/joint-discs.json','utf8')),motion=JSON.parse(fs.readFileSync('tmj-disc-motion.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){if(![94,188,102].includes(id))continue;const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert.equal(fields.size,3);
const sub=(a,b)=>a.map((v,k)=>v-b[k]),add=(a,b)=>a.map((v,k)=>v+b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const pivot=Jaw.data.pivot,axis=Jaw.data.axis;
function rot(p,o,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}
const out=[];
for(const m of meshes.filter(m=>m.joint==='temporomandibular')){
 const fit=motion.meshes.find(f=>f.id===m.id),N=m.v.length/3,tri=Array.from({length:m.tri.length/3},(_,i)=>m.tri.slice(i*3,i*3+3)),adj=Array.from({length:N},()=>new Set());
 for(const t of tri)for(let k=0;k<3;k++){adj[t[k]].add(t[(k+1)%3]);adj[t[(k+1)%3]].add(t[k]);}
 const verts=Array.from({length:N},(_,i)=>m.v.slice(i*3,i*3+3)),rest=m.restVolume;
 const volume=p=>V.volume(p.flat(),m.tri);
 const sample=(q,p,id)=>sdfSample(fields.get(id),...(id===102?rot(sub(p,q.shift),pivot,-q.angle*Math.PI/180):p));
 const centroid=(p,t)=>[0,1,2].map(k=>(p[t[0]][k]+p[t[1]][k]+p[t[2]][k])/3);
 function audit(q,p,rigid){let max=0,flips=0,displacement=0;for(let i=0;i<N;i++){displacement=Math.max(displacement,Math.hypot(...sub(p[i],rigid[i])));for(const id of [102,m.other])max=Math.max(max,-sample(q,p[i],id));}for(const t of tri){for(const id of [102,m.other])max=Math.max(max,-sample(q,centroid(p,t),id));const normal=x=>cross(sub(x[t[1]],x[t[0]]),sub(x[t[2]],x[t[0]]));if(dot(normal(p),normal(rigid))<=0)flips++;}return {max,ratio:volume(p)/rest,flips,displacement};}
 const path=[];
 for(const a of fit.path){const q=Jaw.pose(a.angle),rigid=verts.map(p=>add(rot(p,fit.center,a.pitch*Math.PI/180),a.shift)),p=rigid.map(p=>p.slice());let best=p.map(v=>v.slice()),stats=audit(q,p,rigid),cost=Infinity;
 function push(v,id){const d=sample(q,v,id);if(d>=-.12)return [0,0,0];const h=.15,g=[0,1,2].map(k=>{const x=v.slice(),y=v.slice();x[k]+=h;y[k]-=h;return (sample(q,x,id)-sample(q,y,id))/(2*h);}),n=dot(g,g);if(n<1e-8)return [0,0,0];const s=Math.min(.18,(-.12-d)/Math.sqrt(n))/Math.sqrt(n);return g.map(x=>x*s);}
 for(let step=0;step<80;step++){
  const t=audit(q,p,rigid),score=100*Math.max(0,t.max-.27)**2+300*Math.max(0,Math.abs(t.ratio-1)-.015)**2+10*t.flips+.001*t.displacement*t.displacement;
  if(score<cost){best=p.map(v=>v.slice());stats=t;cost=score;}
  if(t.max<=.27&&Math.abs(t.ratio-1)<=.015&&!t.flips)break;
  const force=p.map(v=>add(push(v,102),push(v,m.other))),counts=new Float64Array(N).fill(1);
  for(const t of tri){const v=centroid(p,t),f=add(push(v,102),push(v,m.other));if(dot(f,f)<1e-12)continue;for(const i of t){force[i]=add(force[i],f);counts[i]++;}}
  const shift=p.map((v,i)=>sub(v,rigid[i])),c=[0,1,2].map(k=>p.reduce((s,v)=>s+v[k],0)/N),scale=Math.max(-.025,Math.min(.025,Math.cbrt(1/Math.max(.01,t.ratio))-1));
  for(let i=0;i<N;i++){const near=[...adj[i]],smooth=[0,1,2].map(k=>near.reduce((s,j)=>s+shift[j][k],0)/near.length-shift[i][k]);p[i]=p[i].map((x,k)=>x+.75*force[i][k]/counts[i]+.12*smooth[k]-.015*shift[i][k]+.65*scale*(x-c[k]));}
 }
 // Target only the residual contact points after the global elastic pass.
 if(stats.max>.25){
  const qpts=Array.from({length:N},(_,i)=>[i]).concat(tri);
  const penalty=t=>2000*Math.max(0,t.max-.245)**2+3000*Math.max(0,Math.abs(t.ratio-1)-.012)**2+100*t.flips+.001*t.displacement*t.displacement;
  let objective=penalty(stats);
  for(let iter=0;iter<240;iter++){
   const worst=[];
   for(const ids of qpts){const point=ids.length===1?best[ids[0]]:centroid(best,ids);for(const id of [102,m.other]){const depth=-sample(q,point,id);if(depth>.23)worst.push({ids,point,id,depth});}}
   worst.sort((a,b)=>b.depth-a.depth);
   if(!worst.length||stats.max<=.255)break;
   let improved=false;
   for(const w of worst.slice(0,12)){
    const h=.08,g=[0,1,2].map(k=>{const x=w.point.slice(),y=w.point.slice();x[k]+=h;y[k]-=h;return (sample(q,x,w.id)-sample(q,y,w.id))/(2*h);}),n=dot(g,g);
    if(n<1e-8)continue;
    const d=g.map(x=>x*Math.min(.12,(w.depth-.20)/Math.sqrt(n))/Math.sqrt(n));
    const affected=new Set(w.ids);const neighbors=new Set(w.ids.flatMap(i=>[...adj[i]]).filter(i=>!affected.has(i)));
    for(const scale of [1,.5,.25,.125]){
     const candidate=best.map((v,i)=>affected.has(i)?v.map((x,k)=>x+scale*d[k]):neighbors.has(i)?v.map((x,k)=>x+.10*scale*d[k]):v.slice());
     const t=audit(q,candidate,rigid),value=penalty(t);
     if(!t.flips&&Math.abs(t.ratio-1)<=.019&&value<objective-1e-10){best=candidate;stats=t;objective=value;improved=true;break;}
    }
    if(improved)break;
   }
   if(!improved)break;
  }
 }
 // Resolve remaining competing contacts using coupled rigid and elastic updates.
 if(stats.max>.24){
  const qpts=Array.from({length:N},(_,i)=>[i]).concat(tri);
  function objective(p,t){let sum=0;for(const ids of qpts){const point=ids.length===1?p[ids[0]]:centroid(p,ids);for(const id of [102,m.other])sum+=Math.max(0,-sample(q,point,id)-.20)**2;}return 200*Math.max(0,t.max-.23)**2+sum+1000*Math.max(0,Math.abs(t.ratio-1)-.012)**2+100*t.flips;}
  let cost=objective(best,stats);
  for(let iter=0;iter<100;iter++){
   if(stats.max<=.24)break;
   let improved=false;
   const accept=candidate=>{const t=audit(q,candidate,rigid);if(t.flips||Math.abs(t.ratio-1)>.019)return false;const v=objective(candidate,t);if(v>=cost-1e-10)return false;best=candidate;stats=t;cost=v;improved=true;return true;};
   // A tiny coherent translation can release opposed contact constraints without changing volume.
   for(const h of [.08,.04,.02]){for(const k of [0,1,2])for(const d of [-h,h])accept(best.map(p=>p.map((x,j)=>x+(j===k?d:0))));}
   const contacts=[];
   for(const ids of qpts){const point=ids.length===1?best[ids[0]]:centroid(best,ids);for(const id of [102,m.other]){const depth=-sample(q,point,id);if(depth>.21)contacts.push({ids,point,id,depth});}}
   contacts.sort((a,b)=>b.depth-a.depth);
   for(const c of contacts.slice(0,10)){
    const h=.08,g=[0,1,2].map(k=>{const x=c.point.slice(),y=c.point.slice();x[k]+=h;y[k]-=h;return (sample(q,x,c.id)-sample(q,y,c.id))/(2*h);}),n=dot(g,g);if(n<1e-8)continue;
    const d=g.map(x=>x*Math.min(.10,(c.depth-.19)/Math.sqrt(n))/Math.sqrt(n));
    const weights=new Map(c.ids.map(i=>[i,1]));
    for(let ring=0;ring<2;ring++){for(const [i,w] of [...weights])for(const j of adj[i])if(!weights.has(j))weights.set(j,w*.45);}
    for(const scale of [1,.5,.25])if(accept(best.map((p,i)=>p.map((x,k)=>x+scale*(weights.get(i)||0)*d[k]))))break;
   }
   if(!improved)break;
  }
 }
 path.push({angle:a.angle,positions:best.flat().map(x=>Math.round(x*10000)/10000),...stats});
 }
 const mid=[];for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],angle=(a.angle+b.angle)/2,q=Jaw.pose(angle),p=verts.map((_,j)=>[0,1,2].map(k=>(a.positions[3*j+k]+b.positions[3*j+k])/2)),fa=fit.path[i-1],fb=fit.path[i],rigid=verts.map(v=>add(rot(v,fit.center,(fa.pitch+fb.pitch)*Math.PI/360),fa.shift.map((x,k)=>(x+fb.shift[k])/2)));mid.push({angle,...audit(q,p,rigid)});}
 const all=path.concat(mid),summary={id:m.id,max:Math.max(...all.map(x=>x.max)),volumeError:Math.max(...all.map(x=>Math.abs(x.ratio-1))),flips:Math.max(...all.map(x=>x.flips)),maxCorrection:Math.max(...all.map(x=>x.displacement)),failed:all.filter(x=>x.max>.3||Math.abs(x.ratio-1)>.02||x.flips).map(x=>({angle:x.angle,max:x.max,ratio:x.ratio,flips:x.flips}))};console.log('C16_ELASTIC '+JSON.stringify(summary));out.push({id:m.id,path,summary});
}
fs.writeFileSync('tmj-disc-elastic.json',JSON.stringify({method:'SDF projection with local displacement smoothing and volume restoration; experimental',units:'mm',meshes:out}));assert.equal(out.length,2);assert(out.every(m=>!m.summary.failed.length),'elastic motion audit exceeds tolerance');
