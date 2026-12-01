// Original lightweight educational organ mesh layer. Draft, not CT registered.
const AnatomyViscera=Object.freeze((()=>{

// V9: surface-only solid envelopes. End caps close the outer mesh; no lumen
// or interior triangles. Flexible rings use local axial stretch compensation.
const vSub=(a,b)=>a.map((x,k)=>x-b[k]),vDot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),vCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],vUnit=a=>{const l=Math.hypot(...a);return l>1e-8?a.map(x=>x/l):null;};
const vClamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function vesselRings(m,n){
 const count=(m.v.length/3-2)/n;
 if(!Number.isInteger(count)||count<2||m.tri.length!==count*n*6)throw Error('Invalid exterior vessel '+m.id);
 const centers=[],radii=[],directions=[],distances=[];
 for(let j=0;j<count;j++){
  const c=[0,0,0];for(let q=0;q<n;q++)for(let k=0;k<3;k++)c[k]+=m.v[(j*n+q)*3+k]/n;
  let radius=0;for(let q=0;q<n;q++)radius+=Math.hypot(...vSub(m.v.slice((j*n+q)*3,(j*n+q)*3+3),c))/n;
  const dir=vUnit(vSub(m.v.slice(j*n*3,j*n*3+3),c));if(!dir||radius<.1)throw Error('Invalid vessel ring');
  centers.push(c);radii.push(radius);directions.push(dir);if(j){const dist=Math.hypot(...vSub(c,centers[j-1]));if(dist<.01)throw Error('Invalid vessel segment');distances.push(dist);}
 }
 return {n,count,centers,radii,directions,distances,weights:centers.map(c=>blendWeight(m.skin,c[2]+m.anchor[2])),circle:Array.from({length:n},(_,k)=>[Math.cos(2*Math.PI*k/n),Math.sin(2*Math.PI*k/n)])};
}
function frameData(f){const o=f[0].now;return {o,axes:f.slice(1).map(a=>a.now.map((x,k)=>(x-o[k])/10))};}
function blendWeight(skin,z){
 let j=0;while(j<skin.length-2&&z<skin[j+1][1])j++;
 const w=vClamp((skin[j][1]-z)/(skin[j][1]-skin[j+1][1]),0,1);
 return [j,w];
}
function blendPoint(q,fs,weight,normal=false){
 const [j,w]=weight,a=fs[j],b=fs[j+1];const out=[0,0,0];
 for(let k=0;k<3;k++){const x=(normal?0:a.o[k])+q[0]*a.axes[0][k]+q[1]*a.axes[1][k]+q[2]*a.axes[2][k],y=(normal?0:b.o[k])+q[0]*b.axes[0][k]+q[1]*b.axes[1][k]+q[2]*b.axes[2][k];out[k]=x+(y-x)*w;}return out;
}

// V14: relax the lower-limb vessel centerline before rebuilding its exterior rings.
// Experimental geometric constraints, not a physiological material law.
function relaxLegRoute(posed,distances,scale,arm=false,spine=false){
 const n=posed.length,base=posed.map(p=>p.slice()),q=posed.map(p=>p.slice());
 const limit=(spine?18:arm?60:36)*scale;
 const sq=a=>vDot(a,a);
 function localCost(i,p){
  const at=j=>j===i?p:q[j];let cost=0;
  for(let j=Math.max(1,i);j<=Math.min(n-1,i+1);j++){
   const d=Math.hypot(...vSub(at(j),at(j-1)))/Math.max(.01,distances[j-1]*scale);
   cost+=8*Math.max(0,.70-d)**2+(arm?12:3)*Math.max(0,d-1.30)**2;
  }
  for(let j=Math.max(1,i-1);j<=Math.min(n-2,i+1);j++){
   const a=vUnit(vSub(at(j),at(j-1))),b=vUnit(vSub(at(j+1),at(j)));
   const c=a&&b?vClamp(vDot(a,b),-1,1):-1;
   cost+=8*Math.max(0,.60-c)**2+.08*(1-c);
  }
  cost+=.13*sq(vSub(p,base[i]))/(limit*limit);
  return cost;
 }
 let severe=false;
 for(let j=1;j<n;j++){const d=Math.hypot(...vSub(q[j],q[j-1]))/(distances[j-1]*scale);if(d<.7||d>1.3)severe=true;
  if(j>1){const a=vUnit(vSub(q[j],q[j-1])),b=vUnit(vSub(q[j-1],q[j-2]));if(!a||!b||vDot(a,b)<.60)severe=true;}}
 if(!severe)return posed;
 for(let pass=0;pass<(spine?16:arm?24:18);pass++)for(let k=1;k<n-1;k++){
  const i=pass%2?k:n-1-k,p=q[i],prev=q[i-1],next=q[i+1],d0=distances[i-1]*scale,d1=distances[i]*scale;
  const target=prev.map((x,j)=>x+(next[j]-x)*d0/(d0+d1));
  const options=[target];
  for(const [neighbor,len] of [[prev,d0],[next,d1]]){const dir=vUnit(vSub(p,neighbor));if(dir)options.push(neighbor.map((x,j)=>x+dir[j]*len));}
  const step=Math.max(.5,Math.min(5,(d0+d1)*.12))*scale;
  for(let k=0;k<3;k++)for(const sign of [-1,1])options.push(p.map((x,j)=>x+(j===k?sign*step:0)));
  let best=p,cost=localCost(i,p);
  for(const t of options)for(const w of [.65,.30]){
   let c=p.map((x,j)=>x+(t[j]-x)*w),offset=vSub(c,base[i]),l=Math.hypot(...offset);
   if(l>limit)c=base[i].map((x,j)=>x+offset[j]*limit/l);
   const v=localCost(i,c);if(v+1e-8<cost){best=c;cost=v;}
  }q[i]=best;
 }
 return q;
}

function deformVessel(p,fs,out){
 const R=p.vessel,{n,count,centers,radii,directions,distances}=R;
 let posed=centers.map((c,j)=>blendPoint(c,fs,R.weights[j]));
 // Pose matrices include uniform body-height scaling. Do not treat growth as stretch.
 const scale=fs.reduce((s,f)=>s+f.axes.reduce((a,x)=>a+Math.hypot(...x),0)/3,0)/fs.length;
 if(!Number.isFinite(scale)||scale<.0001)throw Error('Invalid vessel scale');
 if(/^(leg-artery-main|leg-vein-main|anterior-tibial-artery)-/.test(p.id))posed=relaxLegRoute(posed,distances,scale);
 if(/^(arm-artery-main|arm-vein-main|ulnar-artery)-/.test(p.id))posed=relaxLegRoute(posed,distances,scale,true);
 if(/^(carotid-|jugular-deep-|aorta-|vena-cava-)/.test(p.id))posed=relaxLegRoute(posed,distances,scale,false,true);
 const ratio=distances.map((d,i)=>Math.hypot(...vSub(posed[i+1],posed[i]))/(d*scale));
 let minStretch=Infinity,maxStretch=0,limited=0,previous=null;
 for(let j=0;j<count;j++){
  const tangent=vUnit(vSub(posed[Math.min(count-1,j+1)],posed[Math.max(0,j-1)]))||previous?.t;
  if(!tangent)throw Error('Collapsed vessel tangent');
  let u=blendPoint(directions[j],fs,R.weights[j],true);
  u=vUnit(u.map((x,k)=>x-vDot(u,tangent)*tangent[k]));
  if(!u&&previous)u=vUnit(previous.u.map((x,k)=>x-vDot(previous.u,tangent)*tangent[k]));
  if(!u){const ref=Math.abs(tangent[0])<.9?[1,0,0]:[0,1,0];u=vUnit(ref.map((x,k)=>x-vDot(ref,tangent)*tangent[k]));}
  if(!u)throw Error('Invalid vessel frame');const v=vCross(tangent,u);previous={t:tangent,u};
  const lambda=j===0?ratio[0]:j===count-1?ratio[count-2]:(ratio[j-1]+ratio[j])/2;
  minStretch=Math.min(minStretch,lambda);maxStretch=Math.max(maxStretch,lambda);
  const correction=1/Math.sqrt(Math.max(.05,lambda)),factor=vClamp(correction,.75,1.3);if(factor!==correction)limited++;
  const radius=radii[j]*scale*factor;
  for(let k=0;k<n;k++){const [co,si]=R.circle[k],normal=u.map((x,i)=>x*co+v[i]*si);const i=(p.base+j*n+k)*6;for(let t=0;t<3;t++){out[i+t]=posed[j][t]+radius*normal[t];out[i+3+t]=normal[t];}}
  if(j===0||j===count-1){const i=(p.base+count*n+(j===0?0:1))*6;for(let k=0;k<3;k++){out[i+k]=posed[j][k];out[i+3+k]=tangent[k]*(j===0?-1:1);}}
 }
 return {minStretch,maxStretch,limited};
}


// V11: bounded contact projection, then smooth the displacement field.
// Exterior cross sections translate together; no internal geometry or extra faces.
function correctVesselContact(p,out,idx,contact,stats){
 const n=p.exteriorSides,count=(p.nv-2)/n;
 if(!Number.isInteger(count)||count<2)return;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=p.base*6;i<(p.base+p.nv)*6;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],out[i+k]);hi[k]=Math.max(hi[k],out[i+k]);}
 const margin=.35,maxShift=12,passes=6;
 const near=contact.fields.filter(f=>f.worldBounds?.every(([a,b],k)=>b>=lo[k]-maxShift&&a<=hi[k]+maxShift));
 if(!near.length)return;stats.testedVessels++;
 const rings=[];
 const limit=v=>{const len=Math.hypot(...v);return len>maxShift?v.map(x=>x*maxShift/len):v;};
 function worst(tests,shift){
  let depth=0,field=null,point=null;
  for(const a of tests){const q=a.map((x,k)=>x+shift[k]);for(const f of near){
   if(!f.worldBounds.every(([a,b],k)=>q[k]>=a&&q[k]<=b))continue;
   const d=contact.sample(f,q);if(Number.isFinite(d)&&margin-d>depth){depth=margin-d;field=f;point=q;}
  }}return {depth,field,point};
 }
 for(let j=0;j<count;j++){
  const ids=Array.from({length:n},(_,k)=>(p.base+j*n+k)*6);
  if(j===0||j===count-1)ids.push((p.base+count*n+(j===0?0:1))*6);
  const pts=ids.map(i=>[out[i],out[i+1],out[i+2]]);
  const center=[0,1,2].map(k=>pts.slice(0,n).reduce((s,q)=>s+q[k],0)/n);
  const tests=pts.slice();for(let k=0;k<n;k++)tests.push(pts[k].map((x,i)=>(x+pts[(k+1)%n][i])*.5));
  let shift=[0,0,0],hit=worst(tests,shift),before=hit.depth;
  if(before>.0001){stats.contactRings++;stats.maxBefore=Math.max(stats.maxBefore,before);}
  for(let pass=0;pass<passes&&hit.depth>.0001;pass++){
   const v=contact.push(hit.field,hit.point);if(!v||!v.every(Number.isFinite)||Math.hypot(...v)<1e-8)break;
   let accepted=false;
   for(const factor of [1,.5,.25]){const next=limit(shift.map((x,k)=>x+v[k]*factor)),candidate=worst(tests,next);
    if(candidate.depth+1e-5<hit.depth){shift=next;hit=candidate;accepted=true;break;}
   }if(!accepted)break;
  }
  rings.push({ids,pts,center,tests,shift,hit,before});
 }
 const length=(a,b)=>Math.max(.1,Math.hypot(...vSub(a.center,b.center)));
 const center=r=>r.center.map((x,k)=>x+r.shift[k]);
 const turn=(a,b,c)=>{const u=vUnit(vSub(b,a)),v=vUnit(vSub(c,b));return u&&v?Math.acos(vClamp(vDot(u,v),-1,1))*180/Math.PI:180;};
 const peak=()=>{let m=0;for(let j=1;j<count-1;j++)m=Math.max(m,turn(center(rings[j-1]),center(rings[j]),center(rings[j+1])));return m;};
 const rough=()=>{let q=0;for(let j=1;j<count;j++)q+=vDot(vSub(rings[j].shift,rings[j-1].shift),vSub(rings[j].shift,rings[j-1].shift))/length(rings[j],rings[j-1]);return q;};
 // Sample the surface between rings as well; reject smoothing that worsens either adjacent strip.
 const stripHit=(a,b,sa,sb)=>{let tests=[];for(let k=0;k<n;k++){const next=(k+1)%n;const P=a.pts[k],Q=b.pts[k],R=a.pts[next],S=b.pts[next];
  tests.push(P.map((x,i)=>(x+sa[i]+Q[i]+sb[i])*.5),P.map((x,i)=>(x+sa[i]+Q[i]+sb[i]+R[i]+sa[i])/3),Q.map((x,i)=>(x+sb[i]+R[i]+sa[i]+S[i]+sb[i])/3));}
  return worst(tests,[0,0,0]);};
 const strip=(a,b,sa,sb)=>stripHit(a,b,sa,sb).depth;

// V21: limit new geometric damage while correcting exterior bone contact.
// Existing pose violations may improve but may not be made worse.
 const routeSafe=(j,changes)=>{
  const at=(k,proposed)=>{const r=rings[k],s=proposed&&changes.has(k)?changes.get(k):r.shift;return r.center.map((x,i)=>x+s[i]);};
  const ratio=(k,proposed)=>Math.hypot(...vSub(at(k,proposed),at(k-1,proposed)))/Math.max(.01,p.vessel?.distances[k-1]??length(rings[k-1],rings[k]));
  for(let k=Math.max(1,j-1);k<=Math.min(count-1,j+1);k++){
   const a=ratio(k,false),b=ratio(k,true);
   if(b<Math.min(.55,a)-1e-5||b>Math.max(1.45,a)+1e-5)return false;
  }
  for(let k=Math.max(1,j-2);k<=Math.min(count-2,j+1);k++){
   const a=turn(at(k-1,false),at(k,false),at(k+1,false)),b=turn(at(k-1,true),at(k,true),at(k+1,true));
   if(b>Math.max(57,a)+1e-5)return false;
  }return true;
 };


// V20: project both ends of a penetrating surface strip, preserving each ring.
 for(let sweep=0;sweep<6;sweep++){let progress=false;
  for(let k=1;k<count;k++){const j=sweep%2?k:count-k,A=rings[j-1],B=rings[j];
   const hit=stripHit(A,B,A.shift,B.shift);if(hit.depth<=.0001)continue;
   const push=contact.push(hit.field,hit.point);if(!push||!push.every(Number.isFinite)||Math.hypot(...push)<1e-8)continue;
   const L=rings[j-2],R=rings[j+1],oldL=L?strip(L,A,L.shift,A.shift):0,oldR=R?strip(B,R,B.shift,R.shift):0;
   let accepted=false;
   search: for(const f of [1,.5,.25])for(const [wa,wb] of [[1,1],[1,.5],[.5,1],[1,0],[0,1]]){
    const a=limit(A.shift.map((x,k)=>x+push[k]*f*wa)),b=limit(B.shift.map((x,k)=>x+push[k]*f*wb));
    const ha=worst(A.tests,a),hb=worst(B.tests,b),d=strip(A,B,a,b);
    if(d>=hit.depth-1e-5||ha.depth>A.hit.depth+.0001||hb.depth>B.hit.depth+.0001)continue;
    if(!routeSafe(j,new Map([[j-1,a],[j,b]]))){stats.routeRejected++;continue;}
    if(L&&strip(L,A,L.shift,a)>oldL+.0001||R&&strip(B,R,b,R.shift)>oldR+.0001)continue;
    A.shift=a;B.shift=b;A.hit=ha;B.hit=hb;stats.stripSteps++;progress=true;accepted=true;break search;
   }
   if(accepted)continue;
  }if(!progress)break;
 }

 const initialRough=rough();stats.roughBefore+=initialRough;stats.peakTurnBefore=Math.max(stats.peakTurnBefore,peak());
 if(initialRough>1e-8){
  for(let sweep=0;sweep<4;sweep++)for(let q=1;q<count-1;q++){
   const j=sweep%2?q:count-1-q,A=rings[j-1],B=rings[j],C=rings[j+1];
   const wa=1/length(A,B),wc=1/length(B,C);
   const target=B.shift.map((x,k)=>(wa*A.shift[k]+wc*C.shift[k])/(wa+wc));
   const old=B.shift,prev= B.hit.depth;
   if(Math.hypot(...vSub(old,target))<1e-5)continue;
   const oldL=strip(A,B,A.shift,old),oldR=strip(B,C,old,C.shift);
   const angle0=turn(center(A),center(B),center(C));
   for(const t of [.5,.25,.125]){
    const next=limit(old.map((x,k)=>x+(target[k]-x)*t)),hit=worst(B.tests,next);
    if(hit.depth>prev+.0001||strip(A,B,A.shift,next)>oldL+.0001||strip(B,C,next,C.shift)>oldR+.0001)continue;
    const c=B.center.map((x,k)=>x+next[k]);
    if(turn(center(A),c,center(C))>angle0+.01||!routeSafe(j,new Map([[j,next]])))continue;
    B.shift=next;B.hit=hit;stats.smoothingSteps++;break;
   }
  }
 }
 stats.roughAfter+=rough();stats.peakTurnAfter=Math.max(stats.peakTurnAfter,peak());
 let changed=false;
 for(let j=0;j<count;j++){
  const r=rings[j],len=Math.hypot(...r.shift);
  stats.maxAfter=Math.max(stats.maxAfter,r.hit.depth);if(r.hit.depth>.0001)stats.residualRings++;
  if(j){const depth=strip(rings[j-1],r,rings[j-1].shift,r.shift);if(depth>.0001){stats.residualStrips++;stats.maxStripDepth=Math.max(stats.maxStripDepth,depth);}}
  if(j>0&&j<count-1&&turn(center(rings[j-1]),center(r),center(rings[j+1]))>60)stats.sharpBends++;
  if(len>1e-5){changed=true;stats.correctedRings++;stats.maxShift=Math.max(stats.maxShift,len);for(const i of r.ids)for(let k=0;k<3;k++)out[i+k]+=r.shift[k];}
 }
 // Recompute normals only for corrected vessel parts; index topology unchanged.
 if(changed){
  const normals=new Float32Array(p.nv*3);
  for(let j=p.offset;j<p.offset+p.count;j+=3){const a=idx[j],b=idx[j+1],c=idx[j+2],A=a*6,B=b*6,C=c*6;
   const v=vCross([out[B]-out[A],out[B+1]-out[A+1],out[B+2]-out[A+2]],[out[C]-out[A],out[C+1]-out[A+1],out[C+2]-out[A+2]]);
   for(const q of [a,b,c])for(let k=0;k<3;k++)normals[(q-p.base)*3+k]+=v[k];
  }
  for(let q=0;q<p.nv;q++){const norm=vUnit(Array.from(normals.subarray(q*3,q*3+3)));if(norm)out.set(norm,(p.base+q)*6+3);}
 }
}
function contactStats(){return {fields:0,testedVessels:0,contactRings:0,correctedRings:0,residualRings:0,maxBefore:0,maxAfter:0,maxShift:0,roughBefore:0,roughAfter:0,smoothingSteps:0,peakTurnBefore:0,peakTurnAfter:0,sharpBends:0,residualStrips:0,maxStripDepth:0,stripSteps:0,routeRejected:0};}


// V12: explicit parent-child continuity constraints for external vessel envelopes.
// No welded topology, interior walls, or new geometry. All coordinates in mm.
const vesselJoins=[
 ['aorta-thoracic','aorta-abdominal',0],
 ['aorta-thoracic','brachiocephalic-artery',0],
 ['aorta-thoracic','common-carotid-left',0],
 ['aorta-thoracic','subclavian-left',0],
 ['aorta-abdominal','common-iliac-right',0],
 ['aorta-abdominal','common-iliac-left',0],
 ['pulmonary-trunk','pulmonary-artery-right',0],
 ['pulmonary-trunk','pulmonary-artery-left',0],
 ['brachiocephalic-artery','carotid-main-right',0],
 ['brachiocephalic-artery','arm-artery-main-right',0],
 ['common-carotid-left','carotid-main-left',0],
 ['subclavian-left','arm-artery-main-left',0],
 ['vena-cava-superior','jugular-deep-right',1],
 ['vena-cava-superior','jugular-deep-left',1],
 ['vena-cava-inferior','leg-vein-main-right',0],
 ['vena-cava-inferior','leg-vein-main-left',0],
 ...['right','left'].flatMap(s=>[
  ['carotid-main-'+s,'carotid-external-'+s,0],
  ['jugular-deep-'+s,'arm-vein-main-'+s,0],
  ['arm-artery-main-'+s,'ulnar-artery-'+s,0],
  ['common-iliac-'+s,'leg-artery-main-'+s,0],
  ['leg-artery-main-'+s,'anterior-tibial-artery-'+s,0]
 ])
];
function joinRingCount(p){return (p.nv-2)/p.exteriorSides;}
function joinCenter(p,j,buf){
 const n=p.exteriorSides,c=[0,0,0];
 for(let k=0;k<n;k++)for(let d=0;d<3;d++)c[d]+=buf[(p.base+j*n+k)*6+d]/n;
 return c;
}
function prepareJoins(parts,rest){
 const map=new Map(parts.filter(p=>p.exterior).map(p=>[p.id,p]));
 return vesselJoins.map(([parent,child,end])=>{
  const a=map.get(parent),b=map.get(child);if(!a||!b)throw Error('Missing vessel junction');
  const ac=joinRingCount(a),bc=joinRingCount(b),j=end?bc-1:0;
  if(!Number.isInteger(ac)||!Number.isInteger(bc))throw Error('Invalid vessel junction rings');
  const world=(p,j)=>joinCenter(p,j,rest).map((x,k)=>x+p.anchor[k]);
  const q=world(b,j);let best=null;
  for(let i=0;i<ac-1;i++){
   const x=world(a,i),y=world(a,i+1),d=vSub(y,x);
   const t=vClamp(vDot(vSub(q,x),d)/Math.max(1e-8,vDot(d,d)),0,1);
   const r=x.map((x,k)=>x+t*d[k]),gap=Math.hypot(...vSub(q,r));
   if(!best||gap<best.gap)best={i,t,gap};
  }
  return {a,b,j,...best,enabled:best.gap<=8};
 });
}
function junctionStats(){return {defined:0,corrected:0,limited:0,unregistered:0,maxGapBefore:0,maxGapAfter:0,maxShift:0,maxRestGap:0};}
function correctJunctions(g,out,contact){
 const st=junctionStats(),changed=new Set(),travel=new Map(),fixed=new Set();st.sweeps=0;
 const read=i=>[out[i],out[i+1],out[i+2]];
 for(let sweep=0;sweep<4;sweep++){let progress=false;st.sweeps++;
 for(const link of g.joins){
  if(!sweep){st.defined++;st.maxRestGap=Math.max(st.maxRestGap,link.gap);}
  if(!link.enabled){if(!sweep)st.unregistered++;continue;}
  const {a,b,j,i,t}=link,n=b.exteriorSides,count=joinRingCount(b);
  const x=joinCenter(a,i,out),y=joinCenter(a,i+1,out),target=x.map((x,k)=>x+(y[k]-x)*t);
  const q=joinCenter(b,j,out),delta=vSub(target,q),gap=Math.hypot(...delta);
  st.maxGapBefore=Math.max(st.maxGapBefore,gap);
  if(gap<.001){st.maxGapAfter=Math.max(st.maxGapAfter,gap);continue;}
  const maxShift=Math.min(24,Math.max(0,48-(travel.get(link)||0)));if(maxShift<.001)continue;
  const shift=delta.map(x=>x*Math.min(1,maxShift/gap));
  const affected=[];let dist=0;
  for(let step=0;step<count;step++){
   const r=j===0?step:count-1-step;
   if(step){const prev=j===0?r-1:r+1;dist+=Math.hypot(...vSub(joinCenter(b,r,out),joinCenter(b,prev,out)));}
   if(dist>90)break;
   const u=vClamp(1-dist/90,0,1),weight=u*u*(3-2*u);
   const ids=Array.from({length:n},(_,k)=>(b.base+r*n+k)*6);
   if(r===0||r===count-1)ids.push((b.base+count*n+(r===0?0:1))*6);
   affected.push({r,ids,weight});
  }
  const weights=new Map(affected.map(o=>[o.r,o.weight]));
  // Compare local SDF penetration for each sampled surface point, including
  // longitudinal and circumferential edge midpoints. Never accept a worse sample.
  let factor=1;
  if(contact?.fields?.length){
   const tests=[];
   for(const z of affected)for(let k=0;k<z.ids.length;k++){
    const P=read(z.ids[k]);tests.push([P,z.weight]);
    if(k<n){const R=read(z.ids[(k+1)%n]);tests.push([P.map((x,l)=>(x+R[l])*.5),z.weight]);}
   }
   for(let r=0;r<count-1;r++){
    const w=weights.get(r)||0,v=weights.get(r+1)||0;if(!w&&!v)continue;
    for(let k=0;k<n;k++){
     const P=read((b.base+r*n+k)*6),R=read((b.base+r*n+(k+1)%n)*6),Q=read((b.base+(r+1)*n+k)*6),S=read((b.base+(r+1)*n+(k+1)%n)*6);
     tests.push([P.map((x,l)=>(x+Q[l])*.5),(w+v)*.5],[P.map((x,l)=>(x+R[l]+Q[l])/3),(2*w+v)/3],[R.map((x,l)=>(x+Q[l]+S[l])/3),(w+2*v)/3]);
    }
   }
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   for(const [p] of tests)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
   const near=contact.fields.filter(f=>f.worldBounds?.every(([a,b],k)=>b>=lo[k]-maxShift&&a<=hi[k]+maxShift));
   const depth=p=>{let d=0;for(const f of near){if(!f.worldBounds.every(([a,b],k)=>p[k]>=a&&p[k]<=b))continue;const v=contact.sample(f,p);if(Number.isFinite(v))d=Math.max(d,.35-v);}return d;};
   const before=tests.map(([p])=>depth(p));
   const safe=f=>tests.every(([p,w],i)=>depth(p.map((x,k)=>x+shift[k]*w*f))<=before[i]+.0001);
   factor=0;for(const f of [1,.5,.25,.125])if(safe(f)){factor=f;break;}
  }
  if(factor>0){for(const z of affected)for(const i of z.ids)for(let k=0;k<3;k++)out[i+k]+=shift[k]*z.weight*factor;changed.add(b);fixed.add(link);progress=true;const moved=Math.hypot(...shift)*factor;travel.set(link,(travel.get(link)||0)+moved);st.maxShift=Math.max(st.maxShift,travel.get(link));}
  const remaining=Math.hypot(...vSub(target,joinCenter(b,j,out)));
  if(remaining>.01)st.limited++;st.maxGapAfter=Math.max(st.maxGapAfter,remaining);
 }
 if(!progress)break;}
 st.corrected=fixed.size;st.limited=0;
 // Audit all joins again after the full pass, not just at the instant of projection.
 st.maxGapAfter=0;st.remaining=0;
 for(const {a,b,j,i,t,enabled} of g.joins){if(!enabled)continue;const x=joinCenter(a,i,out),y=joinCenter(a,i+1,out);const gap=Math.hypot(...vSub(x.map((x,k)=>x+(y[k]-x)*t),joinCenter(b,j,out)));st.maxGapAfter=Math.max(st.maxGapAfter,gap);if(gap>.01){st.remaining++;st.limited++;}}
 for(const p of changed){
  const normals=new Float32Array(p.nv*3);
  for(let j=p.offset;j<p.offset+p.count;j+=3){const [a,b,c]=g.idx.subarray(j,j+3),v=vCross(vSub(read(b*6),read(a*6)),vSub(read(c*6),read(a*6)));for(const q of [a,b,c])for(let k=0;k<3;k++)normals[(q-p.base)*3+k]+=v[k];}
  for(let j=0;j<p.nv;j++){const v=vUnit(Array.from(normals.subarray(j*3,j*3+3)));if(v)out.set(v,(p.base+j)*6+3);}
 }
 return st;
}


// V13 final geometry audit, performed only when the pose buffer is rebuilt.
// Counts are diagnostics, not a claim of physiological validity.
function auditVessels(g,out){
 const a={vessels:0,segments:0,compressed:0,stretched:0,sharpBends:0,degenerateFaces:0,minStretch:Infinity,maxStretch:0,maxTurn:0};
 for(const p of g.parts){if(!p.exterior)continue;a.vessels++;
  const count=joinRingCount(p),rest=[],posed=[];
  for(let j=0;j<count;j++){rest.push(joinCenter(p,j,g.rest));posed.push(joinCenter(p,j,out));}
  for(let j=1;j<count;j++){const d=vSub(posed[j],posed[j-1]),l=Math.hypot(...d),r=Math.hypot(...vSub(rest[j],rest[j-1])),ratio=l/Math.max(r,1e-8);a.segments++;a.minStretch=Math.min(a.minStretch,ratio);a.maxStretch=Math.max(a.maxStretch,ratio);if(ratio<.5)a.compressed++;if(ratio>1.5)a.stretched++;
   if(j>1){const u=vUnit(d),v=vUnit(vSub(posed[j-1],posed[j-2]));const angle=u&&v?Math.acos(vClamp(vDot(u,v),-1,1))*180/Math.PI:180;a.maxTurn=Math.max(a.maxTurn,angle);if(angle>60)a.sharpBends++;}
  }
  for(let j=p.offset;j<p.offset+p.count;j+=3){const A=g.idx[j]*6,B=g.idx[j+1]*6,C=g.idx[j+2]*6;const n=vCross([out[B]-out[A],out[B+1]-out[A+1],out[B+2]-out[A+2]],[out[C]-out[A],out[C+1]-out[A+1],out[C+2]-out[A+2]]);if(!Number.isFinite(Math.hypot(...n))||Math.hypot(...n)<1e-6)a.degenerateFaces++;}
 }
 return a;
}


// V21: report surface samples inside resident bone fields; never blindly move organs.
// Negative SDF is a geometric warning, not proof of anatomically invalid contact.
function auditOrganFit(g,out,contact){
 const fields=contact?.fields||[],result={fields:fields.length,models:g.parts.length,coveredModels:0,samples:0,negativeSamples:0,flagged:[]};
 for(const p of g.parts){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=p.base*6;i<(p.base+p.nv)*6;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],out[i+k]);hi[k]=Math.max(hi[k],out[i+k]);}
  const near=fields.filter(f=>f.worldBounds?.every(([a,b],k)=>b>=lo[k]&&a<=hi[k]));
  if(!near.length)continue;
  const bones=new Set();let tested=0,negative=0,maxDepth=0;
  for(let i=p.base*6;i<(p.base+p.nv)*6;i+=6){
   const q=[out[i],out[i+1],out[i+2]];let inside=false,depth=0;
   for(const f of near){if(!f.worldBounds.every(([a,b],k)=>q[k]>=a&&q[k]<=b))continue;
    const d=contact.sample(f,q);if(!Number.isFinite(d)||d>=99)continue;inside=true;if(d<-.5){depth=Math.max(depth,-d);bones.add(f.id);}
   }
   if(inside)tested++;if(depth>0){negative++;maxDepth=Math.max(maxDepth,depth);}
  }
  if(tested)result.coveredModels++;result.samples+=tested;result.negativeSamples+=negative;
  if(negative)result.flagged.push({id:p.id,negativeSamples:negative,samples:tested,maxDepth,bones:[...bones]});
 }
 result.flagged.sort((a,b)=>b.maxDepth-a.maxDepth);return result;
}

function prepare(d,kind='vascular'){if(d.format!=='anatomy-sculpt-mesh-v1'||d.units!=='mm'||!Array.isArray(d.meshes)||d.meshes.length!==({vascular:34,organ:63,nerve:5}[kind]))throw Error('Organ inventory');
const ids=new Set(),parts=[];let nv=0,nt=0;
for(const m of d.meshes){if(ids.has(m.id)||!Array.isArray(m.v)||m.v.length%3||!Array.isArray(m.tri)||m.tri.length%3||!m.v.every(Number.isFinite)||!m.tri.every(i=>Number.isInteger(i)&&i>=0&&i<m.v.length/3)||!Array.isArray(m.anchor)||m.anchor.length!==3||!m.anchor.every(Number.isFinite)||!Array.isArray(m.color)||m.color.length!==3||!m.color.every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw Error('Invalid organ mesh '+m.id);ids.add(m.id);nv+=m.v.length/3;nt+=m.tri.length/3;}
if(nv>65535||nt>80000)throw Error('Organ budget');const rest=new Float32Array(nv*6),idx=new Uint16Array(nt*3);let base=0,offset=0;
for(const m of d.meshes){for(let i=0;i<m.v.length/3;i++)rest.set(m.v.slice(i*3,i*3+3),(base+i)*6);for(let i=0;i<m.tri.length;i+=3){const [a,b,c]=m.tri.slice(i,i+3);idx.set([a+base,b+base,c+base],offset+i);const A=(a+base)*6,B=(b+base)*6,C=(c+base)*6;const x=rest[B]-rest[A],y=rest[B+1]-rest[A+1],z=rest[B+2]-rest[A+2],u=rest[C]-rest[A],v=rest[C+1]-rest[A+1],w=rest[C+2]-rest[A+2];const n=[y*w-z*v,z*u-x*w,x*v-y*u];if(Math.hypot(...n)<1e-8)throw Error('Degenerate organ face');for(const j of [A,B,C])for(let k=0;k<3;k++)rest[j+3+k]+=n[k];}
for(let i=base*6;i<(base+m.v.length/3)*6;i+=6){const len=Math.hypot(rest[i+3],rest[i+4],rest[i+5]);if(!len)throw Error('Invalid organ normal');for(let k=3;k<6;k++)rest[i+k]/=len;}
if(m.skin&&(!Array.isArray(m.skin)||m.skin.length<2||m.skin.some((k,i)=>!Array.isArray(k)||k.length!==2||!Number.isInteger(k[0])||!Number.isFinite(k[1])||(i&&k[1]>=m.skin[i-1][1]))))throw Error('Invalid spinal weights');parts.push({id:m.id,bone:m.bone,anchor:m.anchor,color:m.color,base,nv:m.v.length/3,offset,count:m.tri.length,skin:m.skin||null,vessel:m.skin&&["carotid-main-right","carotid-external-right","jugular-deep-right","arm-artery-main-right","arm-vein-main-right","ulnar-artery-right","leg-artery-main-right","leg-vein-main-right","anterior-tibial-artery-right","carotid-main-left","carotid-external-left","jugular-deep-left","arm-artery-main-left","arm-vein-main-left","ulnar-artery-left","leg-artery-main-left","leg-vein-main-left","anterior-tibial-artery-left","aorta-thoracic","aorta-abdominal","vena-cava-superior","vena-cava-inferior"].includes(m.id)?vesselRings(m,["aorta-thoracic","aorta-abdominal","vena-cava-superior","vena-cava-inferior"].includes(m.id)?12:10):null,exteriorSides:["aorta-thoracic","aorta-abdominal","vena-cava-superior","vena-cava-inferior"].includes(m.id)?12:m.skin?10:12,exterior:["aorta-thoracic","aorta-abdominal","vena-cava-superior","vena-cava-inferior","pulmonary-trunk","pulmonary-artery-right","pulmonary-artery-left","pulmonary-vein-right-superior","pulmonary-vein-right-inferior","pulmonary-vein-left-superior","pulmonary-vein-left-inferior","brachiocephalic-artery","common-carotid-left","subclavian-left","common-iliac-right","common-iliac-left","carotid-main-right","carotid-external-right","jugular-deep-right","arm-artery-main-right","arm-vein-main-right","ulnar-artery-right","leg-artery-main-right","leg-vein-main-right","anterior-tibial-artery-right","carotid-main-left","carotid-external-left","jugular-deep-left","arm-artery-main-left","arm-vein-main-left","ulnar-artery-left","leg-artery-main-left","leg-vein-main-left","anterior-tibial-artery-left"].includes(m.id)});base+=m.v.length/3;offset+=m.tri.length;}return {rest,idx,parts,nv,nt,joins:kind==='vascular'?prepareJoins(parts,rest):[]};}
function create({gl,frames,bindOffset,restore,tint,render,button,status,getContact=null,kind='vascular',manageButton=true}){let visible=manageButton&&button.getAttribute('aria-pressed')==='true',g=null,loading=null,error='',dirty=true,vb=null,ib=null,world=null,uploads=0,drawCalls=0,fetches=0,vesselStats=null,contactInfo=null,junctionInfo=null,auditInfo=null,fitInfo=null,selection=new Set();
function ui(){if(manageButton){button.setAttribute('aria-pressed',String(visible));button.setAttribute('aria-busy',String(!!loading));}status.hidden=!error;status.textContent=error?({vascular:'Сосуды: ',organ:'Органы: ',nerve:'Нервная система: '}[kind])+error:'';}
function load(){if(g||loading)return loading;error='';fetches++;loading=(kind==='vascular'?Promise.all(['./sculpt-organs-lite-v7-vessels.json','./sculpt-organs-lite-v8-peripheral.json'].map(p=>fetch(p).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}))).then(([a,b])=>({...a,meshes:[...a.meshes,...b.meshes]})):fetch('./sculpt-'+kind+'-v20.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();})).then(d=>{const next=prepare(d,kind);for(const p of next.parts){const f=frames[p.id];if(!f||f[0].rest.some((x,i)=>x!==p.anchor[i]))throw Error('Invalid organ frame '+p.id);}for(const p of next.parts)if(p.skin&&frames[p.id+':skin']?.length!==p.skin.length)throw Error('Invalid spinal frames');g=next;dirty=true;}).catch(e=>{error=String(e.message||e);visible=false;}).finally(()=>{loading=null;ui();render();});ui();return loading;}
function setVisible(v){visible=!!v;drawCalls=0;if(visible)load();ui();render();}
function setSelection(ids){selection=new Set(ids);render();}if(manageButton)button.onclick=()=>setVisible(!visible);ui();
function draw(){drawCalls=0;if(!visible||!g)return;try{if(!vb){vb=gl.createBuffer();ib=gl.createBuffer();if(!vb||!ib)throw Error('WebGL buffer');world=new Float32Array(g.rest.length);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,g.idx,gl.STATIC_DRAW);}
gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);if(dirty){const contact=getContact?.();contactInfo=contactStats();contactInfo.fields=contact?.fields?.length||0;vesselStats={flexible:0,minStretch:Infinity,maxStretch:0,limitedRings:0};for(const p of g.parts){const f=frames[p.id],o=f[0].now,axes=f.slice(1).map(a=>a.now.map((x,k)=>(x-o[k])/10));const skin=p.skin,fs=skin?frames[p.id+':skin'].map(f=>{const o=f[0].now;return {o,axes:f.slice(1).map(a=>a.now.map((x,k)=>(x-o[k])/10))};}):null;if(p.vessel){const z=deformVessel(p,fs,world);vesselStats.flexible++;vesselStats.minStretch=Math.min(vesselStats.minStretch,z.minStretch);vesselStats.maxStretch=Math.max(vesselStats.maxStretch,z.maxStretch);vesselStats.limitedRings+=z.limited;if(contact?.fields?.length)correctVesselContact(p,world,g.idx,contact,contactInfo);continue;}for(let i=p.base*6;i<(p.base+p.nv)*6;i+=6){const r=g.rest;let A={o,axes},B=A,w=0;if(skin){const z=r[i+2]+p.anchor[2];let j=0;while(j<skin.length-2&&z<skin[j+1][1])j++;A=fs[j];B=fs[j+1];w=Math.max(0,Math.min(1,(skin[j][1]-z)/(skin[j][1]-skin[j+1][1])));}for(let k=0;k<3;k++){const pos=t=>t.o[k]+r[i]*t.axes[0][k]+r[i+1]*t.axes[1][k]+r[i+2]*t.axes[2][k],norm=t=>r[i+3]*t.axes[0][k]+r[i+4]*t.axes[1][k]+r[i+5]*t.axes[2][k];world[i+k]=(1-w)*pos(A)+w*pos(B);world[i+3+k]=(1-w)*norm(A)+w*norm(B);}const len=Math.hypot(world[i+3],world[i+4],world[i+5])||1;for(let k=3;k<6;k++)world[i+k]/=len;}if(p.exterior&&contact?.fields?.length)correctVesselContact(p,world,g.idx,contact,contactInfo);}if(kind==='vascular'){junctionInfo=correctJunctions(g,world,contact);auditInfo=auditVessels(g,world);}else fitInfo=auditOrganFit(g,world,contact);if(uploads)gl.bufferSubData(gl.ARRAY_BUFFER,0,world);else gl.bufferData(gl.ARRAY_BUFFER,world,gl.DYNAMIC_DRAW);uploads++;dirty=false;}
bindOffset(0);for(const p of g.parts){if(kind!=='vascular'&&selection.size&&!selection.has(p.id))continue;if(kind==='vascular'&&selection.size&&!selection.has(["vena-cava-superior","vena-cava-inferior","pulmonary-vein-right-superior","pulmonary-vein-right-inferior","pulmonary-vein-left-superior","pulmonary-vein-left-inferior","jugular-deep-right","arm-vein-main-right","leg-vein-main-right","jugular-deep-left","arm-vein-main-left","leg-vein-main-left"].includes(p.id)?'veins':'arteries'))continue;gl.uniform3f(tint,...p.color);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.offset*2);drawCalls++;}}catch(e){error=String(e.message||e);visible=false;ui();}finally{restore();}}
return {draw,setVisible,setSelection,load,invalidatePose(){dirty=true;},diagnostics(){return {visible,loaded:!!g,loading:!!loading,error,meshes:g?.parts.map(p=>p.id)||[],vertices:g?.nv||0,triangles:g?.nt||0,uploads,drawCalls,fetches,kind,vesselSurface:kind==='vascular'?'outer envelope only; closed ends, no lumen or internal wall':null,vesselStats,contactInfo,junctionInfo,auditInfo,fitInfo,selection:[...selection],rig:'V18 exterior vessel routing, V19 independent vascular layer'};}};}
return {prepare,create,deformVessel,correctVesselContact,contactStats,correctJunctions,auditVessels,auditOrganFit};})());
if(typeof module!=='undefined')module.exports=AnatomyViscera;
