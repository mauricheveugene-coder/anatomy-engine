// C18.21 browser-compatible adapter; opt-in only, no synthetic bone motion.
// Uses existing bone anchor frames. Original 14 costal meshes render unchanged.
const AnatomyCostalAdapterC18=(()=>{
 function coarseTriangles(m){
  if(m.v.length!==926*4||m.tri.length!==5544)throw Error('unsupported lower costal topology');
  const tri=[];
  for(let r=0;r<32;r+=2)for(let j=0;j<28;j+=2){const n=(j+2)%28,a=r*28+j,b=r*28+n,c=(r+2)*28+n,d=(r+2)*28+j;tri.push(a,b,c,a,c,d);}
  for(let j=0;j<28;j+=2){let n=(j+2)%28;tri.push(924,n,j,925,896+j,896+n);}
  return tri;
 }
 function create(original,lower,anchor,base,chain,volume){
  if(original.length!==14||lower.length!==10)throw Error('unexpected costal inventory');
  const originalMeshes=base.create(original,anchor),nodes=chain.create(lower,original),frames=new Map();
  for(const n of nodes)for(const id of [n.mesh.bone,n.mesh.sternum])if(!frames.has(id))frames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));
  return {originalMeshes,nodes,frames,base,chain,volume,lower,coarse:new Map(lower.map(m=>[m.id,coarseTriangles(m)])),diagnostics:null};
 }
 function vertices(state,lod='full'){
  const indices=m=>lod==='coarse'?state.coarse.get(m.id):m.tri;
  const original=state.base.vertices(state.originalMeshes),matrices=new Map();
  for(const [id,f] of state.frames)matrices.set(id,[f[0].now,...f.slice(1).map(a=>a.now.map((v,k)=>v-f[0].now[k]))]);
  const tr=(id,p)=>{const a=matrices.get(id);return a[0].map((x,k)=>x+p[0]*a[1][k]+p[1]*a[2][k]+p[2]*a[3][k]);};
  const posed=state.chain.pose(state.nodes,tr,true,state.volume);
  const out=new Float32Array(original.length+state.lower.reduce((n,m)=>n+indices(m).length*6,0));out.set(original);
  let o=original.length;
  for(const m of state.lower){
   const p=posed.get(m.id);if(!p.every(Number.isFinite))throw Error('nonfinite costal positions');
   const tri=indices(m);for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
  }
  state.diagnostics={original:state.originalMeshes.length,lower:state.lower.length,triangles:out.length/18,lod,posed};
  return out;
 }
 return {create,vertices,coarseTriangles};
})();
if(typeof module!=='undefined')module.exports=AnatomyCostalAdapterC18;
