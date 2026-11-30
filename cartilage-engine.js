// Experimental two-anchor deformation of costal cartilage; not a validated mechanical model.
const AnatomyCartilage=Object.freeze({
 create(data,anchor){return data.map(m=>({...m,frames:[m.bone,m.sternum].map(id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))),pos:new Float32Array(m.v.length/4*3)}));},
 vertices(meshes){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;
 for(const m of meshes){const frames=m.frames.map(f=>[f[0].now,...f.slice(1).map(a=>a.now.map((v,k)=>v-f[0].now[k]))]);for(let i=0,j=0;i<m.v.length;i+=4,j+=3){const [x,y,z,w]=m.v.slice(i,i+4);for(let k=0;k<3;k++){const a=frames[0],b=frames[1];m.pos[j+k]=(1-w)*(a[0][k]+x*a[1][k]+y*a[2][k]+z*a[3][k])+w*(b[0][k]+x*b[1][k]+y*b[2][k]+z*b[3][k]);}}
 for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,p=m.pos,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 }return out;}
});
