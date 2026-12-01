// C19 rest-pose registration/contact diagnostic. No corrections or runtime changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8'));
const root=process.argv[2]||'c19-tracheal-candidates',audit={meshes:JSON.parse(fs.readFileSync(root+'/tracheal-rings.json','utf8')).meshes.map(m=>({sourceId:m.id,geometrySha256:m.id,anatomicalRole:m.id,geometryGate:true}))};
const fields=[];
for(const region of ['hyoid','cervical','thoracic','sternum','clavicles','ribsLeft','ribsRight']){
 const r=manifest.regions[region];assert(r,region);
 for(const [id,o,n,encoded,step=2,quant=.125] of JSON.parse(fs.readFileSync('sdf-regions/'+r.file,'utf8'))){
  const b=Buffer.from(encoded,'base64');assert.equal(b.length,2*n.reduce((a,x)=>a*x,1));
  const d=new Int16Array(b.length/2);for(let i=0;i<d.length;i++)d[i]=b.readInt16LE(i*2);
  fields.push({region,id,o,n,d,step,quant});
 }
}
function covered(f,p){return p.every((x,k)=>x>=f.o[k]&&x<f.o[k]+f.step*(f.n[k]-1));}
function load(id){
 const v=[],t=[];
 for(const line of fs.readFileSync(root+'/'+id+'.obj','utf8').split(/\r?\n/)){
  const q=line.trim().split(/\s+/);if(q[0]==='v')v.push(q.slice(1,4).map(Number));
  if(q[0]==='f'){const a=q.slice(1).map(s=>Number(s.split('/')[0]));assert.equal(a.length,3);t.push(a.map(x=>x>0?x-1:v.length+x));}
 }
 assert(v.length&&t.length&&v.flat().every(Number.isFinite));
 assert(t.flat().every(i=>Number.isInteger(i)&&i>=0&&i<v.length));
 return {v,t};
}
function samplePoints({v,t}){
 const p=v.slice(),edges=new Set();
 for(const tri of t){
  p.push([0,1,2].map(k=>tri.reduce((s,j)=>s+v[j][k],0)/3));
  for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);if(edges.has(key))continue;edges.add(key);p.push(v[a].map((x,k)=>(x+v[b][k])/2));}
 }return p;
}
function contact(f,p){
 let min=Infinity,inside=0,negative=0,below=0,worst=null;
 for(const x of p){if(!covered(f,x))continue;inside++;const d=sdfSample(f,...x);if(d<min){min=d;worst=x;}if(d<0)negative++;if(d<-.3)below++;}
 return {region:f.region,boneId:f.id,stepMm:f.step,coveredSamples:inside,totalSamples:p.length,minMm:inside?min:null,negativeSamples:negative,belowDiagnosticThreshold:below,worst};
}



// C18.6: static triangle SAT + BVH broad phase. Touching triangles count as intersections. No swept collision guarantee.
const AnatomyLarynxCollision=(function collisionModule(){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function triangles(m){let out=[];for(let i=0;i<m.tri.length;i+=3){let v=m.tri.slice(i,i+3).map(j=>m.v.slice(j*3,j*3+3));let lo=v[0].map((x,k)=>Math.min(x,v[1][k],v[2][k])),hi=v[0].map((x,k)=>Math.max(x,v[1][k],v[2][k]));out.push({v,lo,hi,id:i/3});}return out;}
 function tree(t){let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let q of t)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q.lo[k]);hi[k]=Math.max(hi[k],q.hi[k]);}if(t.length<=8)return {lo,hi,t};let k=hi.map((x,i)=>x-lo[i]).indexOf(Math.max(...hi.map((x,i)=>x-lo[i])));t.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);let n=t.length>>1;return {lo,hi,a:tree(t.slice(0,n)),b:tree(t.slice(n))};}
 const overlap=(a,b)=>a.lo.every((x,k)=>x<=b.hi[k]+1e-8&&b.lo[k]<=a.hi[k]+1e-8);
 function intersects(a,b){let A=a.v,B=b.v,ea=[sub(A[1],A[0]),sub(A[2],A[1]),sub(A[0],A[2])],eb=[sub(B[1],B[0]),sub(B[2],B[1]),sub(B[0],B[2])],na=cross(ea[0],ea[1]),nb=cross(eb[0],eb[1]);let axes=[na,nb,...ea.flatMap(x=>eb.map(y=>cross(x,y))),...ea.map(x=>cross(na,x)),...eb.map(x=>cross(nb,x))];for(let ax of axes){let n=Math.hypot(...ax);if(n<1e-12)continue;ax=ax.map(x=>x/n);let p=A.map(x=>dot(x,ax)),q=B.map(x=>dot(x,ax));if(Math.max(...p)<Math.min(...q)-1e-8||Math.max(...q)<Math.min(...p)-1e-8)return false;}return true;}
 function pair(a,b,collect=false){let checks=0,hits=0,examples=[],contacts=[];function visit(a,b){if(!overlap(a,b))return;if(a.t&&b.t){for(let x of a.t)for(let y of b.t)if(overlap(x,y)){checks++;if(intersects(x,y)){hits++;if(collect)contacts.push([x.id,y.id]);if(examples.length<3)examples.push([x.id,y.id]);}}}else if(a.t){visit(a,b.a);visit(a,b.b);}else if(b.t){visit(a.a,b);visit(a.b,b);}else{visit(a.a,b.a);visit(a.a,b.b);visit(a.b,b.a);visit(a.b,b.b);}}visit(a,b);return {checks,hits,examples,...(collect?{contacts}:{})};}
 function create(original){let fixed=original.map(m=>({id:m.id,t:tree(triangles(m))}));return {audit(ms,collect=false){let all=[...fixed,...ms.map(m=>({id:m.id,t:tree(triangles(m))}))],checks=0,hits=0,pairs=[];for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){if(i<fixed.length&&j<fixed.length)continue;let r=pair(all[i].t,all[j].t,collect);checks+=r.checks;hits+=r.hits;if(r.hits)pairs.push({a:all[i].id,b:all[j].id,hits:r.hits,examples:r.examples,...(collect?{contacts:r.contacts}:{})});}return {checks,hits,pairs};}};}
 return {create,intersects};
})();


// C19 compare sampled SDF with independent triangle surface intersections.
// No mesh changes. Touches count as hits; containment is not detected by SAT.
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
function boneMesh(id){const b=bones[id],map=new Map(),v=[],tri=[];for(let i=b[4];i<b[4]+b[5];i++){const j=b[6]+index.readUInt16LE(i*2);if(!map.has(j)){map.set(j,v.length/3);for(let k=0;k<3;k++)v.push(packed.readInt16LE((j*3+k)*2)/10);}tri.push(map.get(j));}return {id:String(id),v,tri};}
assert.equal(audit.meshes.length,1);const id=audit.meshes[0].sourceId;assert.equal(id,'thyroid-original');
const m=load(id),points=samplePoints(m),bone=boneMesh(47),f=fields.find(x=>x.id===47);
assert(/hyoid/i.test(bones[47][0]),bones[47][0]);assert(f);

const C=AnatomyLarynxCollision.create([bone]),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const original=m.v.flat(),tri=m.t.flat();
function candidate(down,front){
 return m.v.map(([x,y,z])=>{const w=smooth((z-1421)/9)*smooth((Math.abs(x)-10)/5);return [x,y-front*w,z-down*w];});
}
function volume(v){let s=0;const o=v[0];for(const [i,j,k] of m.t){const a=v[i].map((x,n)=>x-o[n]),b=v[j].map((x,n)=>x-o[n]),c=v[k].map((x,n)=>x-o[n]);s+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);}return s/6;}
const restVolume=volume(m.v);
const rows=[],geometries=new Map();
for(const down of [0,.5,1,1.5,2,2.5,3])for(const front of [0,.5,1,1.5,2]){
 const v=candidate(down,front),p=samplePoints({v,t:m.t}),a=C.audit([{id,tri,v:v.flat()}],true),sdf=contact(f,p);
 let maxMove=0,maxEdgeChange=0,minAreaRatio=Infinity,flipped=0;
 for(let i=0;i<v.length;i++)maxMove=Math.max(maxMove,Math.hypot(...v[i].map((x,k)=>x-m.v[i][k])));
 const sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const [i,j,k] of m.t){
  const n=cross(sub(m.v[j],m.v[i]),sub(m.v[k],m.v[i])),q=cross(sub(v[j],v[i]),sub(v[k],v[i]));
  minAreaRatio=Math.min(minAreaRatio,Math.hypot(...q)/Math.hypot(...n));if(n.reduce((s,x,k)=>s+x*q[k],0)<=0)flipped++;
  for(const [a,b] of [[i,j],[j,k],[k,i]]){const l=Math.hypot(...sub(m.v[a],m.v[b]));if(l>1e-8)maxEdgeChange=Math.max(maxEdgeChange,Math.abs(Math.hypot(...sub(v[a],v[b]))/l-1));}
 }
 const volPct=100*Math.abs(volume(v)/restVolume-1);
 const contacts=fields.map(f=>contact(f,p)).filter(c=>c.coveredSamples),negative=contacts.reduce((s,c)=>s+c.negativeSamples,0);
 const pass=a.hits===0&&negative===0&&sdf.coveredSamples>0&&flipped===0&&minAreaRatio>.5&&maxEdgeChange<.5&&volPct<5;
 const row={down,front,trianglePairs:a.hits,sdfNegative:negative,hyoidMinMm:sdf.minMm,coveredFields:contacts.map(c=>c.boneId),maxMove,maxEdgeChange,minAreaRatio,flipped,volPct,pass};rows.push(row);geometries.set(down+':'+front,v);
}
const best=rows.slice().sort((a,b)=>Number(b.pass)-Number(a.pass)||a.trianglePairs-b.trianglePairs||a.sdfNegative-b.sdfNegative||a.maxMove-b.maxMove)[0];
const out='thyroid-local-report';fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(out+'/audit.json',JSON.stringify({scope:'experimental upper-horn displacement; static SDF and hyoid triangle checks, no self-intersection or cartilage joint clearance validation',baseline:rows[0],best,rows},null,2));
const v=geometries.get(best.down+':'+best.front);
fs.writeFileSync(out+'/candidate.obj',v.map(p=>'v '+p.join(' ')).join('\n')+'\n'+m.t.map(t=>'f '+t.map(x=>x+1).join(' ')).join('\n'));
const lo=[0,2].map(k=>Math.min(...m.v.map(p=>p[k]),...v.map(p=>p[k]))),hi=[0,2].map(k=>Math.max(...m.v.map(p=>p[k]),...v.map(p=>p[k]))),scale=Math.min(260/(hi[0]-lo[0]),220/(hi[1]-lo[1]));
let panels='';for(const [i,verts] of [m.v,v].entries()){const x=10+i*320,move=p=>[x+20+(p[0]-lo[0])*scale,270-(p[2]-lo[1])*scale].map(q=>q.toFixed(2)).join(',');const audit=C.audit([{id,tri,v:verts.flat()}],true),hot=new Set((audit.pairs[0]?.contacts||[]).map(p=>p[1]));let wire='',red='';for(let j=0;j<m.t.length;j++){let path='M'+m.t[j].map(k=>move(verts[k])).join('L')+'Z';if(hot.has(j))red+=path;else wire+=path;}let bp='';for(let j=0;j<bone.tri.length;j+=3)bp+='M'+bone.tri.slice(j,j+3).map(k=>move(bone.v.slice(k*3,k*3+3))).join('L')+'Z';panels+='<text x="'+(x+10)+'" y="22">'+(i?'LOCAL TRIAL':'BASELINE')+'</text><path d="'+wire+'" fill="none" stroke="#d7bb80" stroke-width=".25"/><path d="'+bp+'" fill="none" stroke="#52c6d5" stroke-width=".4"/><path d="'+red+'" fill="#ef6262" stroke="#ef6262" stroke-width=".4"/><text x="'+(x+10)+'" y="300">'+audit.hits+' intersecting triangle pairs</text>';}
fs.writeFileSync(out+'/comparison.svg','<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320"><rect width="640" height="320" fill="#141b24"/><g fill="white" font-family="Arial" font-size="12">'+panels+'</g></svg>');
console.log('C19_THYROID_LOCAL '+JSON.stringify({baseline:rows[0],best,passing:rows.filter(r=>r.pass).length,total:rows.length}));
assert.equal(rows.length,35);
