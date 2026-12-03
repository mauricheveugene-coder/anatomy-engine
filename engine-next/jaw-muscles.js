// M19: original low-poly jaw muscle approximations, not segmented soft tissue.
// Bone landmark coordinates sampled from BodyParts3D 4.0: FJ3281/3287/3289/3274,
// FJ3386/3392/3380. BodyParts3D, DBCLS, CC BY 4.0.
// Anatomy: https://www.ncbi.nlm.nih.gov/books/NBK539869/ ; https://www.ncbi.nlm.nih.gov/books/NBK541027/
const AnatomyJawMuscles=(()=>{
 const profiles=[
 {id:'left-masseter',role:'masseter',side:1,A:[58.50,-126.90,1496.95],B:[40.61,-115.54,1444.79],width:[11,15,12,8],depth:[1.1,5,4,1.1]},
 {id:'right-masseter',role:'masseter',side:-1,A:[-60.18,-125.64,1496.70],B:[-41.73,-114.06,1444.60],width:[11,15,12,8],depth:[1.1,5,4,1.1]},
 {id:'left-temporalis',role:'temporalis',side:1,A:[64.27,-97.81,1556.24],B:[43.79,-132.15,1492.96],width:[17,25,11,3],depth:[.9,3.8,2.1,1]},
 {id:'right-temporalis',role:'temporalis',side:-1,A:[-65.77,-95.58,1559.68],B:[-44.98,-132.54,1493.26],width:[17,25,11,3],depth:[.9,3.8,2.1,1]},
 // M20: single-belly proxies. Landmarks sampled on FJ3394 sphenoid and FJ3289 mandible.
 // Lateral model represents the inferior head only; disc/capsule insertion is deferred.
 {id:'left-medial-pterygoid',role:'medial-pterygoid',side:1,A:[18.980,-125.921,1484.370],B:[34.2105,-116.301,1447.680],width:[3,7,6,4],depth:[.8,3,2.5,.8]},
 {id:'right-medial-pterygoid',role:'medial-pterygoid',side:-1,A:[-19.2126,-125.892,1484.930],B:[-35.3087,-116.619,1447.980],width:[3,7,6,4],depth:[.8,3,2.5,.8]},
 {id:'left-lateral-pterygoid',role:'lateral-pterygoid',side:1,A:[21.2683,-126.870,1489.210],B:[41.097,-100.228,1497.100],width:[3,6,5,2],depth:[.8,3,2,.8]},
 {id:'right-lateral-pterygoid',role:'lateral-pterygoid',side:-1,A:[-22.555,-127.357,1488.330],B:[-42.0397,-99.9182,1497.150],width:[3,6,5,2],depth:[.8,3,2,.8]}
 ];
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),scale=(p,w)=>p.map(x=>x*w),lerp=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),len=p=>Math.hypot(...p),unit=p=>scale(p,1/(len(p)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const smooth=x=>x*x*(3-2*x);
 function topology(N=16,R=13){const f=[];for(let i=0;i<R-1;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=a+N,d=b+N;f.push(a,b,c,b,d,c);}for(let j=0;j<N;j++){f.push(R*N,(j+1)%N,j);f.push(R*N+1,(R-1)*N+j,(R-1)*N+(j+1)%N);}return new Uint16Array(f);}
 const N=16,R=13,faces=topology();
 function frame(f,p,vec=false){return [0,1,2].map(k=>(vec?0:f[0][k])+p[0]*f[1][k]+p[1]*f[2][k]+p[2]*f[3][k]);}
 function sample(a,t){const x=clamp(t,0,1)*(a.length-1),i=Math.min(a.length-2,Math.floor(x));return a[i]+(a[i+1]-a[i])*smooth(x-i);}

// M20: correction of free belly only. Never move the attachment rings or cap centers.
// SDF is sampled in bone-local coordinates; a pose-dependent field list is supplied by engine.
 const adapter=typeof AnatomySharedEngines!=='undefined'?AnatomySharedEngines.createContactAdapter({sample:sdfSample,contains:()=>true,push:sdfPush}):null;
 const distance=(f,p)=>{if(adapter)return adapter.distance(f,p,false);const d=sub(p,f.contactOrigin),v=f.contactAxes.map(a=>a.reduce((n,x,k)=>n+x*d[k],0));return sdfSample(f,...v);};
 function contactCorrect(p,fields){
  const stats={fields:fields.length,before:0,after:0,pinnedInside:0,corrected:0,maxShift:0,maxBefore:0,maxAfter:0};
  const valid=fields.filter(f=>f.contactOrigin&&f.contactAxes&&f.worldBounds);
  for(let i=0;i<p.length/3;i++){const j=i*3,orig=Array.from(p.subarray(j,j+3)),q=orig.slice(),t=i<R*N?Math.floor(i/N)/(R-1):i===R*N?0:1,free=smooth(clamp(Math.min(t,1-t)/.18,0,1));
   const near=valid.filter(f=>f.worldBounds.every(([a,b],k)=>orig[k]>=a-4&&orig[k]<=b+4));if(!near.length)continue;
   const worst=v=>Math.max(0,...near.map(f=>.15-distance(f,v))),before=worst(q);if(before>.2){stats.before++;stats.maxBefore=Math.max(stats.maxBefore,before);}
   if(free===0){if(before>.2)stats.pinnedInside++;}else for(let pass=0;pass<4;pass++){
    let best=null,depth=0;for(const f of near){const d=.15-distance(f,q);if(d>depth){const v=sdfPush(f,...q);if(v){depth=d;best=v;}}}if(!best)break;
    const trial=add(q,scale(best,free)),delta=sub(trial,orig),l=len(delta),cap=4*free,next=l>cap?add(orig,scale(delta,cap/l)):trial;if(worst(next)>=worst(q)-1e-5)break;for(let k=0;k<3;k++)q[k]=next[k];
   }
   const shift=len(sub(q,orig)),after=worst(q);if(shift>1e-5){p.set(q,j);stats.corrected++;stats.maxShift=Math.max(stats.maxShift,shift);}if(after>.2){stats.after++;stats.maxAfter=Math.max(stats.maxAfter,after);}
  }return stats;
 }
 function build(profile,H,J,fields=[]){
  const A=profile.A,B=profile.B,axis=unit(sub(B,A)),U=unit(cross([1,0,0],axis)),V=unit(cross(axis,U)),a=frame(H,A),b=frame(J,B),ratio=len(sub(b,a))/len(sub(B,A)),radius=clamp(1/Math.sqrt(Math.max(.2,ratio)),.75,1.25),p=new Float32Array((R*N+2)*3),out=new Float32Array((R*N+2)*6);
  for(let i=0;i<R;i++){const t=i/(R-1),w=smooth(t),belly=Math.sin(Math.PI*t)**2,rs=1+(radius-1)*belly;
   const C=lerp(A,B,t);C[0]+=profile.side*(profile.role==='masseter'?4.5:profile.role==='temporalis'?2.0:0)*belly;
   const width=sample(profile.width,t),depth=sample(profile.depth,t);
   for(let j=0;j<N;j++){const q=j*2*Math.PI/N,rest=add(C,add(scale(U,width*Math.cos(q)*rs),scale(V,depth*Math.sin(q)*rs))),posed=lerp(frame(H,rest),frame(J,rest),w);p.set(posed,(i*N+j)*3);}
  }
  p.set(a,R*N*3);p.set(b,(R*N+1)*3);const contact=contactCorrect(p,fields);
  const normals=new Float32Array(p.length);let volume=0;
  for(let i=0;i<faces.length;i+=3){const ia=faces[i]*3,ib=faces[i+1]*3,ic=faces[i+2]*3,pa=Array.from(p.subarray(ia,ia+3)),pb=Array.from(p.subarray(ib,ib+3)),pc=Array.from(p.subarray(ic,ic+3)),n=cross(sub(pb,pa),sub(pc,pa));volume+=pa.reduce((s,x,k)=>s+x*n[k],0)/6;for(const k of [ia,ib,ic])for(let q=0;q<3;q++)normals[k+q]+=n[q];}
  const sign=volume<0?-1:1;
  for(let i=0;i<p.length;i+=3){const n=scale(unit(Array.from(normals.subarray(i,i+3))),sign);out.set(p.subarray(i,i+3),i*2);out.set(n,i*2+3);}
  return {out,ratio,length:len(sub(b,a)),restLength:len(sub(B,A)),radius,volume:Math.abs(volume),a,b,contact};
 }
 function create({gl,anchor,headBone=46,jawBone=102,bindOffset,tint,baseBuffer,baseIndex,revision,fieldRevision=()=>0,contactFields=()=>[]}){
  const make=id=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p));
  const H=make(headBone),J=make(jawBone),matrix=f=>[f[0].now,...f.slice(1).map(a=>sub(a.now,f[0].now))],mesh=profiles.map(profile=>({profile,vb:null,ib:null,state:null}));let last=-1,lastField=-1,updates=0;
  function draw(selection){const visible=mesh.filter(m=>!selection.size||selection.has('jaw:'+m.profile.role)||selection.has('preview:head'));if(!visible.length)return;try{
   const rev=revision(),fr=fieldRevision();if(rev!==last||fr!==lastField){const h=matrix(H),j=matrix(J),fields=contactFields();for(const m of mesh){m.state=build(m.profile,h,j,fields);if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.packedBounds==='function')m.cameraBounds=AnatomyRenderer.packedBounds(m.state.out);if(!m.vb){m.vb=gl.createBuffer();m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces,gl.STATIC_DRAW);}gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,m.state.out,gl.DYNAMIC_DRAW);}last=rev;lastField=fr;updates++;}
   gl.uniform3f(tint,.48,.30,.28);for(const m of visible){if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,faces.length/3))continue;gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);bindOffset(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);}
  }finally{gl.bindBuffer(gl.ARRAY_BUFFER,baseBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,baseIndex);bindOffset(0);}}
  return {draw,stats:()=>({models:mesh.length,vertices:mesh.length*(R*N+2),triangles:mesh.length*faces.length/3,updates,items:mesh.map(m=>({id:m.profile.id,ratio:m.state?.ratio??null,length:m.state?.length??null,contact:m.state?.contact??null})),method:'procedural shells; bounded SDF belly correction; pinned residuals reported; no force computation'})};
 }
 return {profiles,faces,build,create,contactCorrect};
})();
