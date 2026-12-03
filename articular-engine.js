// Reduced-order viscoelastic articular shell model; experimental, not clinical.
// Fixed bone attachment; compression acts along each rest extrusion vector.
const AnatomyArticular=Object.freeze({
 create(mesh){const n=mesh.baseVertexCount; if(mesh.v.length!==n*6||mesh.thickness.length!==n)throw Error('Articular topology');return {mesh,strain:new Float32Array(n),pos:new Float32Array(mesh.v),active:false};},
 step(state,load,dt){const {mesh:m,strain:s,pos:p}=state,n=m.baseVertexCount;dt=Math.max(0,Math.min(.1,Number(dt)||0));const compressDecay=Math.exp(-dt/.18),recoverDecay=Math.exp(-dt/.65);let active=false,max=0;
 for(let i=0;i<n;i++){const raw=typeof load==='number'?load:load[i];const target=.22*Math.max(0,Math.min(1,Number(raw)||0));const decay=target>s[i]?compressDecay:recoverDecay;let q=target+(s[i]-target)*decay;if(Math.abs(q-target)<1e-5)q=target;s[i]=q;max=Math.max(max,q);if(Math.abs(q-target)>1e-5)active=true;for(let k=0;k<3;k++){const a=i*3+k,b=(i+n)*3+k;p[a]=m.v[a];p[b]=m.v[a]+(m.v[b]-m.v[a])*(1-q);}}
 state.active=active;return {active,maxStrain:max};
 },
 // Retain full-resolution flat-shaded triangles in the bone's local frame.
 // A new upload is required only when the actual Float32 shape changes.
 localPacked(state,cache){
  const p=state.pos,t=state.mesh.tri,old=cache.positions;
  if(old&&old.length===p.length&&cache.data?.length===t.length*6&&p.every((v,i)=>Object.is(v,old[i])))return {data:cache.data,changed:false};
  const out=cache.data?.length===t.length*6?cache.data:new Float32Array(t.length*6);
  let o=0;for(let i=0;i<t.length;i+=3){const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1,sx=nx/l,sy=ny/l,sz=nz/l;
   for(let j=0;j<3;j++){const v=t[i+j]*3;out[o++]=p[v];out[o++]=p[v+1];out[o++]=p[v+2];out[o++]=sx;out[o++]=sy;out[o++]=sz;}
  }
  if(!old||old.length!==p.length)cache.positions=new Float32Array(p);else old.set(p);cache.data=out;return {data:out,changed:true};
 },
 rigidFrame(f){
  if(!f||f.length!==4||!f.every(v=>v.length===3&&v.every(Number.isFinite)))return false;
  const [o,x,y,z]=f,d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  return Math.abs(d(x,x)-1)<1e-8&&Math.abs(d(y,y)-1)<1e-8&&Math.abs(d(z,z)-1)<1e-8&&Math.abs(d(x,y))<1e-8&&Math.abs(d(x,z))<1e-8&&Math.abs(d(y,z))<1e-8&&d(x,[y[1]*z[2]-y[2]*z[1],y[2]*z[0]-y[0]*z[2],y[0]*z[1]-y[1]*z[0]])>0.99999999;
 },
 volume(state){const {pos:p,mesh:m}=state;let v=0;const ox=p[0],oy=p[1],oz=p[2];for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}return v;}
});
if(typeof module!=='undefined')module.exports=AnatomyArticular;
