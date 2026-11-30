// Rigid skull-frame attachment of source nasal cartilage geometry.
const AnatomyNasal=Object.freeze({
 create(data,frame){
  if(!Array.isArray(data.meshes)||!data.meshes.length||!frame||frame.length!==4)throw Error('Nasal source inventory');
  return data.meshes.map(m=>{if(m.v.length%3||m.tri.length%3||!m.v.every(Number.isFinite)||!m.tri.every(i=>Number.isInteger(i)&&i>=0&&i<m.v.length/3))throw Error('Nasal source mesh '+m.id);return {mesh:m,frame,pos:new Float32Array(m.v.length),center:[0,0,0]};});
 },
 vertices(meshes){
  const out=new Float32Array(meshes.reduce((s,m)=>s+m.mesh.tri.length*6,0));let o=0;
  for(const s of meshes){const {mesh:m,frame:g,pos:p}=s,f=[g[0].now,...g.slice(1).map(a=>a.now.map((x,k)=>x-g[0].now[k]))];const sum=[0,0,0];
   for(let j=0;j<p.length;j+=3){const [x,y,z]=m.v.slice(j,j+3);for(let k=0;k<3;k++){p[j+k]=f[0][k]+x*f[1][k]+y*f[2][k]+z*f[3][k];sum[k]+=p[j+k];}}
   s.center=sum.map(x=>x/(p.length/3));
   for(let i=0;i<m.tri.length;i+=3){const [a,b,c]=m.tri.slice(i,i+3).map(j=>j*3),u=[0,1,2].map(k=>p[b+k]-p[a+k]),v=[0,1,2].map(k=>p[c+k]-p[a+k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],...n.map(x=>x/l)],o);o+=6;}}
  }return out;
 }
});if(typeof module!=='undefined')module.exports=AnatomyNasal;
