// Experimental disc geometry derived from BodyParts3D bone meshes, CC BY 4.0.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {raw,ix,bones}=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})',{atob:s=>Buffer.from(s,'base64').toString('binary')});
const packed=Buffer.from(raw,'base64'),index=Buffer.from(ix,'base64');
const point=i=>[0,1,2].map(k=>packed.readInt16LE((i*3+k)*2)/10);
const meshes=new Map();
function mesh(id){if(meshes.has(id))return meshes.get(id);const b=bones[id],ts=[];for(let i=b[4];i<b[4]+b[5];i+=3){const p=[0,1,2].map(k=>point(b[6]+index.readUInt16LE((i+k)*2)));ts.push(p);}const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const t of ts)for(const p of t)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}const m={ts,lo,hi};meshes.set(id,m);return m;}
function ray(m,x,y){const z=[];for(const [a,b,c] of m.ts){const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],d=ux*vy-uy*vx;if(Math.abs(d)<1e-9)continue;const dx=x-a[0],dy=y-a[1],u=(dx*vy-dy*vx)/d,v=(ux*dy-uy*dx)/d;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)z.push(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));}return z.sort((a,b)=>a-b);}

// C10: experimental wedge-shaped fibrocartilage on each tibial plateau.
// All dimensions are estimated from the existing bone surfaces, not segmented menisci.
const out=[],issues=[];
for(const [side,femur,tibia] of [['left',74,95],['right',169,189]]){
 const F=mesh(femur),T=mesh(tibia),zTop=T.hi[2],near=T.ts.flat().filter(p=>p[2]>zTop-18);
 const xmin=Math.min(...near.map(p=>p[0])),xmax=Math.max(...near.map(p=>p[0])),ymin=Math.min(...near.map(p=>p[1])),ymax=Math.max(...near.map(p=>p[1])),mid=(xmin+xmax)/2;
 for(const role of ['medial','lateral']){
  const positive=side==='left'?role==='lateral':role==='medial';
  const xl=positive?mid:xmin,xh=positive?xmax:mid;
  const cx=(xl+xh)/2,cy=(ymin+ymax)/2,rx=(xh-xl)*.42,ry=(ymax-ymin)*.42;
  const N=48,opening=role==='medial'?1.25:.72,angle=positive?Math.PI:0;
  let best=null;
  for(const factor of [1,.92,.84,.76,.68,.60]){
   const v=[],tri=[];let failed=false,minGap=Infinity,maxThickness=0;
   for(let j=0;j<=N;j++){
    const t=angle+opening/2+(2*Math.PI-opening)*j/N,tip=Math.sin(Math.PI*j/N),width=.30+.18*tip;
    for(const radial of [1,1-width]){
     const x=cx+rx*factor*radial*Math.cos(t),y=cy+ry*factor*radial*Math.sin(t);
     const low=ray(T,x,y),up=ray(F,x,y);if(!low.length||!up.length){failed=true;break;}
     const z=low[low.length-1],gap=up[0]-z;
     if(z<zTop-18||gap<.65||gap>25){failed=true;break;}
     const base=z+.12,h=Math.min(gap-.24,(radial===1?4.5:1.15)*(.45+.55*tip));
     if(h<.2){failed=true;break;}
     v.push(x,y,base,x,y,base+h);minGap=Math.min(minGap,gap);maxThickness=Math.max(maxThickness,h);
    }if(failed)break;
   }
   if(failed)continue;
   for(let j=0;j<N;j++){const a=j*4,b=a+4;for(const [u,w] of [[0,2],[2,3],[3,1],[1,0]])tri.push(a+u,b+u,b+w,a+u,b+w,a+w);}
   tri.push(0,2,3,0,3,1);const e=N*4;tri.push(e,e+3,e+2,e,e+1,e+3);
   const edges=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),q=edges.get(key)||[0,0];q[0]++;q[1]+=a<b?1:-1;edges.set(key,q);}
   // Correct winding of end caps if the orientation check detects the reversed convention.
   if(![...edges.values()].every(([n,w])=>n===2&&w===0)){for(let i=tri.length-12;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];}
   const check=new Map();for(let i=0;i<tri.length;i+=3)for(let k=0;k<3;k++){const a=tri[i+k],b=tri[i+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b),q=check.get(key)||[0,0];q[0]++;q[1]+=a<b?1:-1;check.set(key,q);}assert([...check.values()].every(([n,w])=>n===2&&w===0));
   let vol=0;const ox=v[0],oy=v[1],oz=v[2];for(let i=0;i<tri.length;i+=3){const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3,ax=v[a]-ox,ay=v[a+1]-oy,az=v[a+2]-oz,bx=v[b]-ox,by=v[b+1]-oy,bz=v[b+2]-oz,cx=v[c]-ox,cy=v[c+1]-oy,cz=v[c+2]-oz;vol+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}if(vol<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];vol=-vol;}
   assert(Number.isFinite(vol)&&vol>0&&v.every(Number.isFinite));best={id:side+':'+role,bone:tibia,opponent:femur,v,tri,restVolume:vol,minGap,maxThickness,factor};break;
  }
  if(best){out.push(best);console.log(JSON.stringify({id:best.id,volume:best.restVolume,minGap:best.minGap,maxThickness:best.maxThickness,factor:best.factor}));}else issues.push({side,role,reason:'No complete registered footprint',bounds:[xl,xh,ymin,ymax,zTop]});
 }
}
fs.mkdirSync('meniscus-output',{recursive:true});fs.writeFileSync('meniscus-output/meniscus-data.json',JSON.stringify({units:'mm',method:'experimental tibial plateau ray registration and wedge geometry; not clinical segmentation',meshes:out,issues}));fs.writeFileSync('meniscus-output/ATTRIBUTION.txt','BodyParts3D, © The Database Center for Life Science, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/; derived experimental meniscus geometry.\n');console.log(JSON.stringify({accepted:out.length,issues}));assert.equal(out.length,4,JSON.stringify(issues));
