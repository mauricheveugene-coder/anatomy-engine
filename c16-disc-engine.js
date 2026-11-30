// C16: interpolate validated elastic TMJ shapes in the temporal bone frame.
// Sternoclavicular discs use the existing two-anchor volume-preserving model.
const AnatomyC16Discs=Object.freeze({
 create(data,elastic,frames){if(data.meshes.length!==4||elastic.meshes.length!==2)throw Error('C16 disc inventory');return data.meshes.map(m=>{const fit=elastic.meshes.find(x=>x.id===m.id);if(m.joint==='temporomandibular'){if(!fit||fit.path.length!==31||fit.summary.failed.length||!frames.has(m.other))throw Error('TMJ motion audit');return {mesh:m,fit,frame:frames.get(m.other),pos:new Float32Array(m.v.length),ratio:1,residualMm:0,complete:false};}return AnatomyPubicDisc.create(m,frames);});},
 vertices(s,angle,sample){if(!s.fit)return AnatomyPubicDisc.vertices(s,sample);const m=s.mesh,p=s.pos,a=Math.max(0,Math.min(30,angle)),i=Math.min(29,Math.floor(a)),t=a-i,u=s.fit.path[i].positions,v=s.fit.path[i+1].positions,g=s.frame,f=[g[0].now,...g.slice(1).map(a=>a.now.map((x,k)=>x-g[0].now[k]))];for(let j=0;j<p.length;j+=3){const q=[0,1,2].map(k=>u[j+k]+t*(v[j+k]-u[j+k]));for(let k=0;k<3;k++)p[j+k]=f[0][k]+q[0]*f[1][k]+q[1]*f[2][k]+q[2]*f[3][k];}
 s.ratio=AnatomyPubicDisc.volume(p,m.tri)/m.restVolume;s.residualMm=0;s.complete=true;
 const check=q=>{for(const id of [m.bone,m.other]){const d=sample(id,q);if(d==null||!Number.isFinite(d))s.complete=false;else s.residualMm=Math.max(s.residualMm,-d);}};
 for(let j=0;j<p.length;j+=3)check(Array.from(p.subarray(j,j+3)));
 const out=new Float32Array(m.tri.length*6);let o=0;for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;check([0,1,2].map(k=>(p[a+k]+p[b+k]+p[c+k])/3));for(const j of [a,b,c]){out.set([p[j],p[j+1],p[j+2],nx/l,ny/l,nz/l],o);o+=6;}}
 return out;}
});