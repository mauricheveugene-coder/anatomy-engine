// Reduced-order meniscus deformation. Millimetres; experimental, not clinical.
// Each cross-section consists of four vertices: outer base/top, inner base/top.
const AnatomyMeniscus=Object.freeze({
 create(data){if(data.meshes.length!==4)throw Error('Meniscus inventory');return data.meshes.map(m=>({...m,pos:new Float32Array(m.v.length),status:null}));},
 vertices(meshes,{frame,field,push,sample,flexion}){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;
 for(const m of meshes){const f=frame(m.bone),op=field(m.opponent),base=field(m.bone),p=m.pos,N=m.v.length/12-1,angle=Math.min(1,Math.abs(flexion(m.bone))/140),shift=(m.id.endsWith('lateral')?5:3)*angle;let residual=0,contacts=0;
 const world=q=>f[0].map((x,k)=>x+f[1][k]*q[0]+f[2][k]*q[1]+f[3][k]*q[2]);
 for(let j=0;j<=N;j++){const free=Math.sin(Math.PI*j/N);for(let k=0;k<4;k++){const i=j*12+k*3,q=m.v.slice(i,i+3);q[1]+=shift*free;let w=world(q);if(j>0&&j<N){for(let pass=0;pass<4;pass++){const a=op&&push(op,...w),b=base&&push(base,...w),v=a||b;if(!v)break;contacts++;const pin=free*(k%2?1:.45);w=w.map((x,h)=>x+v[h]*pin);}}p.set(w,i);for(const field of [op,base])if(field){const d=sample(field,w);if(Number.isFinite(d))residual=Math.max(residual,-d);}}}
 m.status={id:m.id,shiftMm:shift,contacts,residualMm:residual,complete:!!op&&!!base};
 for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 }return out;}
});if(typeof module!=='undefined')module.exports=AnatomyMeniscus;
