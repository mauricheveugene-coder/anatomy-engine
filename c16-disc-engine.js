// C16: interpolate validated elastic TMJ shapes in the temporal bone frame.
// Sternoclavicular discs use the existing two-anchor volume-preserving model.
const AnatomyC16Discs=Object.freeze({
 create(data,elastic,frames){if(data.meshes.length!==4||elastic.meshes.length!==2)throw Error('C16 disc inventory');return data.meshes.map(m=>{const fit=elastic.meshes.find(x=>x.id===m.id);if(m.joint==='temporomandibular'){if(!fit||fit.path.length!==31||fit.summary.failed.length||!frames.has(m.other))throw Error('TMJ motion audit');return {mesh:m,fit,frame:frames.get(m.other),pos:new Float32Array(m.v.length),ratio:1,residualMm:0,complete:false};}return AnatomyPubicDisc.create(m,frames);});},
 // SC disc correction is confined to the disc; the bone poses are unchanged.
 scVertices(s,sample){
  const base=AnatomyPubicDisc.vertices(s,sample);if(!s.complete||s.residualMm<=.24)return base;
  const m=s.mesh,p=s.pos,n=p.length/3,rest=Array.from(p),ids=[m.bone,m.other],tri=m.tri;
  const samples=Array.from({length:n},(_,i)=>[i]);for(let i=0;i<tri.length;i+=3)samples.push(tri.slice(i,i+3));
  const point=(v,indices)=>[0,1,2].map(k=>indices.reduce((a,j)=>a+v[3*j+k],0)/indices.length);
  const audit=v=>{let max=0,sum=0;for(const ix of samples){const q=point(v,ix);for(const id of ids){const d=sample(id,q);if(!Number.isFinite(d))return {max:Infinity,cost:Infinity};const r=Math.max(0,-d);max=Math.max(max,r);sum+=Math.max(0,r-.12)**2;}}return {max,cost:100*Math.max(0,max-.22)**2+sum/samples.length};};
  let best=rest.slice(),stats=audit(best),shift=[0,0,0];
  for(let it=0;it<12&&stats.max>.24;it++){
   let found=false;for(const h of [.20,.10,.05])for(let k=0;k<3;k++)for(const d of [-h,h]){const next=shift.map((x,j)=>x+(k===j?d:0));if(Math.hypot(...next)>1.5)continue;const v=rest.map((x,i)=>x+next[i%3]),a=audit(v);if(a.cost+1e-8<stats.cost){best=v;stats=a;shift=next;found=true;}}if(!found)break;
  }
  // Relax remaining local contacts using smooth displacements and volume correction.
  const neighbors=Array.from({length:n},()=>new Set());for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3];neighbors[a].add(b);neighbors[b].add(a);}
  const dot=(a,b)=>a.reduce((z,x,k)=>z+x*b[k],0),sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const normal=(v,i)=>{const a=point(v,[tri[i]]),b=point(v,[tri[i+1]]),c=point(v,[tri[i+2]]);return cross(sub(b,a),sub(c,a));};
  const normals=Array.from({length:tri.length/3},(_,i)=>normal(rest,3*i));
  const valid=v=>Math.abs(AnatomyPubicDisc.volume(v,tri)/m.restVolume-1)<=.019&&normals.every((q,i)=>dot(q,normal(v,3*i))>0);
  for(let it=0;it<24&&stats.max>.24;it++){
   const force=new Float64Array(p.length),counts=new Float64Array(n).fill(1);
   for(const ix of samples){const q=point(best,ix);for(const id of ids){const d=sample(id,q);if(d>=-.12)continue;const g=[0,1,2].map(k=>{const a=q.slice(),b=q.slice();a[k]+=.1;b[k]-=.1;return (sample(id,a)-sample(id,b))/.2;});const len=Math.hypot(...g);if(!(len>1e-6))continue;for(const j of ix){counts[j]++;for(let k=0;k<3;k++)force[3*j+k]+=g[k]*Math.min(.18,(-.12-d)/len)/len;}}}
   let found=false;for(const h of [1,.5,.25,.125]){const candidate=best.map((x,i)=>{const j=Math.floor(i/3),k=i%3,ns=[...neighbors[j]],smooth=ns.reduce((z,l)=>z+(best[3*l+k]-rest[3*l+k]),0)/ns.length-(x-rest[i]);return x+h*(.8*force[i]/counts[j]+.12*smooth);});
    const center=point(candidate,Array.from({length:n},(_,i)=>i)),scale=Math.cbrt(m.restVolume/AnatomyPubicDisc.volume(candidate,tri));for(let i=0;i<candidate.length;i++)candidate[i]=center[i%3]+(candidate[i]-center[i%3])*scale;
    if(!valid(candidate))continue;const a=audit(candidate);if(a.cost+1e-8<stats.cost){best=candidate;stats=a;found=true;break;}
   }if(!found)break;
  }
  p.set(best);s.ratio=AnatomyPubicDisc.volume(p,tri)/m.restVolume;s.residualMm=stats.max;s.center=point(best,Array.from({length:n},(_,i)=>i));s.correctionMm=Math.max(...Array.from({length:n},(_,i)=>Math.hypot(...sub(point(best,[i]),point(rest,[i])))));
  const out=new Float32Array(tri.length*6);let o=0;for(let i=0;i<tri.length;i+=3){const q=normal(best,i),l=Math.hypot(...q)||1;for(const j of tri.slice(i,i+3)){out.set([...point(best,[j]),...q.map(x=>x/l)],o);o+=6;}}return out;
 },
 vertices(s,angle,sample){if(!s.fit)return this.scVertices(s,sample);const m=s.mesh,p=s.pos,a=Math.max(0,Math.min(30,angle)),i=Math.min(29,Math.floor(a)),t=a-i,u=s.fit.path[i].positions,v=s.fit.path[i+1].positions,g=s.frame,f=[g[0].now,...g.slice(1).map(a=>a.now.map((x,k)=>x-g[0].now[k]))];for(let j=0;j<p.length;j+=3){const q=[0,1,2].map(k=>u[j+k]+t*(v[j+k]-u[j+k]));for(let k=0;k<3;k++)p[j+k]=f[0][k]+q[0]*f[1][k]+q[1]*f[2][k]+q[2]*f[3][k];}
 s.ratio=AnatomyPubicDisc.volume(p,m.tri)/m.restVolume;s.residualMm=0;s.complete=true;
 const check=q=>{for(const id of [m.bone,m.other]){const d=sample(id,q);if(d==null||!Number.isFinite(d))s.complete=false;else s.residualMm=Math.max(s.residualMm,-d);}};
 for(let j=0;j<p.length;j+=3)check(Array.from(p.subarray(j,j+3)));
 const out=new Float32Array(m.tri.length*6);let o=0;for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;check([0,1,2].map(k=>(p[a+k]+p[b+k]+p[c+k])/3));for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 return out;}
});