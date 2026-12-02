// Costal cartilage: original BodyParts3D mesh, rigid bone-owned end regions,
// bounded transverse compensation in the interior. Reduced-order visual model.
const AnatomyCartilage=Object.freeze((()=>{
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),len=a=>Math.hypot(...a);
 const edge=.025,K=8,weight=w=>clamp((w-edge)/(1-2*edge),0,1);
 function frames(m){return m.frames.map(f=>[f[0].now,...f.slice(1).map(a=>sub(a.now,f[0].now))]);}
 function transform(f,p){return f[0].map((x,k)=>x+p[0]*f[1][k]+p[1]*f[2][k]+p[2]*f[3][k]);}
 function blend(f,p,w){return mix(transform(f[0],p),transform(f[1],p),w);}
 function section(m,w){const h=w*K,i=Math.min(K-1,Math.floor(h));return mix(m.centers[i],m.centers[i+1],h-i);}
 function context(m){const f=frames(m),c=m.centers.map((p,i)=>blend(f,p,i/K));let L=0;for(let i=1;i<c.length;i++)L+=len(sub(c[i],c[i-1]));return {f,ratio:L/Math.max(m.restLength,1e-8),scale:clamp(Math.sqrt(m.restLength/Math.max(L,1e-8)),.72,1.35)};}
 function point(m,index,ctx=context(m)){
  const i=index*4,w=m.weights[index],p=[m.v[i],m.v[i+1],m.v[i+2]];
  if(w===0||w===1)return transform(ctx.f[w],p);
  const a=section(m,Math.max(0,w-1/K)),b=section(m,Math.min(1,w+1/K)),d=sub(b,a),r=sub(p,section(m,w)),q=dot(r,d)/Math.max(dot(d,d),1e-8),radial=r.map((x,k)=>x-q*d[k]),factor=(ctx.scale-1)*Math.sin(Math.PI*w)**2;
  return blend(ctx.f,p.map((x,k)=>x+factor*radial[k]),w);
 }
 function contact(m,bones,vertices,end){
  if(!bones||!vertices)return null;const id=end?m.sternum:m.bone,first=bones[id][6]*6,last=(bones[id+1]?.[6]??vertices.length/6)*6;
  let best=Infinity,index=-1,nearest=null;
  for(let i=0;i<m.weights.length;i++)if(m.weights[i]===end){const k=i*4,x=m.v[k],y=m.v[k+1],z=m.v[k+2];for(let j=first;j<last;j+=6){const dx=vertices[j]-x,dy=vertices[j+1]-y,dz=vertices[j+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<best){best=d;index=i;nearest=[vertices[j],vertices[j+1],vertices[j+2]];}}}
  return {bone:id,vertex:index,nearest,distanceMm:Math.sqrt(best)};
 }
 function create(data,anchor,bones,vertices){return data.map(src=>{
  const m={...src,frames:[src.bone,src.sternum].map(id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))),pos:new Float32Array(src.v.length/4*3),weights:new Float32Array(src.v.length/4)};
  const sums=Array.from({length:K+1},()=>[0,0,0]),counts=new Uint32Array(K+1);
  for(let i=0;i<m.weights.length;i++){const j=i*4,w=weight(m.v[j+3]),k=Math.round(w*K);m.weights[i]=w;counts[k]++;for(let h=0;h<3;h++)sums[k][h]+=m.v[j+h];}
  const c=sums.map((p,i)=>counts[i]?p.map(x=>x/counts[i]):null);
  if(!c[0]||!c[K])throw Error('Missing costal attachment '+m.id);
  for(let i=1;i<K;i++)if(!c[i]){let j=i+1;while(!c[j])j++;c[i]=mix(c[i-1],c[j],1/(j-i+1));}
  m.centers=c;m.restLength=c.slice(1).reduce((s,p,i)=>s+len(sub(p,c[i])),0);m.contacts=[contact(m,bones,vertices,0),contact(m,bones,vertices,1)];return m;
 });}
 function vertices(meshes){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;
  for(const m of meshes){const ctx=context(m),p=m.pos;for(let i=0;i<m.weights.length;i++)p.set(point(m,i,ctx),i*3);
   for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
  }return out;
 }
 function diagnostics(meshes){return meshes.map(m=>({id:m.id,contacts:m.contacts,rigidVertices:[0,1].map(w=>m.weights.reduce((n,x)=>n+(x===w),0)),...(({ratio,scale})=>({lengthRatio:ratio,interiorScale:scale}))(context(m)),clinicalValidated:false}));}
 return {create,vertices,point,diagnostics};
})());if(typeof module!=='undefined')module.exports=AnatomyCartilage;
