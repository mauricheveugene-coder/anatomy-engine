// Original experimental XPBD kernel. Consistent user units; not calibrated human tissue physics.
function createXPBD(rest,tets,invMass,options={}){
 const x=Float64Array.from(rest),prev=x.slice(),vel=new Float64Array(x.length),w=Float64Array.from(invMass),r=x.slice(),n=x.length/3,edges=[],cells=[],seen=new Set();
 if(!Number.isInteger(n)||n<4||w.length!==n||!tets.length||tets.length%4||!x.every(Number.isFinite)||!w.every(v=>Number.isFinite(v)&&v>=0))throw Error("Invalid mesh");
 const edgeCompliance=options.edgeCompliance??1e-5,volumeCompliance=options.volumeCompliance??0;
 if(![edgeCompliance,volumeCompliance].every(v=>Number.isFinite(v)&&v>=0))throw Error("Invalid compliance");
 const g=new Float64Array(12),axis=options.fiberAxis??[1,0,0],maxShortening=options.maxShortening??.25;if(!axis||axis.length!==3||!Array.from(axis).every(Number.isFinite)||!Number.isFinite(maxShortening)||maxShortening<0||maxShortening>.4)throw Error('Invalid fiber settings');const axisNorm=Math.hypot(...axis);if(!(axisNorm>0)||!Number.isFinite(axisNorm))throw Error('Invalid fiber axis');const fiber=Array.from(axis,x=>x/axisNorm);
 function volume(p,ids,grad){const [a,b,c,d]=ids.map(i=>i*3),ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],wx=p[d]-p[a],wy=p[d+1]-p[a+1],wz=p[d+2]-p[a+2];const cx=vy*wz-vz*wy,cy=vz*wx-vx*wz,cz=vx*wy-vy*wx;if(grad){grad[3]=cx/6;grad[4]=cy/6;grad[5]=cz/6;grad[6]=(wy*uz-wz*uy)/6;grad[7]=(wz*ux-wx*uz)/6;grad[8]=(wx*uy-wy*ux)/6;grad[9]=(uy*vz-uz*vy)/6;grad[10]=(uz*vx-ux*vz)/6;grad[11]=(ux*vy-uy*vx)/6;for(let k=0;k<3;k++)grad[k]=-grad[k+3]-grad[k+6]-grad[k+9]}return (ux*cx+uy*cy+uz*cz)/6}
 for(let i=0;i<tets.length;i+=4){const ids=Array.from(tets.slice(i,i+4));if(new Set(ids).size!==4||!ids.every(j=>Number.isInteger(j)&&j>=0&&j<n))throw Error("Invalid tet");let v=volume(r,ids);if(Math.abs(v)<1e-12)throw Error("Degenerate tet");if(v<0){[ids[2],ids[3]]=[ids[3],ids[2]];v=-v}cells.push({ids,v,l:0});for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){const i=Math.min(ids[a],ids[b]),j=Math.max(ids[a],ids[b]),key=i+":"+j;if(seen.has(key))continue;seen.add(key);edges.push({i,j,d:Math.hypot(r[3*i]-r[3*j],r[3*i+1]-r[3*j+1],r[3*i+2]-r[3*j+2]),l:0})}}
 for(const e of edges){const a=e.i*3,b=e.j*3;const dot=(r[a]-r[b])*fiber[0]+(r[a+1]-r[b+1])*fiber[1]+(r[a+2]-r[b+2])*fiber[2];e.parallel2=dot*dot;e.transverse2=Math.max(0,e.d*e.d-e.parallel2);e.target=e.d;}
 function pin(i,p){if(!Number.isInteger(i)||i<0||i>=n||w[i]!==0||p.length!==3||!Array.from(p).every(Number.isFinite))throw Error("Invalid anchor");x.set(p,3*i);vel.fill(0,3*i,3*i+3)}
 function step(dt=1/60,{iterations=12,damping=.12,acceleration=[0,0,0],maxVolumeError=.05,anchors=[],activation=0}={}){
  if(!Number.isFinite(dt)||dt<=0||dt>0.1||!Number.isInteger(iterations)||iterations<1||iterations>100||!Number.isFinite(damping)||damping<0||damping>1||acceleration.length!==3||!Array.from(acceleration).every(Number.isFinite)||!Number.isFinite(maxVolumeError)||maxVolumeError<0)throw Error("Invalid step");
  if(!Number.isFinite(activation)||activation<0||activation>1)throw Error('Invalid activation');
  if(!Array.isArray(anchors)||anchors.some(a=>!a||!Number.isInteger(a.i)||a.i<0||a.i>=n||w[a.i]!==0||!a.p||a.p.length!==3||!Array.from(a.p).every(Number.isFinite))||new Set(anchors.map(a=>a.i)).size!==anchors.length)throw Error("Invalid anchors");
  prev.set(x);const oldVel=vel.slice();for(const a of anchors)pin(a.i,a.p);const ae=edgeCompliance/(dt*dt),av=volumeCompliance/(dt*dt);for(let i=0;i<n;i++)if(w[i]>0)for(let k=0;k<3;k++){const j=i*3+k;vel[j]=(1-damping)*vel[j]+dt*acceleration[k];x[j]+=dt*vel[j]}const stretch=1-maxShortening*activation;for(const e of edges){e.l=0;e.target=activation===0?e.d:Math.sqrt(e.parallel2*stretch*stretch+e.transverse2/stretch)}for(const c of cells)c.l=0;
  for(let pass=0;pass<iterations;pass++){
   for(const e of edges){const a=e.i*3,b=e.j*3,dx=x[a]-x[b],dy=x[a+1]-x[b+1],dz=x[a+2]-x[b+2],len=Math.hypot(dx,dy,dz),den=w[e.i]+w[e.j]+ae;if(len<1e-12||den<=0)continue;const dl=(-(len-e.target)-ae*e.l)/den;e.l+=dl;const q=dl/len;for(let k=0;k<3;k++){const d=k===0?dx:k===1?dy:dz;x[a+k]+=w[e.i]*q*d;x[b+k]-=w[e.j]*q*d}}
   for(const c of cells){const cv=volume(x,c.ids,g)/c.v-1;let den=av;for(let a=0;a<4;a++)for(let k=0;k<3;k++){const q=g[3*a+k]/c.v;den+=w[c.ids[a]]*q*q}if(den<=1e-20)continue;const dl=(-cv-av*c.l)/den;c.l+=dl;for(let a=0;a<4;a++)for(let k=0;k<3;k++)x[3*c.ids[a]+k]+=w[c.ids[a]]*dl*g[3*a+k]/c.v}
  }
  const report=diagnostics();if(!x.every(Number.isFinite)||report.inverted||report.maxRelativeVolumeError>maxVolumeError){x.set(prev);vel.set(oldVel);return {ok:false,reason:"unsafe volume",...report}}
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){const j=i*3+k;vel[j]=w[i]?(x[j]-prev[j])/dt:0}return {ok:true,...report}
 }
 function diagnostics(){let restVolume=0,currentVolume=0,maxRelativeVolumeError=0,inverted=0;for(const c of cells){const v=volume(x,c.ids);restVolume+=c.v;currentVolume+=v;if(!(v>0))inverted++;maxRelativeVolumeError=Math.max(maxRelativeVolumeError,Math.abs(v/c.v-1))}return {restVolume,currentVolume,maxRelativeVolumeError,inverted,vertices:n,tetrahedra:cells.length,edges:edges.length}}
 return {positions:x,pin,step,diagnostics};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createXPBD};else if(typeof globalThis!=='undefined')globalThis.AnatomyXPBD={createXPBD};
