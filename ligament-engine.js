// Anatomy Engine 2.3.21 — experimental knee ligament geometry, mm.
// Original procedural geometry. Bone-surface nearest vertices refine anatomical seed landmarks.
// Not a clinical ligament reconstruction or a collision/force solver.
const AnatomyLigaments=Object.freeze((()=>{
 const add=(a,b)=>a.map((x,k)=>x+b[k]),sub=(a,b)=>a.map((x,k)=>x-b[k]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),unit=a=>{const n=length(a);return n>1e-8?mul(a,1/n):[0,0,1]};
 const specs=[
  {id:'ACL',name:'Передняя крестообразная',from:[91,-70,391],to:[73,-96,372],target:'tibia',width:4.2,depth:2.4,bow:0,sign:1},
  {id:'PCL',name:'Задняя крестообразная',from:[68,-91,390],to:[75,-62,365],target:'tibia',width:4.8,depth:3,bow:0,sign:-1},
  {id:'MCL',name:'Большеберцовая коллатеральная',from:[43,-82,401],to:[42,-84,311],target:'tibia',width:7.2,depth:1.55,bow:5,sign:-1},
  {id:'LCL',name:'Малоберцовая коллатеральная',from:[121,-75,399],to:[108,-67,343],target:'fibula',width:2.5,depth:2.2,bow:4,sign:1}
 ];
 function nearest(bones,vertices,id,target){
  const first=bones[id][6]*6,last=(bones[id+1]?.[6]??vertices.length/6)*6;let best=Infinity,point=null;
  for(let i=first;i<last;i+=6){const p=[vertices[i],vertices[i+1],vertices[i+2]],d=dot(sub(p,target),sub(p,target));if(d<best){point=p;best=d;}}
  if(!point||!point.every(Number.isFinite)||Math.sqrt(best)>25)throw Error('Knee ligament landmark '+id);
  return {point,distance:Math.sqrt(best)};
 }
 function create(bones,vertices,anchor){
  const list=[];
  for(const side of [{name:'left',s:1,femur:74,tibia:95,fibula:75},{name:'right',s:-1,femur:169,tibia:189,fibula:170}]){
   if(!/femur/i.test(bones[side.femur][0])||!/tibia/i.test(bones[side.tibia][0])||!/fibula/i.test(bones[side.fibula][0]))throw Error('Knee bone mapping');
   for(const spec of specs){const target=side[spec.target],mirror=p=>[p[0]*side.s,p[1],p[2]],a=nearest(bones,vertices,side.femur,mirror(spec.from)),b=nearest(bones,vertices,target,mirror(spec.to)),A=anchor(side.femur,a.point),B=anchor(target,b.point),axis=anchor(side.femur,add(a.point,[side.s*spec.sign*10,0,0]));
    list.push({...spec,side:side.name,A,B,axis,bones:[side.femur,target],registrationMm:[a.distance,b.distance],restLength:length(sub(b.point,a.point))});
   }
  }return list;
 }
 // Experimental PCL bundle registration, kept outside the production ligament list.
 // AL femoral seed is more anterior/lateral/distal than PM; tibial AL is
 // anterior/proximal to PM. Offsets are heuristic model-space guesses, not
 // measured subject-specific footprints or coordinates copied from a paper.
 function createPclCandidates(bones,vertices,anchor){
  const bands=[],errors=[],spec=specs.find(b=>b.id==='PCL');
  for(const side of [{name:'left',s:1,femur:74,tibia:95},{name:'right',s:-1,femur:169,tibia:189}]){
   try{
    if(!/femur/i.test(bones[side.femur][0])||!/tibia/i.test(bones[side.tibia][0]))throw Error('PCL bone mapping');
    const mirror=p=>[p[0]*side.s,p[1],p[2]];
    const choices=[{id:'PCL-AL',name:'ЗКС — переднелатеральный пучок',fromOffset:[3,-3,-3],toOffset:[0,-2.5,2.5],areaShare:.6},{id:'PCL-PM',name:'ЗКС — заднемедиальный пучок',fromOffset:[-3,3,3],toOffset:[0,2.5,-2.5],areaShare:.4}];
    const registered=choices.map(c=>{
     const a=nearest(bones,vertices,side.femur,mirror(add(spec.from,c.fromOffset)));
     const z=nearest(bones,vertices,side.tibia,mirror(add(spec.to,c.toOffset)));
     const restLength=length(sub(z.point,a.point));
     if(restLength<2)throw Error('Degenerate PCL candidate');
     return {c,a,z,restLength};
    });
    const separationMm=[length(sub(registered[0].a.point,registered[1].a.point)),length(sub(registered[0].z.point,registered[1].z.point))];
    if(separationMm.some(d=>d<1))throw Error('PCL candidate footprints not resolved by mesh');
    for(const {c,a,z,restLength} of registered){
     const scale=Math.sqrt(c.areaShare);
     bands.push({...spec,...c,side:side.name,A:anchor(side.femur,a.point),B:anchor(side.tibia,z.point),axis:anchor(side.femur,add(a.point,[side.s*spec.sign*10,0,0])),bones:[side.femur,side.tibia],width:spec.width*scale,depth:spec.depth*scale,restLength,registrationMm:[a.distance,z.distance],separationMm:separationMm.slice(),candidateOnly:true});
    }
   }catch(e){errors.push({side:side.name,message:String(e.message||e)});}
  }
  return {bands,errors,clinicalValidated:false};
 }
 // Rest-space screening of candidate femoral footprints. A normal filter
 // is only a proxy for the notch surface; cartilage margins and ridge are
 // not identified here. Do not automatically replace existing anchors.
 function pclFemoralSurfaceReview(bones,vertices,bands,kneeCenters){
  const reports=[];
  for(const b of bands){
   if(!b.candidateOnly||!['PCL-AL','PCL-PM'].includes(b.id))continue;
   const side=b.side==='left'?1:-1,id=b.bones[0],pivot=kneeCenters[b.side],seed=add(specs.find(s=>s.id==='PCL').from,b.fromOffset);seed[0]*=side;
   if(!pivot||!pivot.every(Number.isFinite))throw Error('Missing knee center');
   const start=bones[id][6]*6,end=(bones[id+1]?.[6]??vertices.length/6)*6;
   const qualifies=(p,n)=>side*(p[0]-pivot[0])<=0&&(b.id==='PCL-AL'?(side*n[0]>.15||n[2]<-.35):side*n[0]>.35);
   let candidate=null,oldNormal=null,oldBest=Infinity,screened=0;
   for(let i=start;i<end;i+=6){
    const p=Array.from(vertices.slice(i,i+3)),normal=Array.from(vertices.slice(i+3,i+6));
    if(!normal.every(Number.isFinite)||length(normal)<.5)continue;
    const n=unit(normal),dOld=length(sub(p,b.A.rest)),d=length(sub(p,seed));
    if(dOld<oldBest){oldBest=dOld;oldNormal=n;}
    if(d>25||!qualifies(p,n))continue;
    screened++;
    if(!candidate||d<candidate.seedDistanceMm)candidate={pointMm:p,normal:n,seedDistanceMm:d,shiftMm:dOld};
   }
   reports.push({id:b.id,side:b.side,boneId:id,originalPointMm:b.A.rest.slice(),originalNormal:oldNormal,originalPasses:oldNormal?qualifies(b.A.rest,oldNormal):null,screenedVertices:screened,candidate,status:candidate?'surface-candidate':'unresolved',notchProxyOnly:true,landmarksIdentified:false,clinicalValidated:false});
  }
  return {reports,referenceCenterSeparationMm:12.1,source:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9749125/',pairs:['left','right'].map(side=>{
   const a=reports.find(r=>r.side===side&&r.id==='PCL-AL'),b=reports.find(r=>r.side===side&&r.id==='PCL-PM');
   return {side,originalSeparationMm:a&&b?length(sub(a.originalPointMm,b.originalPointMm)):null,candidateSeparationMm:a?.candidate&&b?.candidate?length(sub(a.candidate.pointMm,b.candidate.pointMm)):null};
  }),previewOnly:true,clinicalValidated:false};
 }
 // Posterior intercondylar facet screening, using original rest-space mesh
 // coordinates and normals. Ridge, meniscus and cartilage margins are not
 // segmented. The study means are reported for comparison, not enforced.
 function pclTibialSurfaceReview(bones,vertices,bands,kneeCenters){
  const reports=[];
  for(const b of bands){
   if(!b.candidateOnly||!['PCL-AL','PCL-PM'].includes(b.id))continue;
   const side=b.side==='left'?1:-1,id=b.bones[1],pivot=kneeCenters[b.side],seed=add(specs.find(s=>s.id==='PCL').to,b.toOffset);seed[0]*=side;
   if(!Array.isArray(pivot)||pivot.length!==3||!pivot.every(Number.isFinite))throw Error('Missing knee center');
   const start=bones[id][6]*6,end=(bones[id+1]?.[6]??vertices.length/6)*6;
   // In this skeleton +Y is posterior and +Z proximal. Use a broad
   // central posterior search region and exclude purely anterior normals.
   const qualifies=(p,n)=>p[1]>=pivot[1]&&Math.abs(p[0]-pivot[0])<=25&&Math.abs(p[2]-pivot[2])<=25&&n[1]>.15&&n[2]>-.35;
   const candidates=[];let oldNormal=null,oldBest=Infinity;
   for(let i=start;i<end;i+=6){
    const p=Array.from(vertices.slice(i,i+3)),normal=Array.from(vertices.slice(i+3,i+6));
    if(!p.every(Number.isFinite)||!normal.every(Number.isFinite)||length(normal)<.5)continue;
    const n=unit(normal),dOld=length(sub(p,b.B.rest)),d=length(sub(p,seed));
    if(dOld<oldBest){oldBest=dOld;oldNormal=n;}
    if(d<=15&&qualifies(p,n))candidates.push({pointMm:p,normal:n,seedDistanceMm:d,shiftMm:dOld});
   }
   candidates.sort((a,b)=>a.seedDistanceMm-b.seedDistanceMm);
   reports.push({id:b.id,side:b.side,boneId:id,originalPointMm:b.B.rest.slice(),originalNormal:oldNormal,originalPasses:oldNormal?qualifies(b.B.rest,oldNormal):null,screenedVertices:candidates.length,candidates:candidates.slice(0,32),facetProxyOnly:true,landmarksIdentified:false,clinicalValidated:false});
  }
  const pairs=['left','right'].map(side=>{
   const a=reports.find(r=>r.side===side&&r.id==='PCL-AL'),b=reports.find(r=>r.side===side&&r.id==='PCL-PM');
   let best=null,score=Infinity,feasiblePairs=0;
   if(a&&b)for(const al of a.candidates)for(const pm of b.candidates){
    const separationMm=length(sub(al.pointMm,pm.pointMm));
    if(separationMm<1||al.pointMm[2]<=pm.pointMm[2]||al.pointMm[1]>pm.pointMm[1])continue;
    feasiblePairs++;
    // Minimize seed displacement, not agreement with a population mean.
    const cost=al.seedDistanceMm+pm.seedDistanceMm;
    if(cost<score){score=cost;best={al,pm,separationMm};}
   }
   return {side,originalSeparationMm:a&&b?length(sub(a.originalPointMm,b.originalPointMm)):null,feasiblePairs,candidate:best,status:best?'pair-candidate':'unresolved'};
  });
  return {reports,pairs,references:[{meanMm:8.9,sdMm:1.2,source:'https://pubmed.ncbi.nlm.nih.gov/23138236/'},{meanMm:8.2,sdMm:1.3,source:'https://pubmed.ncbi.nlm.nih.gov/19339570/'}],previewOnly:true,clinicalValidated:false};
 }
 // Construct a second, immutable-in-rest-space candidate set. Keep both
 // reviewed footprints and original candidate set available for comparison.
 function createReviewedPclCandidates(bones,vertices,bands,kneeCenters,anchor){
  const femoral=pclFemoralSurfaceReview(bones,vertices,bands,kneeCenters),tibial=pclTibialSurfaceReview(bones,vertices,bands,kneeCenters);
  const reviewed=[],errors=[];
  for(const side of ['left','right']){
   const source=bands.filter(b=>b.side===side);
   const pair=tibial.pairs.find(p=>p.side===side)?.candidate;
   if(source.length!==2||!pair){errors.push({side,message:'Unresolved paired tibial footprints'});continue;}
   const records=source.map(b=>{
    const f=femoral.reports.find(r=>r.side===side&&r.id===b.id)?.candidate;
    const t=b.id==='PCL-AL'?pair.al:pair.pm;
    return {b,f,t};
   });
   if(records.some(r=>!r.f||!r.t||length(sub(r.f.pointMm,r.t.pointMm))<2)||length(sub(records[0].f.pointMm,records[1].f.pointMm))<1){errors.push({side,message:'Unresolved femoral footprints'});continue;}
   const separationMm=[length(sub(records[0].f.pointMm,records[1].f.pointMm)),pair.separationMm];
   for(const {b,f,t} of records){
    const a=f.pointMm.slice(),z=t.pointMm.slice(),axisOffset=sub(b.axis.rest,b.A.rest);
    reviewed.push({...b,A:anchor(b.bones[0],a),B:anchor(b.bones[1],z),axis:anchor(b.bones[0],add(a,axisOffset)),restLength:length(sub(z,a)),registrationMm:[f.seedDistanceMm,t.seedDistanceMm],separationMm:separationMm.slice(),reviewShiftMm:[length(sub(a,b.A.rest)),length(sub(z,b.B.rest))],reviewedCandidate:true});
   }
  }
  return {bands:reviewed,errors,clinicalValidated:false};
 }
 // Dense sampled SDF review for the experimental PCL bundles. Each interior
 // triangle contributes vertices, edge midpoints and centroid. Duplicate points
 // are intentional: this is a deterministic quadrature, not exact intersection.
 function pclPackedAudit(data,sample,dense=true,toleranceMm=.5){
  if(data.length!==260*18||typeof sample!=='function')throw Error('Invalid PCL packed audit');
  let sampled=0,unknown=0,penetrating=0,maxDepthMm=0,sum=0,worstPoint=null,worstRing=null;
  const visit=(p,ring)=>{
   const h=sample(p),d=h&&typeof h==='object'?h.distanceMm:h;
   if(!Number.isFinite(d)){unknown++;return;}
   sampled++;
   if(d < -toleranceMm){penetrating++;sum+=Math.pow(-d-toleranceMm,2);if(-d>maxDepthMm){maxDepthMm=-d;worstPoint=p;worstRing=ring;}}
  };
  for(let i=1;i<11;i++)for(let j=0;j<10;j++){
   const k=(i*10+j)*36;
   if(!dense){visit(Array.from(data.slice(k,k+3)),i);continue;}
   for(const off of [k,k+18]){
    const a=Array.from(data.slice(off,off+3)),b=Array.from(data.slice(off+6,off+9)),c=Array.from(data.slice(off+12,off+15));
    for(const p of [a,b,c,mul(add(a,b),.5),mul(add(b,c),.5),mul(add(c,a),.5),mul(add(add(a,b),c),1/3)])visit(p,i);
   }
  }
  return {sampled,unknown,penetrating,maxDepthMm,sum,worstPoint,worstRing,dense,attachmentStripsExcluded:true,exactIntersection:false};
 }
 function pclAuditNonRegression(before,after){
  return !before.unknown&&!after.unknown&&after.maxDepthMm<=before.maxDepthMm+1e-6&&after.penetrating<=before.penetrating&&after.sum<=before.sum+1e-6;
 }
 // Bounded refinement starts from the already corrected route. It cannot
 // change attachments, increase sampled collision metrics, or degrade topology.
 // Candidate search uses the local signed-distance penalty; final global audit
 // is performed by the calling engine before reporting any accepted correction.
 function refinePclDenseRoute(b,baseline,routed,push){
  if(!b.candidateOnly||!['PCL-AL','PCL-PM'].includes(b.id)||typeof push?.penetration!=='function')throw Error('PCL candidate and bone fields required');
  const N=12,M=10,s=state(b);
  const unpack=data=>Array.from({length:N+1},(_,i)=>Array.from({length:M},(_,j)=>{
   const k=i===N?((i-1)*M+j)*36+12:(i*M+j)*36;return Array.from(data.slice(k,k+6));
  }));
  const original=unpack(baseline),initial=unpack(routed),quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseQuality=quality(auditTopology(routed));
  const sample=p=>{const d=push.penetration(p);return Number.isFinite(d)?d>0?-.5-d:.5:null;};
  const before=pclPackedAudit(routed,sample),coarseBefore=pclPackedAudit(routed,sample,false);
  let best=routed,bestRings=initial,bestAudit=before,bestCoarse=coarseBefore,evaluated=0,accepted=0;
  if(!before.unknown&&!coarseBefore.unknown)for(let pass=0;pass<2&&bestAudit.penetrating;pass++){
   const start=bestRings,p=bestAudit.worstPoint,ring=bestAudit.worstRing;
   const dirs=[],g=[0,1,2].map(k=>{const a=p.slice(),z=p.slice();a[k]+=.25;z[k]-=.25;return push.penetration(z)-push.penetration(a);});
   if(g.every(Number.isFinite)&&length(g)>1e-8)dirs.push(unit(g));
   const transverse=unit(cross(s.u,s.v));
   dirs.push(s.v,mul(s.v,-1),transverse,mul(transverse,-1),s.u,mul(s.u,-1));
   for(const dir of dirs)for(const amount of [.5,1.5,3]){
    evaluated++;
    const candidate=residualRoute(original,start,push,s,{...b,id:'PCL'},ring,dir,amount,2.2);
    const packed=packBandRings(candidate,s,N,M);
    const coarse=pclPackedAudit(packed,sample,false);
    if(!pclAuditNonRegression(bestCoarse,coarse))continue;
    const q=pclPackedAudit(packed,sample);
    if(!pclAuditNonRegression(bestAudit,q)||q.sum>=bestAudit.sum-1e-6)continue;
    if(!quality(auditTopology(packed)).every((v,i)=>v<=baseQuality[i]))continue;
    best=packed;bestRings=candidate;bestAudit=q;bestCoarse=coarse;accepted++;
   }
   if(bestRings===start)break;
  }
  return {data:best,before,after:bestAudit,coarseBefore,coarseAfter:bestCoarse,evaluated,accepted,maxOffsetMm:12,status:best===routed?'no-safe-improvement':'refined',clinicalValidated:false};
 }
 // Layered path search explores coupled offsets at all rings instead of
 // repeatedly moving one local contact. Search is bounded and deterministic;
 // the final dense SDF review remains authoritative, not the graph score.
 function graphPclRoute(b,baseline,routed,push){
  if(!b.candidateOnly||!['PCL-AL','PCL-PM'].includes(b.id)||typeof push?.penetration!=='function')throw Error('PCL candidate and bone fields required');
  const N=12,M=10,s=state(b),w=unit(cross(s.u,s.v));
  const unpack=data=>Array.from({length:N+1},(_,i)=>Array.from({length:M},(_,j)=>{
   const k=i===N?((i-1)*M+j)*36+12:(i*M+j)*36;return Array.from(data.slice(k,k+6));
  }));
  const original=unpack(baseline),initial=unpack(routed),baseOffsets=initial.map((r,i)=>sub(r[0].slice(0,3),original[i][0].slice(0,3)));
  const sample=p=>{const d=push.penetration(p);return Number.isFinite(d)?d>0?-.5-d:.5:null;};
  const before=pclPackedAudit(routed,sample),coarseBefore=pclPackedAudit(routed,sample,false);
  const result={data:routed,before,after:before,evaluated:0,states:0,accepted:0,maxOffsetMm:12,status:'no-safe-improvement',clinicalValidated:false};
  if(before.unknown||!before.penetrating)return result;
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals],baseQuality=quality(auditTopology(routed));
  const zero=[0,0,0],cap=i=>12*Math.min(1,i/2,(N-i)/2);
  // Build 2 mm offset lattice in the two transverse axes, adding the previous
  // solution. Cache vertex/edge-midpoint SDF cost once per offset state.
  const layers=original.map((ring,i)=>{
   const offsets=[i===0||i===N?zero:baseOffsets[i]];
   if(i>0&&i<N)for(let a=-12;a<=12;a+=2)for(let z=-12;z<=12;z+=2)if(Math.hypot(a,z)<=cap(i)+1e-8)offsets.push(add(mul(s.v,a),mul(w,z)));
   const seen=new Set(),nodes=[];
   for(const offset of offsets){
    if(length(offset)>12+1e-6)continue;
    const key=offset.map(x=>Math.round(x*1e4)).join(',');if(seen.has(key))continue;seen.add(key);
    let sum=0,worst=0,valid=true;
    if(i>0&&i<N)for(let j=0;j<M;j++){
     const a=ring[j].slice(0,3),z=ring[(j+1)%M].slice(0,3);
     for(const p of [a,mul(add(a,z),.5)]){
      const d=push.penetration(add(p,offset));if(!Number.isFinite(d)){valid=false;break;}sum+=d*d;worst=Math.max(worst,d);
     }
     if(!valid)break;
    }
    if(valid)nodes.push({offset,sum,worst});
   }
   result.states+=nodes.length;return nodes;
  });
  // Solve a sequence with smoothness and length penalties. Several tradeoffs
  // are tested, but acceptance never trades worse collision metrics for cost.
  const choices=[[.05,4],[.2,4],[.05,6],[.5,6]];
  let best=routed,bestAudit=before,bestCoarse=coarseBefore;
  for(const [smooth,step] of choices){
   let prev=layers[0].map(n=>({...n,cost:0,path:[n.offset]}));
   for(let i=1;i<=N&&prev.length;i++){
    const next=[];
    for(const n of layers[i]){
     let bestPrev=null,cost=Infinity;
     for(const p of prev){
      const delta=length(sub(n.offset,p.offset));if(delta>step+1e-6)continue;
      const c=p.cost+n.sum+n.worst*n.worst*5+smooth*delta*delta+.005*dot(n.offset,n.offset);
      if(c<cost){cost=c;bestPrev=p;}
     }
     if(bestPrev)next.push({...n,cost,path:[...bestPrev.path,n.offset]});
    }
    prev=next;
   }
   if(!prev.length)continue;
   prev.sort((a,b)=>a.cost-b.cost);
   const offsets=prev[0].path;
   for(const blend of [1,.75,.5,.25]){
    result.evaluated++;
    const rings=original.map((r,i)=>r.map(p=>[...add(p.slice(0,3),add(mul(baseOffsets[i],1-blend),mul(offsets[i],blend))),...p.slice(3)]));
    for(let i=1;i<N;i++)for(let j=0;j<M;j++){
     const p=rings[i][j],a=sub(rings[i+1][j].slice(0,3),rings[i-1][j].slice(0,3)),q=sub(rings[i][(j+1)%M].slice(0,3),rings[i][(j+M-1)%M].slice(0,3)),c=cross(a,q);
     if(length(c)>1e-8){const n=unit(c);p.splice(3,3,...(dot(n,p.slice(3))<0?mul(n,-1):n));}
    }
    const packed=packBandRings(rings,s,N,M),coarse=pclPackedAudit(packed,sample,false);
    if(!pclAuditNonRegression(bestCoarse,coarse))continue;
    const q=pclPackedAudit(packed,sample);
    if(!pclAuditNonRegression(bestAudit,q)||q.sum>=bestAudit.sum-1e-6||!quality(auditTopology(packed)).every((x,i)=>x<=baseQuality[i]))continue;
    best=packed;bestAudit=q;bestCoarse=coarse;result.accepted++;
   }
  }
  return {...result,data:best,after:bestAudit,status:best===routed?'no-safe-improvement':'refined'};
 }
 function state(b){const a=b.A.now,z=b.B.now,d=sub(z,a),L=length(d),u=unit(d),ref=unit(sub(b.axis.now,a)),trans=sub(ref,mul(u,dot(ref,u))),v=length(trans)>1e-6?unit(trans):unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[0,1,0]));return {a,z,d,L,u,v,strain:L/b.restLength-1};}
 // Experimental local ring translation: rigid attachments, bounded displacement,
 // no modification of anchor coordinates and no clinical constraint claims.
 // MCL-only refinement: retain the best feasible cross-section translation,
 // evaluate actual signed distance when provided, and keep the original 6 mm cap.
 function refineMedialRing(points,push,initial,limit,medial){
  const bound=p=>{const n=length(p);return n>limit?mul(p,limit/n):p;};
  const score=o=>{
   let worst=0,sum=0,count=0;
   for(const p of points){
    const q=add(p.slice(0,3),o);
    let depth=0;
    if(typeof push.penetration==='function'){const d=push.penetration(q);if(Number.isFinite(d))depth=Math.max(0,d);}
    else{const v=push(q);if(Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))depth=length(v);}
    if(depth>0){count++;worst=Math.max(worst,depth);sum+=depth*depth;}
   }
   return {worst,sum,count};
  };
  const better=(a,b)=>a.worst<b.worst-1e-6||(Math.abs(a.worst-b.worst)<=1e-6&&a.sum<b.sum-1e-6);
  let offset=initial,best=score(offset);
  if(best.worst<1e-6)return offset;
  const consider=p=>{p=bound(p);const v=score(p);if(better(v,best)){offset=p;best=v;}};
  for(let d=1;d<=limit;d++)consider(mul(medial,d));
  consider(mul(medial,limit));
  const axes=[[1,0,0],[0,1,0],[0,0,1],medial];
  for(const step of [2,1,.5,.25]){
   if(best.worst<1e-6)break;
   for(let pass=0;pass<2;pass++){
    const prev=offset;
    for(const axis of axes)for(const sign of [-1,1])consider(add(offset,mul(axis,step*sign)));
    if(prev===offset||best.worst<1e-6)break;
   }
  }
  return offset;
 }
 function correctRings(rings,push,b){
  if(typeof push!=='function')return;
  const N=rings.length-1,original=rings.map(r=>r.map(p=>p.slice())),moved=new Set();
  for(let i=1;i<N;i++){
   const limit=6*Math.min(1,i/2,(N-i)/2);let offset=[0,0,0];
   for(let pass=0;pass<4;pass++){
    let best=null,mag=0;
    for(const p of original[i]){
     const v=push(add(p.slice(0,3),offset));
     if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))continue;
     const n=length(v);if(n>mag){best=v;mag=n;}
    }
    if(!best||mag<1e-5)break;
    const step=mul(best,Math.min(1,2/mag)),next=add(offset,step),d=length(next);
    offset=d>limit?mul(next,limit/d):next;
   }
   if(b?.id==='MCL')offset=refineMedialRing(original[i],push,offset,limit,unit(sub(b.axis.now,b.A.now)));
   if(length(offset)>1e-8){moved.add(i);for(let j=0;j<rings[i].length;j++)rings[i][j]=[...add(original[i][j].slice(0,3),offset),...original[i][j].slice(3)];}
  }
  // Update normals of translated rings from longitudinal and transverse tangents.
  for(let i=1;i<N;i++)if(moved.has(i-1)||moved.has(i)||moved.has(i+1))for(let j=0;j<rings[i].length;j++){
   const m=rings[i].length,p=rings[i][j],a=sub(rings[i+1][j].slice(0,3),rings[i-1][j].slice(0,3)),b=sub(rings[i][(j+1)%m].slice(0,3),rings[i][(j+m-1)%m].slice(0,3));
   const c=cross(a,b);if(length(c)<1e-8)continue;
   const n=unit(c),ref=p.slice(3);p.splice(3,3,...(dot(n,ref)<0?mul(n,-1):n));
  }
 }
 // Experimental tension-only law. Parameters are illustrative, not tissue measurements.
 function tensionLaw(strain,toe=.06){
  if(!Number.isFinite(strain)||!Number.isFinite(toe)||toe<=0)throw Error('Invalid tension parameters');
  if(strain<=0)return 0;
  return strain<toe?strain*strain/(2*toe):strain-toe/2;
 }
 function curveLength(chord,bow,segments=12){
  let total=0,last=0;
  for(let i=1;i<=segments;i++){const y=bow*Math.sin(Math.PI*i/segments);total+=Math.hypot(chord/segments,y-last);last=y;}
  return total;
 }
 function bandMechanics(b){
  const s=state(b),bow=b.bow*Math.max(.2,Math.min(1.3,1-s.strain)),reference=curveLength(b.restLength,b.bow),current=curveLength(s.L,bow);
  const strain=current/Math.max(reference,1e-8)-1,scale=Math.max(.65,Math.min(1.3,Math.sqrt(reference/Math.max(current,1e-8))));
  return {referencePathMm:reference,pathLengthMm:current,pathStrain:strain,tensionIndex:tensionLaw(strain),phase:strain<=0?'slack':strain<.06?'toe':'linear',crossSectionScale:scale,assumedSlackLength:true,includesCollisionPath:false,clinicalValidated:false};
 }
 // Per-band calibration, kept separate from the assumed rest-pose geometry.
 // Limits are externally supplied diagnostic envelopes, not automatic joint locks.
 // Published passive-flexion directional benchmark; NOT a slack-length calibration.
 // PMID 26971234: 12 dissected lower limbs, end-to-end insertion distance, 0–120°.
 // The simplified model has single bands, not the measured anatomical sub-bundles.
 const kneeLengthEvidence=Object.freeze({
  source:'https://pubmed.ncbi.nlm.nih.gov/26971234/',condition:'Passive cadaver knee flexion, 12 lower limbs, 0–120 degrees',
  measurement:'attachment-chord',fromDeg:0,toDeg:120,expected:Object.freeze({ACL:'shorten',PCL:'lengthen',MCL:'shorten',LCL:'shorten'})
 });
 // Isolated axial rotation sensitivity, not a reconstruction of passive knee kinematics.
 // Anatomical side convention: positive rotation around the distal axis moves the
 // anterior surface medially on the left; reverse the sign on the right.
 // Weight-bearing lunge: 22 healthy knees, MRI and dual fluoroscopy.
 // Table 1 incremental AP condylar motions and GCA rotation, accumulated
 // relative to extension. These are not a passive-motion calibration or
 // full six-DOF transform. No individual variance model is inferred.
 const kneeCoupledEvidence=Object.freeze({
  source:'https://pmc.ncbi.nlm.nih.gov/articles/PMC6786938/',
  condition:'Weight-bearing single-leg lunge, 22 healthy knees',
  points:Object.freeze([[0,0,0,0],[30,2.2,-4,8.8],[60,3.1,-5.4,11.5],[90,2.5,-7.5,13.6],[120,.2,-9.4,14.9]].map(Object.freeze))
 });
 function kneeCoupledReference(angle){
  if(!Number.isFinite(angle)||angle<0||angle>120)throw Error('Angle outside knee reference');
  const i=Math.min(3,Math.floor(angle/30)),a=kneeCoupledEvidence.points[i],b=kneeCoupledEvidence.points[i+1],f=(angle-a[0])/30;
  const [medialAPMm,lateralAPMm,rotationDeg]=[1,2,3].map(k=>a[k]+(b[k]-a[k])*f);
  return {angle,medialAPMm,lateralAPMm,rotationDeg,meanFemoralAPMm:(medialAPMm+lateralAPMm)/2,source:kneeCoupledEvidence.source,condition:kneeCoupledEvidence.condition,interpolated:angle%30!==0};
 }
 // Sensitivity only: invert mean femoral AP motion in the posed tibial
 // frame, combine with internal tibial rotation about the approximate shaft.
 // Actual GCA midpoint/axis and cartilage contact are NOT reconstructed.
 // A single rigid map is shared by every virtual tibial/fibular attachment,
 // bone distance query and soft-tissue frame in one isolated knee scenario.
 // Fixed rotation axes calibrated to the current skeleton and its 2 mm SDF grid.
 // The UI's joint marker remains at its original anatomical position.
 // All child bones and anchors share the tibial transform; patella has its own.
 // This is a geometric fit, not a population-wide biomechanical model.
 const kneeGeometryProfiles=Object.freeze({
  left:Object.freeze({tibia:Object.freeze([0,9.375,17]),patella:Object.freeze([0,-8,20]),patellaRatio:.35}),
  right:Object.freeze({tibia:Object.freeze([0,9.25,17.375]),patella:Object.freeze([0,-14.25,16]),patellaRatio:.425})
 });
 function kneeGeometryPose(side,pivot,angle,corrected=true){
  if(!Object.prototype.hasOwnProperty.call(kneeGeometryProfiles,side)||!Array.isArray(pivot)||pivot.length!==3||!pivot.every(Number.isFinite)||!Number.isFinite(angle)||angle<0||angle>125||typeof corrected!=='boolean')throw Error('Invalid knee geometry pose');
  const g=kneeGeometryProfiles[side],t=angle*Math.PI/180;
  return {tibiaPivot:corrected?add(pivot,g.tibia):pivot.slice(),patellaPivot:corrected?add(pivot,g.patella):pivot.slice(),tibiaAngle:t,patellaAngle:t*(corrected?g.patellaRatio:.45),corrected,clinicalValidated:false};
 }
 function kneeCoupledTransform(side,pivot,distal,anterior,angle){
  if(!['left','right'].includes(side)||![pivot,distal,anterior].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('Invalid knee frame');
  const reference=kneeCoupledReference(angle),d=sub(distal,pivot);
  if(length(d)<1e-8)throw Error('Degenerate tibial axis');
  const axis=unit(d),projected=sub(anterior,mul(axis,dot(anterior,axis)));
  if(length(projected)<1e-8)throw Error('Degenerate anterior frame');
  const shift=mul(unit(projected),-reference.meanFemoralAPMm),t=reference.rotationDeg*Math.PI/180*(side==='left'?1:-1);
  const rotate=(r,theta)=>add(add(mul(r,Math.cos(theta)),mul(cross(axis,r),Math.sin(theta))),mul(axis,dot(axis,r)*(1-Math.cos(theta))));
  return {reference,axis,shift,vector:r=>rotate(r,t),inverseVector:r=>rotate(r,-t),
   rotatePoint:p=>add(pivot,rotate(sub(p,pivot),t)),
   point:p=>add(add(pivot,rotate(sub(p,pivot),t)),shift),
   inversePoint:p=>add(pivot,rotate(sub(sub(p,pivot),shift),-t))};
 }
 function kneeCoupledPreview(b,pivot,distal,anterior,angle){
  const map=kneeCoupledTransform(b.side,pivot,distal,anterior,angle),target=map.point(b.B.now);
  const baselineChordMm=length(sub(b.B.now,b.A.now)),rotatedChordMm=length(sub(map.rotatePoint(b.B.now),b.A.now)),combinedChordMm=length(sub(target,b.A.now));
  return {id:b.id,side:b.side,angle,reference:map.reference,baselineChordMm,rotatedChordMm,combinedChordMm,deltaMm:combinedChordMm-baselineChordMm,shiftMm:map.shift,previewTargetMm:target,previewOnly:true,fullJointPoseReconstructed:false,boneCollisionChecked:false,clinicalValidated:false};
 }
 // General unsigned proximity to packed anatomical surfaces. The legacy
 // triangle index is used for lookup only; names identify the actual tissue.
 function kneeSurfaceIndex(surfaces,radius=2){
  const triangles=[];
  for(const {id,data} of surfaces){
   if(data.length%18)throw Error('Invalid knee tissue geometry');
   for(let i=0;i<data.length;i+=18)triangles.push({kind:'mixed-region',mesh:id,points:[0,6,12].map(j=>Array.from(data.slice(i+j,i+j+3)))});
  }
  return triangleProximityIndex(triangles,radius);
 }
 function kneeSurfaceProximity(data,index){
  if(data.length!==260*18||!index?.surface)throw Error('Invalid knee proximity audit');
  let near=0,minMm=null;const nearby=new Set();
  for(let i=1;i<11;i++)for(let j=0;j<10;j++){
   const k=(i*10+j)*36,hit=index.nearest(Array.from(data.slice(k,k+3)));
   if(hit){near++;minMm=minMm===null?hit.distanceMm:Math.min(minMm,hit.distanceMm);nearby.add(hit.mesh);}
  }
  return {sampled:100,near,minMm,nearby:[...nearby],radiusMm:index.radius,exactIntersection:false,signed:false};
 }
 function kneeRotationPreview(b,pivot,distal,internalDeg){
  if(!['left','right'].includes(b.side)||![pivot,distal,b.A.now,b.B.now].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!Number.isFinite(internalDeg)||Math.abs(internalDeg)>30)throw Error('Invalid knee rotation preview');
  const axis=sub(distal,pivot);if(length(axis)<1e-8)throw Error('Invalid tibial axis');
  const u=unit(axis),r=sub(b.B.now,pivot),t=internalDeg*Math.PI/180*(b.side==='left'?1:-1);
  const target=add(pivot,add(add(mul(r,Math.cos(t)),mul(cross(u,r),Math.sin(t))),mul(u,dot(u,r)*(1-Math.cos(t)))));
  const baselineChordMm=length(sub(b.B.now,b.A.now)),rotatedChordMm=length(sub(target,b.A.now));
  return {id:b.id,side:b.side,internalDeg,baselineChordMm,rotatedChordMm,deltaMm:rotatedChordMm-baselineChordMm,previewTargetMm:target,axis:u,attachmentDisplacementMm:length(sub(target,b.B.now)),previewOnly:true,clinicalValidated:false};
 }
 // Quantify whether isolated axial rotation can change the observed endpoint trend.
 // This is a sensitivity comparison, not a reconstruction of actual joint kinematics.
 function kneeRotationEvidence(id,referenceMm,scenarios){
  if(!['ACL','PCL','MCL','LCL'].includes(id)||!Number.isFinite(referenceMm)||referenceMm<=0||!Array.isArray(scenarios)||!scenarios.length)throw Error('Invalid rotation evidence');
  const seen=new Set(),results=scenarios.map(r=>{
   if(r.id!==id||!Number.isFinite(r.internalDeg)||seen.has(r.internalDeg)||!Number.isFinite(r.rotatedChordMm)||r.rotatedChordMm<=0)throw Error('Invalid rotation scenario');
   seen.add(r.internalDeg);
   const comparison=kneeEvidenceComparison(id,referenceMm,r.rotatedChordMm);
   return {internalDeg:r.internalDeg,chordMm:r.rotatedChordMm,relativeChange:comparison.relativeChange,observed:comparison.observed,directionMatches:comparison.directionMatches};
  }).sort((a,b)=>a.internalDeg-b.internalDeg);
  const baseline=results.find(r=>r.internalDeg===0);
  if(!baseline)throw Error('Missing zero-rotation control');
  return {id,referenceMm,baseline,results,matchingAngles:results.filter(r=>r.internalDeg!==0&&r.directionMatches).map(r=>r.internalDeg),trendRecovered:!baseline.directionMatches&&results.some(r=>r.internalDeg!==0&&r.directionMatches),maxRotationEffectMm:Math.max(...results.map(r=>Math.abs(r.chordMm-baseline.chordMm))),previewOnly:true,clinicalValidated:false};
 }
 function kneeEvidenceComparison(id,from,to){
  const expected=kneeLengthEvidence.expected[id];
  if(!['ACL','PCL','MCL','LCL'].includes(id)||!Number.isFinite(from)||from<=0||!Number.isFinite(to)||to<=0)throw Error('Invalid knee reference observation');
  const relativeChange=(to-from)/from,observed=Math.abs(relativeChange)<1e-6?'unchanged':relativeChange>0?'lengthen':'shorten';
  return {id,source:kneeLengthEvidence.source,condition:kneeLengthEvidence.condition,measurement:kneeLengthEvidence.measurement,fromDeg:0,toDeg:120,fromMm:from,toMm:to,relativeChange,expected,observed,directionMatches:expected===observed,comparableLoading:false,subBundleMatched:false,slackLengthCalibrated:false,clinicalValidated:false};
 }
 function validateLimit(p){
  if(!p||typeof p.source!=='string'||!p.source.trim()||typeof p.condition!=='string'||!p.condition.trim()||
   !Number.isFinite(p.slackLengthMm)||p.slackLengthMm<=0||
   !Number.isFinite(p.warningStrain)||p.warningStrain<=0||
   !Number.isFinite(p.limitStrain)||p.limitStrain<=p.warningStrain||
   !Number.isFinite(p.toeStrain)||p.toeStrain<=0||p.toeStrain>p.warningStrain)throw Error('Invalid ligament calibration');
  return Object.freeze({slackLengthMm:p.slackLengthMm,warningStrain:p.warningStrain,limitStrain:p.limitStrain,toeStrain:p.toeStrain,source:p.source.trim(),condition:p.condition.trim()});
 }
 // Recover the discrete centerline from the actual packed mesh, including corrected rings.
 function meshPath(b,data,segments=12,sides=10){
  if(!Number.isInteger(segments)||segments<2||!Number.isInteger(sides)||sides<3||data.length!==(segments+1)*sides*36)throw Error('Invalid band geometry');
  const centers=[b.A.now.slice()];
  for(let i=1;i<segments;i++){
   let c=[0,0,0];for(let j=0;j<sides;j++)c=add(c,Array.from(data.slice((i*sides+j)*36,(i*sides+j)*36+3)));
   c=mul(c,1/sides);if(!c.every(Number.isFinite))throw Error('Invalid centerline');centers.push(c);
  }
  centers.push(b.B.now.slice());
  let pathLengthMm=0;for(let i=1;i<centers.length;i++)pathLengthMm+=length(sub(centers[i],centers[i-1]));
  return {centers,pathLengthMm,chordLengthMm:length(sub(b.B.now,b.A.now))};
 }
 // Compare routed and unrouted surfaces in the same pose, then compare these
 // offsets across poses. This separates solver jumps from gross skeletal motion.
 function motionSnapshot(b,baseline,routed,segments=12,sides=10){
  const a=meshPath(b,baseline,segments,sides),c=meshPath(b,routed,segments,sides);
  const surfaceOffsets=[];
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   const k=(i*sides+j)*36;
   surfaceOffsets.push(sub(Array.from(routed.slice(k,k+3)),Array.from(baseline.slice(k,k+3))));
  }
  return {centerOffsets:c.centers.map((p,i)=>sub(p,a.centers[i])),surfaceOffsets,pathLengthMm:c.pathLengthMm,unroutedPathMm:a.pathLengthMm,routeDeltaMm:c.pathLengthMm-a.pathLengthMm,volumeMm3:bandVolume(routed),baselineVolumeMm3:bandVolume(baseline)};
 }
 function motionDelta(previous,current){
  if(previous.centerOffsets.length!==current.centerOffsets.length||previous.surfaceOffsets.length!==current.surfaceOffsets.length)throw Error('Motion geometry mismatch');
  const compare=(a,b)=>{let max=0,sum=0;for(let i=0;i<a.length;i++){const d=length(sub(a[i],b[i]));if(!Number.isFinite(d))throw Error('Invalid motion offset');max=Math.max(max,d);sum+=d*d;}return {maxMm:max,rmsMm:Math.sqrt(sum/Math.max(1,a.length))};};
  const center=compare(previous.centerOffsets,current.centerOffsets),surface=compare(previous.surfaceOffsets,current.surfaceOffsets);
  return {center,surface,pathChangeMm:current.pathLengthMm-previous.pathLengthMm,routeChangeMm:current.routeDeltaMm-previous.routeDeltaMm,volumeChangeMm3:current.volumeMm3-previous.volumeMm3,relativeVolumeChange:previous.volumeMm3>1e-8?(current.volumeMm3-previous.volumeMm3)/previous.volumeMm3:null};
 }
 // Experimental temporal preview. The current safe mesh remains the fallback.
 // Prior offsets are transported relative to the current unrouted surface; the
 // previous world-space mesh itself is never interpolated into the new pose.
 function stabilizeMotion(b,baseline,routed,previous,bonePenalty,{maxVolumeDrift=.01}={}){
  if(typeof bonePenalty!=='function'||!Number.isFinite(maxVolumeDrift)||maxVolumeDrift<0||maxVolumeDrift>.05)throw Error('Invalid motion stabilization');
  const N=12,M=10,s=state(b),current=motionSnapshot(b,baseline,routed);
  const fallback=(status)=>({data:routed,status,beforeStepMm:previous?motionDelta(previous,current).surface.maxMm:0,afterStepMm:previous?motionDelta(previous,current).surface.maxMm:0,clinicalValidated:false});
  if(!previous)return fallback('no-history');
  const before=motionDelta(previous,current).surface.maxMm;
  if(before<1e-8)return fallback('unchanged');
  const rings=Array.from({length:N+1},(_,i)=>Array.from({length:M},(_,j)=>{
   const k=i===N?((i-1)*M+j)*36+12:(i*M+j)*36;
   return Array.from(routed.slice(k,k+6));
  }));
  const points=r=>r.slice(1,N-1).flat().map(p=>p.slice(0,3));
  const contact=points(rings).map(bonePenalty);
  if(contact.some(d=>!Number.isFinite(d)))return fallback('unavailable-fields');
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseQuality=quality(auditTopology(routed)),volume=bandVolume(routed);
  let best=routed,step=before;
  for(const amount of [.25,.5,.75]){
   const candidate=rings.map((ring,i)=>{
    if(i===0||i===N)return ring.map(p=>p.slice());
    let off=mul(sub(previous.centerOffsets[i],current.centerOffsets[i]),amount),d=length(off);
    if(d>1)off=mul(off,1/d);
    return ring.map(p=>[...add(p.slice(0,3),off),...p.slice(3)]);
   });
   if(points(candidate).some((p,i)=>{const d=bonePenalty(p);return !Number.isFinite(d)||d>contact[i]+1e-6;}))continue;
   for(let i=1;i<N;i++)for(let j=0;j<M;j++){
    const p=candidate[i][j],a=sub(candidate[i+1][j].slice(0,3),candidate[i-1][j].slice(0,3)),q=sub(candidate[i][(j+1)%M].slice(0,3),candidate[i][(j+M-1)%M].slice(0,3)),c=cross(a,q);
    if(length(c)>1e-8){const n=unit(c);p.splice(3,3,...(dot(n,p.slice(3))<0?mul(n,-1):n));}
   }
   const packed=packBandRings(candidate,s,N,M);
   if(Math.abs(bandVolume(packed)-volume)>Math.max(1e-8,volume*maxVolumeDrift))continue;
   if(!quality(auditTopology(packed)).every((v,i)=>v<=baseQuality[i]))continue;
   const delta=motionDelta(previous,motionSnapshot(b,baseline,packed)).surface.maxMm;
   if(delta<step-1e-8){best=packed;step=delta;}
  }
  return {data:best,status:best===routed?'no-safe-improvement':'stabilized',beforeStepMm:before,afterStepMm:step,maxExtraShiftMm:1,maxVolumeDrift,clinicalValidated:false};
 }
 function measuredMechanics(b,data,segments=12,sides=10){
  const path=meshPath(b,data,segments,sides),m=bandMechanics(b),reference=curveLength(b.restLength,b.bow,segments);
  const strain=path.pathLengthMm/Math.max(reference,1e-8)-1;
  return {...m,referencePathMm:reference,pathLengthMm:path.pathLengthMm,chordLengthMm:path.chordLengthMm,pathStrain:strain,tensionIndex:tensionLaw(strain),phase:strain<=0?'slack':strain<.06?'toe':'linear',crossSectionScale:Math.max(.65,Math.min(1.3,Math.sqrt(reference/Math.max(path.pathLengthMm,1e-8)))),unroutedPathMm:m.pathLengthMm,routeLengthDeltaMm:path.pathLengthMm-m.pathLengthMm,measuredFromMesh:true,includesCollisionPath:true,clinicalValidated:false};
 }
 function limitState(b,profile=null,measurement=null){
  const m=measurement||bandMechanics(b);
  if(!profile)return {status:'uncalibrated',pathLengthMm:m.pathLengthMm,relativePoseStrain:m.pathStrain,calibratedStrain:null,tensionIndex:null,warningStrain:null,limitStrain:null,clinicalValidated:false};
  const p=validateLimit(profile),strain=m.pathLengthMm/p.slackLengthMm-1;
  return {status:strain>=p.limitStrain?'over-limit':strain>=p.warningStrain?'warning':strain>0?'within-envelope':'slack',pathLengthMm:m.pathLengthMm,relativePoseStrain:m.pathStrain,calibratedStrain:strain,tensionIndex:tensionLaw(strain,p.toeStrain),warningStrain:p.warningStrain,limitStrain:p.limitStrain,source:p.source,condition:p.condition,clinicalValidated:false};
 }
 // Experimental smooth whole-band routing for cruciate ligaments.
 // Candidate centerlines use two sine modes, preserve anchors and are bounded
 // to 12 mm transverse displacement. This is a geometric preview, not anatomy calibration.
 function cruciateRoute(rings,push,s){
  if(typeof push?.penetration!=='function')return null;
  const N=rings.length-1,ref=s.v,w=unit(cross(s.u,ref)),maxShift=12;
  const make=coef=>rings.map((ring,i)=>{
   const t=i/N,first=Math.sin(Math.PI*t),second=Math.sin(2*Math.PI*t);
   let shift=add(mul(ref,coef[0]*first+coef[2]*second),mul(w,coef[1]*first+coef[3]*second));
   if(i===0||i===N)shift=[0,0,0];
   const d=length(shift);if(d>maxShift)shift=mul(shift,maxShift/d);
   return ring.map(p=>[...add(p.slice(0,3),shift),...p.slice(3)]);
  });
  const score=rr=>{let worst=0,sum=0;for(let i=1;i<N;i++)for(const p of rr[i]){
   const d=push.penetration(p.slice(0,3));if(!Number.isFinite(d))return {worst:Infinity,sum:Infinity};worst=Math.max(worst,d);sum+=d*d;
  }return {worst,sum};};
  const better=(a,b)=>a.worst<b.worst-1e-6||(Math.abs(a.worst-b.worst)<=1e-6&&a.sum<b.sum-1e-6);
  let coef=[0,0,0,0],bestRings=make(coef),best=score(bestRings);
  if(best.worst<1e-6)return null;
  const consider=c=>{if(c.some(v=>Math.abs(v)>maxShift))return;const rr=make(c),q=score(rr);if(better(q,best)){coef=c;best=q;bestRings=rr;}};
  for(const d of [4,8,12])for(const x of [-1,0,1])for(const y of [-1,0,1])if(x||y)consider([x*d,y*d,0,0]);
  for(const step of [4,2,1,.5])for(let pass=0;pass<2;pass++){
   const prev=coef;for(let k=0;k<4;k++)for(const sign of [-1,1]){const c=coef.slice();c[k]+=step*sign;consider(c);}
   if(prev===coef||best.worst<1e-6)break;
  }
  // Refit interior normals to the routed surface, keeping end sections intact.
  for(let i=1;i<N;i++)for(let j=0;j<bestRings[i].length;j++){
   const m=bestRings[i].length,p=bestRings[i][j],a=sub(bestRings[i+1][j].slice(0,3),bestRings[i-1][j].slice(0,3)),b=sub(bestRings[i][(j+1)%m].slice(0,3),bestRings[i][(j+m-1)%m].slice(0,3)),c=cross(a,b);
   if(length(c)>1e-8){const n=unit(c);p.splice(3,3,...(dot(n,p.slice(3))<0?mul(n,-1):n));}
  }
  return {rings:bestRings,score:best,scoreRings:score,better};
 }
 function packBandRings(rings,s,segments,sides){
  const out=[];for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const k=(j+1)%sides,A=rings[i][j],B=rings[i+1][j],C=rings[i+1][k],D=rings[i][k];out.push(...A,...D,...B,...D,...C,...B);}
  for(let j=0;j<sides;j++){const k=(j+1)%sides;const pa=rings[0][j].slice(0,3),pd=rings[0][k].slice(0,3),pb=rings[segments][j].slice(0,3),pc=rings[segments][k].slice(0,3),na=unit(cross(sub(pd,s.a),sub(pa,s.a))),nz=unit(cross(sub(pb,s.z),sub(pc,s.z))),a=[...s.a,...na],z=[...s.z,...nz],A=[...pa,...na],D=[...pd,...na],B=[...pb,...nz],C=[...pc,...nz];out.push(...a,...D,...A,...z,...B,...C);}
  // C49: preserve vertex positions and shared seams; repair only shading
  // normals facing behind their actual triangle on strongly twisted sections.
  for(let i=0;i<out.length;i+=18){
   const ax=out[i+6]-out[i],ay=out[i+7]-out[i+1],az=out[i+8]-out[i+2],bx=out[i+12]-out[i],by=out[i+13]-out[i+1],bz=out[i+14]-out[i+2];
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,m=Math.hypot(nx,ny,nz);
   if(m<1e-8||!Number.isFinite(m))continue;
   for(let j=i+3;j<i+18;j+=6)if((out[j]*nx+out[j+1]*ny+out[j+2]*nz)/m< -1e-5){out[j]=nx/m;out[j+1]=ny/m;out[j+2]=nz/m;}
  }
  return out;
 }
 // Select only a correction that preserves baseline topology quality.
 // Evaluate the same interior samples used by the collision audit first.
 // Short axial bands require coherent displacements rather than independent ring steps.
 // Smooth the solved translations, preserving cross-section dimensions and fixed caps.
 function smoothShortRoute(original,local,chord,passes){
  const N=original.length-1,cap=Math.min(6,chord*.35),edge=[0,0,0];
  let offsets=original.map((r,i)=>i===0||i===N?edge:sub(local[i][0].slice(0,3),r[0].slice(0,3)));
  for(let pass=0;pass<passes;pass++){
   offsets=offsets.map((o,i)=>{
    if(i===0||i===N)return edge;
    let v=add(mul(o,.5),mul(add(offsets[i-1],offsets[i+1]),.25));
    const limit=cap*Math.min(1,i/2,(N-i)/2),d=length(v);
    if(d>limit)v=mul(v,limit/d);
    return v;
   });
  }
  // Limit abrupt differences in longitudinal offset; endpoints stay pinned.
  const step=Math.max(.02,chord/N*.75);
  for(let pass=0;pass<2;pass++){
   for(const direction of [1,-1])for(let n=1;n<N;n++){
    const i=direction===1?n:N-n,neighbor=offsets[i-direction],d=sub(offsets[i],neighbor),m=length(d);
    if(m>step)offsets[i]=add(neighbor,mul(d,step/m));
   }
  }
  const rings=original.map((r,i)=>r.map(p=>[...add(p.slice(0,3),offsets[i]),...p.slice(3)]));
  for(let i=1;i<N;i++)for(let j=0;j<rings[i].length;j++){
   const m=rings[i].length,p=rings[i][j],a=sub(rings[i+1][j].slice(0,3),rings[i-1][j].slice(0,3)),b=sub(rings[i][(j+1)%m].slice(0,3),rings[i][(j+m-1)%m].slice(0,3)),c=cross(a,b);
   if(length(c)>1e-8){const normal=unit(c);p.splice(3,3,...(dot(normal,p.slice(3))<0?mul(normal,-1):normal));}
  }
  return rings;
 }
 // Audit the attachment and the first three centerline sections against their owning field.
 // Signed distances are a geometry diagnostic, not validation of anatomical footprints.
 function auditAttachment(b,sample,push=null,mechanics=false){
  if(typeof sample!=='function')throw Error('Missing attachment field sampler');
  const data=mesh(b,12,10,push,mechanics),centers=[];
  for(let i=0;i<12;i++){
   let c=[0,0,0];for(let j=0;j<10;j++){const k=(i*10+j)*36;c=add(c,data.slice(k,k+3));}centers.push(mul(c,.1));
  }
  centers.push(b.B.now.slice());
  const describe=(index,bone,point,seq,soft)=>{
   const get=p=>{const d=sample(bone,p);return Number.isFinite(d)?d:null;};
   const distance=get(point),samples=seq.map(i=>({ringIndex:i,pointMm:centers[i],distanceMm:get(centers[i])}));
   return {endpoint:index,boneId:bone,pointMm:point.slice(),surfaceDistanceMm:soft?null:distance,ownerFieldSampleMm:distance,softTissueEndpoint:soft,exitSamples:samples,unknownSamples:samples.filter(x=>x.distanceMm===null).length,insideSamples:samples.filter(x=>x.distanceMm!==null&&x.distanceMm<-.5).length};
  };
  return {id:b.id,side:b.side,lengthMm:length(sub(b.B.now,b.A.now)),registrationMm:b.registrationMm||null,attachments:[
   describe('A',b.bones[0],b.A.now,[1,2,3],false),
   describe('B',b.bones[1],b.B.now,[11,10,9],!!b.softTissueEndpoint||Number.isFinite(b.cartilageWeight))
  ],clinicalValidated:false};
 }
 // Smooth offset guided by owner-surface gradients at the two attachments.
 // The gradient can be unavailable; in that case do not fabricate a direction.
 function attachmentGuidedRoute(original,push,s,b,scale){
  if(typeof push.attachmentNormal!=='function')return null;
  const nA=push.attachmentNormal(b.bones[0],b.A.now),nB=push.attachmentNormal(b.bones[1],b.B.now);
  if(!nA&&!nB)return null;
  const N=original.length-1,cap=Math.min(6,s.L*.35),aa=nA||[0,0,0],bb=nB||[0,0,0];
  const rings=original.map((ring,i)=>{
   const t=i/N,shape=Math.sin(Math.PI*t),off=i===0||i===N?[0,0,0]:mul(add(mul(aa,1-t),mul(bb,t)),cap*scale*shape);
   return ring.map(p=>[...add(p.slice(0,3),off),...p.slice(3)]);
  });
  for(let i=1;i<N;i++)for(let j=0;j<rings[i].length;j++){
   const m=rings[i].length,p=rings[i][j],a=sub(rings[i+1][j].slice(0,3),rings[i-1][j].slice(0,3)),q=sub(rings[i][(j+1)%m].slice(0,3),rings[i][(j+m-1)%m].slice(0,3)),c=cross(a,q);
   if(length(c)>1e-8){const normal=unit(c);p.splice(3,3,...(dot(normal,p.slice(3))<0?mul(normal,-1):normal));}
  }
  return rings;
 }
 // Bounded per-model refinement. Localized translations taper to the fixed endpoints.
 function residualRoute(original,current,push,s,b,ringIndex,direction,amount,spread){
  const N=original.length-1,cap=['ACL','PCL'].includes(b.id)?12:6;
  const dir=unit(direction),out=original.map((r,i)=>{
   if(i===0||i===N)return r.map(p=>p.slice());
   const old=sub(current[i][0].slice(0,3),r[0].slice(0,3));
   const taper=Math.sin(Math.PI*i/N),peak=Math.max(.1,Math.sin(Math.PI*ringIndex/N));
   const envelope=Math.exp(-Math.pow((i-ringIndex)/spread,2))*Math.min(1,taper/peak);
   let offset=add(old,mul(dir,amount*envelope)),d=length(offset);
   const limit=cap*Math.min(1,i/2,(N-i)/2);
   if(d>limit)offset=mul(offset,limit/d);
   return r.map(p=>[...add(p.slice(0,3),offset),...p.slice(3)]);
  });
  for(let i=1;i<N;i++)for(let j=0;j<out[i].length;j++){
   const m=out[i].length,p=out[i][j],a=sub(out[i+1][j].slice(0,3),out[i-1][j].slice(0,3)),q=sub(out[i][(j+1)%m].slice(0,3),out[i][(j+m-1)%m].slice(0,3)),c=cross(a,q);
   if(length(c)>1e-8){const n=unit(c);p.splice(3,3,...(dot(n,p.slice(3))<0?mul(n,-1):n));}
  }
  return out;
 }
 function chooseSafeCorrection(original,local,routed,push,s,segments,sides,shortAxial=false,b=null){
  const pack=r=>packBandRings(r,s,segments,sides);
  const base=pack(original),baseAudit=auditTopology(base);
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseQuality=quality(baseAudit);
  const acceptable=q=>quality(q).every((v,i)=>v<=baseQuality[i]);
  const score=r=>{
   let worst=0,count=0,sum=0;
   for(let i=1;i<segments;i++)for(const p of r[i]){
    const d=push.penetration(p.slice(0,3));
    if(!Number.isFinite(d))return [Infinity,Infinity,Infinity];
    const v=Math.max(0,d);if(v>1e-8)count++;worst=Math.max(worst,v);sum+=v*v;
   }
   return [worst,count,sum];
  };
  const better=(a,b)=>a[0]<b[0]-1e-6||(Math.abs(a[0]-b[0])<=1e-6&&(a[1]<b[1]||(a[1]===b[1]&&a[2]<b[2]-1e-6)));
  let best=base,bestScore=score(original),bestRings=original;
  if(bestScore[0]<=1e-8)return base;
  const consider=r=>{const v=score(r);if(!better(v,bestScore))return;const data=pack(r);if(acceptable(auditTopology(data))){best=data;bestScore=v;bestRings=r;}};
  const blend=(target,t)=>original.map((ring,i)=>ring.map((p,j)=>{
   const q=target[i][j],pos=p.slice(0,3).map((v,k)=>v+(q[k]-v)*t);
   const n=unit(p.slice(3).map((v,k)=>v+(q[k+3]-v)*t));
   return [...pos,...n];
  }));
  consider(local);
  if(shortAxial&&bestScore[0]>1e-8){
   for(const passes of [2,5])consider(smoothShortRoute(original,local,s.L,passes));
   if(b&&!Number.isFinite(b.cartilageWeight))for(const scale of [.5,1]){const guided=attachmentGuidedRoute(original,push,s,b,scale);if(guided)consider(guided);}
  }
  if(routed)consider(routed.rings);
  if(bestScore[0]>1e-8)for(const t of [.75,.5,.25]){consider(blend(local,t));if(routed)consider(blend(routed.rings,t));}
  if(push.individual===true&&b){
   for(let pass=0;pass<2&&bestScore[0]>1e-8;pass++){
    let deepest=null,depth=0;
    for(let i=1;i<segments;i++)for(const p of bestRings[i]){
     const d=push.penetration(p.slice(0,3));if(Number.isFinite(d)&&d>depth){depth=d;deepest={i,p:p.slice(0,3)};}
    }
    if(!deepest)break;
    const start=bestRings,dirs=[];
    const force=push(deepest.p);if(Array.isArray(force)&&force.length===3&&force.every(Number.isFinite)&&length(force)>1e-8)dirs.push(unit(force));
    const gradient=[0,1,2].map(k=>{const a=deepest.p.slice(),z=deepest.p.slice();a[k]+=.25;z[k]-=.25;return push.penetration(z)-push.penetration(a);});
    if(gradient.every(Number.isFinite)&&length(gradient)>1e-8)dirs.push(unit(gradient));
    dirs.push(s.v,mul(s.v,-1),unit(cross(s.u,s.v)),mul(unit(cross(s.u,s.v)),-1));
    for(const dir of dirs)for(const amount of [Math.min(3,Math.max(.5,depth)),.5])consider(residualRoute(original,start,push,s,b,deepest.i,dir,amount,2.2));
    if(bestRings===start)break;
   }
  }
  return best;
 }
 // Geometric volume of a closed triangle mesh, relative to a nearby origin.
 // This is a signed-volume proxy; self-intersections are not excluded by topology alone.
 function bandVolume(data){
  if(!data||data.length%18||data.length===0)throw Error('Invalid volume geometry');
  const origin=Array.from(data.slice(0,3));let volume=0;
  for(let i=0;i<data.length;i+=18){
   const a=sub(Array.from(data.slice(i,i+3)),origin),b=sub(Array.from(data.slice(i+6,i+9)),origin),c=sub(Array.from(data.slice(i+12,i+15)),origin);
   volume+=dot(a,cross(b,c))/6;
  }
  return Math.abs(volume);
 }
 function referenceVolume(b,segments=12,sides=10){
  const rest={...b,attachmentFrames:null,A:{now:[0,0,0]},B:{now:[0,0,b.restLength]},axis:{now:[1,0,0]}};
  return bandVolume(mesh(rest,segments,sides,null,false));
 }
 function volumeMechanics(b,data,segments=12,sides=10){
  const referenceVolumeMm3=referenceVolume(b,segments,sides),volumeMm3=bandVolume(data);
  return {referenceVolumeMm3,volumeMm3,volumeRatio:referenceVolumeMm3>1e-8?volumeMm3/referenceVolumeMm3:null,volumeProxy:true,clinicalValidated:false};
 }
 // Adjust only the already-routed surface, with a smooth taper to unchanged attachment caps.
 // Keep the candidate only if its volume is closer to reference without worsening topology
 // or any audited interior contact sample (same 0.5 mm tolerance as the routing solver).
 function preserveRoutedVolume(b,data,push,s,segments,sides){
  const ref=referenceVolume(b,segments,sides),current=bandVolume(data);
  if(!Number.isFinite(ref)||!Number.isFinite(current)||ref<1e-8||current<1e-8)return data;
  const target=Math.max(.65,Math.min(1.3,Math.sqrt(ref/current)));
  if(Math.abs(target-1)<.005)return data;
  const rings=Array.from({length:segments+1},(_,i)=>Array.from({length:sides},(_,j)=>{
   const k=i===segments?((i-1)*sides+j)*36+12:(i*sides+j)*36;
   return Array.from(data.slice(k,k+6));
  }));
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseQuality=quality(auditTopology(data)),contacts=[];
  for(let i=1;i<segments;i++)for(const p of rings[i])contacts.push(push.penetration(p.slice(0,3)));
  if(contacts.some(d=>!Number.isFinite(d)))return data;
  let best=data,error=Math.abs(current-ref);
  // C34: include extra compensation for the fixed attachment sections.
  for(const amount of [1,1.25,1.5,2,.75,.5,.25]){
   const candidate=rings.map((ring,i)=>{
    if(i===0||i===segments)return ring.map(p=>p.slice());
    const center=mul(ring.reduce((a,p)=>add(a,p.slice(0,3)),[0,0,0]),1/sides);
    const h=Math.min(1,i/2,(segments-i)/2),taper=h*h*(3-2*h),factor=1+(Math.max(.65,Math.min(1.3,1+(target-1)*amount))-1)*taper;
    return ring.map(p=>[...add(center,mul(sub(p.slice(0,3),center),factor)),...p.slice(3)]);
   });
   let k=0,ok=true;
   for(let i=1;i<segments;i++)for(const p of candidate[i]){
    const d=push.penetration(p.slice(0,3));if(!Number.isFinite(d)||Math.max(0,d)>Math.max(0,contacts[k])+1e-6)ok=false;k++;
   }
   if(!ok)continue;
   for(let i=1;i<segments;i++)for(let j=0;j<sides;j++){
    const p=candidate[i][j],a=sub(candidate[i+1][j].slice(0,3),candidate[i-1][j].slice(0,3)),q=sub(candidate[i][(j+1)%sides].slice(0,3),candidate[i][(j+sides-1)%sides].slice(0,3)),c=cross(a,q);
    if(length(c)>1e-8){const n=unit(c);p.splice(3,3,...(dot(n,p.slice(3))<0?mul(n,-1):n));}
   }
   const packed=packBandRings(candidate,s,segments,sides),v=bandVolume(packed),e=Math.abs(v-ref);
   if(Number.isFinite(v)&&e<error-1e-8&&quality(auditTopology(packed)).every((x,i)=>x<=baseQuality[i])){best=packed;error=e;}
  }
  return best;
 }
 // Bone-owned attachment orientation. The existing anatomical seeds remain
 // unchanged; a nearby surface normal guides the rest footprint only when
 // compatible with the original band direction. Soft endpoints are excluded.
 function registerAttachments(groups,bones,vertices,anchor,indices=null){
  const frames=new Map();
  function frame(id){if(!frames.has(id))frames.set(id,[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p)));return frames.get(id);}
  function surface(id,p){let best=Infinity,n=null;for(let i=bones[id][6]*6;i<(bones[id+1]?.[6]??vertices.length/6)*6;i+=6){const dx=vertices[i]-p[0],dy=vertices[i+1]-p[1],dz=vertices[i+2]-p[2],d=dx*dx+dy*dy+dz*dz;if(d<best){best=d;n=[vertices[i+3],vertices[i+4],vertices[i+5]];}}return {distance:Math.sqrt(best),normal:n&&length(n)>.5?unit(n):null};}
  for(const [, ,g] of groups)for(const b of [...g.bands,...(g.rings||[])]){
   const ends=b.path?[b.path[0],b.path[b.path.length-1]]:[b.A,b.B];
   if(!ends[0]?.rest||!ends[1]?.rest||!b.axis?.rest)continue;
   b.attachmentFrames=ends.map((a,i)=>{
    if(i===1&&(b.softTissueEndpoint||Number.isFinite(b.cartilageWeight)))return null;
    const id=b.bones[i];if(!bones[id])return null;const q=surface(id,a.rest);if(q.distance>.5)return null;
    const result={frame:frame(id),normal:q.normal,distanceMm:q.distance};
    // C23: all registered bone endpoints; shared continuous spinal seams retain their original section.
    if(indices&&q.normal&&!b.surfaceProfile?.continuous){
     const triangles=[],bone=bones[id],origin=a.rest;
     const radius=['ACL','PCL','MCL','LCL'].includes(b.id)?24:Math.max(6,Math.min(24,Math.max(b.width,b.depth,b.surfaceProfile?.widthA||0,b.surfaceProfile?.widthB||0)*2+5));
     for(let k=bone[4];k<bone[4]+bone[5];k+=3){
      const tri=[0,1,2].map(j=>Array.from(vertices.slice((bone[6]+indices[k+j])*6,(bone[6]+indices[k+j])*6+3)));
      if(tri.every(p=>p.every(Number.isFinite))&&[0,1,2].every(j=>Math.min(...tri.map(p=>p[j]))<=origin[j]+radius&&Math.max(...tri.map(p=>p[j]))>=origin[j]-radius))triangles.push(tri);
     }
     result.surfaceTriangles=triangles;result.footprintCache=new Map();result.footprintStats={hits:0,misses:0,evictions:0};
    }
    return result;
   });
  }
 }
 // Bone-conforming enthesis: project the full rim onto the original indexed
 // bone surface, cache in rest coordinates and feather the elastic transition.
 // Shape is a procedural approximation, not a measured anatomical footprint.
 // C31: small bounded LRU; retain useful positive and negative projections.
 function cachedFootprint(frame,key,build){
  const cache=frame.footprintCache||(frame.footprintCache=new Map()),stats=frame.footprintStats||(frame.footprintStats={hits:0,misses:0,evictions:0});
  if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);stats.hits++;return value;}
  stats.misses++;const value=build();
  if(cache.size>=8){cache.delete(cache.keys().next().value);stats.evictions++;}
  cache.set(key,value);return value;
 }
 function footprintPerformance(groups){
  const totals={frames:0,entries:0,hits:0,misses:0,evictions:0,triangleCandidates:0,triangleEvaluations:0,spatialQueries:0,spatialNodes:0,spatialBaseline:0,spatialCandidates:0};
  for(const [, ,g] of groups)for(const b of [...g.bands,...(g.rings||[])])for(const f of b.attachmentFrames||[]){
   if(!f?.footprintCache)continue;totals.frames++;totals.entries+=f.footprintCache.size;
   for(const k of ['hits','misses','evictions','triangleCandidates','triangleEvaluations','spatialQueries','spatialNodes','spatialBaseline','spatialCandidates'])totals[k]+=f.footprintStats?.[k]||0;
  }
  return {...totals,spatialRejectionRate:totals.spatialBaseline?1-totals.spatialCandidates/totals.spatialBaseline:null,triangleRejectionRate:totals.triangleCandidates?1-totals.triangleEvaluations/totals.triangleCandidates:null,hitRate:totals.hits+totals.misses?totals.hits/(totals.hits+totals.misses):null};
 }
 // C32: prepare triangle bounds and invariant edges once per attachment.
 function footprintTriangleData(f){
  if(f.triangleData)return f.triangleData;
  return f.triangleData=f.surfaceTriangles.map(tri=>{
   const [a,d,c]=tri,ab=sub(d,a),ac=sub(c,a),aa=dot(ab,ab),bb=dot(ab,ac),cc=dot(ac,ac);
   const min=[0,1,2].map(k=>Math.min(a[k],d[k],c[k])),max=[0,1,2].map(k=>Math.max(a[k],d[k],c[k]));
   return {tri,a,d,c,ab,ac,aa,bb,cc,det:aa*cc-bb*bb,min,max,pad:max.map((x,k)=>1e-6*(Math.abs(ab[k])+Math.abs(ac[k]))+1e-8)};
  });
 }
 // C33: bounded BVH of local triangle boxes. Preserve original triangle
 // ordering for deterministic nearest-hit tie breaking.
 function footprintSpatialIndex(f){
  if(f.spatialIndex)return f.spatialIndex;
  const triangles=footprintTriangleData(f);
  function node(ids){
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(const id of ids){const q=triangles[id];for(let k=0;k<3;k++){min[k]=Math.min(min[k],q.min[k]-q.pad[k]);max[k]=Math.max(max[k],q.max[k]+q.pad[k]);}}
   if(ids.length<=8)return {min,max,ids};
   const ext=max.map((x,k)=>x-min[k]),axis=ext.indexOf(Math.max(...ext));
   ids.sort((a,b)=>triangles[a].min[axis]+triangles[a].max[axis]-triangles[b].min[axis]-triangles[b].max[axis]||a-b);
   const mid=ids.length>>1;return {min,max,left:node(ids.slice(0,mid)),right:node(ids.slice(mid))};
  }
  return f.spatialIndex=triangles.length?node(triangles.map((_,i)=>i)):{min:[0,0,0],max:[0,0,0],ids:[]};
 }
 function footprintSpatialQuery(f,p,reach){
  const tree=footprintSpatialIndex(f),stats=f.footprintStats||(f.footprintStats={}),ids=[];
  const lo=p.map((x,k)=>x-reach[k]),hi=p.map((x,k)=>x+reach[k]);
  stats.spatialQueries=(stats.spatialQueries||0)+1;
  stats.spatialBaseline=(stats.spatialBaseline||0)+f.surfaceTriangles.length;
  function visit(q){
   stats.spatialNodes=(stats.spatialNodes||0)+1;
   if([0,1,2].some(k=>hi[k]<q.min[k]||lo[k]>q.max[k]))return;
   if(q.ids){for(const id of q.ids)ids.push(id);return;}visit(q.left);visit(q.right);
  }
  visit(tree);ids.sort((a,b)=>a-b);
  stats.spatialCandidates=(stats.spatialCandidates||0)+ids.length;
  return ids;
 }
 function conformStudyFootprints(b,points,N,S){
  const smooth=x=>x*x*(3-2*x);
  for(const end of [0,1]){
   const f=b.attachmentFrames?.[end],anchor=end?b.B:b.A;
   if(!anchor?.rest)continue;
   if(!f?.surfaceTriangles?.length)continue;
   const F=f.frame.map(a=>a.now),axes=F.slice(1).map(p=>sub(p,F[0]));
   const toRest=p=>axes.map(x=>dot(sub(p,F[0]),x));
   const toNow=p=>add(F[0],axes.reduce((a,x,i)=>add(a,mul(x,p[i])),[0,0,0]));
   const cap=Array.from({length:S},(_,j)=>toRest(points[(end?N:0)*S+j]));
   const key=cap.map(p=>p.map(x=>Math.round(x*1000)).join(',')).join(';');
   const fitted=cachedFootprint(f,key,()=>{
    const o=anchor.rest,normal=unit(f.normal),rimNormal=cap.reduce((sum,p,j)=>add(sum,cross(sub(p,o),sub(cap[(j+1)%S],o))),[0,0,0]),capNormal=length(rimNormal)>1e-8?unit(rimNormal):unit(cross(sub(cap[0],o),sub(cap[Math.floor(S/4)],o)));
    const n=dot(capNormal,normal)<0?mul(normal,-1):normal,axis=cross(capNormal,n),sin=length(axis),cos=dot(capNormal,n);
    const rotate=p=>sin<1e-8?p:add(add(mul(p,cos),mul(cross(mul(axis,1/sin),p),sin)),mul(axis,dot(axis,p)*(1-cos)/(sin*sin)));
    const stats=f.footprintStats,triangles=footprintTriangleData(f),reachRay=Math.min(5,Math.max(.45,Math.min(b.restLength*.24,Math.max(b.width,b.depth)*.8)));
    // Precompute the ray-dependent terms once per rim, not once per sample.
    const rayTriangles=triangles.map(q=>{const h=cross(n,q.ac);return {...q,h,rayDet:dot(q.ab,h)};});
    function project(p){
     let best=Infinity,hit=null;
     const reach=n.map(x=>Math.abs(x)*reachRay);
     for(const id of footprintSpatialQuery(f,p,reach)){const q0=rayTriangles[id];
      stats.triangleCandidates=(stats.triangleCandidates||0)+1;
      if([0,1,2].some(k=>p[k]+reach[k]<q0.min[k]-q0.pad[k]||p[k]-reach[k]>q0.max[k]+q0.pad[k]))continue;
      stats.triangleEvaluations=(stats.triangleEvaluations||0)+1;
      const {a,ab,ac,h,rayDet:det}=q0;
      if(Math.abs(det)<1e-8)continue;
      const v=sub(p,a),u=dot(v,h)/det;if(u< -1e-6||u>1+1e-6)continue;
      const q=cross(v,ab),w=dot(n,q)/det;if(w< -1e-6||u+w>1+1e-6)continue;
      const t=dot(ac,q)/det;
      if(Math.abs(t)<best&&Math.abs(t)<=reachRay){best=Math.abs(t);hit=add(p,mul(n,t));}
     }
     return hit;
    }
    // Secondary local surface fit for oblique/curved insertions. Bound the displacement
    // and retain the same winding and independent endpoint geometry guards.
    function nearestSurface(p){
     const reach=Math.min(4,Math.max(.7,Math.max(b.width,b.depth)*.8));
     let best=reach*reach,hit=null;
     const consider=q=>{const d=sub(q,p),d2=dot(d,d);if(d2<best){best=d2;hit=q;}};
     for(const id of footprintSpatialQuery(f,p,[reach,reach,reach])){const q0=triangles[id];
      stats.triangleCandidates=(stats.triangleCandidates||0)+1;
      if([0,1,2].some(k=>p[k]<q0.min[k]-reach||p[k]>q0.max[k]+reach))continue;
      stats.triangleEvaluations=(stats.triangleEvaluations||0)+1;
      const {a,d,c,ab,ac,aa,bb,cc,det}=q0,ap=sub(p,a);
      if(det>1e-12){const u=(cc*dot(ap,ab)-bb*dot(ap,ac))/det,w=(aa*dot(ap,ac)-bb*dot(ap,ab))/det;if(u>=0&&w>=0&&u+w<=1)consider(add(a,add(mul(ab,u),mul(ac,w))));}
      for(const [x,y] of [[a,d],[d,c],[c,a]]){const e=sub(y,x),l=dot(e,e);if(l>1e-12)consider(add(x,mul(e,Math.max(0,Math.min(1,dot(sub(p,x),e)/l)))));}
     }
     return hit;
    }
    let fitted=null;
    const knee=['ACL','PCL','MCL','LCL'].includes(b.id),ratio=b.width/Math.max(.001,b.depth),target=b.id==='MCL'?1.32:b.id==='ACL'||b.id==='PCL'?1.25:knee?1.16:Math.min(1.22,1.05+.035*ratio);
    const short=b.restLength<12,fanTarget=short||b.path||b.nuchalNodes?Math.min(target,1.04):target;
    // The local cap basis is constant across all candidate fans.
    const offsets=cap.map(p=>sub(p,o)),radii=offsets.map(length),major=Math.max(...radii),minor=Math.min(...radii);
    const anisotropic=!knee&&major>minor*1.6&&!b.path&&!b.nuchalNodes,rotated=offsets.map(rotate),weights=radii.map(r=>anisotropic?Math.min(1,r/Math.max(major,1e-8))**2:1);
    for(const mapper of knee?[project]:[project,nearestSurface]){
    for(const fan of [...new Set([fanTarget,Math.min(fanTarget,1.12),1,.85,.7,...(knee?[]:[.6])])]){
     const candidate=rotated.map((d,j)=>mapper(add(o,mul(d,1+(fan-1)*weights[j]))));
     if(candidate.some(p=>!p))continue;
     if(candidate.some((p,j)=>length(sub(p,candidate[(j+1)%S]))<.025))continue;
     // Reject distant islands of the mesh even when a projection hits them.
     const travelLimit=Math.max(.8,Math.min(8,b.restLength*.35,Math.max(b.width,b.depth,major)*1.6));
     if(candidate.some((p,j)=>length(sub(p,cap[j]))>travelLimit))continue;
     if(candidate.some((p,j)=>dot(cross(sub(p,o),sub(candidate[(j+1)%S],o)),n)<1e-7))continue;
     fitted=candidate;break;
    }
    if(fitted)break;
    }
    return fitted;
   });
   f.lastFootprint=fitted?'fitted':'fallback';
   f.lastFootprintVertices=fitted?fitted.length:0;
   if(!fitted)continue;
   const delta=fitted.map((p,j)=>sub(toNow(p),points[(end?N:0)*S+j]));
   const maxSpan=Math.max(1,Math.floor(N/2)),preferred=Math.min(maxSpan,Math.max(2,Math.round(N*(b.id==='MCL'?.36:b.id==='LCL'?.24:b.restLength<12?.20:.30))));
   // C27: retry the exact same bone-owned rim with different transition lengths.
   // A longer feather distributes high rotations; a shorter one preserves clearance.
   f.lastTransitionRings=0;f.lastDisplacementMm=Math.max(...delta.map(length));
   const face=(a,d,c)=>cross(sub(d,a),sub(c,a));
   // C50: exhaust the remaining bounded spans only after the original candidates fail.
   // Keep the original order and all face validity / rollback guards.
   for(const span of [...new Set([preferred,Math.min(maxSpan,preferred+2),Math.min(maxSpan,preferred+1),Math.max(1,preferred-1),1,...Array.from({length:maxSpan},(_,i)=>i+1)])]){
    const before=new Map();
    for(let i=0;i<span;i++){const k=1-smooth(i/span),row=end?N-i:i;
     for(let j=0;j<S;j++){const h=row*S+j;before.set(h,points[h]);points[h]=add(points[h],mul(delta[j],k));}
    }
    const old=h=>before.get(h)||points[h],valid=ids=>{const base=face(...ids.map(old)),next=face(...ids.map(h=>points[h]));
     return next.every(Number.isFinite)&&length(next)>1e-7&&(length(base)<=1e-7||dot(unit(base),unit(next))>=-.15);};
    let ok=true;for(let i=0;i<span&&ok;i++){const row=end?N-1-i:i;for(let j=0;j<S&&ok;j++){const k=(j+1)%S,a=row*S+j,d=row*S+k,c=(row+1)*S+j,e=(row+1)*S+k;ok=valid([a,d,c])&&valid([d,e,c]);}}
    if(ok){f.lastTransitionRings=span;break;}
    for(const [h,p] of before)points[h]=p;
   }
   if(!f.lastTransitionRings)f.lastFootprint='geometry-fallback';
  }
  return points;
 }
 // Fit existing ring geometry without changing triangle count or mechanical seed positions.
 // Reject collapsed or severely inverted side triangles; recalculate smooth normals.
 function conformPackedRings(b,rings){
  if(!b.attachmentFrames?.some(f=>f?.surfaceTriangles?.length)||!b.A?.rest||!b.B?.rest)return rings;
  const N=rings.length-1,S=rings[0].length,original=rings.flat().map(p=>p.slice(0,3)),points=original.map(p=>p.slice());
  conformStudyFootprints(b,points,N,S);
  if(!points.some((p,i)=>length(sub(p,original[i]))>1e-7))return rings;
  const face=(a,d,c)=>cross(sub(d,a),sub(c,a));
  for(let i=0;i<N;i++)for(let j=0;j<S;j++){
   const k=(j+1)%S,a=i*S+j,d=i*S+k,c=(i+1)*S+j,e=(i+1)*S+k;
   for(const ids of [[a,d,c],[d,e,c]]){
    const base=face(...ids.map(h=>original[h])),next=face(...ids.map(h=>points[h]));
    if(!next.every(Number.isFinite)||length(next)<1e-7||(length(base)>1e-7&&dot(unit(base),unit(next))<-.35)){
     for(const f of b.attachmentFrames)if(f?.lastFootprint==='fitted')f.lastFootprint='geometry-fallback';
     return rings;
    }
   }
  }
  return rings.map((row,i)=>row.map((p,j)=>{
   const a=points[Math.min(N,i+1)*S+j],d=points[Math.max(0,i-1)*S+j],v=points[i*S+(j+1)%S],w=points[i*S+(j+S-1)%S],n=cross(sub(a,d),sub(v,w)),ref=p.slice(3);
   const normal=length(n)>1e-8?unit(n):ref;
   return [...points[i*S+j],...(dot(normal,ref)<0?mul(normal,-1):normal)];
  }));
 }
 // Diagnostics distinguish attempted surface fits from unregistered or soft endpoints.
 function enthesisCoverage(groups){
  return groups.map(([group,,g])=>{const counts={bands:0,ends:0,fitted:0,fallback:0,notRendered:0,continuous:0,soft:0,unregistered:0,noSurface:0};
   for(const b of [...g.bands,...(g.rings||[])]){counts.bands++;
    for(let i=0;i<2;i++){counts.ends++;const f=b.attachmentFrames?.[i];
     if(i===1&&(b.softTissueEndpoint||Number.isFinite(b.cartilageWeight)))counts.soft++;
     else if(b.surfaceProfile?.continuous)counts.continuous++;
     else if(!f)counts.unregistered++;
     else if(!f.surfaceTriangles?.length)counts.noSurface++;
     else if(f.lastFootprint==='fitted')counts.fitted++;
     else if(f.lastFootprint)counts.fallback++;
     else counts.notRendered++;
    }
   }return {group,...counts};
  });
 }
 // Current attachment status by structure, not only aggregated group counts.
 // Audit actual packed perimeter positions, independently of cap centers.
 function spinalSeamAudit(group,segments=12,sides=10){
  const bySeam=new Map(),reports=[];
  for(const b of group.bands){if(!b.sharedSeams)continue;const data=mesh(b,segments,sides);
   for(let end=0;end<2;end++){const seam=b.sharedSeams[end],ring=Array.from({length:sides},(_,j)=>{const k=end?((segments-1)*sides+j)*36+12:j*36;return Array.from(data.slice(k,k+3));});
    if(!bySeam.has(seam)){bySeam.set(seam,{b,ring,end});continue;}
    const other=bySeam.get(seam),gaps=ring.map((p,j)=>length(sub(p,other.ring[j])));
    reports.push({kind:b.surfaceProfile.kind,bone:b.bones[end],bands:[other.b.id,b.id],maxGapMm:Math.max(...gaps),meanGapMm:gaps.reduce((a,x)=>a+x,0)/sides});
   }
  }return {seams:reports.length,maxGapMm:reports.reduce((a,q)=>Math.max(a,q.maxGapMm),0),reports,clinicalValidated:false};
 }
 // C26: display-only legacy shoulder migration; mechanical anchors stay intact.
 function createLegacyVisualBands(legacy,bones,vertices,anchor,indices){
  const bands=[];
  for(const src of legacy){
   const originals=[src.A,src.B],registration=originals.map((a,i)=>{
    try{const q=nearest(bones,vertices,src.bones[i],a.rest);return q.distance<=8?{...q,accepted:true}:{point:a.rest.slice(),distance:q.distance,accepted:false};}
    catch{return {point:a.rest.slice(),distance:null,accepted:false};}
   });
   const originalLength=length(sub(src.B.rest,src.A.rest));
   let L=length(sub(registration[1].point,registration[0].point));
   if(L<2||Math.abs(L-originalLength)>Math.max(3,originalLength*.25)){
    for(let i=0;i<2;i++){registration[i].point=originals[i].rest.slice();registration[i].accepted=false;}
    L=originalLength;
   }
   const A=anchor(src.bones[0],registration[0].point),B=anchor(src.bones[1],registration[1].point);
   const T=unit(sub(B.rest,A.rest)),ref=Math.abs(T[2])<.9?[0,0,1]:[0,1,0],V=unit(cross(T,ref)),axis=anchor(src.bones[0],add(A.rest,mul(V,10)));
   const target=Math.max(L,src.slack*1000),bow=Math.min(L*.3,Math.sqrt(Math.max(0,target*target-L*L))/Math.PI);
   bands.push({id:src.name,name:src.name,side:src.k===0?'left':'right',A,B,axis,bones:src.bones.slice(),width:1.6,depth:1.6,bow,restLength:Math.max(2,L),registrationMm:registration.map(q=>q.distance),visualRegistration:registration.map(q=>q.accepted)});
  }
  registerAttachments([['legacy-shoulder','Legacy shoulder',{bands}]],bones,vertices,anchor,indices);
  return bands;
 }
 // At extreme twist, keep smooth normals when they agree with the actual
 // face, otherwise use the face normal. Geometry and winding are unchanged.
 function legacyVisualMesh(b){
  const data=mesh(b,12,8);
  for(let i=0;i<data.length;i+=18){const a=data.slice(i,i+3),d=data.slice(i+6,i+9),c=data.slice(i+12,i+15),face=cross(sub(d,a),sub(c,a));if(length(face)<1e-8)continue;const n=unit(face);
   for(const k of [3,9,15])if(dot(n,data.slice(i+k,i+k+3))<0)for(let j=0;j<3;j++)data[i+k+j]=n[j];
  }return data;
 }
 function enthesisDetails(groups){
  return groups.flatMap(([group,,g])=>[...g.bands,...(g.rings||[])].map(b=>({group,id:b.id,side:b.side,bones:b.bones.slice(),ends:[0,1].map(i=>{
   const f=b.attachmentFrames?.[i];
   const status=i===1&&(b.softTissueEndpoint||Number.isFinite(b.cartilageWeight))?'soft':b.surfaceProfile?.continuous?'continuous':!f?'unregistered':!f.surfaceTriangles?.length?'no-surface':f.lastFootprint||'not-rendered';
   return {status,registrationMm:f?.distanceMm??null,rimVertices:status==='fitted'?f.lastFootprintVertices||0:0,transitionRings:status==='fitted'?f.lastTransitionRings||0:0,maxDisplacementMm:status==='fitted'?f.lastDisplacementMm??null:null};
  })})));
 }
 function attachmentBasis(b,end,twist=0){
  const seam=b.sharedSeams?.[end];
  if(seam){const X=unit(sub(seam.x.now,seam.center.now)),Y=unit(sub(seam.y.now,seam.center.now));if(length(X)>.5&&length(Y)>.5)return [X,Y];}
  const f=b.attachmentFrames?.[end];if(!f||!b.A.rest||!b.B.rest||!b.axis.rest)return null;
  const r=state({...b,A:{now:b.A.rest},B:{now:b.B.rest},axis:{now:b.axis.rest}}),t=unit(add(r.d,mul(r.v,b.bow*Math.PI*Math.cos(Math.PI*end))));
  let n=f.normal;if(n&&dot(n,t)<0)n=mul(n,-1);
  const T=n&&dot(n,t)>.75?unit(add(mul(t,.55),mul(n,.45))):t;
  const V=unit(sub(r.v,mul(T,dot(r.v,T)))),W=unit(cross(T,V));
  const X=add(mul(V,Math.cos(twist)),mul(W,Math.sin(twist))),Y=add(mul(W,Math.cos(twist)),mul(V,-Math.sin(twist)));
  const F=f.frame.map(a=>a.now),rotate=p=>[0,1,2].map(k=>p[0]*(F[1][k]-F[0][k])+p[1]*(F[2][k]-F[0][k])+p[2]*(F[3][k]-F[0][k]));
  return [unit(rotate(X)),unit(rotate(Y))];
 }
 // Interpolate complete orthonormal frames, not individual axes. The cap
 // always follows its owning bone; the adjacent fibres rotate elastically.
 function frameRotation(X,Y,V,W,k){
  if(k<=0)return [V,W];if(k>=1)return [X,Y];
  const Z=unit(cross(X,Y)),U=unit(cross(V,W));
  const R=[0,1,2].map(i=>[0,1,2].map(j=>X[i]*V[j]+Y[i]*W[j]+Z[i]*U[j]));
  const tr=R[0][0]+R[1][1]+R[2][2];let q;
  if(tr>0){const s=2*Math.sqrt(1+tr);q=[(R[2][1]-R[1][2])/s,(R[0][2]-R[2][0])/s,(R[1][0]-R[0][1])/s,s/4];}
  else {let i=0;if(R[1][1]>R[i][i])i=1;if(R[2][2]>R[i][i])i=2;const j=(i+1)%3,l=(i+2)%3,s=2*Math.sqrt(Math.max(1e-12,1+R[i][i]-R[j][j]-R[l][l]));q=[0,0,0,0];q[i]=s/4;q[j]=(R[j][i]+R[i][j])/s;q[l]=(R[l][i]+R[i][l])/s;q[3]=(R[l][j]-R[j][l])/s;}
  const norm=Math.hypot(...q);q=mul(q,(q[3]<0?-1:1)/norm);
  const a=Math.acos(Math.max(-1,Math.min(1,q[3]))),s=Math.sin(a);
  if(s<1e-8)return [V,W];
  const r=mul(q.slice(0,3),Math.sin(a*k)/s),c=Math.cos(a*k);
  const rotate=p=>{const t=mul(cross(r,p),2);return unit(add(p,add(mul(t,c),cross(r,t))));};
  return [rotate(V),rotate(W)];
 }
 function attachmentAxes(b,t,V,W,twist=0){
  const end=t<.5?0:1,d=Math.min(t,1-t);
  if(d>=0.46)return [V,W];
  const fixed=attachmentBasis(b,end,twist);if(!fixed)return [V,W];
  if(d<=1e-8)return fixed;
  const alignment=Math.max(-1,Math.min(1,(dot(fixed[0],V)+dot(fixed[1],W)+dot(cross(fixed[0],fixed[1]),cross(V,W))-1)/2));
  const span=.18+0.28*Math.acos(alignment)/Math.PI;
  if(d>=span)return [V,W];
  const h=d/span,k=1-h*h*(3-2*h);
  return frameRotation(fixed[0],fixed[1],V,W,k);
 }
 // Bone contact retains its rest cross-section; neighboring sections have
 // a C1 strain transition, reaching the central elastic scale gradually.
 function elasticScale(q,t){const h=Math.max(0,Math.min(1,Math.min(t,1-t)/.4));return 1+(q-1)*h*h*(3-2*h);}
 // V2: differentiate broad flat bands from round cords, without expanding the
 // previous envelope or moving the bone attachment rings. Approximate, not measured footprints.
 function visualSection(b,t){
  const edge=t<=0||t>=1?0:Math.sin(Math.PI*t)**2;
  const ratio=b.width/Math.max(.001,b.depth),flat=Math.max(0,Math.min(1,(ratio-1.6)/2.4));
  return {width:1-edge*(.025+.075*flat),depth:1-edge*(.025+.125*flat)};
 }
 // Pose-independent material coordinates for the exact packed triangle order.
 // Internal spinal seams preserve the same phase density and relief at both ends.
 // C29: visual strain proxy, independent of mechanical calibration.
 // Quantize only material appearance; the actual geometry and forces are unchanged.
 function fibreMaterialLevel(b){
  let strain=0;
  const path=b.path||b.nuchalNodes;
  if(path?.length>1){
   const sum=key=>path.slice(1).reduce((n,p,i)=>n+length(sub(p[key],path[i][key])),0);
   const rest=sum('rest');if(rest>1e-8)strain=sum('now')/rest-1;
  }else if(b.A?.now&&b.B?.now&&b.restLength>1e-8){
   strain=bandMechanics(b).pathStrain;
  }
  if(!Number.isFinite(strain))return 0;
  return Math.round(4*Math.max(0,Math.min(1,strain/.12)));
 }
 // Exact visual strain cache: never shares collision or mechanical solver state.
 function createFibreLevelCache(){const cache=new WeakMap();let builds=0,hits=0;function get(b){const path=b.path||b.nuchalNodes,key=path?.length>1?[1,...path.flatMap(p=>[...p.rest,...p.now])]:[0,b.restLength,b.bow,...(b.A?.now||[]),...(b.B?.now||[]),...(b.axis?.now||[])];const old=cache.get(b);if(old&&old.key.length===key.length&&key.every((v,i)=>Object.is(v,old.key[i]))){hits++;return old.level;}const level=fibreMaterialLevel(b);cache.set(b,{key,level});builds++;return level;}return {get,stats:()=>({builds,hits})};}
 // Preserve draw order; group adjacent meshes with equal material state.
 // At overview zoom use the original color-only runs.
 function fibreDrawRuns(entries,colors,levels=null){
  if(entries.length!==colors.length||(levels&&entries.length!==levels.length))throw Error('Fibre draw layout');
  const runs=[];let first=0;
  for(let i=0;i<entries.length;i++){
   const count=entries[i].size/6,color=colors[i],level=levels?levels[i]:0,last=runs[runs.length-1];
   if(last&&last.color===color&&last.level===level)last.count+=count;
   else runs.push({first,count,color,level});
   first+=count;
  }return runs;
 }
 function fibreMaterialProfiles(bands){
  const count=new Map();for(const b of bands)for(const seam of b.sharedSeams||[])if(seam)count.set(seam,(count.get(seam)||0)+1);
  return new Map(bands.map(b=>[b,{continuous:!!b.surfaceProfile?.continuous,startShared:(count.get(b.sharedSeams?.[0])||0)>1,endShared:(count.get(b.sharedSeams?.[1])||0)>1,softEnd:!!b.softTissueEndpoint||Number.isFinite(b.cartilageWeight)}]));
 }
 function fibreCoordinates(segments,sides,width,depth,caps=true,legacy=false,profile=null){
  const out=new Float32Array((segments*sides*6+(caps?sides*6:0))*3);
  // Limit circumferential frequencies for low resolution meshes; maintain a
  // whole number of periods so the longitudinal UV seam does not show.
  const cycles=profile?.continuous?Math.max(2,Math.min(4,Math.floor(sides/2))):Math.max(2,Math.min(24,Math.floor(sides/2),Math.round(Math.PI*(width+depth)/1.8)));
  const flat=Math.max(0,Math.min(1,(width/Math.max(.001,depth)-1)/3));
  let o=0;
  function put(i,j,cap=false){if(cap){out[o++]=0;out[o++]=0;out[o++]=0;return;}const t=i/segments,phase=cycles*j/sides,edge=Math.sin(Math.PI*t),start=profile?.startShared?1:Math.min(1,t/.25),end=profile?.endShared?1:Math.min(1,(1-t)/.25),h=Math.min(start,end),blend=h*h*(3-2*h);
   // x,y are periodic fibre phases. z encodes the attachment-to-bundle
   // transition, with a gentler surface relief at the bone-owned ends.
   out[o++]=phase+(.06+.04*flat)*edge*Math.sin(2*Math.PI*t);
   out[o++]=phase+(.10+.06*flat)*edge*Math.sin(4*Math.PI*t+.5)+.22;
   const floor=.18+.22*Math.max(profile?.softStart?1-start:0,profile?.softEnd?1-end:0);
   out[o++]=cap?0:floor+(1-floor)*blend;
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   if(legacy){put(i,j);put(i+1,j);put(i+1,j+1);put(i,j);put(i+1,j+1);put(i,j+1);}
   else{put(i,j);put(i,j+1);put(i+1,j);put(i,j+1);put(i+1,j+1);put(i+1,j);}
  }
  if(caps)for(let j=0;j<sides;j++){put(0,j,true);put(0,j+1,true);put(0,j,true);put(segments,j,true);put(segments,j,true);put(segments,j+1,true);}
  return out;
 }
 // Closed thin sagittal septum, with a continuous posterior rim and deep edge
 // following each vertebra. Same packed triangle budget as the previous cord.
 // Mercer & Bogduk 2003, figs 6–12: flattened dorsal raphe and a
 // thin deep fascial septum continuous with membranes/interspinous fascia.
 // Intermediate nodes describe the soft-tissue boundary, not rigid entheses.
 function nuchalMesh(b,segments=12,sides=10){
  const s=state(b),nodes=b.nuchalNodes.map(n=>n.now),rest=b.nuchalNodes.map(n=>n.rest),last=nodes.length-1,rings=[],sections=[];
  const rr=sub(rest[last],rest[0]),den=Math.max(1,dot(rr,rr)),lerp=(a,b,t)=>add(mul(a,1-t),mul(b,t));
  const knots=rest.map((p,i)=>i===0?0:i===last?1:Math.max(i*.025,Math.min(1-(last-i)*.025,dot(sub(p,rest[0]),rr)/den)));
  for(let i=1;i<last;i++)knots[i]=Math.max(knots[i-1]+.015,knots[i]);
  for(let i=last-1;i>0;i--)knots[i]=Math.min(knots[i+1]-.015,knots[i]);
  const dorsal=b.nuchalBackRefs?.map((q,i)=>unit(sub(q.now,nodes[i])))||nodes.map(()=>[0,1,0]);
  for(let i=0;i<=segments;i++){
   // 28 render segments visit each of seven anatomical intervals four times.
   const h=i*last/segments,k=Math.min(last-1,Math.floor(h)),f=h-k,t=knots[k]*(1-f)+knots[k+1]*f;
   const deep=lerp(nodes[k],nodes[k+1],f),dir=unit(lerp(dorsal[k],dorsal[k+1],f)),rimChord=lerp(s.a,s.z,t);
   // The posterior edge follows the skull–C7 chord with a gentle concavity;
   // C6 may guide it weakly. The deep edge follows the local fascial boundary.
   const inset=2.2*Math.sin(Math.PI*t),end=i===0||i===segments;
   const depth=end?1.15:Math.max(1.3,dot(sub(rimChord,deep),dir)-inset);
   const back=end?deep:add(deep,mul(dir,depth));
   sections.push({deep,back,center:end?deep:lerp(deep,back,.5),dir,end,t});
  }
  for(let i=0;i<=segments;i++){
   const q=sections[i],tangent=unit(sub(sections[Math.min(segments,i+1)].center,sections[Math.max(0,i-1)].center)),projected=sub(q.dir,mul(tangent,dot(q.dir,tangent))),v=length(projected)>1e-6?unit(projected):unit(cross(tangent,Math.abs(tangent[2])<.9?[0,0,1]:[1,0,0])),w=unit(cross(tangent,v));
   rings.push(Array.from({length:sides},(_,j)=>{
    const a=2*Math.PI*j/sides,x=Math.cos(a),y=Math.sin(a),f=(1+x)*.5;
    // The thin lamella broadens into the coronal, collagenous dorsal raphe.
    // These thickness values are illustrative model choices, not measurements.
    const halfWidth=q.end?1.45:.43+2.0*Math.pow(f,5);
    const p=q.end?add(q.center,add(mul(v,1.15*x),mul(w,halfWidth*y))):add(lerp(q.deep,q.back,f),mul(w,halfWidth*y));
    return [...p,...unit(add(mul(v,x),mul(w,y)))];
   }));
  }
  const data=packBandRings(conformPackedRings(b,rings),s,segments,sides);
  // Surface normals follow actual triangles, including the thin septal margin.
  for(let i=0;i<data.length;i+=18){const a=data.slice(i,i+3),d=data.slice(i+6,i+9),z=data.slice(i+12,i+15),n=unit(cross(sub(d,a),sub(z,a)));for(const k of [3,9,15])for(let j=0;j<3;j++)data[i+k+j]=n[j];}
  return data;
 }
 // C35: conservative default contact pass for any packed ring mesh,
 // including high-resolution study, annular and nuchal surfaces.
 // Move full cross sections, preserve all cap coordinates and reject regression.
 // C38: bounded local section compression when a rigid translation cannot
 // clear opposing contacts. Fixed caps and original triangle order retained.
 // C41: smooth the correction displacement, not the anatomical seed mesh.
 // Keep the accepted C40 result if smoothing worsens contact, volume or topology.
 // C42: optional pose-to-pose stabilization. History belongs to the caller
 // and is reset on SDF revision, mesh layout, large pose change or idle gap.
 function stabilizeContactPacked(data,base,N,S,push,history,report=null){
  if(!history||typeof push?.penetration!=='function'||N<3||data.length!==2*(N+1)*S*18||base.length!==data.length)return base;
  const unpack=d=>Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(d.slice(k,k+3));
  }));
  const original=unpack(data),fresh=unpack(base),prior=history.previous;
  function remember(out){
   if(out===data){history.previous=null;return out;}
   const points=unpack(out),pos=new Float32Array((N+1)*S*3),delta=new Float32Array(pos.length);
   for(let i=0;i<=N;i++)for(let j=0;j<S;j++)for(let k=0;k<3;k++){
    const ix=(i*S+j)*3+k;pos[ix]=original[i][j][k];delta[ix]=points[i][j][k]-original[i][j][k];
   }
   history.previous={N,S,pos,delta};return out;
  }
  if(!prior||prior.N!==N||prior.S!==S||report?.after?.unknownSamples)return remember(base);
  let poseDrift=0,jump=0;
  for(let i=0;i<=N;i++)for(let j=0;j<S;j++){
   const ix=(i*S+j)*3,p=Array.from(prior.pos.subarray(ix,ix+3)),d=Array.from(prior.delta.subarray(ix,ix+3));
   poseDrift=Math.max(poseDrift,length(sub(original[i][j],p)));
   const residual=sub(sub(fresh[i][j],original[i][j]),d);jump+=dot(residual,residual);
  }
  if(poseDrift>2||jump<1e-8)return remember(base);
  let queries=0;const sample=p=>{queries++;return push.penetration(p);};
  const ring=r=>r.map(sample),span=(a,b)=>{const d=[],mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){const k=(j+1)%S,A=a[j],D=a[k],B=b[j],C=b[k];d.push(sample(mid(A,B)),sample(mid(D,B)),sample(cent(A,D,B)),sample(cent(D,C,B)),sample(mid(A,D)),sample(mid(B,C)));}return d;};
  const safe=(a,b)=>b.every((v,i)=>Number.isFinite(v)&&Number.isFinite(a[i])&&Math.max(0,v)<=Math.max(0,a[i])+1e-6);
  const rr=fresh.map((r,i)=>i===0||i===N?[]:ring(r)),ss=Array.from({length:N},(_,i)=>span(fresh[i],fresh[i+1]));
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals],q0=quality(auditTopology(base));
  const volume=bandVolume(base),target=report?.volumeRecovery?.targetMm3??bandVolume(data);
  let best=base,bestJump=jump,acceptedAmount=0,bestVolume=volume,after=report?.after;
  for(const amount of [.5,.25,.125]){
   const candidate=fresh.map((r,i)=>i===0||i===N?r:r.map((p,j)=>{
    const ix=(i*S+j)*3,old=Array.from(prior.delta.subarray(ix,ix+3)),now=sub(p,original[i][j]);return add(p,mul(sub(old,now),amount));
   }));
   const packed=base.slice();let ok=true;
   for(let i=0;i<N&&ok;i++)for(let j=0;j<S&&ok;j++){
    const k=(j+1)%S,pts=[candidate[i][j],candidate[i][k],candidate[i+1][j],candidate[i][k],candidate[i+1][k],candidate[i+1][j]],start=(i*S+j)*36;
    for(let t=0;t<6;t+=3){
     const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(base.slice(start+t*6,start+t*6+3)),b=Array.from(base.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(base.slice(start+(t+2)*6,start+(t+2)*6+3));
     if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15){ok=false;break;}
     const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(base.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){packed[off+axis]=pts[t+v][axis];packed[off+3+axis]=chosenNormal[axis];}}
    }
   }
   if(!ok)continue;
   const v=bandVolume(packed);if(!Number.isFinite(v)||Math.abs(v-target)>Math.abs(volume-target)+target*.001)continue;
   const actual=unpack(packed),rs=actual.map((r,i)=>i===0||i===N?[]:ring(r)),st=Array.from({length:N},(_,i)=>span(actual[i],actual[i+1]));
   if(!rs.every((d,i)=>safe(rr[i],d))||!st.every((d,i)=>safe(ss[i],d))||!quality(auditTopology(packed)).every((v,i)=>v<=q0[i]))continue;
   let j2=0;for(let i=1;i<N;i++)for(let j=0;j<S;j++){const ix=(i*S+j)*3,d=sub(sub(actual[i][j],original[i][j]),Array.from(prior.delta.subarray(ix,ix+3)));j2+=dot(d,d);}
   if(j2>=bestJump-1e-9)continue;
   const ds=[...rs,...st].flat();best=packed;bestJump=j2;acceptedAmount=amount;bestVolume=v;after={maxDepthMm:ds.reduce((m,x)=>Math.max(m,x),0),penetratingSamples:ds.filter(x=>x>1e-8).length,unknownSamples:0};
   break;
  }
  if(report){report.queries=(report.queries||0)+queries;report.temporal={accepted:best!==base,blend:acceptedAmount,poseDriftMm:poseDrift,jumpBefore:jump,jumpAfter:bestJump};if(best!==base){report.status='stabilized';report.after=after;if(report.volumeRecovery)report.volumeRecovery.finalMm3=bestVolume;}}
  return remember(best);
 }
 // C44: residual-only directional squeeze with a wider, explicitly bounded
 // range. Preserve C43's output if the new candidate fails any safety guard.
 // C46: recover residual squeeze volume locally, testing each section
 // against the final C45 contact surface. Never re-open a sampled collision.
 // C48: reuse exact penetration samples across all contact stages in one
 // geometry build. Never carry cached SDF values into another pose or field.
 // Scoped exact query cache: shared across contact recovery and temporal stabilization.
 function contactQueryScope(push,limit=8192){
  const depths=new Map(),vectors=new Map();let hits=0,misses=0,evictions=0,vectorHits=0,vectorMisses=0;
  const key=p=>p.length===3&&p.every(Number.isFinite)?p.map(x=>Object.is(x,-0)?'-0':String(x)).join(','):null;
  const query=(cache,k,build)=>{if(k!==null&&cache.has(k)){const v=cache.get(k);cache.delete(k);cache.set(k,v);return v;}const v=build();if(k!==null&&limit>0){if(cache.size>=limit){cache.delete(cache.keys().next().value);evictions++;}cache.set(k,v);}return v;};
  const local=p=>{const k=key(p);if(k!==null&&vectors.has(k))vectorHits++;else vectorMisses++;const v=query(vectors,k,()=>{const q=push(p);return q==null?q:Array.from(q);});return v==null?v:v.slice();};
  if(typeof push.penetration==='function')local.penetration=p=>{const k=key(p);if(k!==null&&depths.has(k))hits++;else misses++;return query(depths,k,()=>push.penetration(p));};
  if(typeof push.attachmentNormal==='function')local.attachmentNormal=(id,p)=>push.attachmentNormal(id,p);
  local.individual=push.individual;local.nearCount=push.nearCount;
  local.contactScopeStats=()=>({hits,misses,vectorHits,vectorMisses,evictions,limit,depthEntries:depths.size,vectorEntries:vectors.size});
  return local;
 }
 function autoContactPacked(data,N,S,push,report=null){
  if(typeof push?.penetration!=='function')return recoverContactPacked(data,N,S,push,report);
  if(typeof push.contactScopeStats==='function'){const before=push.contactScopeStats(),out=recoverContactPacked(data,N,S,push,report),after=push.contactScopeStats();if(report){report.queries=after.misses-before.misses;report.sampleCache={hits:after.hits-before.hits,misses:after.misses-before.misses,evictions:after.evictions-before.evictions,limit:after.limit,peakEntries:after.depthEntries};}return out;}
  const cache=new Map(),limit=8192;let queries=0,hits=0,evictions=0;
  const local=p=>push(p);
  local.penetration=p=>{
   if(!p.every(Number.isFinite)){queries++;return push.penetration(p);}
   const key=p[0]+','+p[1]+','+p[2];
   if(cache.has(key)){hits++;return cache.get(key);}
   const value=push.penetration(p);queries++;
   if(cache.size>=limit){cache.delete(cache.keys().next().value);evictions++;}
   cache.set(key,value);return value;
  };
  const out=recoverContactPacked(data,N,S,local,report);
  if(report){report.queries=queries;report.sampleCache={hits,misses:queries,evictions,limit,peakEntries:cache.size};}
  return out;
 }
 function recoverContactPacked(data,N,S,push,report=null){
  const info=report||{},base=residualContactPacked(data,N,S,push,info);
  if(!info.residualCorrection?.accepted||info.after?.unknownSamples||N<3)return base;
  const target=info.volumeRecovery?.targetMm3??bandVolume(data),initial=bandVolume(base);
  if(!Number.isFinite(target)||!Number.isFinite(initial)||initial<1e-8||target-initial<target*.002)return base;
  const unpack=d=>Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(d.slice(k,k+3));
  }));
  const rings=unpack(base),chosen=rings.slice(),centers=rings.map(r=>mul(r.reduce((a,p)=>add(a,p),[0,0,0]),1/S));
  let queries=0;const sample=p=>{queries++;return push.penetration(p);};
  const ring=r=>r.map(sample),span=(a,b)=>{const d=[],mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){const k=(j+1)%S,A=a[j],D=a[k],B=b[j],C=b[k];d.push(sample(mid(A,B)),sample(mid(D,B)),sample(cent(A,D,B)),sample(cent(D,C,B)),sample(mid(A,D)),sample(mid(B,C)));}return d;};
  const safe=(a,b)=>b.every((v,i)=>Number.isFinite(v)&&Number.isFinite(a[i])&&Math.max(0,v)<=Math.max(0,a[i])+1e-6);
  const rr=rings.map((r,i)=>i===0||i===N?[]:ring(r)),ss=Array.from({length:N},(_,i)=>span(rings[i],rings[i+1]));
  const factors=Array(N+1).fill(1);
  // A bounded 12% radial expansion is attempted only on free sections.
  // Local tests permit a free neighbor to expand even when another is blocked.
  for(let i=1;i<N;i++){
   if(rr[i].some(d=>!Number.isFinite(d)||d>1e-8))continue;
   const taper=Math.min(1,i/2,(N-i)/2);
   for(const f of [1.12,1.08,1.04]){
    const g=1+(f-1)*taper,candidate=rings[i].map(p=>add(centers[i],mul(sub(p,centers[i]),g)));
    if(!safe(rr[i],ring(candidate))||!safe(ss[i-1],span(chosen[i-1],candidate))||!safe(ss[i],span(candidate,chosen[i+1])))continue;
    chosen[i]=candidate;factors[i]=g;break;
   }
  }
  info.queries=(info.queries||0)+queries;info.residualVolumeRecovery={accepted:false,targetMm3:target,beforeMm3:initial,finalMm3:initial};
  if(factors.every(f=>f===1))return base;
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals],q0=quality(auditTopology(base));
  let best=base,bestVolume=initial,bestError=target-initial;
  const startQueries=queries;
  for(const amount of [1,.75,.5,.25,.125]){
   const candidate=rings.map((r,i)=>factors[i]===1?r:r.map((p,j)=>add(p,mul(sub(chosen[i][j],p),amount))));
   const packed=base.slice();let ok=true;
   for(let i=0;i<N&&ok;i++)for(let j=0;j<S&&ok;j++){
    if(factors[i]===1&&factors[i+1]===1)continue;
    const k=(j+1)%S,pts=[candidate[i][j],candidate[i][k],candidate[i+1][j],candidate[i][k],candidate[i+1][k],candidate[i+1][j]],start=(i*S+j)*36;
    for(let t=0;t<6;t+=3){
     const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(base.slice(start+t*6,start+t*6+3)),b=Array.from(base.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(base.slice(start+(t+2)*6,start+(t+2)*6+3));
     if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15){ok=false;break;}
     const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(base.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){packed[off+axis]=pts[t+v][axis];packed[off+3+axis]=chosenNormal[axis];}}
    }
   }
   if(!ok)continue;
   const vol=bandVolume(packed),err=target-vol;
   if(!Number.isFinite(vol)||err<0||err>=bestError-1e-8)continue;
   const actual=unpack(packed),rs=rr.slice(),st=ss.slice();
   for(let i=1;i<N&&ok;i++)if(factors[i]!==1){rs[i]=ring(actual[i]);ok=safe(rr[i],rs[i]);}
   for(let i=0;i<N&&ok;i++)if(factors[i]!==1||factors[i+1]!==1){st[i]=span(actual[i],actual[i+1]);ok=safe(ss[i],st[i]);}
   if(!ok||!quality(auditTopology(packed)).every((v,i)=>v<=q0[i]))continue;
   const d=[...rs,...st].flat();best=packed;bestVolume=vol;bestError=err;
   info.after={maxDepthMm:d.reduce((m,x)=>Math.max(m,x),0),penetratingSamples:d.filter(x=>x>1e-8).length,unknownSamples:0};
  }
  info.queries+=queries-startQueries;info.residualVolumeRecovery.finalMm3=bestVolume;info.residualVolumeRecovery.accepted=best!==base;
  if(best!==base&&info.volumeRecovery)info.volumeRecovery.finalMm3=bestVolume;
  return best;
 }
 function residualContactPacked(data,N,S,push,report=null){
  const info=report||{},base=smoothContactPacked(data,N,S,push,info);
  if(!info.after?.penetratingSamples||info.after.unknownSamples||N<3)return base;
  const unpack=d=>Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(d.slice(k,k+3));
  }));
  const rings=unpack(base),original=unpack(data),chosen=rings.slice(),scales=Array(N+1).fill(1);
  let queries=0;const sample=p=>{queries++;return push.penetration(p);};
  const ring=r=>r.map(sample),span=(a,b)=>{const d=[],mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){const k=(j+1)%S,A=a[j],D=a[k],B=b[j],C=b[k];d.push(sample(mid(A,B)),sample(mid(D,B)),sample(cent(A,D,B)),sample(cent(D,C,B)),sample(mid(A,D)),sample(mid(B,C)));}return d;};
  const rr=rings.map((r,i)=>i===0||i===N?[]:ring(r)),ss=Array.from({length:N},(_,i)=>span(rings[i],rings[i+1]));
  const safe=(a,b)=>b.every((v,i)=>Number.isFinite(v)&&Number.isFinite(a[i])&&Math.max(0,v)<=Math.max(0,a[i])+1e-6);
  const score=d=>d.every(Number.isFinite)?d.reduce((n,x)=>n+Math.max(0,x)**2,0):Infinity;
  for(let pass=0;pass<2;pass++)for(let i=1;i<N;i++){
   const before=[ring(chosen[i]),span(chosen[i-1],chosen[i]),span(chosen[i],chosen[i+1])];
   let best=before.reduce((n,d)=>n+score(d),0);
   if(!Number.isFinite(best)||best<1e-10)continue;
   const center=mul(rings[i].reduce((a,p)=>add(a,p),[0,0,0]),1/S);
   const normal=unit(rings[i].reduce((sum,p,j)=>add(sum,cross(sub(p,center),sub(rings[i][(j+1)%S],center))),[0,0,0]));
   if(length(normal)<.5)continue;
   let axis=null,mag=0;
   for(let j=0;j<S;j++)if(before[0][j]>1e-8){
    const v=push(chosen[i][j]);if(v?.length!==3||!v.every(Number.isFinite))continue;
    const projected=sub(v,mul(normal,dot(v,normal))),m=length(projected);if(m>mag){axis=unit(projected);mag=m;}
   }
   // C45: a face or longitudinal edge may touch bone while both rings'
   // vertices are clear. Recover the pressure axis from those actual samples.
   if(!axis){
    for(const k of [i-1,i]){
     const A=chosen[k],B=chosen[k+1],depth=before[k===i-1?1:2];
     for(let j=0;j<S;j++){
      const n=(j+1)%S,p=A[j],d=A[n],b=B[j],c=B[n],pts=[mul(add(p,b),.5),mul(add(d,b),.5),mul(add(add(p,d),b),1/3),mul(add(add(d,c),b),1/3),mul(add(p,d),.5),mul(add(b,c),.5)];
      for(let t=0;t<6;t++)if(depth[j*6+t]>1e-8){
       const v=push(pts[t]);if(v?.length!==3||!v.every(Number.isFinite))continue;
       const projected=sub(v,mul(normal,dot(v,normal))),m=length(projected);if(m>mag){axis=unit(projected);mag=m;}
      }
     }
    }
   }
   if(!axis)continue;
   const across=unit(cross(normal,axis)),refs=[rr[i],ss[i-1],ss[i]];
   // Cumulative width measured against the raw anatomical ring, not only
   // the already compressed mesh. Never reduce this projected width below 45%.
   const extent=(r,dir)=>{const t=r.map(p=>dot(p,dir));return Math.max(...t)-Math.min(...t);};
   const width=extent(rings[i],axis),rawWidth=extent(original[i],axis);
   if(width<1e-8||rawWidth<1e-8)continue;
   const floor=Math.min(1,Math.max(.55,.45*rawWidth/width,1-.45*Math.min(1,i/2,(N-i)/2)));
   let selected=null,factor=scales[i],area=0;
   for(const f of [...new Set([.95,.9,.85,.8,.75,.7,.65,.6,.55].map(x=>Math.max(floor,x)))]){
    if(f>=scales[i]-1e-8)continue;
    for(const g of [Math.min(1.12,1/f),1]){
     const candidate=rings[i].map(p=>{const d=sub(p,center);return add(p,add(mul(axis,(f-1)*dot(d,axis)),mul(across,(g-1)*dot(d,across))));});
     const values=[ring(candidate),span(chosen[i-1],candidate),span(candidate,chosen[i+1])],cost=values.reduce((n,d)=>n+score(d),0);
     if((cost<best-1e-9||(selected&&Math.abs(cost-best)<=1e-9&&f*g>area+1e-8))&&values.every((d,j)=>safe(refs[j],d))){best=cost;selected=candidate;factor=f;area=f*g;}
    }
   }
   if(selected){chosen[i]=selected;scales[i]=factor;}
  }
  info.queries=(info.queries||0)+queries;info.residualCorrection={accepted:false};
  if(scales.every(f=>f===1))return base;
  const out=base.slice(),quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals],q0=quality(auditTopology(base));
  for(let i=0;i<N;i++)for(let j=0;j<S;j++){
   if(scales[i]===1&&scales[i+1]===1)continue;
   const k=(j+1)%S,pts=[chosen[i][j],chosen[i][k],chosen[i+1][j],chosen[i][k],chosen[i+1][k],chosen[i+1][j]],start=(i*S+j)*36;
   for(let t=0;t<6;t+=3){
    const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(base.slice(start+t*6,start+t*6+3)),b=Array.from(base.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(base.slice(start+(t+2)*6,start+(t+2)*6+3));
    if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15)return base;
    const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(base.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){out[off+axis]=pts[t+v][axis];out[off+3+axis]=chosenNormal[axis];}}
   }
  }
  if(!quality(auditTopology(out)).every((v,i)=>v<=q0[i]))return base;
  const startQueries=queries,actual=unpack(out),rs=actual.map((r,i)=>i===0||i===N?[]:ring(r)),st=Array.from({length:N},(_,i)=>span(actual[i],actual[i+1]));
  info.queries+=queries-startQueries;
  if(!rs.every((d,i)=>safe(rr[i],d))||!st.every((d,i)=>safe(ss[i],d)))return base;
  const values=[...rs,...st].flat(),prior=[...rr,...ss].flat();
  if(score(values)>=score(prior)-1e-9)return base;
  const beforeVolume=bandVolume(base),finalVolume=bandVolume(out);
  if(!Number.isFinite(finalVolume)||finalVolume<beforeVolume*.8)return base;
  info.after={maxDepthMm:values.reduce((m,x)=>Math.max(m,x),0),penetratingSamples:values.filter(x=>x>1e-8).length,unknownSamples:0};
  info.status='corrected';info.residualCorrection={accepted:true,sections:scales.filter(f=>f<1).length,beforeVolumeMm3:beforeVolume,finalVolumeMm3:finalVolume,minimumAdditionalScale:Math.min(...scales)};
  if(info.volumeRecovery)info.volumeRecovery.finalMm3=finalVolume;
  return out;
 }
 function smoothContactPacked(data,N,S,push,report=null){
  const info=report||{},base=compressContactPacked(data,N,S,push,info);
  if(base===data||!info.localCompressionAccepted||info.after?.unknownSamples||N<4)return base;
  const unpack=d=>Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(d.slice(k,k+3));
  }));
  const original=unpack(data),current=unpack(base),delta=current.map((ring,i)=>ring.map((p,j)=>sub(p,original[i][j])));
  const energy=d=>{let e=0;for(let i=1;i<N;i++)for(let j=0;j<S;j++){const v=sub(add(d[i-1][j],d[i+1][j]),mul(d[i][j],2));e+=dot(v,v);}return e;};
  const before=energy(delta);if(before<1e-8)return base;
  const target=info.volumeRecovery?.targetMm3??bandVolume(data),vol=bandVolume(base),err=Math.abs(vol-target);
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals],q0=quality(auditTopology(base));
  let queries=0;const sample=p=>{queries++;return push.penetration(p);};
  const ring=r=>r.map(sample),span=(a,b)=>{const d=[],mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){const k=(j+1)%S,A=a[j],D=a[k],B=b[j],C=b[k];d.push(sample(mid(A,B)),sample(mid(D,B)),sample(cent(A,D,B)),sample(cent(D,C,B)),sample(mid(A,D)),sample(mid(B,C)));}return d;};
  const safe=(a,b)=>b.every((v,i)=>Number.isFinite(v)&&Number.isFinite(a[i])&&Math.max(0,v)<=Math.max(0,a[i])+1e-6);
  // Pin contact-bearing sections and their immediate neighbors if the
  // original surface had a contact. Smooth only where clearance allows it.
  const movable=delta.map((r,i)=>i>0&&i<N&&[i-1,i,i+1].some(k=>delta[k]?.some(v=>length(v)>1e-7)));
  const rr=current.map((r,i)=>i===0||i===N?[]:ring(r)),ss=Array.from({length:N},(_,i)=>span(current[i],current[i+1]));
  const originalR=original.map((r,i)=>movable[i]?ring(r):[]);
  for(let i=1;i<N;i++)if(originalR[i].some(d=>!Number.isFinite(d)||d>1e-8))movable[i]=false;
  let best=base,bestEnergy=before,bestVol=vol,bestReport=info.after;
  for(const amount of [.5,.25,.125]){
   const candidate=current.map((r,i)=>!movable[i]?r:r.map((p,j)=>{
    const lap=sub(mul(add(delta[i-1][j],delta[i+1][j]),.5),delta[i][j]);return add(p,mul(lap,amount));
   }));
   const packed=base.slice();let ok=true;
   for(let i=0;i<N&&ok;i++)for(let j=0;j<S&&ok;j++){
    if(!movable[i]&&!movable[i+1])continue;
    const k=(j+1)%S,pts=[candidate[i][j],candidate[i][k],candidate[i+1][j],candidate[i][k],candidate[i+1][k],candidate[i+1][j]],start=(i*S+j)*36;
    for(let t=0;t<6;t+=3){
     const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(base.slice(start+t*6,start+t*6+3)),b=Array.from(base.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(base.slice(start+(t+2)*6,start+(t+2)*6+3));
     if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15){ok=false;break;}
     const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(base.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){packed[off+axis]=pts[t+v][axis];packed[off+3+axis]=chosenNormal[axis];}}
    }
   }
   if(!ok)continue;
   const volume=bandVolume(packed);if(!Number.isFinite(volume)||Math.abs(volume-target)>err+target*.001)continue;
   const actual=unpack(packed),e=energy(actual.map((r,i)=>r.map((p,j)=>sub(p,original[i][j]))));
   if(e>=bestEnergy-1e-9)continue;
   const rs=rr.slice(),st=ss.slice();
   for(let i=1;i<N&&ok;i++)if(movable[i]){rs[i]=ring(actual[i]);ok=safe(rr[i],rs[i]);}
   for(let i=0;i<N&&ok;i++)if(movable[i]||movable[i+1]){st[i]=span(actual[i],actual[i+1]);ok=safe(ss[i],st[i]);}
   if(!ok||!quality(auditTopology(packed)).every((v,i)=>v<=q0[i]))continue;
   const d=[...rs,...st].flat();best=packed;bestEnergy=e;bestVol=volume;
   bestReport={maxDepthMm:d.reduce((m,x)=>Math.max(m,x),0),penetratingSamples:d.filter(x=>x>1e-8).length,unknownSamples:0};
  }
  info.queries+=queries;info.smoothing={accepted:best!==base,roughnessBefore:before,roughnessAfter:bestEnergy,volumeToleranceFraction:.001};
  if(best!==base){info.after=bestReport;if(info.volumeRecovery)info.volumeRecovery.finalMm3=bestVol;}
  return best;
 }
 function compressContactPacked(data,N,S,push,report=null){
  const info=report||{},base=translateContactPacked(data,N,S,push,info);
  if(!info.after?.penetratingSamples||info.after.unknownSamples||N<3)return base;
  const rings=Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(base.slice(k,k+3));
  }));
  const centers=rings.map(r=>mul(r.reduce((a,p)=>add(a,p),[0,0,0]),1/S));
  let queries=0,prunedCandidates=0,rejectedEarly=0;
  const sample=p=>{queries++;return push.penetration(p);};
  const ringDepths=r=>r.map(sample);
  const spanDepths=(a,b)=>{const d=[],mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){const k=(j+1)%S,A=a[j],D=a[k],B=b[j],C=b[k];d.push(sample(mid(A,B)),sample(mid(D,B)),sample(cent(A,D,B)),sample(cent(D,C,B)),sample(mid(A,D)),sample(mid(B,C)));}return d;};
  const score=d=>d.every(Number.isFinite)?d.reduce((n,x)=>n+Math.max(0,x)**2,0):Infinity;
  const safe=(a,b)=>b.every((v,i)=>Number.isFinite(v)&&Number.isFinite(a[i])&&Math.max(0,v)<=Math.max(0,a[i])+1e-6);
  const refR=rings.map((r,i)=>i===0||i===N?[]:ringDepths(r)),refS=Array.from({length:N},(_,i)=>spanDepths(rings[i],rings[i+1]));
  const chosen=rings.slice(),scales=Array(N+1).fill(1),directional=Array(N+1).fill(false);
  // Only free cross-sections with residual contact may change. The 25%
  // compression limit is a visual approximation, not a tissue material law.
  for(let pass=0;pass<2;pass++)for(let i=1;i<N;i++){
   const before=[ringDepths(chosen[i]),spanDepths(chosen[i-1],chosen[i]),spanDepths(chosen[i],chosen[i+1])];
   let best=before.reduce((n,d)=>n+score(d),0);if(!Number.isFinite(best)||best<1e-10)continue;
   let selected=null,factor=scales[i],selectedArea=0,isDirectional=false;
   const floor=1-.25*Math.min(1,i/2,(N-i)/2);
   // C40: derive a compression axis in the section plane from the strongest
   // residual contact force. Opposed forces share the same unsigned axis.
   const normal=unit(rings[i].reduce((sum,p,j)=>add(sum,cross(sub(p,centers[i]),sub(rings[i][(j+1)%S],centers[i]))),[0,0,0]));
   let axis=null,forceMag=0;
   if(length(normal)>.5)for(let j=0;j<S;j++)if(before[0][j]>1e-8){
    const force=push(chosen[i][j]);if(force?.length!==3||!force.every(Number.isFinite))continue;
    const projected=sub(force,mul(normal,dot(force,normal))),m=length(projected);
    if(m>forceMag){axis=unit(projected);forceMag=m;}
   }
   const across=axis?unit(cross(normal,axis)):null;
   const refs=[refR[i],refS[i-1],refS[i]];
   function consider(candidate,f,area,dir){
    // C43: all partial contact scores are nonnegative. Reject candidates
    // as soon as the existing acceptance rule cannot possibly be satisfied.
    const canWin=cost=>cost<best-1e-9||(selected&&cost<=best+1e-9&&area>selectedArea+1e-8);
    if(!canWin(0)){prunedCandidates++;return;}
    const builders=[()=>ringDepths(candidate),()=>spanDepths(chosen[i-1],candidate),()=>spanDepths(candidate,chosen[i+1])];
    let cost=0;
    for(let k=0;k<builders.length;k++){
     const d=builders[k]();cost+=score(d);
     if(!safe(refs[k],d)||!canWin(cost)){rejectedEarly++;return;}
    }
    if(cost<best-1e-9||(selected&&Math.abs(cost-best)<=1e-9&&area>selectedArea+1e-8)){
     best=cost;selected=candidate;factor=f;selectedArea=area;isDirectional=dir;
    }
   }
   for(const f of [...new Set([.95,.9,.85,.8,.75].map(x=>Math.max(floor,x)))]){
    if(f>=scales[i]-1e-8)continue;
    if(axis&&across&&length(across)>.5){
     // Try bounded lateral bulging, then no bulging. Neither modifies the cap.
     const bulge=Math.min(1.18,1/f,1+.18*Math.min(1,i/2,(N-i)/2));
     for(const g of [bulge,1]){
      const candidate=rings[i].map(p=>{const d=sub(p,centers[i]);return add(p,add(mul(axis,(f-1)*dot(d,axis)),mul(across,(g-1)*dot(d,across))));});
      consider(candidate,f,f*g,true);
     }
    }
    consider(rings[i].map(p=>add(centers[i],mul(sub(p,centers[i]),f))),f,f*f,false);
   }
   if(selected){chosen[i]=selected;scales[i]=factor;directional[i]=isDirectional;}
  }
  info.queries=(info.queries||0)+queries;info.candidatePruning={prunedCandidates,rejectedEarly};info.localCompressionAccepted=false;
  if(scales.every(f=>f===1))return base;
  const out=base.slice(),quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseQuality=quality(auditTopology(base));
  for(let i=0;i<N;i++)for(let j=0;j<S;j++){
   if(scales[i]===1&&scales[i+1]===1)continue;
   const k=(j+1)%S,pts=[chosen[i][j],chosen[i][k],chosen[i+1][j],chosen[i][k],chosen[i+1][k],chosen[i+1][j]],start=(i*S+j)*36;
   for(let t=0;t<6;t+=3){
    const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(base.slice(start+t*6,start+t*6+3)),b=Array.from(base.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(base.slice(start+(t+2)*6,start+(t+2)*6+3));
    if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15)return base;
    const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(base.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){out[off+axis]=pts[t+v][axis];out[off+3+axis]=chosenNormal[axis];}}
   }
  }
  if(!quality(auditTopology(out)).every((v,i)=>v<=baseQuality[i]))return base;
  // Re-read the exact packed coordinates (including Float32 rounding).
  const finalR=Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(out.slice(k,k+3));}));
  const rs=finalR.map((r,i)=>i===0||i===N?[]:ringDepths(r)),ss=Array.from({length:N},(_,i)=>spanDepths(finalR[i],finalR[i+1]));
  info.queries+= (N-1)*S+N*S*6;
  if(!rs.every((d,i)=>safe(refR[i],d))||!ss.every((d,i)=>safe(refS[i],d)))return base;
  const all=[...rs,...ss].flat(),sum=score(all),prior=score([...refR,...refS].flat());
  if(!(sum<prior-1e-9))return base;
  info.after={maxDepthMm:Math.max(0,...all),penetratingSamples:all.filter(d=>d>1e-8).length,unknownSamples:0};
  info.status='corrected';info.localCompressionAccepted=true;info.minimumSectionScale=Math.min(...scales);info.directionalSections=directional.filter(Boolean).length;
  // C39: compensate lost geometric volume in adjacent free sections, never
  // re-inflate a compressed section or increase any audited contact sample.
  const targetVolume=bandVolume(base),compressedVolume=bandVolume(out);
  info.volumeRecovery={targetMm3:targetVolume,compressedMm3:compressedVolume,finalMm3:compressedVolume,accepted:false};
  if(!Number.isFinite(targetVolume)||!Number.isFinite(compressedVolume)||compressedVolume<1e-8||targetVolume-compressedVolume<targetVolume*.002)return out;
  const compressedIndices=scales.map((f,i)=>f<1-1e-8?i:-1).filter(i=>i>=0);
  const c0=finalR.map(r=>mul(r.reduce((a,p)=>add(a,p),[0,0,0]),1/S));
  const weights=scales.map((f,i)=>{if(i===0||i===N||f<1-1e-8||refR[i].some(d=>d>1e-8))return 0;
   const distance=Math.min(...compressedIndices.map(k=>Math.abs(k-i)));
   return Math.min(1,i/2,(N-i)/2)*Math.max(0,1-(distance-1)/Math.max(3,Math.ceil(N*.25)));
  });
  const active=weights.filter(x=>x>0).length;if(!active)return out;
  let best=out,bestVolume=compressedVolume,error=targetVolume-compressedVolume;
  const recoveryStart=queries,compressedQuality=quality(auditTopology(out));
  const strength=Math.min(.18,(Math.sqrt(targetVolume/compressedVolume)-1)*(N-1)/Math.max(1,weights.reduce((a,x)=>a+x,0)));
  for(const amount of [1,.75,.5,.25]){
   const factors=weights.map(w=>1+strength*amount*w);
   const candidate=finalR.map((ring,i)=>factors[i]===1?ring:ring.map(p=>add(c0[i],mul(sub(p,c0[i]),factors[i]))));
   let ok=true;const packed=out.slice();
   for(let i=0;i<N&&ok;i++)for(let j=0;j<S&&ok;j++){
    if(factors[i]===1&&factors[i+1]===1)continue;
    const k=(j+1)%S,pts=[candidate[i][j],candidate[i][k],candidate[i+1][j],candidate[i][k],candidate[i+1][k],candidate[i+1][j]],start=(i*S+j)*36;
    for(let t=0;t<6;t+=3){
     const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),a=Array.from(out.slice(start+t*6,start+t*6+3)),b=Array.from(out.slice(start+(t+1)*6,start+(t+1)*6+3)),c=Array.from(out.slice(start+(t+2)*6,start+(t+2)*6+3));
     if(length(n)<1e-7||dot(unit(n),unit(cross(sub(b,a),sub(c,a))))<.15){ok=false;break;}
     const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(out.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){packed[off+axis]=pts[t+v][axis];packed[off+3+axis]=chosenNormal[axis];}}
    }
   }
   if(!ok)continue;
   const volume=bandVolume(packed),delta=Math.abs(targetVolume-volume);
   if(!Number.isFinite(volume)||delta>=error-1e-8||volume>targetVolume+1e-8)continue;
   const actual=Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(packed.slice(k,k+3));}));
   const rr=rs.slice(),st=ss.slice();
   for(let i=1;i<N&&ok;i++)if(factors[i]!==1){rr[i]=ringDepths(actual[i]);ok=safe(rs[i],rr[i]);}
   for(let i=0;i<N&&ok;i++)if(factors[i]!==1||factors[i+1]!==1){st[i]=spanDepths(actual[i],actual[i+1]);ok=safe(ss[i],st[i]);}
   if(!ok||!quality(auditTopology(packed)).every((v,i)=>v<=compressedQuality[i]))continue;
   best=packed;bestVolume=volume;error=delta;
   const d=[...rr,...st].flat();info.after={maxDepthMm:d.reduce((m,x)=>Math.max(m,x),0),penetratingSamples:d.filter(x=>x>1e-8).length,unknownSamples:0};
  }
  info.queries+=queries-recoveryStart;
  info.volumeRecovery.finalMm3=bestVolume;info.volumeRecovery.accepted=best!==out;
  return best;
 }
 function translateContactPacked(data,N,S,push,report=null){
  if(typeof push?.penetration!=='function'||N<2||data.length!==2*(N+1)*S*18)return data;
  const rings=Array.from({length:N+1},(_,i)=>Array.from({length:S},(_,j)=>{
   const k=i===N?((i-1)*S+j)*36+12:(i*S+j)*36;return Array.from(data.slice(k,k+6));
  }));
  const offsets=Array.from({length:N+1},()=>[0,0,0]);
  // C37: bounded exact-state memoization, local to one geometry build.
  const ringCache=Array.from({length:N+1},()=>new Map()),spanCache=Array.from({length:N},()=>new Map());
  let queries=0,reused=0;
  const memo=(cache,key,build)=>{if(cache.has(key)){reused++;return cache.get(key);}const value=build();if(cache.size>=6)cache.delete(cache.keys().next().value);cache.set(key,value);return value;};
  const sample=p=>{queries++;return push.penetration(p);};
  const depths=(i,o)=>memo(ringCache[i],o.join(','),()=>rings[i].map(p=>sample(add(p.slice(0,3),o))));
  const score=d=>d.every(Number.isFinite)?d.reduce((a,x)=>a+Math.max(0,x)**2,0):Infinity;
  for(let i=1;i<N;i++){
   const base=depths(i,offsets[i]);let best=score(base);if(!Number.isFinite(best)||best<1e-10)continue;
   const limit=6*Math.min(1,i/2,(N-i)/2);
   for(let pass=0;pass<4;pass++){
    let force=null,mag=0;
    for(const p of rings[i]){const v=push(add(p.slice(0,3),offsets[i]));if(v?.length===3&&v.every(Number.isFinite)&&length(v)>mag){force=v;mag=length(v);}}
    if(!force||mag<1e-6)break;
    let accepted=false;
    for(const step of [1,.5,.25]){
     let o=add(offsets[i],mul(force,Math.min(step,2*step/mag)));const d=length(o);if(d>limit)o=mul(o,limit/d);
     const next=depths(i,o),value=score(next);
     if(value<best-1e-9&&next.every((v,j)=>Math.max(0,v)<=Math.max(0,base[j])+1e-6)){offsets[i]=o;best=value;accepted=true;break;}
    }if(!accepted||best<1e-10)break;
   }
  }
  // C47: include circumferential edge midpoints as well as C36 span samples. A thin
  // bone can intersect a triangle even when every vertex is outside it.
  const spanPoints=(i,offset)=>{
   const a=rings[i],b=rings[i+1],oa=offset[i],ob=offset[i+1],out=[];
   const mid=(p,q)=>mul(add(p,q),.5),cent=(p,q,r)=>mul(add(add(p,q),r),1/3);
   for(let j=0;j<S;j++){
    const k=(j+1)%S,A=add(a[j].slice(0,3),oa),D=add(a[k].slice(0,3),oa),B=add(b[j].slice(0,3),ob),C=add(b[k].slice(0,3),ob);
    out.push(mid(A,B),mid(D,B),cent(A,D,B),cent(D,C,B),mid(A,D),mid(B,C));
   }return out;
  };
  const spanDepths=(i,o)=>memo(spanCache[i],o[i].join(',')+';'+o[i+1].join(','),()=>spanPoints(i,o).map(sample));
  const zero=Array.from({length:N+1},()=>[0,0,0]),spanBase=Array.from({length:N},(_,i)=>spanDepths(i,zero));
  const ringBase=Array.from({length:N-1},(_,i)=>depths(i+1,zero[i+1]));
  const summarize=(rs,ss)=>{let max=0,count=0,unknown=0;for(const ds of [...rs,...ss])for(const d of ds){if(!Number.isFinite(d)){unknown++;continue;}if(d>1e-8){max=Math.max(max,d);count++;}}return {maxDepthMm:max,penetratingSamples:count,unknownSamples:unknown};};
  const finish=(out,o,status)=>{if(report)Object.assign(report,{status,queries,reused,before:summarize(ringBase,spanBase),after:o===zero?summarize(ringBase,spanBase):summarize(ringBase.map((_,i)=>depths(i+1,o[i+1])),spanBase.map((_,i)=>spanDepths(i,o)))});if(report){report.queries=queries;report.reused=reused;}return out;};
  if(!offsets.some(o=>length(o)>1e-8)&&[...ringBase,...spanBase].every(d=>score(d)<1e-10))return finish(data,zero,'clear');
  const nonRegression=(before,after)=>after.every((v,j)=>Number.isFinite(v)&&Number.isFinite(before[j])&&Math.max(0,v)<=Math.max(0,before[j])+1e-6);
  // Try coherent translations of the two neighboring sections. End sections
  // remain pinned. Audit adjacent spans because they share the moved vertices.
  for(let pass=0;pass<2;pass++){
   let changed=false;
   for(let i=0;i<N;i++){
    const d=spanDepths(i,offsets);
    if(!d.every(Number.isFinite)||score(d)<1e-10)continue;
    const pts=spanPoints(i,offsets);let force=null,mag=0;
    for(let j=0;j<pts.length;j++)if(d[j]>1e-8){const v=push(pts[j]);if(v?.length===3&&v.every(Number.isFinite)&&length(v)>mag){force=v;mag=length(v);}}
    if(!force||mag<1e-6)continue;
    const ids=[i,i+1].filter(k=>k>0&&k<N),affected=[...new Set(ids.flatMap(k=>[k-1,k]))];
    const before=affected.reduce((n,k)=>n+score(spanDepths(k,offsets)),0)+ids.reduce((n,k)=>n+score(depths(k,offsets[k])),0);
    for(const step of [1,.5,.25]){
     const candidate=offsets.slice();
     for(const k of ids){const limit=6*Math.min(1,k/2,(N-k)/2),o=add(offsets[k],mul(force,Math.min(step,2*step/mag))),m=length(o);candidate[k]=m>limit?mul(o,limit/m):o;}
     const ds=affected.map(k=>spanDepths(k,candidate)),rs=ids.map(k=>depths(k,candidate[k]));
     if(!ds.every((v,j)=>nonRegression(spanBase[affected[j]],v))||!rs.every((v,j)=>nonRegression(depths(ids[j],zero[ids[j]]),v)))continue;
     const after=ds.reduce((n,v)=>n+score(v),0)+rs.reduce((n,v)=>n+score(v),0);
     if(after<before-1e-9){for(const k of ids)offsets[k]=candidate[k];changed=true;break;}
    }
   }if(!changed)break;
  }
  if(!offsets.some(o=>length(o)>1e-8))return finish(data,zero,'blocked');
  const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
  const baseline=quality(auditTopology(data));
  for(const amount of [1,.5,.25]){
   const out=data.slice(),map=(i,j)=>add(rings[i][j].slice(0,3),mul(offsets[i],amount));
   let ok=true;for(let i=1;i<N&&ok;i++){const base=depths(i,[0,0,0]),next=depths(i,mul(offsets[i],amount));ok=next.every((v,j)=>Number.isFinite(v)&&Math.max(0,v)<=Math.max(0,base[j])+1e-6);}
   if(!ok)continue;
   const scaled=offsets.map(o=>mul(o,amount));
   if(!spanBase.every((d,i)=>nonRegression(d,spanDepths(i,scaled))))continue;
   for(let i=0;i<N&&ok;i++)for(let j=0;j<S&&ok;j++){
    if(length(offsets[i])+length(offsets[i+1])<1e-8)continue;
    const k=(j+1)%S,pts=[map(i,j),map(i,k),map(i+1,j),map(i,k),map(i+1,k),map(i+1,j)],start=(i*S+j)*36;
    for(let t=0;t<6;t+=3){
     const n=cross(sub(pts[t+1],pts[t]),sub(pts[t+2],pts[t])),p0=Array.from(data.slice(start+t*6,start+t*6+3)),p1=Array.from(data.slice(start+(t+1)*6,start+(t+1)*6+3)),p2=Array.from(data.slice(start+(t+2)*6,start+(t+2)*6+3)),old=cross(sub(p1,p0),sub(p2,p0));
     if(length(n)<1e-7||dot(unit(n),unit(old))<-.15){ok=false;break;}
     const nn=unit(n);for(let v=0;v<3;v++){const off=start+(t+v)*6,ref=Array.from(data.slice(off+3,off+6)),chosenNormal=dot(nn,ref)>=.15?ref:nn;for(let axis=0;axis<3;axis++){out[off+axis]=pts[t+v][axis];out[off+3+axis]=chosenNormal[axis];}}
    }
   }
   if(ok&&quality(auditTopology(out)).every((v,i)=>v<=baseline[i]))return finish(out,scaled,'corrected');
  }return finish(data,zero,'blocked');
 }
 function mesh(b,segments=12,sides=10,push=null,mechanics=false){
  if(b.nuchalNodes)return nuchalMesh(b,segments,sides);
  const s=state(b),q=bandMechanics(b).crossSectionScale,bow=b.bow*Math.max(.2,Math.min(1.3,1-s.strain)),rings=[];
  for(let i=0;i<=segments;i++){const t=i/segments,center=add(add(s.a,mul(s.d,t)),mul(s.v,bow*Math.sin(Math.PI*t))),tangent=unit(add(s.d,mul(s.v,bow*Math.PI*Math.cos(Math.PI*t)))),v=unit(sub(s.v,mul(tangent,dot(s.v,tangent)))),w=unit(cross(tangent,v)),flare=.88+.12*Math.sin(Math.PI*t)**2,scale=elasticScale(q,t),section=visualSection(b,t),profile=b.surfaceProfile,profileScale=profile?1+(scale-1)*Math.min(1,t*5,(1-t)*5):scale,profileFlare=profile?(profile.continuous?1:1-.10*Math.sin(Math.PI*t)**2):flare,width=profile?((1-t)*profile.widthA+t*profile.widthB)*profileScale*profileFlare:b.width*scale*flare*section.width,depth=profile?((1-t)*profile.depthA+t*profile.depthB)*profileScale*profileFlare:b.depth*scale*(.70+.30*Math.sin(Math.PI*t)**2)*section.depth;
   const [X,Y]=attachmentAxes(b,t,v,w);rings.push(Array.from({length:sides},(_,j)=>{const a=2*Math.PI*j/sides,x=Math.cos(a),y=Math.sin(a),pos=add(center,add(mul(X,depth*x),mul(Y,width*y))),normal=unit(add(mul(X,x/depth),mul(Y,y/width)));return [...pos,...normal];}));
  }
  // C24: the collision and mechanics paths share the same fitted endpoints.
  // Never trade improved attachment for new interior penetration or worse topology.
  const fitted=conformPackedRings(b,rings);
  if(fitted!==rings){
   const quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
   let accept=true;
   if(push||mechanics){
    const base=quality(auditTopology(packBandRings(rings,s,segments,sides)));
    accept=quality(auditTopology(packBandRings(fitted,s,segments,sides))).every((x,i)=>x<=base[i]);
    if(accept&&typeof push?.penetration==='function'){
     for(let i=1;i<segments&&accept;i++)for(let j=0;j<sides&&accept;j++){
      const before=push.penetration(rings[i][j].slice(0,3)),after=push.penetration(fitted[i][j].slice(0,3));
      accept=Number.isFinite(before)&&Number.isFinite(after)&&Math.max(0,after)<=Math.max(0,before)+1e-6;
     }
    }
   }
   if(accept)for(let i=0;i<rings.length;i++)rings[i]=fitted[i];
   else for(const f of b.attachmentFrames||[])if(f?.lastFootprint==='fitted')f.lastFootprint='contact-fallback';
  }
  const audited=typeof push?.penetration==='function';
  const original=audited?rings.map(r=>r.map(p=>p.slice())):null;
  const routed=audited&&(['ACL','PCL'].includes(b.id)||(b.candidateOnly===true&&['PCL-AL','PCL-PM'].includes(b.id)))?cruciateRoute(rings,push,s):null;
  if(push)correctRings(rings,push,b);
  if(audited){
   const corrected=chooseSafeCorrection(original,rings,routed,push,s,segments,sides,(/^(SP\d+-|R\d+-)/.test(b.id)&&s.L<=25),b);
   return mechanics?preserveRoutedVolume(b,corrected,push,s,segments,sides):corrected;
  }
  return packBandRings(rings,s,segments,sides);
 }
 function vertices(list,pushFor=null,mechanics=false){const data=new Float32Array(list.length*260*18);let offset=0;for(const b of list){const part=mesh(b,12,10,pushFor?pushFor(b):null,mechanics);data.set(part,offset);offset+=part.length;}return data;}
 function diagnostics(list){return list.map(b=>{const s=state(b);return {id:b.id,name:b.name,side:b.side,bones:b.bones,from:b.A.now.slice(),to:b.B.now.slice(),restLengthMm:b.restLength,lengthMm:s.L,strain:s.strain,registrationMm:b.registrationMm};});}

// Stage 2: original experimental elbow ligament geometry. All lengths are mm.
// The annular ligament is a C-shaped band fixed to the ulna, not the spinning radius.
function createElbows(bones,vertices,anchor){
 const bands=[],rings=[],errors=[];
 const points=id=>{const out=[],first=bones[id][6]*6,last=(bones[id+1]?.[6]??vertices.length/6)*6;for(let i=first;i<last;i+=6)out.push([vertices[i],vertices[i+1],vertices[i+2]]);return out;};
 const mean=p=>p[0].map((_,k)=>p.reduce((s,x)=>s+x[k],0)/p.length);
 const slice=(p,z,lo,hi)=>p.filter(q=>q[2]>=z+lo&&q[2]<=z+hi);
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const extreme=(p,f)=>p.reduce((a,b)=>f(b)>f(a)?b:a);
 for(const side of [{name:'left',s:1,h:77,u:99,r:90},{name:'right',s:-1,h:172,u:193,r:154}]){
  const local=[],localRings=[];
  try{
   if(!/humerus/i.test(bones[side.h][0])||!/ulna/i.test(bones[side.u][0])||!/radius/i.test(bones[side.r][0]))throw Error('Elbow bone mapping');
   const hp=points(side.h),up=points(side.u),rp=points(side.r);
   const rz=extreme(rp,p=>p[2])[2],hz=extreme(hp,p=>-p[2])[2];
   const head=slice(rp,rz,-9,0),shaft=slice(rp,rz,-42,-20),distal=slice(hp,hz,0,35),prox=slice(up,rz,-28,20);
   if([head,shaft,distal,prox].some(p=>p.length<3))throw Error('Elbow registration slices');
   const C=mean(head),ax=unit(sub(C,mean(shaft))),U=mean(prox),toward=sub(U,C),e=unit(sub(toward,mul(ax,dot(toward,ax)))),f=unit(cross(ax,e));
   if(Math.abs(dot(e,ax))>.05)throw Error('Elbow radial frame');
   const radii=head.map(p=>{const d=sub(p,C);return length(sub(d,mul(ax,dot(d,ax))));}).sort((a,b)=>a-b);
   const R=clamp(radii[Math.floor(.92*(radii.length-1))]+1.7,7,18),arc=[];
   for(let i=0;i<=20;i++){const t=(48+264*i/20)*Math.PI/180;arc.push(add(C,add(mul(e,R*Math.cos(t)),mul(f,R*Math.sin(t)))));}
   const na=nearest(bones,vertices,side.u,arc[0]),nb=nearest(bones,vertices,side.u,arc[20]);
   arc[0]=na.point;arc[20]=nb.point;
   const path=arc.map(p=>anchor(side.u,p)),axis=anchor(side.u,add(C,ax)),origin=anchor(side.u,C);
   const ring={id:'AL',name:'Кольцевая связка лучевой кости',side:side.name,bones:[side.u,side.u],path,axis,origin,width:3.1,depth:1.15,registrationMm:[na.distance,nb.distance],restLength:arc.slice(1).reduce((s,p,i)=>s+length(sub(p,arc[i])),0)};
   localRings.push(ring);
   const med=extreme(distal,p=>-side.s*p[0]),lat=extreme(distal,p=>side.s*p[0]);
   // Coronoid and olecranon attachment seeds are refined to the actual ulnar surface.
   const medial=mul(e,7),ant=[0,-8,-13],post=[0,10,5],crest=add(mul(e,3),[0,6,-21]);
   const cor=add(C,add(medial,ant)),ole=add(C,add(medial,post)),sup=add(C,crest);
   function band(id,name,aId,aSeed,bId,bSeed,width,depth,bow=0,soft=false){
    const a=nearest(bones,vertices,aId,aSeed),b=soft?{point:bSeed,distance:0}:nearest(bones,vertices,bId,bSeed);
    const restLength=length(sub(b.point,a.point));if(restLength<2||restLength>100)throw Error('Elbow band length '+id);
    const A=anchor(aId,a.point),B=anchor(bId,b.point),ref=anchor(aId,add(a.point,[0,0,10]));
    local.push({id,name,side:side.name,A,B,axis:ref,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance],softTissueEndpoint:soft});
   }
   band('UCL-A','Локтевая коллатеральная — передний пучок',side.h,med,side.u,cor,3.8,1.3,1.5);
   band('UCL-P','Локтевая коллатеральная — задний пучок',side.h,med,side.u,ole,3.0,1.2,2);
   band('LUCL','Латеральная локтевая коллатеральная',side.h,lat,side.u,sup,3,1.4,2);
   band('RCL','Лучевая коллатеральная',side.h,lat,side.u,arc[10],3.7,1.25,1,true);
   bands.push(...local);rings.push(...localRings);
  }catch(error){errors.push({side:side.name,message:String(error.message||error)});}
 }
 return {bands,rings,errors};
}
function ringMesh(b){
 const p=b.path.map(a=>a.now),ax=unit(sub(b.axis.now,b.origin.now)),N=10,rings=[];
 for(let i=0;i<p.length;i++){
  const t=unit(sub(p[Math.min(p.length-1,i+1)],p[Math.max(0,i-1)])),v=unit(sub(ax,mul(t,dot(ax,t)))),w=unit(cross(t,v));
  rings.push(Array.from({length:N},(_,j)=>{const a=2*Math.PI*j/N,x=Math.cos(a),y=Math.sin(a),q=add(p[i],add(mul(v,b.width*x),mul(w,b.depth*y))),n=unit(add(mul(v,x/b.width),mul(w,y/b.depth)));return [...q,...n];}));
 }
 const fitted=conformPackedRings({...b,A:b.path[0],B:b.path[b.path.length-1]},rings);
 for(let i=0;i<rings.length;i++)rings[i]=fitted[i];
 const out=[];
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const k=(j+1)%N,A=rings[i][j],B=rings[i+1][j],C=rings[i+1][k],D=rings[i][k];out.push(...A,...D,...B,...D,...C,...B);}
 for(const i of [0,p.length-1]){const n=unit(i===0?sub(p[0],p[1]):sub(p[i],p[i-1]));for(let j=0;j<N;j++){const a=[...rings[i][j].slice(0,3),...n],z=[...rings[i][(j+1)%N].slice(0,3),...n];out.push(...p[i],...n,...(i===0?z:a),...(i===0?a:z));}}
 return out;
}
function elbowVertices(group,pushFor=null,mechanics=false){const count=group.bands.length*260+group.rings.reduce((n,b)=>n+20*b.path.length,0);const data=new Float32Array(count*18);let offset=0;for(const b of group.bands){const part=mesh(b,12,10,pushFor?pushFor(b):null,mechanics);data.set(part,offset);offset+=part.length;}for(const b of group.rings){const part=ringMesh(b);data.set(part,offset);offset+=part.length;}return data;}
function elbowDiagnostics(group){
 return [...diagnostics(group.bands),...group.rings.map(b=>{const p=b.path.map(a=>a.now),L=p.slice(1).reduce((s,q,i)=>s+length(sub(q,p[i])),0);return {id:b.id,name:b.name,side:b.side,bones:b.bones,from:p[0].slice(),to:p[p.length-1].slice(),restLengthMm:b.restLength,lengthMm:L,strain:L/b.restLength-1,registrationMm:b.registrationMm,path:p.map(q=>q.slice())};})];
}


// Stage 3 — experimental TMJ bands; independent bilateral registration to existing bones.
// The outer oblique and inner horizontal parts of the lateral ligament are distinct.
function createJaw(bones,vertices,anchor,centers){
 const bands=[],errors=[];
 for(const side of [{name:'left',s:1,t:94,c:centers[1]},{name:'right',s:-1,t:188,c:centers[0]}]){
  try{
   if(!/temporal/i.test(bones[side.t][0])||!/mandible/i.test(bones[102][0])||!/sphenoid/i.test(bones[196][0]))throw Error('TMJ bone mapping');
   const p=(x,y,z)=>add(side.c,[side.s*x,y,z]);
   const specs=[
    ['TMJ-OO','Латеральная ВНЧС — наружный косой пучок',side.t,p(10,-10,5),p(7,1,-10),3.7,1.1,1.2],
    ['TMJ-IH','Латеральная ВНЧС — внутренний горизонтальный пучок',side.t,p(10,-9,4),p(7,0,-1),2.2,.9,.4],
    ['STML','Шилонижнечелюстная связка',side.t,p(-10,19,-20),p(1,-10,-55),3.1,.85,3],
    ['SPML','Клиновидно-нижнечелюстная связка',196,p(-14,1,-10),p(-11,-15,-37),3.4,.8,2]
   ];
   for(const [id,name,from,seedA,seedB,width,depth,bow] of specs){
    const a=nearest(bones,vertices,from,seedA),b=nearest(bones,vertices,102,seedB),L=length(sub(b.point,a.point));
    if(L<2||L>100)throw Error('TMJ length '+id);
    // Reference axis lies on the source frame, not world coordinates after posing.
    const A=anchor(from,a.point),B=anchor(102,b.point),axis=anchor(from,add(a.point,[side.s*10,0,0]));
    bands.push({id,name,side:side.name,A,B,axis,bones:[from,102],restLength:L,width,depth,bow,registrationMm:[a.distance,b.distance]});
   }
  }catch(error){errors.push({side:side.name,message:String(error.message||error)});}
 }
 return {bands,errors};
}


// Stage 4: simplified hip bands. Seeds in the current skeleton's mm frame.
// Each endpoint is registered independently; failures are reported, never fatal.
function createHips(bones,vertices,anchor,centers){
 const bands=[],errors=[];
 for(const side of [{name:'left',s:1,p:101,f:74,c:centers[0]},{name:'right',s:-1,p:0,f:169,c:centers[1]}]){
  if(!/hip bone/i.test(bones[side.p]?.[0]||'')||!/femur/i.test(bones[side.f]?.[0]||'')){errors.push({side:side.name,message:'Hip bone mapping'});continue;}
  const p=(x,y,z)=>add(side.c,[side.s*x,y,z]);
  const specs=[
   ['ILFL-S','Подвздошно-бедренная — верхний пучок',p(-7,-29,35),p(31,-13,-13),6,1.8,4,false],
   ['ILFL-I','Подвздошно-бедренная — нижний пучок',p(-9,-27,34),p(19,-17,-39),5,1.7,4,false],
   ['PFL','Лобково-бедренная',p(-23,-24,-10),p(17,-15,-35),4,1.5,4,false],
   ['ISFL','Седалищно-бедренная',p(-15,24,-10),p(27,21,-14),5,1.6,5,false],
   ['LT','Связка головки бедренной кости',p(-17,0,-15),p(-18,1,0),3,1.6,1,false],
   ['TAL','Поперечная связка вертлужной впадины',p(-14,-14,-16),p(-9,14,-16),3.7,1.4,1,true]
  ];
  for(const [id,name,aSeed,bSeed,width,depth,bow,fixed] of specs){
   try{
    const target=fixed?side.p:side.f,a=nearest(bones,vertices,side.p,aSeed),b=nearest(bones,vertices,target,bSeed);
    const restLength=length(sub(b.point,a.point));if(restLength<2||restLength>110)throw Error('Hip band length '+id);
    const A=anchor(side.p,a.point),B=anchor(target,b.point),axis=anchor(side.p,add(a.point,[0,0,10]));
    bands.push({id,name,side:side.name,A,B,axis,bones:[side.p,target],width,depth,bow,restLength,registrationMm:[a.distance,b.distance]});
   }catch(error){errors.push({side:side.name,id,message:String(error.message||error)});}
  }
 }
 return {bands,errors};
}


// Stage 5: simplified ankle and hindfoot bands from bone-local bounding landmarks.
// The medial arch and subtalar bones are rigid relative to each other in the current rig.
// Coordinates are approximate surface seeds, not segmented clinical attachment footprints.
function createAnkles(bones,vertices,anchor,footIds){
 const bands=[],errors=[];
 for(const side of [{name:'left',s:1,t:95,f:75,ids:footIds[0]},{name:'right',s:-1,t:189,f:170,ids:footIds[1]}]){
  const lookup=re=>side.ids.find(id=>re.test(bones[id]?.[0]||''));
  const tal=lookup(/\btalus\b/i),cal=lookup(/\bcalcaneus\b/i),nav=lookup(/navicular/i),cub=lookup(/cuboid/i);
  if(!/tibia/i.test(bones[side.t]?.[0]||'')||!/fibula/i.test(bones[side.f]?.[0]||'')||[tal,cal,nav,cub].some(x=>x==null)){
   errors.push({side:side.name,message:'Ankle bone mapping',tal,cal,nav,cub});continue;
  }
  // x: medial to lateral; y: anterior to posterior; z: inferior to superior.
  const seed=(id,x,y,z)=>{const a=bones[id][2],b=bones[id][3],u=side.s===1?x:1-x;return [a[0]+u*(b[0]-a[0]),a[1]+y*(b[1]-a[1]),a[2]+z*(b[2]-a[2])];};
  const t=side.t,f=side.f;
  const specs=[
   ['ATFL','Передняя таранно-малоберцовая',f,[.55,.12,.026],tal,[.95,.13,.58],3.7,1.3,1.5],
   ['CFL','Пяточно-малоберцовая',f,[.75,.28,.009],cal,[.96,.57,.45],2.7,1.3,2],
   ['PTFL','Задняя таранно-малоберцовая',f,[.28,.82,.035],tal,[.88,.91,.62],3.6,1.4,1.5],
   ['TNL','Большеберцово-ладьевидная',t,[.08,.12,.035],nav,[.18,.72,.72],4,1.3,2],
   ['TCL','Большеберцово-пяточная',t,[.06,.48,.012],cal,[.12,.28,.75],4.6,1.4,2],
   ['STTL','Поверхностная задняя большеберцово-таранная',t,[.08,.75,.023],tal,[.06,.89,.58],3.8,1.3,1.5],
   ['ATTL','Глубокая передняя большеберцово-таранная',t,[.21,.2,.025],tal,[.06,.24,.68],3.1,1.5,1],
   ['PTTL','Глубокая задняя большеберцово-таранная',t,[.23,.7,.018],tal,[.08,.79,.64],4,1.6,1],
   ['AITFL','Передняя нижняя межберцовая',t,[.86,.13,.075],f,[.25,.13,.075],4.6,1.3,1],
   ['PITFL','Задняя нижняя межберцовая',t,[.87,.85,.063],f,[.25,.86,.06],4.5,1.4,1],
   ['TTFL','Поперечная межберцовая',t,[.85,.9,.025],f,[.17,.77,.038],3.5,1.5,1],
   ['SPR','Подошвенная пяточно-ладьевидная',cal,[.12,.16,.63],nav,[.23,.89,.14],5.4,1.9,2],
   ['SPL','Короткая подошвенная',cal,[.53,.2,.09],cub,[.52,.83,.08],5.2,1.5,1.5],
   ['BIF-N','Раздвоенная — пяточно-ладьевидная',cal,[.67,.08,.82],nav,[.85,.9,.75],3.4,1.2,1],
   ['BIF-C','Раздвоенная — пяточно-кубовидная',cal,[.77,.08,.77],cub,[.64,.9,.82],3.2,1.2,1]
  ];
  for(const [id,name,aId,aSeed,bId,bSeed,width,depth,bow] of specs){
   try{
    const a=nearest(bones,vertices,aId,seed(aId,...aSeed)),b=nearest(bones,vertices,bId,seed(bId,...bSeed));
    const restLength=length(sub(b.point,a.point));if(restLength<2||restLength>140)throw Error('Ankle band length '+id+' '+restLength.toFixed(2));
    const A=anchor(aId,a.point),B=anchor(bId,b.point),axis=anchor(aId,add(a.point,[side.s*10,0,0]));
    bands.push({id,name,side:side.name,A,B,axis,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance]});
   }catch(error){errors.push({side:side.name,id,message:String(error.message||error)});}
  }
 }
 return {bands,errors};
}


// Stage 6: approximate wrist and proper digital collateral bands.
// Carpal bones remain a rigid group in this rig; fingers use independent bone anchors.
function createHands(bones,vertices,anchor,handIds,fingerGroups){
 const bands=[],errors=[];
 const center=id=>mul(add(bones[id][2],bones[id][3]),.5);
 const half=(id,axis)=>bones[id][3].reduce((s,x,k)=>s+Math.abs(axis[k])*(x-bones[id][2][k])*.5,0);
 function emit(side,id,name,aId,bId,aSeed,bSeed,width,depth,bow,ref){
  try{
   const a=nearest(bones,vertices,aId,aSeed),b=nearest(bones,vertices,bId,bSeed),restLength=length(sub(b.point,a.point));
   if(restLength<.5||restLength>100)throw Error('Hand band length '+id+' '+restLength.toFixed(2));
   const A=anchor(aId,a.point),B=anchor(bId,b.point),axis=anchor(aId,add(a.point,mul(ref,10)));
   bands.push({id,name,side,A,B,axis,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance]});
  }catch(error){errors.push({side,id,message:String(error.message||error)});}
 }
 for(const side of [{name:'left',s:1,r:90,u:99,ids:handIds[0]},{name:'right',s:-1,r:154,u:193,ids:handIds[1]}]){
  const lookup=re=>side.ids.find(id=>re.test(bones[id]?.[0]||''));
  const sc=lookup(/scaphoid/i),lu=lookup(/lunate/i),tr=lookup(/triquetr/i),ca=lookup(/capitate/i);
  if([sc,lu,tr,ca].some(x=>x==null)){errors.push({side:side.name,message:'Carpal mapping',sc,lu,tr,ca});continue;}
  const distalBounds=new Map();for(const id of [side.r,side.u]){const minZ=bones[id][2][2],a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];for(let j=bones[id][6]*6;j<(bones[id+1]?.[6]??vertices.length/6)*6;j+=6){if(vertices[j+2]>minZ+18)continue;for(let k=0;k<3;k++){a[k]=Math.min(a[k],vertices[j+k]);b[k]=Math.max(b[k],vertices[j+k]);}}if(a.every(Number.isFinite))distalBounds.set(id,[a,b]);}const seed=(id,x,y,z)=>{const [a,b]=distalBounds.get(id)||[bones[id][2],bones[id][3]],u=side.s===1?x:1-x;const h=distalBounds.has(id)?Math.min(1,z*14):z;return [a[0]+u*(b[0]-a[0]),a[1]+y*(b[1]-a[1]),a[2]+h*(b[2]-a[2])];};
  const r=side.r,u=side.u;
  // y=- anterior/palmar, y=+ dorsal in the existing rest pose.
  const specs=[
   ['RSC','Луче-ладьевидно-головчатая',r,[.85,.12,.02],ca,[.65,.08,.68],3.7,1.1,2],
   ['LRL','Длинная луче-полулунная',r,[.62,.08,.016],lu,[.4,.08,.3],3.2,1.1,1],
   ['SRL','Короткая луче-полулунная',r,[.22,.13,.009],lu,[.24,.15,.85],2.7,1,1],
   ['DRC','Тыльная лучезапястная',r,[.75,.93,.018],tr,[.35,.93,.4],3.3,1.1,2],
   ['DIC','Тыльная межзапястная',tr,[.25,.95,.4],sc,[.78,.95,.35],2.7,.9,1],
   ['SL-D','Ладьевидно-полулунная — тыльная часть',sc,[.15,.85,.7],lu,[.85,.85,.7],2.1,.85,0],
   ['SL-V','Ладьевидно-полулунная — ладонная часть',sc,[.15,.15,.45],lu,[.85,.15,.45],1.8,.75,0],
   ['LT-D','Полулунно-трёхгранная — тыльная часть',lu,[.15,.85,.7],tr,[.85,.85,.7],2,.8,0],
   ['LT-V','Полулунно-трёхгранная — ладонная часть',lu,[.15,.15,.45],tr,[.85,.15,.45],1.8,.7,0],
   ['RCL-W','Лучевая коллатеральная запястья',r,[.95,.5,.005],sc,[.96,.5,.55],2.2,.9,1],
   ['DRUL','Тыльная лучелоктевая',r,[.05,.94,.02],u,[.85,.94,.015],2.5,.9,1],
   ['VRUL','Ладонная лучелоктевая',r,[.05,.06,.02],u,[.85,.06,.015],2.5,.9,1]
  ];
  for(const [id,name,a,b,c,d,w,h,bow] of specs)emit(side.name,id,name,a,c,seed(a,...b),seed(c,...d),w,h,bow,[side.s,0,0]);
  const groups=fingerGroups.filter(g=>g.side===side.name);
  if(groups.length!==5||groups.some(g=>g.met<0||g.ids.length<2)){errors.push({side:side.name,message:'Finger mapping'});continue;}
  for(let digit=0;digit<groups.length;digit++){
   const g=groups[digit],chain=[g.met,...g.ids];
   for(let j=0;j<chain.length-1;j++){
    const a=chain[j],b=chain[j+1],A=center(a),B=center(b),long=unit(sub(B,A));
    const lateral=unit(cross(long,[0,-1,0]));
    for(const sign of [-1,1]){
     const v=mul(lateral,sign),aSeed=add(add(A,mul(long,half(a,long)*.70)),mul(v,half(a,v)*.88)),bSeed=add(add(B,mul(long,-half(b,long)*.78)),mul(v,half(b,v)*.88));
     const joint=j===0?'MCP':g.ids.length===2?'IP':j===1?'PIP':'DIP';
     emit(side.name,'D'+(digit+1)+'-'+joint+'-'+(sign===1?'R':'U'),'Коллатеральная связка пальца '+(digit+1)+' '+joint,a,b,aSeed,bSeed,j===0?2:1.35,j===0?.8:.55,.6,v);
    }
   }
  }
 }
 return {bands,errors};
}


// Stage 7: shoulder-girdle bands, independent of legacy glenohumeral force model.
// Experimental bone-surface registration; no copied geometry or force constraints.
function createShoulders(bones,vertices,anchor){
 const bands=[],errors=[];
 function emit(side,id,name,aId,bId,aSeed,bSeed,width,depth,bow,ref){
  try{
   const a=nearest(bones,vertices,aId,aSeed),b=nearest(bones,vertices,bId,bSeed),restLength=length(sub(b.point,a.point));
   if(restLength<.5||restLength>100)throw Error('Shoulder band length '+id+' '+restLength.toFixed(2));
   const A=anchor(aId,a.point),B=anchor(bId,b.point),axis=anchor(aId,add(a.point,mul(ref,10)));
   bands.push({id,name,side,A,B,axis,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance]});
  }catch(error){errors.push({side,id,message:String(error.message||error)});}
 }
 for(const side of [{name:'left',s:1,c:60,sc:92},{name:'right',s:-1,c:167,sc:186}]){
  const rib=bones.findIndex(b=>new RegExp('^'+side.name+' first rib','i').test(b[0]));
  if(rib<0||!/clavicle/i.test(bones[side.c][0])||!/scapula/i.test(bones[side.sc][0])||!/sternum/i.test(bones[198][0])){errors.push({side:side.name,message:'Shoulder girdle mapping',rib});continue;}
  const c=side.c,sc=side.sc,s=side.s,p=(x,y,z)=>[x*s,y,z];
  const specs=[
   ['AC-S','Акромиально-ключичная — верхняя',c,sc,p(137,-66,1338),p(145,-63,1338),3.7,1.3,1],
   ['AC-I','Акромиально-ключичная — нижняя',c,sc,p(137,-66,1326),p(145,-63,1326),2.6,.9,.5],
   ['CC-C','Клювовидно-ключичная — коническая',sc,c,p(112,-88,1307),p(112,-80,1325),3.6,1.5,1.2],
   ['CC-T','Клювовидно-ключичная — трапециевидная',sc,c,p(125,-99,1308),p(128,-88,1325),4.4,1.6,1.4],
   ['CA','Клювовидно-акромиальная',sc,sc,p(126,-102,1308),p(151,-67,1333),4.9,1.3,3],
   ['SC-A','Передняя грудино-ключичная',198,c,p(13,-151,1317),p(24,-151,1321),4.5,1.4,1],
   ['SC-P','Задняя грудино-ключичная',198,c,p(13,-128,1320),p(24,-128,1321),4,1.3,1],
   ['COSTO','Рёберно-ключичная',rib,c,p(34,-130,1297),p(33,-130,1311),4.8,1.8,1]
  ];
  for(const [id,name,a,b,A,B,w,h,bow] of specs)emit(side.name,id,name,a,b,A,B,w,h,bow,[0,0,1]);
 }
 emit('midline','IC','Межключичная',60,167,[15,-139,1330],[-15,-139,1330],4,1.4,2,[0,0,1]);
 return {bands,errors};
}


// Stage 8: segmental proxies of the long spinal ligaments, not continuous anatomical sheets.
// Ordered C2..L5,S1. C0-C2 and ligamentum nuchae require separate geometry.
function createSpine(bones,vertices,anchor,chain){
 const bands=[],errors=[],bounds=new Map(),shared=new Map(),seams=new Map();
 if(chain.length!==24||!/axis/i.test(bones[chain[0]]?.[0]||'')||!/sacrum/i.test(bones[chain[23]]?.[0]||''))return {bands,errors:[{message:'Spinal level mapping'}]};
 for(const id of chain){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],pts=[];
  const first=bones[id][6]*6,last=(bones[id+1]?.[6]??vertices.length/6)*6;
  for(let i=first;i<last;i+=6){
   const p=[vertices[i],vertices[i+1],vertices[i+2]];
   // S1 only, not the inferior sacrum or sacral alae as a whole.
   if(id===chain[23]&&p[2]<bones[id][3][2]-28)continue;
   pts.push(p);for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
  }
  bounds.set(id,{min,max,pts});
 }
 // Select actual vertex within a local region; separate anterior body, arch and posterior processes.
 function landmark(id,kind,side,lower){
  let {min:a,max:b,pts}=bounds.get(id);if(id===chain[23]&&side===0){const cx=(a[0]+b[0])/2,central=pts.filter(p=>Math.abs(p[0]-cx)<=12);if(central.length>=8){pts=central;a=[0,1,2].map(k=>Math.min(...central.map(p=>p[k])));b=[0,1,2].map(k=>Math.max(...central.map(p=>p[k])));}}const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],cx=(a[0]+b[0])/2;
  const x=kind==='LF'?cx+side*dx*.19:kind==='ITL'?cx+side*dx*.44:cx;
  const y=a[1]+dy*({ALL:.04,PLL:.35,LF:.69,ISL:.85,SSL:.97,ITL:.54}[kind]);
  const z=a[2]+dz*((kind==='ALL'||kind==='PLL'||kind==='SSL')?.5:lower?.17:.83);
  let p=null,best=Infinity;
  for(const q of pts){
   const d=((q[0]-x)/Math.max(3,dx*.23))**2+((q[1]-y)/Math.max(3,dy*.20))**2+((q[2]-z)/Math.max(3,dz*.26))**2;
   if(d<best){best=d;p=q;}
  }
  if(!p||!p.every(Number.isFinite))throw Error('Missing spinal landmark '+id);
  return {point:p,distance:length(sub(p,[x,y,z]))};
 }
 // C25: both neighboring segments use one bone-owned cross section, with a
 // common tangent derived from adjacent vertebral landmarks in rest coordinates.
 function sharedSeam(kind,bone,center){
  const key=kind+':'+bone;if(seams.has(key))return seams.get(key);
  const i=chain.indexOf(bone),a=landmark(chain[Math.max(0,i-1)],kind,0,false).point,z=landmark(chain[Math.min(chain.length-1,i+1)],kind,0,true).point;
  let T=unit(sub(z,a));if(length(T)<.5)T=[0,0,-1];
  let X=unit(sub([0,1,0],mul(T,T[1])));if(length(X)<.5)X=unit(sub([1,0,0],mul(T,T[0])));
  const Y=unit(cross(T,X)),seam={center,x:anchor(bone,add(center.rest,X)),y:anchor(bone,add(center.rest,Y))};
  seams.set(key,seam);return seam;
 }
 function emit(i,kind,name,side,width,depth,bow){
  const aId=chain[i],bId=chain[i+1],id='SP'+(i+2)+'-'+kind+(side===0?'':side>0?'-L':'-R'),region=i<6?'cervical':i<18?'thoracic':'lumbar';
  try{
   const a=landmark(aId,kind,side,true),b=landmark(bId,kind,side,false),restLength=length(sub(b.point,a.point));
   if(restLength<.5||restLength>100||a.distance>25||b.distance>25)throw Error('Spinal registration '+id+' '+restLength.toFixed(2)+' mm; residual '+a.distance.toFixed(1)+'/'+b.distance.toFixed(1));
   const continuous=kind==='ALL'||kind==='PLL'||kind==='SSL';
   function jointAnchor(bone,point){if(!continuous)return anchor(bone,point);const key=kind+':'+bone;if(!shared.has(key)){
    // ALL sits on the anterior body, not with its centre buried in the cortex.
    let p=point;if(kind==='ALL'){const q=bounds.get(bone),half=Math.max(4,Math.min(11,(q.max[0]-q.min[0])*.16)),near=q.pts.filter(v=>Math.abs(v[0]-point[0])<=half+1&&Math.abs(v[2]-point[2])<=3);const y=near.reduce((m,v)=>Math.min(m,v[1]),point[1]);p=[point[0],Math.min(point[1],y)-1.5,point[2]];}
    shared.set(key,anchor(bone,p));}return shared.get(key);}
   const A=jointAnchor(aId,a.point),B=jointAnchor(bId,b.point),axis=anchor(aId,add(a.point,[0,10,0]));
   const size=bone=>{const q=bounds.get(bone);return q.max[0]-q.min[0];},clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
   const widthAt=bone=>kind==='ALL'?clamp(size(bone)*.16,4,11):kind==='PLL'?clamp(size(bone)*.095,2.4,6):kind==='LF'?clamp(size(bone)*.085,2.7,6):kind==='SSL'?clamp(size(bone)*.035,1.3,2.7):width;
   const h=kind==='LF'?clamp(1.05+(.9*Math.max(0,i-5)/17),1.05,2.1):kind==='ALL'?1.2:kind==='PLL'?.85:depth;
   const depthAt=bone=>kind==='SSL'?1.05*(chain.indexOf(bone)<6?.65:chain.indexOf(bone)<18?.85:1):h;
   const surfaceProfile={kind,continuous,widthA:widthAt(aId),widthB:widthAt(bId),depthA:depthAt(aId),depthB:depthAt(bId)};
   const sharedSeams=continuous?[sharedSeam(kind,aId,A),sharedSeam(kind,bId,B)]:null;
   bands.push({id,name,side:side===0?'midline':side>0?'left':'right',region,A,B,axis,bones:[aId,bId],width,depth,bow:continuous?0:bow,restLength:length(sub(B.rest,A.rest)),registrationMm:[a.distance,b.distance],surfaceProfile,sharedSeams});
  }catch(error){errors.push({id,region,message:String(error.message||error)});}
 }
 for(let i=0;i<chain.length-1;i++){
  const scale=i<6?.65:i<18?.85:1;
  emit(i,'ALL','Передняя продольная связка',0,8*scale,1.3,1);
  emit(i,'PLL','Задняя продольная связка',0,4.2*scale,1.05,.5);
  emit(i,'ISL','Межостистая связка',0,2.4*scale,1.8*scale,.5);
  for(const s of [-1,1])emit(i,'LF','Жёлтая связка',s,4*scale,1.45*scale,.5);
  if(i>=5&&i<22)emit(i,'SSL','Надостистая связка',0,2.2*scale,1.05,.6);
  if(i>=6&&i<22)for(const s of [-1,1])emit(i,'ITL','Межпоперечная связка',s,1.9*scale,.85,.7);
 }
 return {bands,errors};
}


// Stage 9: experimental craniovertebral and pelvic bands.
// Local anatomical seed regions, not medical-grade attachment footprints.
function createAxialEnds(bones,vertices,anchor){
 const bands=[],errors=[],occ=bones.findIndex(b=>/^occipital bone$/i.test(b[0])),atlas=23,axisId=24,sac=195,coc=199,L5=15;
 if(occ<0||!/atlas/i.test(bones[atlas]?.[0]||'')||!/axis/i.test(bones[axisId]?.[0]||'')||!/coccyx/i.test(bones[coc]?.[0]||''))return {bands,errors:[{message:'Axial mapping',occ,atlas,axisId,sac,coc}]};
 const seed=(id,x,y,z)=>{const a=bones[id][2],b=bones[id][3];return [a[0]+x*(b[0]-a[0]),a[1]+y*(b[1]-a[1]),a[2]+z*(b[2]-a[2])];};
 // Restrict attachment selection on large bones to the region adjacent to the other bone.
 const nearestLocal=(id,p,restrict)=>{
  let best=Infinity,point=null;
  for(let i=bones[id][6]*6;i<(bones[id+1]?.[6]??vertices.length/6)*6;i+=6){
   const q=[vertices[i],vertices[i+1],vertices[i+2]];
   if(restrict&&!restrict(q))continue;
   const d=dot(sub(q,p),sub(q,p));if(d<best){best=d;point=q;}
  }
  if(!point||Math.sqrt(best)>25)throw Error('Axial landmark '+id+' residual '+Math.sqrt(best).toFixed(2));
  return {point,distance:Math.sqrt(best)};
 };
 function emit(region,side,id,name,aId,bId,aSeed,bSeed,width,depth,bow,ar=null,br=null){
  try{
   const a=nearestLocal(aId,aSeed,ar),b=nearestLocal(bId,bSeed,br),restLength=length(sub(b.point,a.point));
   if(restLength<.5||restLength>180)throw Error('Axial band length '+id+' '+restLength.toFixed(2));
   const A=anchor(aId,a.point),B=anchor(bId,b.point),axis=anchor(aId,add(a.point,[0,10,0]));
   bands.push({id,name,region,side,A,B,axis,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance]});
  }catch(error){errors.push({region,side,id,message:String(error.message||error)});}
 }
 const c=(id)=>seed(id,.5,.5,.5),aC=c(atlas),xC=c(axisId);
 const nearOcc=(x,y,z)=>[aC[0]+x,aC[1]+y,aC[2]+z];
 const lowOcc=q=>q[2]<aC[2]+35;
 const mid='midline',neck='upper-cervical',pelvis='pelvis';
 emit(neck,mid,'AAOM','Передняя атлантозатылочная мембрана',occ,atlas,nearOcc(0,-14,19),seed(atlas,.5,.04,.86),5,1.1,1,lowOcc);
 emit(neck,mid,'PAOM','Задняя атлантозатылочная мембрана',occ,atlas,nearOcc(0,20,19),seed(atlas,.5,.96,.85),5,1.1,1,lowOcc);
 emit(neck,mid,'AAAM','Передняя атлантоосевая мембрана',atlas,axisId,seed(atlas,.5,.04,.15),seed(axisId,.5,.10,.55),4,1.05,1);
 emit(neck,mid,'PAAM','Задняя атлантоосевая мембрана',atlas,axisId,seed(atlas,.5,.96,.15),seed(axisId,.5,.85,.58),4,1.05,1);
 emit(neck,mid,'APICAL','Связка верхушки зуба',axisId,occ,seed(axisId,.5,.25,.98),nearOcc(0,-10,17),1.2,.65,.3,null,lowOcc);
 emit(neck,mid,'TECT','Покровная мембрана',axisId,occ,seed(axisId,.5,.45,.56),nearOcc(0,-5,24),5.2,1.15,1,null,lowOcc);
 emit(neck,mid,'TAL-C1','Поперечная связка атланта',atlas,atlas,seed(atlas,.29,.45,.5),seed(atlas,.71,.45,.5),3.7,1.2,2);
 for(const s of [-1,1]){
  const side=s>0?'left':'right';
  emit(neck,side,'ALAR','Крыловидная связка',axisId,occ,seed(axisId,.5+s*.12,.3,.85),nearOcc(s*15,0,20),2.1,1.0,1,null,lowOcc);
 }
 // Nuchal ligament: retain occiput and C7 endpoints, and register the deep
 // septum to posterior midline landmarks of C1-C6. These are geometric proxies.
 emit(neck,mid,'NUCH','Выйная связка',occ,19,nearOcc(0,37,29),seed(19,.5,.98,.48),4.6,1.5,0,q=>q[2]<aC[2]+55);
 const nuchal=bands.find(b=>b.id==='NUCH');
 if(nuchal){
  const nodes=[nuchal.A],backRefs=[anchor(occ,add(nuchal.A.rest,[0,10,0]))];
  for(const id of [atlas,axisId,8,11,14,17]){
   const lo=bones[id][2],hi=bones[id][3],midX=(lo[0]+hi[0])/2;
   let best=Infinity,point=null;
   for(let i=bones[id][6]*6;i<(bones[id+1]?.[6]??vertices.length/6)*6;i+=6){
    const p=[vertices[i],vertices[i+1],vertices[i+2]];
    const cost=(p[0]-midX)**2*4+(p[1]-hi[1])**2+(p[2]-(lo[2]+hi[2])/2)**2*.15;
    if(cost<best){best=cost;point=p;}
   }
   if(!point)throw Error('Missing nuchal septum landmark '+id);
   nodes.push(anchor(id,point));backRefs.push(anchor(id,add(point,[0,10,0])));
  }
  nodes.push(nuchal.B);backRefs.push(anchor(19,add(nuchal.B.rest,[0,10,0])));nuchal.nuchalNodes=nodes;nuchal.nuchalBackRefs=backRefs;
 }
 for(const s of [-1,1]){
  const side=s>0?'left':'right',hip=s>0?101:0,mirror=x=>s>0?x:1-x,P=(id,x,y,z)=>seed(id,mirror(x),y,z);
  const a=P(sac,.81,.24,.78),p=P(sac,.79,.83,.76);const adjacent=(seed,s)=>add(nearestLocal(sac,seed,null).point,[s*8,0,0]);const inter=P(sac,.92,.55,.88);
  const specs=[
   ['SI-A','Передняя крестцово-подвздошная',sac,hip,a,adjacent(a,s),5,1.5,1],
   ['SI-P','Задняя крестцово-подвздошная',sac,hip,p,P(hip,.13,.89,.83),5.5,1.7,1],
   ['SI-I','Межкостная крестцово-подвздошная',sac,hip,inter,adjacent(inter,s),5,2,1],
   ['ST','Крестцово-бугорная',sac,hip,P(sac,.74,.85,.32),P(hip,.37,.73,.08),5.8,1.8,4],
   ['SS','Крестцово-остистая',sac,hip,P(sac,.74,.63,.24),P(hip,.25,.82,.32),4.3,1.4,2],
   ['IL-A','Подвздошно-поясничная — передний пучок',L5,hip,P(L5,.95,.45,.5),P(hip,.34,.64,.96),5,1.5,2],
   ['IL-P','Подвздошно-поясничная — задний пучок',L5,hip,P(L5,.92,.75,.5),P(hip,.24,.81,.94),4.5,1.4,2],
   ['SC-L','Латеральная крестцово-копчиковая',sac,coc,P(sac,.60,.6,.07),P(coc,.86,.5,.86),2,1,1]
  ];
  for(const [id,name,aId,bId,A,B,w,d,bow] of specs)emit(pelvis,side,id,name,aId,bId,A,B,w,d,bow);
 }
 emit(pelvis,mid,'SC-V','Передняя крестцово-копчиковая',sac,coc,add(seed(coc,.5,.12,.87),[0,0,6]),seed(coc,.5,.12,.87),3,1,1);
 emit(pelvis,mid,'SC-D','Задняя крестцово-копчиковая',sac,coc,seed(sac,.5,.82,.04),seed(coc,.5,.88,.87),3,1,1);
 emit(pelvis,mid,'PUB-S','Верхняя лобковая',101,0,seed(101,.04,.22,.35),seed(0,.96,.22,.35),3.5,1.2,1);
 emit(pelvis,mid,'PUB-I','Нижняя лобковая',101,0,seed(101,.04,.22,.19),seed(0,.96,.22,.19),3.5,1.2,1);
 return {bands,errors};
}


// Stage 10: thoracic bands registered in local rib/vertebral surface regions.
// No direct bone-to-sternum shortcut: sternocostal bands use blended costal cartilage anchors.
function createThorax(bones,vertices,anchor,thoracic,cartilageData){
 const bands=[],errors=[],cache=new Map();
 function pts(id){if(!cache.has(id)){const a=[];for(let i=bones[id][6]*6;i<(bones[id+1]?.[6]??vertices.length/6)*6;i+=6)a.push([vertices[i],vertices[i+1],vertices[i+2]]);cache.set(id,a);}return cache.get(id);}
 function nearestPoint(id,p,filter=()=>true){
  let best=Infinity,point=null;for(const q of pts(id)){if(!filter(q))continue;const d=dot(sub(q,p),sub(q,p));if(d<best){best=d;point=q;}}
  if(!point||Math.sqrt(best)>25)throw Error('Thorax landmark '+id+' residual '+Math.sqrt(best).toFixed(2));return {point,distance:Math.sqrt(best)};
 }
 const c=id=>mul(add(bones[id][2],bones[id][3]),.5);
 const ord=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
 function addBand(id,name,side,aId,bId,a,b,width,depth,bow,customB=null){
  const restLength=length(sub(b.point,a.point));if(restLength<.5||restLength>100)throw Error('Thorax length '+id+' '+restLength.toFixed(2));
  const A=anchor(aId,a.point),B=customB||anchor(bId,b.point);
  const fan=/-RAD(?:-S)?$|-SC-[AP]$|-CTS$/.test(id),d=unit(sub(b.point,a.point)),ref=fan?cross(d,[0,0,1]):[0,0,1],axis=anchor(aId,add(a.point,mul(length(ref)>.05?unit(ref):[0,1,0],10)));
  const cap=Math.max(.65,restLength*.6),w=Math.min(width,cap),h=Math.min(depth,Math.max(.45,restLength*.24)),stern=/-SC-[AP]$/.test(id);
  const surfaceProfile={kind:fan?'rib-fan':'rib-band',continuous:false,widthA:fan?w*(stern?1.12:.72):w*.8,widthB:fan?w*(stern?.78:1.16):w*.94,depthA:h,depthB:h};
  bands.push({id,name,side,A,B,axis,bones:[aId,bId],width,depth,bow,restLength,registrationMm:[a.distance,b.distance],surfaceProfile});
 }
 for(const side of ['left','right']){
  const sign=side==='left'?1:-1;
  for(let n=0;n<12;n++){
   const rib=bones.findIndex(b=>new RegExp('^'+side+' '+ord[n]+' rib','i').test(b[0])),v=thoracic[n];
   if(rib<0||v==null){errors.push({side,n:n+1,message:'Rib/vertebra mapping'});continue;}
   const C=c(v),rb=c(rib);
   // Rib head and neck seeds stay in the posterior half of the rib.
   const headSeed=[C[0]+sign*15,C[1]-10,C[2]+3];
   // Floating rib 12 has an oblique shaft: its head lies outside the posterior-half Y filter.
   // Keep the search on the medial, superior head region, not the free rib tip.
   const medial=sign>0?bones[rib][2][0]:-bones[rib][3][0],top=bones[rib][3][2];
   const headFilter=n===11?p=>sign*p[0]<=medial+12&&p[2]>=top-15:p=>p[1]>=rb[1];
   const r=(dx,dy,dz)=>add(headSeed,[sign*dx,dy,dz]);
   const specs=[['RAD','Лучистая связка головки ребра',v,r(0,-5,2),[-sign*5,-3,-5],3.2,1.05,1]];
   if(n>=1&&n<=8)specs.push(['RAD-S','Лучистая связка — верхний пучок',thoracic[n-1],r(0,-5,4),[-sign*4,-3,4],2.7,.9,1]);
   if(n<10){
    specs.push(['CT','Рёберно-поперечная',v,r(15,9,0),[-sign*8,5,0],3.2,1.2,1]);
    specs.push(['CTL','Латеральная рёберно-поперечная',v,r(25,14,0),[-sign*8,5,3],2.8,1,1]);
    if(n>0)specs.push(['CTS','Верхняя рёберно-поперечная',thoracic[n-1],r(16,7,5),[-sign*6,5,10],3.1,1,1.2]);
   }
   if(n===11)specs.push(['LC','Пояснично-рёберная',4,r(18,6,-3),[-sign*7,3,-15],3,1,1]);
   for(const [code,name,target,rSeed,offset,w,d,bow] of specs){
    const id='R'+(n+1)+'-'+code;
    try{const a=nearestPoint(rib,rSeed,n===11&&code==='LC'?p=>p[1]>=rb[1]:headFilter),b=nearestPoint(target,add(a.point,offset));addBand(id,name,side,rib,target,a,b,w,d,bow);}catch(error){errors.push({side,id,message:String(error.message||error)});}
   }
   // Ribs 2–7 have synovial sternocostal joints; first is synchondrosis.
   if(n>=1&&n<=6){
    const m=cartilageData.find(x=>x.bone===rib);
    for(const dir of [-1,1]){
     const id='R'+(n+1)+'-SC-'+(dir<0?'A':'P');
     try{
      if(!m)throw Error('Missing costal cartilage');
      const cp=[];for(let i=0;i<m.v.length;i+=4)if(m.v[i+3]>=.85)cp.push({p:m.rest?AnatomyCartilage.restPoint(m,i/4):m.v.slice(i,i+3),w:m.weights?m.weights[i/4]:m.v[i+3],index:i/4});
      if(!cp.length)throw Error('No medial cartilage vertices');
      const mid=cp.reduce((a,q)=>add(a,q.p),[0,0,0]).map(x=>x/cp.length);
      const target=add(mid,[sign*5,dir*5,0]);
      const q=cp.reduce((best,p)=>!best||length(sub(p.p,target))<length(sub(best.p,target))?p:best,null);
      const a=nearestPoint(198,add(q.p,[-sign*5,dir*2,0]));
      const ribA=anchor(rib,q.p),sternA=anchor(198,q.p),w=q.w;
      const B={rest:q.p.slice(),get now(){return m.rest?AnatomyCartilage.point(m,q.index):add(mul(ribA.now,1-w),mul(sternA.now,w));}};
      addBand(id,dir<0?'Передняя лучистая грудино-рёберная':'Задняя лучистая грудино-рёберная',side,198,rib,a,{point:q.p,distance:length(sub(q.p,target))},3.5,1.05,1,B);
      bands[bands.length-1].cartilageWeight=w;
     }catch(error){errors.push({side,id,message:String(error.message||error)});}
    }
   }
  }
 }
 return {bands,errors};
}


// Read-only discrete surface audit; excludes attachment-adjacent rings.
// Distances in mm. Negative signed distances indicate possible penetration.
// Missing fields, untested poses, and between-sample intersections are not cleared.
function auditBand(b, sample, ring=false, toleranceMm=0.5,push=null,mechanics=false){
 if(typeof sample!=='function'||!Number.isFinite(toleranceMm)||toleranceMm<0)throw Error('Invalid ligament audit configuration');
 const segments=ring?b.path.length-1:12,sides=10,data=ring?ringMesh(b):mesh(b,segments,sides,push,mechanics);
 let sampled=0,unknown=0,penetrating=0,maxDepthMm=0,deepestSample=null;const contactBones=new Map(),contactRings=new Map();
 // First and last strips and the end caps are deliberately omitted.
 for(let i=1;i<segments-1;i++)for(let j=0;j<sides;j++){
  const k=(i*sides+j)*36,p=data.slice(k,k+3);
  const hit=sample(p),d=hit&&typeof hit==='object'?hit.distanceMm:hit,boneId=hit&&typeof hit==='object'&&Number.isInteger(hit.boneId)?hit.boneId:null;
  if(!Number.isFinite(d)){unknown++;continue;}
  sampled++;if(d < -toleranceMm){
   penetrating++;const depth=-d;
   if(depth>maxDepthMm){maxDepthMm=depth;deepestSample={ringIndex:i,sideIndex:j,pointMm:p,boneId,depthMm:depth};}
   contactRings.set(i,Math.max(contactRings.get(i)||0,depth));
   if(boneId!==null){const prior=contactBones.get(boneId)||{boneId,samples:0,maxDepthMm:0};prior.samples++;prior.maxDepthMm=Math.max(prior.maxDepthMm,depth);contactBones.set(boneId,prior);}
  }
 }
 return {id:b.id,side:b.side,sampled,unknown,penetrating,maxDepthMm,toleranceMm,deepestSample,contactBones:[...contactBones.values()],contactRings:[...contactRings].map(([ringIndex,maxDepthMm])=>({ringIndex,maxDepthMm})),attachmentStripsExcluded:true};
}


// Read-only vertex proximity, not a triangle intersection or a contact force solver.
// A spatial hash bounds candidate searches to neighboring cells.
function proximityIndex(points,radius=2){
 if(!Number.isFinite(radius)||radius<=0||radius>10)throw Error('Invalid proximity radius');
 const cells=new Map(),cell=p=>p.map(x=>Math.floor(x/radius)),key=p=>p.join(',');
 let indexed=0;
 for(const v of points){
  if(!v||!Array.isArray(v.point)||v.point.length!==3||!v.point.every(Number.isFinite)||!['muscle','tendon-region'].includes(v.kind))continue;
  const k=key(cell(v.point));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(v);indexed++;
 }
 function nearest(p){
  if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return null;
  const c=cell(p);let best=radius*radius,result=null;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
   for(const v of cells.get(key([c[0]+i,c[1]+j,c[2]+k]))||[]){
    const d=dot(sub(v.point,p),sub(v.point,p));
    if(d<=best){best=d;result={distanceMm:Math.sqrt(d),kind:v.kind,mesh:v.mesh};}
   }
  }
  return result;
 }
 return {indexed,radius,nearest};
}
// Exact point-to-triangle distance for sampled posed tissue surfaces.
// Degenerate faces fall back to their edges; no signed penetration or force claims.
function pointTriangleDistance(p,a,b,c){
 const edge=(x,y)=>{const d=sub(y,x),l=dot(d,d),t=l>1e-16?Math.max(0,Math.min(1,dot(sub(p,x),d)/l)):0;const q=sub(p,add(x,mul(d,t)));return dot(q,q);};
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),aa=dot(ab,ab),bb=dot(ab,ac),cc=dot(ac,ac),det=aa*cc-bb*bb;
 if(det>1e-16){
  const u=(cc*dot(ap,ab)-bb*dot(ap,ac))/det,v=(aa*dot(ap,ac)-bb*dot(ap,ab))/det;
  if(u>=0&&v>=0&&u+v<=1){const q=sub(ap,add(mul(ab,u),mul(ac,v)));return Math.sqrt(dot(q,q));}
 }
 return Math.sqrt(Math.min(edge(a,b),edge(b,c),edge(c,a)));
}
// Bounded cache: never reuse an index across a changed pose, tissue revision or radius.
function createTissueIndexCache(limit=4){
 if(!Number.isInteger(limit)||limit<1||limit>8)throw Error('Invalid tissue cache limit');
 const entries=new Map();let builds=0,hits=0,evictions=0;
 return {
  get(key,build){
   if(typeof key!=='string'||typeof build!=='function')throw Error('Invalid tissue cache key');
   if(entries.has(key)){const value=entries.get(key);entries.delete(key);entries.set(key,value);hits++;return value;}
   const value=build();builds++;entries.set(key,value);
   if(entries.size>limit){entries.delete(entries.keys().next().value);evictions++;}
   return value;
  },
  clear(){entries.clear();},
  stats(){return {entries:entries.size,builds,hits,evictions,limit};}
 };
}
function triangleProximityIndex(triangles,radius=2){
 if(!Number.isFinite(radius)||radius<=0||radius>10)throw Error('Invalid proximity radius');
 const size=Math.max(4,radius),cell=p=>p.map(x=>Math.floor(x/size)),cells=new Map(),large=[];
 let indexed=0;
 for(const t of triangles){
  if(!t||!Array.isArray(t.points)||t.points.length!==3||!t.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!['muscle','tendon-region','mixed-region'].includes(t.kind))continue;
  const lo=cell([0,1,2].map(k=>Math.min(...t.points.map(p=>p[k]))-radius)),hi=cell([0,1,2].map(k=>Math.max(...t.points.map(p=>p[k]))+radius));
  indexed++;
  if(hi.reduce((n,x,k)=>n*(x-lo[k]+1),1)>512){large.push(t);continue;}
  for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){
   const key=i+','+j+','+k;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(t);
  }
 }
 function nearest(p){
  if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return null;
  let best=radius,result=null;
  for(const list of [cells.get(cell(p).join(','))||[],large])for(const t of list){
   const d=pointTriangleDistance(p,...t.points);
   if(d<=best){best=d;result={distanceMm:d,kind:t.kind,mesh:t.mesh};}
  }
  return result;
 }
 return {indexed,radius,nearest,surface:true,oversizedTriangles:large.length};
}
// On-demand clearance candidate; not a signed tissue collision or force solver.
// Keep end rings and caps, and reject any increase in sampled bone penetration.
function tissueClearance(b,data,index,boneDistance,clearanceMm=1){
 if(!index?.surface||typeof boneDistance!=='function'||!Number.isFinite(clearanceMm)||clearanceMm<=0||clearanceMm>index.radius)throw Error('Invalid tissue clearance configuration');
 const N=12,M=10,s=state(b);
 if(data.length!==260*18)throw Error('Unsupported band geometry');
 const original=Array.from({length:N+1},(_,i)=>Array.from({length:M},(_,j)=>{
  const k=i===N?((i-1)*M+j)*36+12:(i*M+j)*36;
  return Array.from(data.slice(k,k+6));
 }));
 const points=r=>r.slice(1,N-1).flat().map(p=>p.slice(0,3));
 const penalty=p=>{const h=index.nearest(p);return h?Math.max(0,clearanceMm-h.distanceMm):0;};
 const baseline=points(original),bones=baseline.map(boneDistance);
 const score=r=>{let count=0,worst=0,sum=0;for(const p of points(r)){const v=penalty(p);if(v>1e-8){count++;worst=Math.max(worst,v);sum+=v*v;}}return {count,worst,sum};};
 const before=score(original),quality=q=>[q.invalid,q.degenerate,q.boundaryEdges,q.nonmanifoldEdges,q.inconsistentEdges,q.nonUnitNormals,q.reversedNormals];
 const baselineQuality=quality(auditTopology(data));
 let best=data,bestScore=before,bestRings=original;
 const focused=b.id==='UCL-P',attempts={evaluated:0,rejectedTissue:0,rejectedBone:0,rejectedTopology:0,accepted:0};
 const result=status=>({data:best,before,after:bestScore,status,maxExtraDisplacementMm:2,focusedSearch:focused,attempts,clinicalValidated:false});
 if(!index.indexed||bones.some(d=>!Number.isFinite(d)))return result('unavailable');
 if(!before.count)return result('already-clear');
 for(let pass=0;pass<(focused?3:2)&&bestScore.count;pass++){
  let worst=0,ring=0,contact=null;
  for(let i=1;i<N-1;i++)for(const p of bestRings[i]){const v=penalty(p.slice(0,3));if(v>worst){worst=v;ring=i;contact=p.slice(0,3);}}
  if(!ring)break;
  const start=bestRings,transverse=unit(cross(s.u,s.v));
  const dirs=[s.v,mul(s.v,-1),transverse,mul(transverse,-1)];
  if(focused){
   // Prefer measured local clearance improvement, including oblique directions.
   const gradient=[0,1,2].map(k=>{const a=contact.slice(),z=contact.slice();a[k]+=.15;z[k]-=.15;return penalty(z)-penalty(a);});
   if(gradient.every(Number.isFinite)&&length(gradient)>1e-8)dirs.unshift(unit(gradient));
   for(const x of [-1,1])for(const y of [-1,1])dirs.push(unit(add(mul(s.v,x),mul(transverse,y))));
   dirs.push(s.u,mul(s.u,-1));
  }
  for(const direction of dirs)for(const amount of (focused?[.125,.25,.5,1,2]:[.5,1,2]))for(const spread of (focused?[1.25,2.5,4]:[2.5])){
   attempts.evaluated++;
   const candidate=original.map((r,i)=>{
    if(i===0||i===N)return r.map(p=>p.slice());
    const previous=sub(start[i][0].slice(0,3),r[0].slice(0,3));
    const weight=Math.exp(-Math.pow((i-ring)/spread,2))*Math.min(1,i/2,(N-i)/2);
    let offset=add(previous,mul(direction,amount*weight)),d=length(offset);
    if(d>2)offset=mul(offset,2/d);
    return r.map(p=>[...add(p.slice(0,3),offset),...p.slice(3)]);
   });
   const q=score(candidate);
   if(q.count>bestScore.count||q.worst>bestScore.worst+1e-8||q.sum>=bestScore.sum-1e-8){attempts.rejectedTissue++;continue;}
   if(points(candidate).some((p,i)=>{const d=boneDistance(p);return !Number.isFinite(d)||d>bones[i]+1e-6;})){attempts.rejectedBone++;continue;}
   for(let i=1;i<N;i++)for(let j=0;j<M;j++){
    const p=candidate[i][j],a=sub(candidate[i+1][j].slice(0,3),candidate[i-1][j].slice(0,3)),c=sub(candidate[i][(j+1)%M].slice(0,3),candidate[i][(j+M-1)%M].slice(0,3)),n=cross(a,c);
    if(length(n)>1e-8){const v=unit(n);p.splice(3,3,...(dot(v,p.slice(3))<0?mul(v,-1):v));}
   }
   const packed=packBandRings(candidate,s,N,M);
   if(!quality(auditTopology(packed)).every((v,i)=>v<=baselineQuality[i])){attempts.rejectedTopology++;continue;}
   best=packed;bestScore=q;bestRings=candidate;attempts.accepted++;
  }
  if(bestRings===start)break;
 }
 return result(best===data?'no-safe-improvement':'improved');
}
function bandProximity(b,index,ring=false,push=null,mechanics=false){
 const segments=ring?b.path.length-1:12,sides=10,data=ring?ringMesh(b):mesh(b,segments,sides,push,mechanics);
 let sampled=0,nearMuscle=0,nearTendon=0,nearMixed=0,minDistanceMm=null;const nearbyMeshes=new Set();
 for(let i=1;i<segments-1;i++)for(let j=0;j<sides;j++){
  const k=(i*sides+j)*36,p=data.slice(k,k+3),hit=index.nearest(p);sampled++;
  if(!hit)continue;
  if(hit.kind==='tendon-region')nearTendon++;else if(hit.kind==='mixed-region')nearMixed++;else nearMuscle++;
  if(hit.mesh)nearbyMeshes.add(hit.mesh);
  minDistanceMm=minDistanceMm===null?hit.distanceMm:Math.min(minDistanceMm,hit.distanceMm);
 }
 return {sampled,nearMuscle,nearTendon,nearMixed,minDistanceMm,nearbyMeshes:[...nearbyMeshes],attachmentStripsExcluded:true,vertexProximityOnly:!index.surface,sampledSurfaceDistance:!!index.surface};
}

// Single packed CPU buffer, exact pose keys, no duplicate per-band mesh cache.
// Ranges are in Float32 elements; topology/order changes force a full rebuild.
// MP36: cache only deterministic no-penetration contact audits; temporal correction is never cached.
function createClearContactCache(limit=8*1024*1024){
 const entries=new Map();let bytes=0,hits=0,misses=0,evictions=0;
 const remove=b=>{const q=entries.get(b);if(q){bytes-=q.bytes;entries.delete(b);}};
 function run(b,data,N,S,fields,revision,compute,report){
  const q=entries.get(b),same=q&&q.N===N&&q.S===S&&q.revision===revision&&q.fields.length===fields.length&&fields.every((f,i)=>f===q.fields[i]&&f.worldBounds===q.bounds[i]&&f.d===q.payloads[i]&&Object.is(f.quant,q.quant[i]))&&q.data.length===data.length&&data.every((x,i)=>Object.is(x,q.data[i]));
  if(same){hits++;entries.delete(b);entries.set(b,q);Object.assign(report,structuredClone(q.report));report.reusedClearContact=true;report.queries=0;return data;}
  misses++;remove(b);const local={},out=compute(local);Object.assign(report,local);
  const size=data.length*8;if(out===data&&local.after?.penetratingSamples===0&&local.after.unknownSamples===0&&size<=limit&&data.every(Number.isFinite)&&typeof structuredClone==='function'){
   while(bytes+size>limit&&entries.size){remove(entries.keys().next().value);evictions++;}
   entries.set(b,{N,S,revision,fields:fields.slice(),bounds:fields.map(f=>f.worldBounds),payloads:fields.map(f=>f.d),quant:fields.map(f=>f.quant),data:Float64Array.from(data),report:structuredClone(local),bytes:size});bytes+=size;
  }return out;
 }
 return {run,clear(){entries.clear();bytes=0;},stats:()=>({hits,misses,evictions,bytes,limit,entries:entries.size})};
}

function createPackedCache(){
 let data=new Float32Array(0),layout=[],signatures=[],cursor=0,pending=0,readyTriangles=0,prepared=null,offsets=[],positions=new Map(),remaining=new Set(),readyRanges=[],previewSignatures=[],previewTriangles=0,displayedTriangles=0;
 let previewBuilds=0,previewHits=0,previewMaxMs=0,previewFailures=0,previewLastError=null,previewFailedSignature=null;
 let planScans=0,planReuses=0,readyScans=0,readyReuses=0;
 let builds=0,hits=0,fullBuilds=0,slices=0,maxSliceMs=0,maxBuildMs=0,layoutReused=0,layoutReusedBytes=0;
 function update(entries,{budgetMs=Infinity,maxBuilds=Infinity,clock=()=>performance.now(),priorityKey=null,skipWaiting=false,maxAttempts=Infinity,immutablePlan=false,allowPreview=false}={}){
  const samePlan=immutablePlan&&prepared===entries;let full=false;
  if(!samePlan){planScans++;const seen=new Set();offsets=[];let total=0;
  for(const e of entries){if(typeof e.key!=='string'||seen.has(e.key)||!Number.isSafeInteger(e.size)||e.size<0||typeof e.signature!=='string'||typeof e.build!=='function')throw Error('Invalid packed ligament entry');seen.add(e.key);offsets.push(total);total+=e.size;}
  full=entries.length!==layout.length||entries.some((e,i)=>e.key!==layout[i]?.key||e.size!==layout[i]?.size);
  if(full){
   // Relayout is not a pose invalidation. Retain only exact key/size/signature matches.
   const old=new Map();let at=0;
   for(let i=0;i<layout.length;i++){old.set(layout[i].key,{offset:at,size:layout[i].size,signature:signatures[i]});at+=layout[i].size;}
   const next=new Float32Array(total),nextSignatures=[];
   for(let i=0;i<entries.length;i++){const e=entries[i],q=old.get(e.key);if(!q||q.size!==e.size||q.signature!==e.signature)continue;next.set(data.subarray(q.offset,q.offset+q.size),offsets[i]);nextSignatures[i]=e.signature;layoutReused++;layoutReusedBytes+=e.size*4;}
   data=next;layout=entries.map(e=>({key:e.key,size:e.size}));signatures=nextSignatures;previewSignatures=[];previewFailedSignature=null;cursor=0;fullBuilds++;
  }
  positions=new Map(entries.map((e,i)=>[e.key,i]));remaining=new Set(entries.map((e,i)=>signatures[i]===e.signature?-1:i).filter(i=>i>=0));prepared=immutablePlan?entries:null;
  }else planReuses++;
  const changed=[];let rebuilt=0,reused=0,visited=0,attempts=0;
  const start=clock(),n=entries.length,priority=priorityKey===null?-1:(positions.get(priorityKey)??-1),begin=priority>=0?priority:n?cursor%n:0;
  // Repeated slices need only visit unfinished entries; retain cyclic fairness.
  const order=samePlan?[]:null;
  // MP79: remaining is populated in ascending index order and only deleted from.
  // Split once at the cyclic cursor instead of sorting every pending slice.
  if(order){for(const i of remaining)if(i>=begin)order.push(i);for(const i of remaining)if(i<begin)order.push(i);}
  while(visited<(order?order.length:n)){
   const i=order?order[visited]:(begin+visited)%n,e=entries[i];
   if(signatures[i]!==e.signature){
    if(attempts>0&&(rebuilt>=maxBuilds||attempts>=maxAttempts||clock()-start>=budgetMs))break;
    attempts++;const t=clock(),part=e.build(e.signature);if(part===null){if(!skipWaiting)break;visited++;continue;}if(part.length!==e.size)throw Error('Ligament topology changed: '+e.key);
    data.set(part,offsets[i]);signatures[i]=e.signature;previewSignatures[i]=undefined;previewFailedSignature=null;remaining.delete(i);rebuilt++;
    maxBuildMs=Math.max(maxBuildMs,clock()-t);
    if(e.size)changed.push({start:offsets[i],count:e.size});
   }else reused++;
   visited++;
  }
  cursor=n?(order?(visited?((order[visited-1]+1)%n):begin):(begin+visited)%n):0;
  if(samePlan)reused=n-remaining.size-rebuilt;
  // MP74: opt-in single-entry visual preview, kept strictly separate from solved ranges.
  const previewRanges=[];previewTriangles=0;
  if(allowPreview&&n===1&&remaining.has(0)){
   const e=entries[0];
   if(typeof e.preview==='function'&&e.size<=59040){
    if(previewFailedSignature!==e.signature&&previewSignatures[0]!==e.signature){
     const t=clock();let mesh=null;
     // Optional preview must never abort the exact geometry pipeline.
     try{mesh=e.preview();}catch(err){previewFailures++;previewLastError=String(err?.message||err).slice(0,160);previewFailedSignature=e.signature;}
     previewMaxMs=Math.max(previewMaxMs,clock()-t);
     if(mesh instanceof Float32Array&&mesh.length===e.size&&e.size%18===0&&mesh.every(Number.isFinite)){
      data.set(mesh,0);signatures[0]=undefined;previewSignatures[0]=e.signature;previewBuilds++;previewFailedSignature=null;changed.push({start:0,count:e.size});
     }else if(mesh!==null){previewFailures++;previewLastError='Invalid preview mesh';previewFailedSignature=e.signature;}
    }else if(previewSignatures[0]===e.signature)previewHits++;
    if(previewSignatures[0]===e.signature){previewRanges.push({first:0,count:e.size/6});previewTriangles=e.size/18;}
   }
  }
  const ranges=[];for(const q of changed.sort((a,b)=>a.start-b.start)){const last=ranges[ranges.length-1];if(last&&last.start+last.count===q.start)last.count+=q.count;else ranges.push(q);}
  // Never draw uninitialized or stale-pose geometry.
  if(!samePlan||rebuilt){readyScans++;readyRanges=[];pending=0;readyTriangles=0;
  for(let i=0;i<n;i++){const e=entries[i];if(signatures[i]!==e.signature){pending++;continue;}const first=offsets[i]/6,count=e.size/6;if(count){const last=readyRanges[readyRanges.length-1];if(last&&last.first+last.count===first)last.count+=count;else readyRanges.push({first,count});readyTriangles+=count/3;}}}else readyReuses++;
  builds+=rebuilt;hits+=reused;slices++;maxSliceMs=Math.max(maxSliceMs,clock()-start);
  displayedTriangles=readyTriangles+previewTriangles;
  return {data,full,ranges,rebuilt,reused,pending,readyRanges,readyTriangles,previewRanges,previewTriangles,displayRanges:previewRanges.length?previewRanges:readyRanges,displayedTriangles};
 }
 return {update,isCurrent(key,size,signature){const i=positions.get(key);return i!==undefined&&layout[i].size===size&&signatures[i]===signature;},clear(){const bytes=data.byteLength;data=new Float32Array(0);layout=[];signatures=[];cursor=0;pending=0;readyTriangles=0;prepared=null;offsets=[];positions.clear();remaining.clear();readyRanges=[];previewSignatures=[];previewFailedSignature=null;previewTriangles=displayedTriangles=0;return bytes;},stats:()=>({builds,hits,fullBuilds,bytes:data.byteLength,entries:layout.length,pending,readyTriangles,slices,maxSliceMs,maxBuildMs,layoutReused,layoutReusedBytes,planScans,planReuses,readyScans,readyReuses,previewTriangles,displayedTriangles,previewBuilds,previewHits,previewMaxMs,previewFailures,previewLastError})};
}

// Geometry-only audit: weld coincident positions for edge checks, without changing the mesh.
function auditTopology(data){
 if(!data||data.length%18)throw Error('Invalid ligament triangle data');
 const edges=new Map(),vertices=new Map();let invalid=0,degenerate=0,nonUnitNormals=0,reversedNormals=0,normalSamples=0,minAreaMm2=null;
 const id=p=>{const key=p.map(x=>Math.round(x*1e5)).join(',');if(!vertices.has(key))vertices.set(key,vertices.size);return vertices.get(key);};
 for(let i=0;i<data.length;i+=18){
  const tri=Array.from(data.slice(i,i+18));if(!tri.every(Number.isFinite)){invalid++;continue;}
  const ps=[tri.slice(0,3),tri.slice(6,9),tri.slice(12,15)],ns=[tri.slice(3,6),tri.slice(9,12),tri.slice(15,18)],face=cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])),area=length(face)*.5,ids=ps.map(id);
  minAreaMm2=minAreaMm2===null?area:Math.min(minAreaMm2,area);
  if(area<1e-8||new Set(ids).size<3)degenerate++;
  else{const n=unit(face);for(const q of ns){normalSamples++;if(dot(q,n)<-1e-5)reversedNormals++;}}
  for(const q of ns)if(Math.abs(length(q)-1)>1e-3)nonUnitNormals++;
  for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3];if(a===b)continue;const key=Math.min(a,b)+':'+Math.max(a,b),e=edges.get(key)||{n:0,dir:0};e.n++;e.dir+=a<b?1:-1;edges.set(key,e);}
 }
 let boundaryEdges=0,nonmanifoldEdges=0,inconsistentEdges=0;
 for(const e of edges.values()){if(e.n===1)boundaryEdges++;if(e.n>2)nonmanifoldEdges++;if(e.n===2&&e.dir!==0)inconsistentEdges++;}
 return {triangles:data.length/18,vertices:vertices.size,invalid,degenerate,nonUnitNormals,reversedNormals,normalSamples,boundaryEdges,nonmanifoldEdges,inconsistentEdges,minAreaMm2,closed:boundaryEdges===0&&nonmanifoldEdges===0&&inconsistentEdges===0&&invalid===0&&degenerate===0};
}
 return {createClearContactCache,registerAttachments,createLegacyVisualBands,legacyVisualMesh,enthesisCoverage,enthesisDetails,spinalSeamAudit,cachedFootprint,footprintPerformance,footprintSpatialQuery,contactQueryScope,autoContactPacked,stabilizeContactPacked,conformStudyFootprints,attachmentAxes,elasticScale,visualSection,fibreMaterialLevel,createFibreLevelCache,fibreDrawRuns,fibreMaterialProfiles,fibreCoordinates,kneeGeometryPose,kneeGeometryProfiles,kneeCoupledTransform,kneeSurfaceIndex,kneeSurfaceProximity,kneeCoupledEvidence,kneeCoupledReference,kneeCoupledPreview,graphPclRoute,pclPackedAudit,pclAuditNonRegression,refinePclDenseRoute,createReviewedPclCandidates,pclTibialSurfaceReview,pclFemoralSurfaceReview,createPclCandidates,kneeRotationEvidence,kneeRotationPreview,kneeLengthEvidence,kneeEvidenceComparison,stabilizeMotion,motionSnapshot,motionDelta,createTissueIndexCache,tissueClearance,pointTriangleDistance,triangleProximityIndex,bandVolume,volumeMechanics,meshPath,measuredMechanics,auditAttachment,auditTopology,createPackedCache,ringMesh,proximityIndex,bandProximity,validateLimit,limitState,tensionLaw,bandMechanics,auditBand,create,vertices,diagnostics,mesh,createElbows,elbowVertices,elbowDiagnostics,createJaw,createHips,createAnkles,createHands,createShoulders,createSpine,createAxialEnds,createThorax};
})());
if(typeof module!=='undefined')module.exports=AnatomyLigaments;
