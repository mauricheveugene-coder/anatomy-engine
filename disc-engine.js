// Experimental two-anchor disc deformation. Endplates follow their own bone frames.
// Interior bulging compensates measured volume change approximately.
// Cache only exact anchor coordinates. Cache entries are private; callers receive copies.
const discPoseCache=new WeakMap(),discBatchCache=new WeakMap();
const AnatomyDiscs=Object.freeze({
 vertices(meshes,ranges=null){
  const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));
  const previous=ranges?discBatchCache.get(meshes):null,next=ranges?[]:null;let offset=0;
  if(ranges)ranges.length=0;
  for(let i=0;i<meshes.length;i++){
   const m=meshes[i],sig=m.frames.flatMap(g=>g.flatMap(a=>Array.from(a.now)));
   let entry=discPoseCache.get(m);
   if(!entry||entry.sig.length!==sig.length||!sig.every((x,j)=>Object.is(x,entry.sig[j]))){
    entry={sig,packed:this.computeVertices([m])};discPoseCache.set(m,entry);
   }
   out.set(entry.packed,offset);
   if(ranges){if(!previous||previous[i]?.entry!==entry||previous[i]?.offset!==offset)ranges.push({start:offset,end:offset+entry.packed.length});next.push({entry,offset});}
   offset+=entry.packed.length;
  }
  if(ranges){if(previous&&previous.length!==next.length){ranges.length=0;if(out.length)ranges.push({start:0,end:out.length});}discBatchCache.set(meshes,next);}
  return out;
 },
 create(data,anchor){if(data.meshes.length!==23)throw Error('Disc inventory');return data.meshes.map(m=>({...m,frames:[m.bone,m.sternum].map(id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))),pos:new Float32Array(m.v.length/4*3),restVolume:0,ratio:1}));},
 volume(p,tri){let v=0;const ox=p[0],oy=p[1],oz=p[2];for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}return Math.abs(v);},
 computeVertices(meshes){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;for(const m of meshes){const f=m.frames.map(g=>[g[0].now,...g.slice(1).map(a=>a.now.map((v,k)=>v-g[0].now[k]))]);const p=m.pos,rest=new Float32Array(p.length),centers=Array.from({length:5},()=>[0,0,0]);for(let i=0,j=0;i<m.v.length;i+=4,j+=3){const [x,y,z,w]=m.v.slice(i,i+4);rest.set([x,y,z],j);for(let k=0;k<3;k++)p[j+k]=(1-w)*(f[0][0][k]+x*f[0][1][k]+y*f[0][2][k]+z*f[0][3][k])+w*(f[1][0][k]+x*f[1][1][k]+y*f[1][2][k]+z*f[1][3][k]);if(j/3<200)for(let k=0;k<3;k++)centers[Math.round(w*4)][k]+=p[j+k]/40;}if(!m.restVolume)m.restVolume=this.volume(rest,m.tri);const initial=p.slice(),base=this.volume(p,m.tri);let lo=.7,hi=1.6;const bulge=s=>{for(let i=0,j=0;i<m.v.length;i+=4,j+=3){const w=m.v[i+3],c=centers[Math.round(w*4)],scale=1+(s-1)*Math.sin(Math.PI*w);for(let k=0;k<3;k++)p[j+k]=initial[j+k]+(initial[j+k]-c[k])*(scale-1);}};if(base>1e-6&&m.restVolume>1e-6){for(let i=0;i<9;i++){const mid=(lo+hi)/2;bulge(mid);if(this.volume(p,m.tri)<m.restVolume)lo=mid;else hi=mid;}bulge((lo+hi)/2);}m.ratio=this.volume(p,m.tri)/(m.restVolume||1);for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}}return out;}
});if(typeof module!=='undefined')module.exports=AnatomyDiscs;
