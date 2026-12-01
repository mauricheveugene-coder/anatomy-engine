// C18.21 browser-compatible adapter; opt-in only, no synthetic bone motion.
// Uses existing bone anchor frames. Original 14 costal meshes render unchanged.
const AnatomyCostalAdapterC18=(()=>{
 function create(original,lower,anchor,base,chain,volume){
  if(original.length!==14||lower.length!==10)throw Error('unexpected costal inventory');
  const originalMeshes=base.create(original,anchor),nodes=chain.create(lower,original),frames=new Map();
  for(const n of nodes)for(const id of [n.mesh.bone,n.mesh.sternum])if(!frames.has(id))frames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));
  return {originalMeshes,nodes,frames,base,chain,volume,lower,diagnostics:null};
 }
 function vertices(state){
  const original=state.base.vertices(state.originalMeshes),matrices=new Map();
  for(const [id,f] of state.frames)matrices.set(id,[f[0].now,...f.slice(1).map(a=>a.now.map((v,k)=>v-f[0].now[k]))]);
  const tr=(id,p)=>{const a=matrices.get(id);return a[0].map((x,k)=>x+p[0]*a[1][k]+p[1]*a[2][k]+p[2]*a[3][k]);};
  const posed=state.chain.pose(state.nodes,tr,true,state.volume);
  const out=new Float32Array(original.length+state.lower.reduce((n,m)=>n+m.tri.length*6,0));out.set(original);
  let o=original.length;
  for(const m of state.lower){
   const p=posed.get(m.id);if(!p.every(Number.isFinite))throw Error('nonfinite costal positions');
   for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
  }
  state.diagnostics={original:state.originalMeshes.length,lower:state.lower.length,triangles:out.length/18,posed};
  return out;
 }
 return {create,vertices};
})();
if(typeof module!=='undefined')module.exports=AnatomyCostalAdapterC18;
