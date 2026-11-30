// Experimental fusiform muscle envelope around an audited fibre centreline.
// This is a geometric prototype, not a segmented anatomical muscle.
const AnatomyJawEnvelope=Object.freeze({
 mesh(route,role,targetVolume=null,options={}){
  const n=route.length/3, sides=12, points=Array.from({length:n},(_,i)=>route.slice(3*i,3*i+3));
  if(n<3||!points.flat().every(Number.isFinite))throw Error('Invalid fibre route');
  const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/(Math.hypot(...a)||1));
  const profiles={masseter:[5,9],temporalis:[3,7],'medial-pterygoid':[4,5],'lateral-pterygoid-inferior':[3,4],'lateral-pterygoid-superior':[2,3],'digastric-anterior':[2.5,3.5]};
  const original=profiles[role];if(!original)throw Error('Unknown muscle');const aspect=options.aspect??1,radii=[original[0]*aspect,original[1]/aspect];
  for(let pass=0;pass<(options.smooth??0);pass++){const next=points.map((p,i)=>i===0||i===n-1?p:p.map((x,k)=>.5*x+.25*(points[i-1][k]+points[i+1][k])));for(let i=1;i<n-1;i++)points[i]=next[i];}
  const arc=[0];for(let i=1;i<n;i++)arc.push(arc[i-1]+Math.hypot(...sub(points[i],points[i-1])));
  const total=arc.at(-1),v=[],tri=[];if(!(total>0))throw Error('Zero fibre length');
  let u=null;
  for(let i=1;i<n-1;i++){
   const t=unit(sub(points[i+1],points[i-1])),ref=u||[1,0,0];let r=ref.map((x,k)=>x-dot(ref,t)*t[k]);
   if(Math.hypot(...r)<1e-5){const a=Math.abs(t[1])<.9?[0,1,0]:[0,0,1];r=a.map((x,k)=>x-dot(a,t)*t[k]);}
   u=unit(r);const w=cross(t,u),s=arc[i]/total,belly=Math.sin(Math.PI*s)**(options.taper??.8),twist=options.twist??0;
   for(let j=0;j<sides;j++){const h=2*Math.PI*j/sides,co=Math.cos(twist),si=Math.sin(twist),a=radii[0]*Math.cos(h),b=radii[1]*Math.sin(h);v.push(...points[i].map((x,k)=>x+belly*((a*co-b*si)*u[k]+(a*si+b*co)*w[k])));}
  }
  const first=v.length/3;v.push(...points[0]);const last=v.length/3;v.push(...points[n-1]);
  for(let j=0;j<sides;j++){const k=(j+1)%sides;tri.push(first,k,j);for(let i=0;i<n-3;i++){const a=i*sides+j,b=i*sides+k,c=(i+1)*sides+k,d=(i+1)*sides+j;tri.push(a,b,c,a,c,d);}tri.push(last,(n-3)*sides+j,(n-3)*sides+k);}
  const volume=pos=>{let s=0;const o=points[0];for(let i=0;i<tri.length;i+=3){const p=tri.slice(i,i+3).map(j=>sub(pos.slice(j*3,j*3+3),o));s+=dot(p[0],cross(p[1],p[2]))/6;}return s;};
  let vol=volume(v);if(vol<0){for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];vol=-vol;}
  if(!(vol>0))throw Error('Invalid envelope volume');
  if(targetVolume!==null){const scale=Math.sqrt(targetVolume/vol);for(let i=1;i<n-1;i++)for(let j=0;j<sides;j++)for(let k=0;k<3;k++){const a=((i-1)*sides+j)*3+k;v[a]=points[i][k]+(v[a]-points[i][k])*scale;}}
  return {v,tri,volume:volume(v),lengthMm:total,nodeCount:n,sides};
 }
});if(typeof module!=='undefined')module.exports=AnatomyJawEnvelope;
