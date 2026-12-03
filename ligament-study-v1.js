// Original anatomy study meshes, mm; no third-party mesh or photograph embedded.
// References: PMID 24972997, 24841941, 22030378, 17349472.
// Width/thickness targets are educational approximations, not subject-specific registration.
const AnatomyLigamentStudyV1=(()=>{
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
 const profiles={
 ACL:{width:[14.5,13.3,11.4,10,12.5],depth:[3.5,3.2,3,3.9,3.8],twist:Math.PI*.40,color:'#e6d3c3',roughness:.48,shape:'flat-twisted-ribbon'},
 PCL:{width:[14,11,10,11,13],depth:[5,6,6.5,5.5,4],twist:-Math.PI*.16,color:'#e0d0bd',roughness:.51,shape:'paired-bundle-envelope'},
 MCL:{width:[10,16,22,18,14],depth:[2.8,2.4,2.2,2.2,2.5],twist:Math.PI*.07,color:'#e8ddc7',roughness:.57,shape:'fan-shaped-sheet'},
 LCL:{width:[5.6,4.6,4.1,4.5,5.3],depth:[4.5,3.8,3.5,3.8,4.2],twist:Math.PI*.03,color:'#ded4c2',roughness:.53,shape:'rounded-cord'}
 };
 function interp(a,t){const p=t*(a.length-1),i=Math.min(a.length-2,Math.floor(p)),u=p-i,h=u*u*(3-2*u);return a[i]*(1-h)+a[i+1]*h;}
 function create(b,N=40,S=40){
  const q=profiles[b.id];if(!q)throw Error('Unknown knee ligament '+b.id);
  const a=b.A.now,z=b.B.now,d=sub(z,a),u=unit(d),ref=sub(b.axis.now,a),trans=sub(ref,mul(u,dot(ref,u))),p=Math.hypot(...trans)>1e-8?unit(trans):unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[0,1,0])),side=b.side==='left'?1:-1;
  const v=[],f=[],sectionScale=Math.max(.65,Math.min(1.3,Math.sqrt((Number.isFinite(b.restLength)&&b.restLength>0?b.restLength:Math.max(Math.hypot(...d),1))/Math.max(Math.hypot(...d),1))));
  for(let i=0;i<=N;i++){
   const t=i/N,center=add(add(a,mul(d,t)),mul(p,b.bow*Math.sin(Math.PI*t))),T=unit(add(d,mul(p,b.bow*Math.PI*Math.cos(Math.PI*t)))),V=unit(sub(p,mul(T,dot(p,T)))),W=unit(cross(T,V)),angle=side*q.twist*(t-.5),X=add(mul(V,Math.cos(angle)),mul(W,Math.sin(angle))),Y=add(mul(W,Math.cos(angle)),mul(V,-Math.sin(angle)));
   const edge=Math.sin(Math.PI*t),elastic=1+(sectionScale-1)*edge*edge,width=interp(q.width,t)/2*elastic,depth=interp(q.depth,t)/2*elastic;
   const axes=typeof AnatomyLigaments!=='undefined'?AnatomyLigaments.attachmentAxes(b,t,X,Y,side*q.twist*((t<.5?0:1)-.5)):[X,Y];
   for(let j=0;j<S;j++){
    const th=2*Math.PI*j/S,c=Math.cos(th),s=Math.sin(th),pow=b.id==='MCL'?0.77:b.id==='ACL'?.86:1;
    const sx=Math.sign(c)*Math.pow(Math.abs(c),pow),sy=Math.sign(s)*Math.pow(Math.abs(s),pow);
    const ribs=1+edge*.024*Math.cos(10*th+.35*Math.sin(4*Math.PI*t))+.012*edge*Math.sin(5*th+3*t);
    const groove=b.id==='PCL'?1-.16*edge*Math.exp(-Math.pow(s/.23,2)):1;
    v.push(add(center,add(mul(axes[0],depth*sx*ribs*groove),mul(axes[1],width*sy*ribs))));
   }
  }
  if(typeof AnatomyLigaments!=='undefined')AnatomyLigaments.conformStudyFootprints(b,v,N,S);
  for(let i=0;i<N;i++)for(let j=0;j<S;j++){const k=(j+1)%S,A=i*S+j,D=i*S+k,B=(i+1)*S+j,C=(i+1)*S+k;f.push([A,D,B],[D,C,B]);}
  const first=v.push(a.slice())-1,last=v.push(z.slice())-1;
  for(let j=0;j<S;j++){const k=(j+1)%S;f.push([first,k,j],[last,N*S+j,N*S+k]);}
  return {v,f,profile:q};
 }
 function unpack(data){const v=[],f=[],map=new Map();for(let i=0;i<data.length;i+=18){const face=[];for(let j=0;j<3;j++){const p=Array.from(data.slice(i+j*6,i+j*6+3)),key=p.map(x=>x.toFixed(5)).join(',');if(!map.has(key)){map.set(key,v.length);v.push(p)}face.push(map.get(key))}if(new Set(face).size===3)f.push(face)}return {v,f};}
 // Smooth normals along collagen bundles, flat normals on attachment caps.
 function packed(b,N=40,S=40){
  const g=create(b,N,S),normals=g.v.map(()=>[0,0,0]),faces=g.f.map(f=>cross(sub(g.v[f[1]],g.v[f[0]]),sub(g.v[f[2]],g.v[f[0]])));
  for(let i=0;i<2*N*S;i++)for(const j of g.f[i])normals[j]=add(normals[j],faces[i]);
  // MP76: normalize each lateral vertex and face once; retain exact arithmetic and winding.
  const lateralFaces=2*N*S;
  for(let j=0;j<(N+1)*S;j++)normals[j]=unit(normals[j]);
  const out=new Float32Array(g.f.length*18);let o=0;
  for(let i=0;i<g.f.length;i++){
   const face=unit(faces[i]);
   for(const j of g.f[i]){out.set(g.v[j],o);const smooth=i<lateralFaces?normals[j]:face;out.set(dot(face,smooth)>0?smooth:face,o+3);o+=6;}
  }
  return out;
 }
 return {profiles,create,unpack,packed};
})();if(typeof module!=='undefined')module.exports=AnatomyLigamentStudyV1;
