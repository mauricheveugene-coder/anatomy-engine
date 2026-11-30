const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),Jaw=require('../jaw-kinematics.js'),Muscle=require('../jaw-muscle-engine.js');
const {muscles}=JSON.parse(fs.readFileSync('jaw-fibre-candidates.json','utf8'));
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const k of ['cranial','mandible','hyoid'])for(const [id,o,n,b64,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+manifest.regions[k].file,'utf8'))){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);fields.set(id,{o,n,d,step,quant});}
assert(fields.has(102)&&fields.has(47));
const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rot(p,o,axis,t){const r=sub(p,o),c=Math.cos(t),s=Math.sin(t),n=cross(axis,r),d=dot(axis,r);return o.map((x,k)=>x+r[k]*c+n[k]*s+axis[k]*d*(1-c));}

const report=[],routes=[];
const add=(a,b)=>a.map((v,k)=>v+b[k]),mul=(a,s)=>a.map(v=>v*s),norm=a=>Math.hypot(...a);
const ids=[...fields.keys()];
for(const m of muscles){
 const frames=[],temporal=m.role==='temporalis',N=temporal?120:40;let previous=null;
 for(let a=0;a<=30;a+=.5){
 const q=Jaw.pose(a),x=Muscle.sample(m,a),base=Array.from({length:N+1},(_,i)=>x.origin.map((v,k)=>v+(x.insertion[k]-v)*i/N));
 const local=(id,p)=>id===102?rot(sub(p,q.shift),q.pivot,q.axis,-a*Math.PI/180):id===47?rot(p,q.pivot,q.axis,-a*.12*Math.PI/180):p;
 const distance=(id,p)=>sdfSample(fields.get(id),...local(id,p));
 const eligible=(id,t)=>!(id===m.a.bone&&t*x.lengthMm<2||id===m.b.bone&&(1-t)*x.lengthMm<2);
 function contacts(p,t){return ids.filter(id=>eligible(id,t)).map(id=>({id,d:distance(id,p)})).filter(c=>c.d<.08).sort((a,b)=>a.d-b.d);}
 function gradient(id,p){const h=.15;return [0,1,2].map(k=>{const a=p.slice(),b=p.slice();a[k]+=h;b[k]-=h;return (distance(id,a)-distance(id,b))/(2*h);});}
 function project(p,t){let v=p.slice();for(let j=0;j<4;j++){const c=contacts(v,t)[0];if(!c)break;const g=gradient(c.id,v),l=norm(g);if(l<1e-6)break;v=add(v,mul(g,Math.min(.6,(.08-c.d)/l)/l));}return v;}
 function audit(p){let max=0,length=0,bone=null;for(let i=0;i<N;i++){const d=sub(p[i+1],p[i]),len=norm(d);length+=len;const n=Math.max(2,Math.ceil(len/.25));for(let j=0;j<n;j++){if(i===0&&j===0)continue;const t=(i+j/n)/N,v=add(p[i],mul(d,j/n));for(const c of contacts(v,t))if(-c.d>max){max=-c.d;bone=c.id;}}}return {max,length,bone};}
 let best=base.map(v=>v.slice()),stats=audit(best),score=Infinity;
 const sign=m.side==='left'?1:-1;
 const seeds=[base.map((v,i)=>previous&&i>0&&i<N?add(v,mul(sub(previous.p[i],previous.base[i]),.9)):v.slice())];
 // Temporalis descends on the deep side of the zygomatic arch. Try medial
 // curved corridors, rather than forcing the shortest straight route.
 if(temporal&&(!previous||stats.max>.22))for(const offset of [2,4,6,9]){
 seeds.push(base.map((v,i)=>{const t=i/N,w=Math.sin(Math.PI*t)**1.4;return [v[0]-sign*offset*w,v[1],v[2]];}));
 }
 for(const seed of seeds){
 let p=seed;
 for(let iter=0;iter<(temporal?160:100);iter++){
 const u=audit(p),cost=4000*Math.max(0,u.max-.18)**2+.02*(u.length-x.lengthMm)**2+.002*p.reduce((s,v,i)=>s+norm(sub(v,base[i]))**2,0);
 if(cost<score){best=p.map(v=>v.slice());stats=u;score=cost;}
 if(u.max<=.22&&iter>=8)break;
 const next=p.map(v=>v.slice());
 for(let i=1;i<N;i++){const mean=mul(add(p[i-1],p[i+1]),.5),v=add(p[i],add(mul(sub(mean,p[i]),.18),mul(sub(seed[i],p[i]),temporal?.002:.012)));next[i]=project(v,i/N);}
 for(let i=0;i<N;i++){const v=mul(add(next[i],next[i+1]),.5),target=project(v,(i+.5)/N),delta=sub(target,v);if(i>0)next[i]=add(next[i],mul(delta,.45));if(i+1<N)next[i+1]=add(next[i+1],mul(delta,.45));}
 p=next;
 }
 if(stats.max<=.22)break;
 }
 const straight=audit(base);if(straight.max<=.22){best=base;stats=straight;}
 previous={p:best,base};frames.push({angle:a,points:best.flat().map(v=>Math.round(v*10000)/10000),lengthMm:stats.length,residualMm:stats.max,bone:stats.bone,straightMm:straight.max});
 }
 const rest=frames[0].lengthMm;for(const f of frames){f.lengthRatio=f.lengthMm/rest;f.areaRatio=1/f.lengthRatio;}
 const item={id:m.id,max:Math.max(...frames.map(f=>f.residualMm)),originalMax:Math.max(...frames.map(f=>f.straightMm)),failed:frames.filter(f=>f.residualMm>.3).map(f=>({angle:f.angle,depth:f.residualMm,bone:f.bone})),restLengthMm:rest,deltaMm:frames.at(-1).lengthMm-rest};
 report.push(item);routes.push({id:m.id,restLengthMm:rest,nodeCount:N+1,frames});console.log('C16_WRAPPED_ROUTE '+JSON.stringify({...item,failed:item.failed.length,contactBones:[...new Set(item.failed.map(f=>f.bone))]}));
}
fs.writeFileSync('jaw-wrapped-fibres.json',JSON.stringify({method:'experimental SDF-guided elastic centreline routing, fixed attachment endpoints; no muscle surface validation',routes,report}));
assert.equal(routes.length,12);assert(report.every(r=>!r.failed.length),'route audit exceeds 0.3 mm');
