// C11: reduced-order labrum deformation, fixed rim attachment, bone SDF contact.
const AnatomyLabrum=Object.freeze({
 create(data){if(data.meshes.length!==4)throw Error('Labrum inventory');return data.meshes.map(m=>{if(m.v.length%12||!m.v.every(Number.isFinite)||!(m.restVolume>0))throw Error('Invalid labrum mesh');return {...m,pos:new Float32Array(m.v.length),status:null};});},
 vertices(meshes,{frame,field,push,sample}){const out=new Float32Array(meshes.reduce((n,m)=>n+m.tri.length*6,0));let o=0;
 for(const m of meshes){const f=frame(m.bone),op=field(m.opponent),base=field(m.bone),p=m.pos;let residual=0,contacts=0;const world=q=>f[0].map((x,k)=>x+f[1][k]*q[0]+f[2][k]*q[1]+f[3][k]*q[2]);
 for(let i=0;i<m.v.length;i+=3){const k=(i/3)%4,rest=world(m.v.slice(i,i+3));let w=rest;if(k>=2){for(let pass=0;pass<4;pass++){const v=(op&&push(op,...w))||(base&&push(base,...w));if(!v)break;contacts++;w=w.map((x,h)=>x+v[h]*(k===2?1:.6));const d=w.map((x,h)=>x-rest[h]),l=Math.hypot(...d);if(l>2.5)w=rest.map((x,h)=>x+d[h]*2.5/l);}}
 p.set(w,i);for(const field of [op,base])if(field){const d=sample(field,w);if(Number.isFinite(d))residual=Math.max(residual,-d);}}
 m.status={id:m.id,contacts,residualMm:residual,complete:!!op&&!!base};
 for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 }return out;}
});if(typeof module!=='undefined')module.exports=AnatomyLabrum;
