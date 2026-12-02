// C21: rigid bone-owned attachment zones, elastic intermediate section.
// Open source surface meshes: cross-section compensation, not exact enclosed volume.
const AnatomyCartilage=Object.freeze((()=>{
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),lerp=(a,b,w)=>a.map((x,k)=>x+(b[k]-x)*w),length=a=>Math.hypot(...a),unit=a=>mul(a,1/(length(a)||1)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const weight=w=>w<=.05?0:w>=.95?1:(w-.05)/.90;
 function frame(g){return [g[0].now,...g.slice(1).map(a=>sub(a.now,g[0].now))];}
 function transform(f,p){return f[0].map((x,k)=>x+p[0]*f[1][k]+p[1]*f[2][k]+p[2]*f[3][k]);}
 function registration(m,end,bones,vertices){
  const id=end?m.sternum:m.bone;
  if(!bones||!vertices||!bones[id])return {id,index:-1,gapMm:null,shift:[0,0,0],registered:false};
  const lo=bones[id][6]*6,hi=(bones[id+1]?.[6]??vertices.length/6)*6;
  let best=Infinity,index=-1,shift=[0,0,0],target=null;
  for(let i=0;i<m.v.length;i+=4){
   if(end?m.v[i+3]<.95:m.v[i+3]>.05)continue;
   for(let j=lo;j<hi;j+=6){
    const x=vertices[j]-m.v[i],y=vertices[j+1]-m.v[i+1],z=vertices[j+2]-m.v[i+2],d=x*x+y*y+z*z;
    if(d<best){best=d;index=i/4;shift=[x,y,z];target=[vertices[j],vertices[j+1],vertices[j+2]];}
   }
  }
  const gapMm=Number.isFinite(best)?Math.sqrt(best):null,registered=gapMm!==null&&gapMm<=1;
  return {id,index,gapMm,shift:registered?shift:[0,0,0],target:registered?target:null,registered};
 }
 function create(data,anchor,bones,vertices){return data.map(m=>{
  const n=m.v.length/4,attachments=[registration(m,0,bones,vertices),registration(m,1,bones,vertices)],weights=new Float64Array(n),rest=new Float64Array(n*3);
  const bins=Array.from({length:11},()=>[0,0,0]),counts=new Uint32Array(11);
  for(let i=0;i<n;i++){const w=weights[i]=weight(m.v[i*4+3]),shift=lerp(attachments[0].shift,attachments[1].shift,w),p=add(m.v.slice(i*4,i*4+3),shift),b=Math.round(w*10);rest.set(p,3*i);bins[b]=add(bins[b],p);counts[b]++;}
  for(let b=0;b<=10;b++)if(counts[b])bins[b]=mul(bins[b],1/counts[b]);
  for(let b=0;b<=10;b++)if(!counts[b]){let l=b-1,r=b+1;while(l>=0&&!counts[l])l--;while(r<=10&&!counts[r])r++;bins[b]=l<0?bins[Math.min(r,10)].slice():r>10?bins[l].slice():lerp(bins[l],bins[r],(b-l)/(r-l));}
  return {...m,weights,rest,bins,attachments,frames:[m.bone,m.sternum].map(id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))),pos:new Float32Array(n*3),signature:null,sectionScale:1,lengthRatio:1};
 });}
 function deform(m){
  const f=m.frames.map(frame),sig=f.flat(2).join(',');if(m.signature===sig)return m.pos;
  const a=transform(f[0],m.bins[0]),b=transform(f[1],m.bins[10]),restLength=length(sub(m.bins[10],m.bins[0])),currentLength=length(sub(b,a));
  const lambda=restLength>1e-6?currentLength/restLength:1,q=clamp(1/Math.sqrt(Math.max(.01,lambda)),.7,1.4);
  m.lengthRatio=lambda;m.sectionScale=q;
  const posed=m.bins.map((p,i)=>lerp(transform(f[0],p),transform(f[1],p),i/10));
  for(let i=0;i<m.weights.length;i++){
   const w=m.weights[i],p=Array.from(m.rest.subarray(i*3,i*3+3)),base=lerp(transform(f[0],p),transform(f[1],p),w);
   if(w===0||w===1){m.pos.set(base,3*i);continue;}
   const u=w*10,l=Math.min(9,Math.floor(u)),c=lerp(posed[l],posed[l+1],u-l),axis=unit(sub(posed[Math.min(10,l+1)],posed[Math.max(0,l-1)])),d=sub(base,c),radial=sub(d,mul(axis,dot(d,axis))),envelope=Math.sin(Math.PI*w)**2;
   m.pos.set(add(base,mul(radial,(q-1)*envelope)),3*i);
  }
  m.signature=sig;return m.pos;
 }
 function point(m,index){return Array.from(deform(m).subarray(index*3,index*3+3));}
 function restPoint(m,index){return Array.from(m.rest.subarray(index*3,index*3+3));}
 function diagnostics(meshes){return meshes.map(m=>{deform(m);return {id:m.id,lengthRatio:m.lengthRatio,midsectionScale:m.sectionScale,attachments:m.attachments.map((a,k)=>({...a,posedGapMm:a.registered?length(sub(point(m,a.index),transform(frame(m.frames[k]),a.target))):null})),volumeModel:'approximate-cross-section',clinicalValidated:false};});}
 const packedCache=new WeakMap(),batchCache=new WeakMap();
 function vertices(meshes,ranges=null){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0)),previous=ranges?batchCache.get(meshes):null,next=ranges?[]:null;let offset=0;if(ranges)ranges.length=0;for(let i=0;i<meshes.length;i++){const m=meshes[i];deform(m);let entry=packedCache.get(m);if(!entry||entry.signature!==m.signature){entry={signature:m.signature,packed:computeVertices([m])};packedCache.set(m,entry);}out.set(entry.packed,offset);if(ranges){if(!previous||previous[i]?.entry!==entry||previous[i]?.offset!==offset)ranges.push({start:offset,end:offset+entry.packed.length});next.push({entry,offset});}offset+=entry.packed.length;}if(ranges){if(previous&&previous.length!==next.length){ranges.length=0;if(out.length)ranges.push({start:0,end:out.length});}batchCache.set(meshes,next);}return out;}
 function computeVertices(meshes){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;
  for(const m of meshes){const p=deform(m);for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}}return out;
 }
 return {create,vertices,computeVertices,point,restPoint,diagnostics};
})());
if(typeof module!=='undefined')module.exports=AnatomyCartilage;
