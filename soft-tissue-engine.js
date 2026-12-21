// Original procedural laryngeal completion + registered eye meshes. Educational, not clinical CT segmentation.
const AnatomySoftTissue=(()=>{
 const origin=[0,-102,1387.2],eyeCenters=[[-30.470,-151.973,1518.085],[29.158,-152.024,1518.071]];
 // M16: sphere fit of uploaded atlas sclera FJ1368/FJ1317; right-side outliers removed.
 function boundedGaze(yaw,pitch){if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return null;const k=15/Math.max(15,Math.hypot(yaw,pitch));return {yaw:yaw*k,pitch:pitch*k};}
 function rotateGaze(p,g){const a=g.yaw*Math.PI/180,b=g.pitch*Math.PI/180,c=Math.cos(a),s=Math.sin(a),C=Math.cos(b),S=Math.sin(b),x=p[0]*c-p[1]*s,y=p[0]*s+p[1]*c;return [x,y*C+p[2]*S,-y*S+p[2]*C];}
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 // V168. Independent orbital paths in native skull coordinates. The anterior
 // disc follows gaze, while the canal and the attachment to the chiasm are fixed.
 const opticPaths=[[[-27.47,-140.923,1517.085],[-25.942,-138.295,1518.645],[-24.43,-135.646,1520.216],[-22.99,-133.028,1521.793],[-21.573,-130.46,1523.416],[-20.17,-127.951,1525.044],[-18.935,-125.538,1526.468],[-18.063,-123.154,1527.415],[-17.952,-120.709,1527.369],[-18.194,-117.979,1526.486],[-17.541,-115.12,1526.096],[-16.09,-112.496,1526.355],[-13.948,-110.231,1527.472],[-11.395,-108.25,1529.352],[-8.638,-106.463,1531.847],[-5.771,-104.722,1534.711],[-2.85,-103.0,1537.75]],[[26.158,-140.974,1517.071],[24.784,-138.383,1518.576],[23.367,-135.81,1520.106],[21.915,-133.255,1521.651],[20.43,-130.737,1523.234],[18.938,-128.256,1524.826],[17.603,-125.803,1526.223],[16.632,-123.361,1527.145],[16.318,-120.898,1527.183],[16.634,-118.3,1526.237],[16.143,-115.529,1525.801],[14.736,-112.971,1526.144],[12.648,-110.686,1527.338],[10.117,-108.688,1529.326],[7.342,-106.797,1531.856],[4.464,-104.907,1534.723],[1.55,-103.0,1537.75]]];
 function opticMesh(side){
  const k=side==='right'?0:1,path=opticPaths[k],center=eyeCenters[k];
  const rows=(path.length-1)*4,N=28,v=[],tri=[];
  const point=t=>{
   t=Math.max(0,Math.min(rows,t))/4;
   const i=Math.min(path.length-2,Math.floor(t)),u=t-i;
   const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)];
   return b.map((q,j)=>q+.5*u*(c[j]-a[j]+u*(2*a[j]-5*q+4*c[j]-d[j]+u*(3*(q-c[j])+d[j]-a[j]))));
  };
  const emit=q=>v.push(q[0]-center[0],q[2]-center[2],center[1]-q[1]);
  for(let i=0;i<=rows;i++){
   const p=point(i),l=point(i-.1),h=point(i+.1),d=h.map((x,j)=>x-l[j]);
   const len=Math.hypot(...d),[dx,dy,dz]=d.map(x=>x/len),a=Math.hypot(dx,dy);
   const r=1.22+.42*(1-smooth(i/25))+.44*smooth((i-48)/16);
   for(let j=0;j<N;j++){
    const u=r*Math.cos(2*Math.PI*j/N),w=r*Math.sin(2*Math.PI*j/N);
    emit([p[0]+(dy*u+dx*dz*w)/a,p[1]+(-dx*u+dy*dz*w)/a,p[2]-a*w]);
    if(i){const o=(i-1)*N+j,b=(i-1)*N+(j+1)%N;tri.push(o,b,o+N,b,b+N,o+N);}
   }
  }
  for(const end of [0,rows]){
   const index=v.length/3;emit(point(end));
   for(let j=0;j<N;j++){const a=end*N+j,b=end*N+(j+1)%N;tri.push(index,end?a:b,end?b:a);}
  }
  return {id:side+'-optic-nerve',role:'optic-nerve',v,tri};
 }
 function nerveWeight(z){return smooth((z+22)/10);}


// M17: optional procedural eyelid shells. No skin atlas or clinical geometry is implied.
 // M18: asymmetric blink envelope (illustrative, not measured physiology).
 function blinkEnvelope(ms){if(!Number.isFinite(ms)||ms<=0)return 0;if(ms<100)return smooth(ms/100);if(ms<120)return 1;if(ms<300)return 1-smooth((ms-120)/180);return 0;}
 function lidEdge(upper,b,h){return ((upper?.40:-.48)*(1-b)-.20*b)*Math.cos(h);}
 function lidMesh(side,upper,closure=0){
  const v=[],tri=[],N=24,M=7,S=(N+1)*(M+1),b=Math.max(0,Math.min(1,closure));
  for(let layer=0;layer<2;layer++)for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
   const h=-1.24+2.48*i/N,r=13.55-layer*.48,edge=lidEdge(upper,b,h),outer=upper?1.12:-1.12,p=edge+(outer-edge)*j/M;
   v.push(r*Math.sin(h),r*Math.cos(h)*Math.sin(p),r*Math.cos(h)*Math.cos(p));
  }
  const f=(i,j)=>i*(M+1)+j;
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=f(i,j),b=f(i+1,j),c=f(i,j+1),d=f(i+1,j+1);tri.push(a,b,c,b,d,c,a+S,c+S,b+S,b+S,c+S,d+S);}
  const rim=[];for(let i=0;i<N;i++)rim.push(f(i,0));for(let j=0;j<M;j++)rim.push(f(N,j));for(let i=N;i>0;i--)rim.push(f(i,M));for(let j=M;j>0;j--)rim.push(f(0,j));
  for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];tri.push(b,a,a+S,b,a+S,b+S);}
  return {id:side+'-'+(upper?'upper':'lower')+'-lid',role:'eyelid',v,tri};
 }


// M27: illustrative closure linked to M26 lift; no airway seal/flow claim.
// Reference anatomy: NCBI NBK538307, NBK535342, NBK545265.
 function larynxState(lift){const u=Math.max(0,Math.min(1,Number.isFinite(lift)?lift:0));return {lift:u,closure:smooth(u/.8),epiglottis:smooth((u-.15)/.85),revision:u};}
 // M28: normalized demonstration timeline, not measured swallowing timing.
 function swallowPhase(value){
  const t=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
  const pulse=(a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
  const lift=pulse(.25,.49,.65,.95),closure=pulse(.24,.43,.69,.93),epiglottis=pulse(.36,.56,.67,.91);
  return {phase:t,lift,closure,epiglottis,tongue:pulse(.03,.24,.46,.74),palate:pulse(.10,.30,.68,.94),upper:pulse(.30,.46,.51,.73),middle:pulse(.40,.56,.61,.83),lower:pulse(.50,.66,.72,.96),revision:'phase:'+t};
 }
 // V21: deform the fold between its anterior thyroid and posterior arytenoid
 // attachments, using the same rigid transformations as the cartilages.
 function foldAttachmentPose(side,p,t,state){
  const angle=(2*state.lift+3*state.closure)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),y=p[1]-5,z=p[2]-12;
  const front=[p[0],5+y*c-z*s,12+y*s+z*c];
  const back=cartilagePose(side+'-arytenoid',p,[0,0,1],state).p;
  const w=t;
  return front.map((x,k)=>x+(back[k]-x)*w);
 }
 function foldMesh(side,state){const v=[],tri=[],R=17,N=16,sign=side==='left'?1:-1;
  for(let i=0;i<R;i++){const t=i/(R-1),y=-13+14.5*t,c=1.15+2.65*t,z=17.2+.65*t,rx=.65+.35*Math.sin(Math.PI*t),rz=.55+.65*Math.sin(Math.PI*t);const center=foldAttachmentPose(side,[sign*c,y,z],t,state),ring=[];let min=Infinity;for(let j=0;j<N;j++){const a=j*2*Math.PI/N,p=foldAttachmentPose(side,[sign*(c+rx*Math.cos(a)),y,z+rz*Math.sin(a)],t,state);ring.push(p);min=Math.min(min,sign*p[0]);}const clearance=.03,extent=sign*center[0]-min,scale=extent>0?Math.min(1,Math.max(0,(sign*center[0]-clearance)/extent)):1;for(const p of ring){p[0]=center[0]+(p[0]-center[0])*scale;v.push(...p);}}
  for(let i=0;i<R-1;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=a+N,d=b+N;tri.push(a,b,c,b,d,c);}
  for(let i=0;i<2;i++){const k=v.length/3,t=i,y=-13+14.5*t,c=1.15+2.65*t;v.push(...foldAttachmentPose(side,[sign*c,y,17.2+.65*t],t,state));for(let j=0;j<N;j++){const a=i*(R-1)*N+j,b=i*(R-1)*N+(j+1)%N;tri.push(...(i?[k,a,b]:[k,b,a]));}}
  if(sign<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];
  return {id:side+'-vocal-fold',role:'vocal-fold',v,tri};
 }
 // V22: two-stage epiglottic flexion. The petiole follows the same thyroid
 // transform as the anterior vocal-fold attachment. The free tip flexes
 // progressively instead of rotating the entire cartilage as a rigid plate.
 // Educational motion, not calibrated swallowing biomechanics.
 // Anatomy: https://pmc.ncbi.nlm.nih.gov/articles/PMC9873719/
 // Neutral centerline follows the existing loft profiles. Bending the centerline
 // rather than the anterior edge reduces artificial compression of the leaf.
 function epiglotticPoint(p,state){
  const u=Math.max(0,Math.min(1,state.epiglottis||0)),lift=state.lift||0,closure=state.closure||0;
  const z=p[2],base=28,knee=45,rad=Math.PI/180,first=65*smooth(u/.65)*rad,second=30*smooth((u-.55)/.45)*rad;
  const thetaAt=h=>-first*smooth((h-base)/18)-second*smooth((h-knee)/12);
  const midY=h=>-15+11*smooth((h-base)/28);
  const midSlope=h=>{const t=(h-base)/28;return t>0&&t<1?66*t*(1-t)/28:0;};
  const h=z-base,steps=Math.max(1,Math.ceil(Math.abs(h)/.5)),ds=h/steps;
  let cy=-15,cz=base;
  for(let i=0;i<steps;i++){const h=base+(i+.5)*ds,theta=thetaAt(h),d=midSlope(h);cy+=(d*Math.cos(theta)-Math.sin(theta))*ds;cz+=(d*Math.sin(theta)+Math.cos(theta))*ds;}
  // Exact rest geometry; remove midpoint quadrature drift before rotation.
  if(u===0){cy=midY(z);cz=z;}
  const theta=thetaAt(z),dy=p[1]-midY(z),qy=cy+dy*Math.cos(theta),qz=cz+dy*Math.sin(theta);
  const a=(2*lift+3*closure)*rad,c=Math.cos(a),s=Math.sin(a);
  return [p[0],5+(qy-5)*c-(qz-12)*s,12+(qy-5)*s+(qz-12)*c];
 }
 function cartilagePose(id,p,n,state){if(id==='epiglottis'){
  const q=epiglotticPoint(p,state),e=.01;
  // x stays unchanged; only the yz deformation needs differentiation.
  const a=p.slice(),b=p.slice(),c=p.slice(),d=p.slice();a[1]+=e;b[1]-=e;c[2]+=e;d[2]-=e;
  const A=epiglotticPoint(a,state),B=epiglotticPoint(b,state),C=epiglotticPoint(c,state),D=epiglotticPoint(d,state);
  const yy=(A[1]-B[1])/(2*e),zy=(A[2]-B[2])/(2*e),yz=(C[1]-D[1])/(2*e),zz=(C[2]-D[2])/(2*e);
  const N=[(yy*zz-yz*zy)*n[0],zz*n[1]-zy*n[2],-yz*n[1]+yy*n[2]],l=Math.hypot(...N)||1;
  return {p:q,n:N.map(x=>x/l)};
 }
  if(/arytenoid|corniculate/.test(id)){const sign=id.startsWith('left')?1:-1,a=-sign*12*state.closure*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=p[0]-sign*5.1,y=p[1]-7.6;return {p:[sign*(5.1-.65*state.closure)+x*c-y*s,7.6+x*s+y*c,p[2]-2*(state.lift||0)],n:[n[0]*c-n[1]*s,n[0]*s+n[1]*c,n[2]]};}
  if(/cuneiform/.test(id)){const f=state.closure||0;return {p:[p[0]*(1-.06*f),p[1]+.6*f,p[2]-1.2*(state.lift||0)],n};}
  return {p,n};
 }

 // V23: original procedural elastic attachment bands. Selected surface vertices
 // on the existing thyroid/hyoid/epiglottic meshes; anatomical footprint sizes
 // and material response are illustrative. References: NBK538202, PMC9873719.
 const epiglotticBands=[
  {id:'thyroepiglottic',a:[.47707799077034,-19.852657318115234,25.03969955444336],b:[0,-15.828,28.12],rx:1.55,ry:.55,thyroid:true},
  {id:'median-hyoepiglottic',a:[-.6,-22.2,45.2],b:[.15,-8.23562,44.97274],rx:2.6,ry:.55},
  {id:'right-lateral-hyoepiglottic',a:[-15.9,-5.4,47],b:[-6.52611,-8.00242,45.11957],rx:1.35,ry:.48},
  {id:'left-lateral-hyoepiglottic',a:[14.6,-6.6,46.9],b:[7.64212,-7.81732,44.93665],rx:1.35,ry:.48}
 ];
 // V24: exact polygonal loft volume target with fixed attachment sections.
 // Integrate the product of linearly interpolated width and thickness.
 function ligamentVolumeScale(restLength,length,R){
  if(Math.abs(length-restLength)<1e-10)return 1;
  const areaSum=s=>{let prev=1.22,total=0;for(let i=1;i<R;i++){const w=Math.sin(Math.PI*i/(R-1))**2,r=(1+(s-1)*w)*(1+.22*(1-w)),depth=1+(s-1)*w,wp=1+(s-1)*Math.sin(Math.PI*(i-1)/(R-1))**2;total+=(2*prev*wp+prev*depth+r*wp+2*r*depth)/6;prev=r;}return total;};
  const target=areaSum(1)*restLength/Math.max(.01,length);
  let lo=.25,hi=2.5;
  if(areaSum(hi)<target)return hi;
  if(areaSum(lo)>target)return lo;
  for(let i=0;i<32;i++){const mid=(lo+hi)/2;if(areaSum(mid)<target)lo=mid;else hi=mid;}
  return (lo+hi)/2;
 }
 function epiglotticLigaments(state,offset=[0,0,0]){
  const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,n)=>a.map(x=>x*n),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1));
  return epiglotticBands.map(b=>{
   const A=b.thyroid?add(foldAttachmentPose('left',b.a,0,state),offset):b.a.slice(),B=add(epiglotticPoint(b.b,state),offset),d=sub(B,A),length=Math.hypot(...d),restLength=Math.hypot(...sub(b.b,b.a)),T=unit(d);
   const U=unit(sub(b.b,b.a)),ref=Math.abs(U[0])<.9?[1,0,0]:[0,0,1],restX=unit(sub(ref,mul(U,dot(ref,U)))),axis=cross(U,T),c=dot(U,T);
   // Minimal rotation transports the rest attachment orientation without
   // switching reference axes abruptly as the ligament changes direction.
   const rotated=c>-.999999?add(restX,add(cross(axis,restX),mul(cross(axis,cross(axis,restX)),1/(1+c)))):restX;
   const X=unit(sub(rotated,mul(T,dot(rotated,T)))),Y=unit(cross(T,X)),N=16,R=17,v=[],tri=[];
   const scale=ligamentVolumeScale(restLength,length,R);
   for(let i=0;i<R;i++){
    const t=i/(R-1),center=add(A,mul(d,t)),w=Math.sin(Math.PI*t)**2,r=1+(scale-1)*w,fan=1+.22*(1-w);
    for(let j=0;j<N;j++){const h=2*Math.PI*j/N;v.push(...add(center,add(mul(X,Math.cos(h)*b.rx*r*fan),mul(Y,Math.sin(h)*b.ry*r))));}
   }
   for(let i=0;i<R-1;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N,c=a+N,d=b+N;tri.push(a,b,c,b,d,c);}
   for(let i=0;i<2;i++){const k=v.length/3;v.push(...(i?B:A));for(let j=0;j<N;j++){const a=i*(R-1)*N+j,b=i*(R-1)*N+(j+1)%N;tri.push(...(i?[k,a,b]:[k,b,a]));}}
   return {id:b.id,role:'laryngeal-ligament',v,tri,anchors:[A,B],lengthMm:length,restLengthMm:restLength,strain:length/restLength-1,sectionScale:scale,volumeLimit:scale===.25||scale===2.5};
  });
 }
 const palette={sclera:[.91,.86,.81],iris:[.28,.43,.36],cornea:[.80,.93,.97],lens:[.055,.046,.041],retina:[.52,.23,.16],'optic-nerve':[.79,.65,.43],cartilage:[.25,.68,.82],eyelid:[.66,.43,.38],'vocal-fold':[.88,.80,.72],'laryngeal-ligament':[.86,.75,.57]};
 const kinds={sclera:0,iris:1,cornea:2,'optic-nerve':3,lens:4,retina:5,cartilage:6,eyelid:7,'vocal-fold':8,'laryngeal-ligament':9};
 // Closed cross-section loft. Rings are deliberately asymmetric, with independent widths, thicknesses and centerlines.
 function loft(id,profiles,shape,side=1){
  const v=[],tri=[],N=40;
  for(let i=0;i<profiles.length;i++){const [x,y,z,rx,ry]=profiles[i];for(let j=0;j<N;j++){const a=j*Math.PI*2/N,co=Math.cos(a),si=Math.sin(a),s=shape(a,i/(profiles.length-1));const p=[side*(x+rx*co*s),y+ry*si*s,z+.12*Math.sin(a*3+i*.45)];v.push(...p.map(q=>+q.toFixed(5)));}}
  for(let i=0;i<profiles.length-1;i++)for(let j=0;j<N;j++){let a=i*N+j,b=i*N+(j+1)%N,c=a+N,d=b+N;tri.push(a,b,c,b,d,c);}
  for(const end of [0,profiles.length-1]){const k=v.length/3,[x,y,z]=profiles[end];v.push(side*x,y,z);for(let j=0;j<N;j++){let a=end*N+j,b=end*N+(j+1)%N;tri.push(...(end===0?[k,b,a]:[k,a,b]));}}
  if(side<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];
  return {id,role:'cartilage',v,tri};
 }
 function larynx(){
  const m=[],leaf=(a,t)=>1+.035*Math.sin(3*a+2*t)+.018*Math.cos(7*a-5*t),triangular=(a,t)=>1+.20*Math.cos(3*a+.55)*(1-t*.55)+.035*Math.sin(5*a+3*t);
  m.push(loft('epiglottis',[[0,-15,28,1.35,.8],[0,-14,31,2.4,1.0],[.15,-12.5,35,5.4,1.25],[.25,-10,40,9.3,1.3],[.15,-7,45,11,1.2],[-.2,-4.5,50,10.4,1.05],[-.4,-3.6,54,7.4,.75],[-.3,-4,56.5,2.4,.35],[-.2,-4,57.1,.4,.18]],leaf));
  for(const side of [-1,1]){const label=side<0?'right':'left',delta=side<0?.12:0;
   m.push(loft(label+'-arytenoid',[[5.1,7.6,20.95,2.7,2.1],[5.3,7.1,22.0,3.8,3.8],[5.2,6.1,23.8,3.1,4.6],[5.1,7.4,26.5,2.5,2.45],[4.8,8.0,29.3+delta,1.7,1.5],[4.3,8.4,31.8+delta,.78,.70]],triangular,side));
   m.push(loft(label+'-corniculate',[[4.3,8.4,31.85+delta,.82,.72],[4.2,8.55,32.6+delta,1.2,1.05],[3.9,8.8,33.8+delta,.9,.72],[3.6,9,35+delta,.3,.28]],leaf,side));
   m.push(loft(label+'-cuneiform',[[8.2,2.3,29.8+delta,.42,.45],[8.0,2.0,31.3+delta,1.05,.85],[7.7,1.5,34+delta,1.2,1.1],[7.2,.7,36.5+delta,.8,.75],[6.9,.4,37.7+delta,.25,.3]],leaf,side));
  }return m;
 }
 function check(m){
  if(!Array.isArray(m.v)||m.v.length%3||m.v.length/3>=65536||!m.v.every(Number.isFinite)||!Array.isArray(m.tri)||m.tri.length%3)throw Error('Mesh layout '+m.id);
  const n=m.v.length/3,edges=new Map(),normal=new Float32Array(m.v.length);let volume=0;
  for(let i=0;i<m.tri.length;i+=3){const t=m.tri.slice(i,i+3);if(t.some(a=>!Number.isInteger(a)||a<0||a>=n))throw Error('Index '+m.id);const [a,b,c]=t.map(x=>x*3),u=[0,1,2].map(k=>m.v[b+k]-m.v[a+k]),w=[0,1,2].map(k=>m.v[c+k]-m.v[a+k]),cross=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(Math.hypot(...cross)<1e-10)throw Error('Degenerate face '+m.id);
   for(let j=0;j<3;j++){let x=t[j],y=t[(j+1)%3],key=Math.min(x,y)+':'+Math.max(x,y);let e=edges.get(key)||[0,0];e[0]++;e[1]+=x<y?1:-1;edges.set(key,e);}
   volume+=(m.v[a]*cross[0]+m.v[a+1]*cross[1]+m.v[a+2]*cross[2])/6;for(const j of [a,b,c])for(let k=0;k<3;k++)normal[j+k]+=cross[k];
  }
  if([...edges.values()].some(e=>e[0]!==2||e[1]!==0)||Math.abs(volume)<1e-8)throw Error('Open or inconsistent mesh '+m.id);
  const sign=volume<0?-1:1,tri=new Uint16Array(m.tri);if(sign<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]];
  for(let i=0;i<normal.length;i+=3){const l=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;for(let k=0;k<3;k++)normal[i+k]*=sign/l;}
  return {normal,tri,volume:Math.abs(volume)};
 }
 function create({gl,mainProgram,headFrame,larynxFrame,restore,render,status,swallowState=()=>larynxState(0),larynxOffset=()=>[0,0,0]}){
  let gaze={yaw:0,pitch:0},gazeRevision=0,lids=[],lidVisible=false,closure=0,lidRevision=0,lidBuilds=0,lidUpdates=0;let program=null,eyes=[],loading=null,error='',showEyes=false,showNerves=false,eyeSelection=new Set(),nerveSelection=new Set(),eyeUploads=0,cartUploads=0,eyeDraws=0,cartDraws=0;
  const setup=(m,frame,center,eye)=>{const a=check(m);return {id:m.id,role:m.role,frame,center,eye,local:new Float32Array(m.v),normal:a.normal,tri:a.tri,out:new Float32Array(m.v.length*3),key:'',vbo:null,ebo:null};};
  const cart=larynx().map(m=>setup(m,larynxFrame,origin,false)),folds=['left','right'].map(side=>setup(foldMesh(side,larynxState(0)),larynxFrame,origin,false));let foldRevision=-1;const ligaments=epiglotticLigaments(larynxState(0)).map(m=>setup(m,larynxFrame,origin,false));let ligamentRevision='',ligamentReport=[];
  const names=['rot','tilt','twist','scale','factor','camera'];
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  function init(){if(program)return;const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,`
   attribute vec3 pos,norm,localPos;uniform vec2 rot,scale,tilt,twist;uniform float factor;uniform vec3 camera;varying vec3 qLocal,nView;void main(){
   qLocal=localPos;float x=pos.x*rot.x+(pos.y+100.0)*rot.y,z=-pos.x*rot.y+(pos.y+100.0)*rot.x,y=pos.z-782.895;
   vec3 q=vec3(x,y*tilt.x-z*tilt.y,y*tilt.y+z*tilt.x);q.xy=vec2(q.x*twist.x-q.y*twist.y,q.x*twist.y+q.y*twist.x);
   gl_Position=vec4(q.x*factor*scale.x*camera.x+camera.y,(-0.88+(q.y+853.375)*factor*scale.y)*camera.x+camera.z,q.z*factor/2200.0,1.0);
   vec3 n=vec3(norm.x*rot.x+norm.y*rot.y,norm.z,-norm.x*rot.y+norm.y*rot.x);n.yz=vec2(n.y*tilt.x-n.z*tilt.y,n.y*tilt.y+n.z*tilt.x);n.xy=vec2(n.x*twist.x-n.y*twist.y,n.x*twist.y+n.y*twist.x);nView=n;
   }`));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`
   precision mediump float;varying vec3 qLocal,nView;uniform vec3 base;uniform int kind;
   void main(){vec3 n=normalize(nView),l=normalize(vec3(-.32,.48,-1.0));float light=.52+.48*abs(dot(n,l));float r=length(qLocal.xy),a=atan(qLocal.y,qLocal.x);vec3 c=base;float alpha=1.;
   if(kind==0){float f=sin(qLocal.x*1.1+sin(qLocal.y*.8))*sin(qLocal.z*.91+sin(qLocal.x));float vein=pow(max(0.,cos(15.*a+2.*sin(4.*a)+1.2*r+sin(qLocal.z))),22.)*.14*smoothstep(5.5,11.,r);c+=vec3(.02,.015,.014)*f;c=mix(c,vec3(.59,.29,.28),vein);}
   if(kind==1){float f=.50+.24*sin(49.*a+1.5*sin(3.*a+r))+.15*sin(81.*a+2.2*sin(2.*r))+.11*sin(23.*a-r*4.);c=mix(vec3(.13,.25,.23),vec3(.46,.59,.43),f);c=mix(c,vec3(.54,.38,.16),.52*exp(-pow((r-2.55)*1.5,2.)));c*=1.-.65*smoothstep(4.85,5.55,r);}
   if(kind==2){float shine=pow(max(0.,dot(n,normalize(vec3(-.22,.35,-1.)))),50.);alpha=.035+.42*shine; c=mix(vec3(.77,.87,.91),vec3(1.),shine);light=1.;}
   if(kind==4){c=vec3(.035,.029,.026);light=1.;}
   if(kind==6)c*=.97+.03*sin(qLocal.x*2.+qLocal.z*.8);
   gl_FragColor=vec4(c*light,alpha);}`));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));program=p;}
  function load(){if(eyes.length||loading)return loading;error='';loading=fetch('./eye-data-v01.json').then(r=>{if(!r.ok)throw Error('Eye data '+r.status);return r.json();}).then(d=>{if(d.units!=='mm'||d.meshes?.length!==12)throw Error('Eye inventory');const built=d.meshes.map(m=>{
    const right=m.id.startsWith('right-');
    return setup(m.role==='optic-nerve'?opticMesh(right?'right':'left'):m,headFrame,eyeCenters[right?0:1],true);
   });eyes=built;}).catch(e=>{error=String(e.message||e);}).finally(()=>{loading=null;ui();render();});ui();return loading;}
  function ui(){if(status){status.hidden=!error;status.textContent=error?'Глаза: '+error:'';}}
  function setVisible(v){showEyes=!!v;if(showEyes)load();render();}function setNervesVisible(v){showNerves=!!v;if(showNerves)load();render();}function setSelection(kind,ids){const set=kind==='nerve'?nerveSelection:eyeSelection;set.clear();for(const id of ids)set.add(id);render();}function isVisible(m){const side=m.id.startsWith('right-')?'right':'left';return m.role==='optic-nerve'?showNerves&&(!nerveSelection.size||nerveSelection.has(side)):showEyes&&(!eyeSelection.size||eyeSelection.has(side));}
  function setGaze(yaw,pitch){const g=boundedGaze(yaw,pitch);if(!g)return false;if(g.yaw!==gaze.yaw||g.pitch!==gaze.pitch){gaze=g;gazeRevision++;render();}return true;}function getGaze(){return {...gaze,revision:gazeRevision};}
  // Update vertices/normals in existing arrays; topology and GPU buffers are retained.
  function updateLid(m,mesh){m.local.set(mesh.v);const n=m.normal;n.fill(0);for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,p=m.local,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const j of [a,b,c]){n[j]+=x;n[j+1]+=y;n[j+2]+=z;}}for(let i=0;i<n.length;i+=3){const d=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=d;n[i+1]/=d;n[i+2]/=d;}m.key='';lidUpdates++;}
  function setLids(visible,value=closure){if(!Number.isFinite(value))return false;const next=Math.max(0,Math.min(1,value)),show=!!visible,changed=show!==lidVisible||next!==closure;if(!changed&&(!show||lids.length))return true;if(show){if(!lids.length){lids=['right','left'].flatMap(side=>[true,false].map(upper=>{const mesh=lidMesh(side,upper,next),m=setup(mesh,headFrame,eyeCenters[side==='left'?1:0],true);m.side=side;m.upper=upper;lidBuilds++;return m;}));}else if(next!==closure||!lidVisible){for(const m of lids)updateLid(m,lidMesh(m.side,m.upper,next));}}lidVisible=show;closure=next;lidRevision++;render();return true;}
  function getLids(){return {visible:lidVisible,closure,meshes:lids.length,revision:lidRevision,builds:lidBuilds,updates:lidUpdates};}
  function drawGroup(group,isEye){const throat=swallowState();if(!group.length)return;
   try{init();const uniforms=names.map(n=>gl.getUniform(mainProgram,gl.getUniformLocation(mainProgram,n)));gl.useProgram(program);
    names.forEach((n,i)=>{const u=gl.getUniformLocation(program,n),v=uniforms[i];if(n==='factor')gl.uniform1f(u,v);else if(n==='camera')gl.uniform3fv(u,v);else gl.uniform2fv(u,v);});
    const attrs=['pos','norm','localPos'].map(n=>gl.getAttribLocation(program,n));const base=gl.getUniformLocation(program,'base'),kind=gl.getUniformLocation(program,'kind');
    const order=group.filter(m=>m.role!=='cornea').concat(group.filter(m=>m.role==='cornea'));
    for(const m of order){if(!m.vbo){m.vbo=gl.createBuffer();m.ebo=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.tri,gl.STATIC_DRAW);}
     const offset=m.eye||m.role==='laryngeal-ligament'?[0,0,0]:larynxOffset(),f=m.frame.map(a=>a.now),key=f.flat().join(',')+'|'+offset.join(',')+(m.eye&&m.role!=='eyelid'?'|'+gazeRevision:!m.eye?'|'+throat.revision:''),o=f[0],axes=f.slice(1).map(a=>a.map((x,k)=>x-o[k]));
     gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
     if(key!==m.key){for(let i=0,j=0;i<m.local.length;i+=3,j+=9){const [x,y,z]=m.local.subarray(i,i+3),[nx,ny,nz]=m.normal.subarray(i,i+3),p=m.eye?[x,-z,y]:[x,y,z],n=m.eye?[nx,-nz,ny]:[nx,ny,nz];if(m.eye&&m.role!=='eyelid'&&(gaze.yaw||gaze.pitch)){const w=m.role==='optic-nerve'?nerveWeight(z):1,local={yaw:gaze.yaw*w,pitch:gaze.pitch*w},q=rotateGaze(p,local),r=rotateGaze(n,local);for(let k=0;k<3;k++){p[k]=q[k];n[k]=r[k];}}if(!m.eye&&m.role==='cartilage'){const q=cartilagePose(m.id,p,n,throat);for(let k=0;k<3;k++){p[k]=q.p[k];n[k]=q.n[k];}}for(let k=0;k<3;k++){m.out[j+k]=offset[k]+o[k]+axes[0][k]*(m.center[0]+p[0])+axes[1][k]*(m.center[1]+p[1])+axes[2][k]*(m.center[2]+p[2]);m.out[j+3+k]=axes[0][k]*n[0]+axes[1][k]*n[1]+axes[2][k]*n[2];m.out[j+6+k]=m.local[i+k];}}gl.bufferData(gl.ARRAY_BUFFER,m.out,gl.DYNAMIC_DRAW);m.key=key;if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.packedBounds==='function')m.cameraBounds=AnatomyRenderer.packedBounds(m.out,9);if(isEye)eyeUploads++;else cartUploads++;}
     if(typeof AnatomyRenderer!=='undefined'&&typeof AnatomyRenderer.cameraVisible==='function'&&!AnatomyRenderer.cameraVisible(gl,m.cameraBounds,m.tri.length/3))continue;attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,36,i*12);});gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.uniform3fv(base,palette[m.role]);gl.uniform1i(kind,kinds[m.role]);
     if(m.role==='cornea'){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);}
     gl.drawElements(gl.TRIANGLES,m.tri.length,gl.UNSIGNED_SHORT,0);if(isEye)eyeDraws++;else cartDraws++;
     if(m.role==='cornea'){gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);}
    }attrs.forEach(a=>gl.disableVertexAttribArray(a));
   }catch(e){error=String(e.message||e);ui();}finally{gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.useProgram(mainProgram);restore();}
  }
  function drawEyes(){eyeDraws=0;if(showEyes||showNerves)drawGroup(eyes.filter(isVisible).concat(showEyes&&lidVisible?lids.filter(isVisible):[]),true);}
  function larynxDemand(query,state=swallowState()){let demand=0;for(const m of cart.concat(folds)){const local=m.role==='vocal-fold'?foldMesh(m.id.startsWith('left')?'left':'right',state).v:m.local;const f=m.frame.map(a=>a.now),o=f[0],axes=f.slice(1).map(a=>a.map((x,k)=>x-o[k]));for(let i=0;i<local.length;i+=3){const q=m.id==='epiglottis'?epiglotticPoint(Array.from(local.slice(i,i+3)),state):cartilagePose(m.id,Array.from(local.slice(i,i+3)),Array.from(m.normal.subarray(i,i+3)),state).p,p=o.map((x,k)=>x+axes[0][k]*(m.center[0]+q[0])+axes[1][k]*(m.center[1]+q[1])+axes[2][k]*(m.center[2]+q[2]));demand=Math.max(demand,query(...p));}}return demand;}
  function drawLarynx(visible=true){cartDraws=0;const layers=typeof visible==='object'?visible:{cartilage:!!visible,organs:!!visible,ligaments:!!visible};if(!layers.cartilage&&!layers.organs&&!layers.ligaments)return;const state=swallowState();if(state.revision!==foldRevision){for(const m of folds){const mesh=foldMesh(m.id.startsWith('left')?'left':'right',state),checked=check(mesh);m.local.set(mesh.v);m.normal.set(checked.normal);m.key='';}foldRevision=state.revision;}const f=larynxFrame.map(a=>a.now),axes=f.slice(1).map(a=>a.map((x,k)=>x-f[0][k])),off=larynxOffset(),localOffset=axes.map(a=>a.reduce((sum,x,k)=>sum+x*off[k],0)),key=state.revision+'|'+localOffset.join(',');if(key!==ligamentRevision){const meshes=epiglotticLigaments(state,localOffset);ligamentReport=meshes.map(m=>({id:m.id,lengthMm:m.lengthMm,restLengthMm:m.restLengthMm,strain:m.strain,sectionScale:m.sectionScale,volumeLimit:m.volumeLimit}));for(let i=0;i<meshes.length;i++){const m=ligaments[i],mesh=meshes[i],checked=check(mesh);m.local.set(mesh.v);m.normal.set(checked.normal);m.key='';}ligamentRevision=key;}drawGroup([...(layers.cartilage?cart:[]),...(layers.organs?folds:[]),...(layers.ligaments?ligaments:[])],false);}
  function diagnostics(){return {visible:showEyes,nervesVisible:showNerves,visibleMeshes:eyes.filter(isVisible).map(m=>m.id),loading:!!loading,loaded:eyes.length===12,error,meshes:eyes.map(m=>m.id),eyeUploads,eyeDraws,cartUploads,cartDraws,larynx:cart.map(m=>m.id),vocalFolds:folds.map(m=>m.id),epiglotticLigaments:ligamentReport,larynxMotion:swallowState(),eyeCenters:eyeCenters.map(c=>c.slice()),gaze:getGaze(),lids:getLids(),registration:'V24 volume-preserving epiglottic attachment bands and V22 flexion; no clinical airway seal or flow calibration'};}
  return {load,setVisible,setNervesVisible,setSelection,drawEyes,drawLarynx,larynxDemand,diagnostics,setGaze,getGaze,setLids,getLids};
 }
 return {create,opticMesh,larynx,check,larynxState,swallowPhase,foldMesh,epiglotticLigaments,cartilagePose,lidMesh,lidEdge,blinkEnvelope,boundedGaze,rotateGaze,nerveWeight,eyeCenter:side=>eyeCenters[side==='left'?1:0].slice()};
})();