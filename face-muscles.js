// M21: original low-poly facial muscle proxies. No skin scan or physiological force solver.
// Bone origins sampled from BodyParts3D 4.0 (FJ3287, FJ3392, FJ3269, FJ3375, FJ3289),
// DBCLS, CC BY 4.0. Soft-tissue positions are provisional.
// Anatomy: https://www.ncbi.nlm.nih.gov/sites/books/NBK603755/table/article-156219.table1/
const AnatomyFaceMuscles=(()=>{
 const defs=[
 ['left',1,[50.335,-150.493,1501.04],[37.883,-157.889,1498.91],[17.614,-167.821,1486.34],[23.646,-156.564,1436.24]],
 ['right',-1,[-51.281,-151.038,1500.09],[-38.614,-158.657,1498.41],[-18.893,-168.276,1491.95],[-23.951,-157.217,1435.69]]
 ];
 const profiles=defs.flatMap(([side,sign,major,minor,levator,depressor])=>[
 {id:side+'-zygomaticus-major',group:'cheek',side,sign,A:major,target:'corner',width:4.2,depth:1.55,jaw:0},
 {id:side+'-zygomaticus-minor',group:'cheek',side,sign,A:minor,target:'upper-lateral',width:2.6,depth:1.15,jaw:0},
 {id:side+'-levator-labii',group:'cheek',side,sign,A:levator,target:'upper-medial',width:3.1,depth:1.2,jaw:0},
 {id:side+'-depressor-anguli',group:'cheek',side,sign,A:depressor,target:'corner',width:5.0,depth:1.4,jaw:1}
 ]);
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),scale=(a,w)=>a.map(x=>x*w),mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),length=a=>Math.hypot(...a),unit=a=>scale(a,1/(length(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>x*x*(3-2*x);
 const frame=(F,p)=>F[0].map((x,k)=>x+p[0]*F[1][k]+p[1]*F[2][k]+p[2]*F[3][k]);
 const identity=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
 // Modiolus and lip landmarks shared between strips and perioral ring.
 function landmarks(H,J,smile){
  const u=clamp(smile),nodes={};for(const [side,sign] of defs){
   const make=(x,y,z,jaw,dx=0,dz=0)=>{const p=[sign*(x+dx*u),y-u*.6,z+dz*u];return mix(frame(H,p),frame(J,p),jaw);};
   nodes[side]={corner:make(25,-183,1461,.40,4,5), 'upper-lateral':make(16,-185,1465,.08,2,2.4),'upper-medial':make(8,-187,1465,.03,.7,1.8)};
  }
  nodes.top=frame(H,[0,-188,1466+1.5*u]);nodes.bottom=frame(J,[0,-186,1457]);return nodes;
 }
 function pack(p,f){const n=new Float32Array(p.length),out=new Float32Array(p.length*2);let volume=0;for(let i=0;i<f.length;i+=3){const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3,pa=Array.from(p.subarray(a,a+3)),v=cross(sub(Array.from(p.subarray(b,b+3)),pa),sub(Array.from(p.subarray(c,c+3)),pa));volume+=pa.reduce((s,x,k)=>s+x*v[k],0)/6;for(const j of [a,b,c])for(let k=0;k<3;k++)n[j+k]+=v[k];}const sign=volume<0?-1:1;for(let i=0;i<p.length;i+=3){out.set(p.subarray(i,i+3),i*2);out.set(scale(unit(Array.from(n.subarray(i,i+3))),sign),i*2+3);}return {out,volume:Math.abs(volume)};}
 function indices(R,N,closed){const f=[];for(let i=0;i<(closed?R:R-1);i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=((i+1)%R)*N+j,d=((i+1)%R)*N+(j+1)%N;f.push(a,b,c,b,d,c);}if(!closed)for(let j=0;j<N;j++)f.push(R*N,(j+1)%N,j,R*N+1,(R-1)*N+j,(R-1)*N+(j+1)%N);return new Uint16Array(f);}
 const stripF=indices(13,10,false),ringF=indices(40,10,true);
 function strip(m,H,J,nodes){const a=frame(m.jaw?J:H,m.A),b=nodes[m.side][m.target],axis=unit(sub(b,a)),u=unit(cross(scale(H[2],-1),axis)),v=unit(cross(axis,u)),p=new Float32Array(132*3),rest=landmarks(identity,identity,0)[m.side][m.target],ratio=length(sub(b,a))/Math.max(1,length(sub(rest,m.A))),gain=Math.max(.85,Math.min(1.18,1/Math.sqrt(Math.max(.5,ratio))));
  for(let i=0;i<13;i++){const t=i/12,bulge=Math.sin(Math.PI*t),c=mix(a,b,t);c[1]-=1.5*bulge;const w=(.22+.78*bulge)*m.width*gain,d=(.40+.60*bulge)*m.depth*gain;
   for(let j=0;j<10;j++){const q=j*2*Math.PI/10;p.set(add(c,add(scale(u,w*Math.cos(q)),scale(v,d*Math.sin(q)))),(i*10+j)*3);}}
  p.set(a,390);p.set(b,393);return {...pack(p,stripF),ratio,a,b};
 }
 function ring(points,width,depth,forward){const p=new Float32Array(400*3);for(let i=0;i<40;i++){const c=points[i],t=unit(sub(points[(i+1)%40],points[(i+39)%40])),u=unit(cross(forward,t)),v=unit(cross(t,u));for(let j=0;j<10;j++){const q=j*2*Math.PI/10;p.set(add(c,add(scale(u,width*Math.cos(q)),scale(v,depth*Math.sin(q)))),(i*10+j)*3);}}return pack(p,ringF);}
 // Interpolate four shared anchors with smooth tangents, no independent corner movement.
 function lipRing(nodes,H=identity){const a=[nodes.left.corner,nodes.top,nodes.right.corner,nodes.bottom],points=[];for(let i=0;i<40;i++){const q=i/10,k=Math.floor(q),t=q-k,p0=a[(k+3)%4],p1=a[k],p2=a[(k+1)%4],p3=a[(k+2)%4];points.push(p1.map((x,j)=>.5*((2*x)+(-p0[j]+p2[j])*t+(2*p0[j]-5*x+4*p2[j]-p3[j])*t*t+(-p0[j]+3*x-3*p2[j]+p3[j])*t*t*t)));}return ring(points,2.9,1.5,scale(H[2],-1));}
 function eyeRing(H,center,closure){const b=clamp(closure),points=Array.from({length:40},(_,i)=>{const q=i*2*Math.PI/40;return frame(H,[center[0]+(17-.8*b)*Math.cos(q),center[1]-10.2,center[2]+(13.2-2*b)*Math.sin(q)]);});return ring(points,3.0,1.25,scale(H[2],-1));}
 function create({gl,anchor,bindOffset,tint,baseBuffer,baseIndex,revision,lidState,eyeCenter,render}){
  const make=id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)),H=make(46),J=make(102),matrix=f=>[f[0].now,...f.slice(1).map(a=>sub(a.now,f[0].now))];
  const meshes=[...profiles.map(p=>({id:p.id,group:p.group,profile:p,f:stripF})),{id:'orbicularis-oris',group:'mouth',f:ringF},...['left','right'].map(side=>({id:side+'-orbicularis-oculi',side,group:'eyes',f:ringF}))];
  let smile=0,localRev=0,last='',lastPose='',updates=0,eyeOnlyUpdates=0,lastNodes=null;
  function setSmile(x){if(!Number.isFinite(x))return false;const v=clamp(x);if(v!==smile){smile=v;localRev++;render();}return true;}
  function draw(selection){const visible=meshes.filter(m=>!selection.size||selection.has('preview:head')||selection.has('face:'+m.group));if(!visible.length)return;try{
   const lid=lidState(),pose=revision()+'|'+localRev,key=pose+'|'+lid.revision;if(key!==last){const eyeOnly=pose===lastPose;const h=matrix(H),j=matrix(J),nodes=landmarks(h,j,smile);lastNodes=nodes;
    for(const m of meshes){if(eyeOnly&&m.group!=='eyes')continue;m.state=m.profile?strip(m.profile,h,j,nodes):m.group==='mouth'?lipRing(nodes,h):eyeRing(h,eyeCenter(m.side),lid.visible?lid.closure:0);if(!m.vb){m.vb=gl.createBuffer();m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.f,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,m.state.out,gl.DYNAMIC_DRAW);}
    last=key;lastPose=pose;updates++;if(eyeOnly)eyeOnlyUpdates++;
   }
   gl.uniform3f(tint,.48,.30,.28);for(const m of visible){gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.f.length,gl.UNSIGNED_SHORT,0);}
  }finally{gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);bindOffset(0);}}
  return {draw,setSmile,stats:()=>({models:meshes.length,vertices:8*132+3*400,triangles:8*stripF.length/3+3*ringF.length/3,smile,updates,eyeOnlyUpdates,nodes:lastNodes,method:'shared virtual soft tissue landmarks; no skin simulation or contact audit'})};
 }
 return {profiles,landmarks,strip,lipRing,eyeRing,stripF,ringF,create};
})();
