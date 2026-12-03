// Face2c: guarded calvarial sculpt; all other skull meshes stay on the original reference.
const FACE2_NORMALS = new Set(['Left parietal bone','Right parietal bone','Frontal bone','Occipital bone']);
// Conservative contact exclusion: a vertex within an expanded AABB of any neighboring
// skull triangle is locked. False positives are intentional; no neighbor is displaced.
async function face2ContactMask(entry,entries,pause=async()=>{}){
  const n=entry.packed.length/6,mask=new Uint8Array(n),cell=4,margin=1.5;
  const grid=new Map(),key=(x,y,z)=>x+','+y+','+z;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++){
    const p=[0,1,2].map(k=>entry.packed[i*6+k]+entry.anchor[k]);
    for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k])}
    const q=key(...p.map(v=>Math.floor(v/cell)));let list=grid.get(q);if(!list){list=[];grid.set(q,list)}list.push(i);
  }
  let visits=0;
  for(const other of entries){
    if(other===entry||other.label===entry.label||!other.packed)continue;
    for(let j=0;j<other.ix.length;j+=3){
      if(j%3072===0)await pause();
      const p=[other.ix[j],other.ix[j+1],other.ix[j+2]].map(i=>[0,1,2].map(k=>other.packed[i*6+k]+other.anchor[k]));
      const a=[0,1,2].map(k=>Math.min(p[0][k],p[1][k],p[2][k])-margin),b=[0,1,2].map(k=>Math.max(p[0][k],p[1][k],p[2][k])+margin);
      if(a.some((v,k)=>v>hi[k]||b[k]<lo[k]))continue;
      const l=a.map((v,k)=>Math.floor(Math.max(v,lo[k])/cell)),h=b.map((v,k)=>Math.floor(Math.min(v,hi[k])/cell));
      for(let x=l[0];x<=h[0];x++)for(let y=l[1];y<=h[1];y++)for(let z=l[2];z<=h[2];z++){
        if(++visits>600000){mask.fill(1);return mask}
        for(const i of grid.get(key(x,y,z))||[]){
          if(!mask[i]&&a.every((v,k)=>{const q=entry.packed[i*6+k]+entry.anchor[k];return q>=v&&q<=b[k]}))mask[i]=1;
        }
      }
    }
  }
  return mask;
}
function face2Eligible(label){return FACE2_NORMALS.has(label)}
// Body1: display-only shaft normal refinement. Protect the outer 27% at
// each end, sharp/open edges, every vertex position and all triangle indices.
function bodyShaftNormals(label,packed,ix){
  if(!/^(Left|Right) (humerus|radius|ulna|femur|tibia|fibula)$/.test(label))return null;
  const n=packed.length/6;
  if(!Number.isInteger(n)||n<4||n>40000||ix.length>240000||ix.length%3||!packed.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))return null;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){const v=packed[i*6+k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)}
  const span=hi.map((v,k)=>v-lo[k]);let axis=0;for(let k=1;k<3;k++)if(span[k]>span[axis])axis=k;
  if(span[axis]<2*Math.max(...span.filter((_,k)=>k!==axis))||span[axis]<30)return null;
  const mask=new Uint8Array(n),a=lo[axis]+.27*span[axis],b=hi[axis]-.27*span[axis];
  for(let i=0;i<n;i++){const p=packed[i*6+axis];if(p<=a||p>=b)mask[i]=1}
  const out=face2Normals(packed,ix,mask,0.8660254037844386);if(!out)return null;
  for(let i=0;i<n;i++)for(let k=0;k<(mask[i]?6:3);k++)if(out.packed[i*6+k]!==packed[i*6+k])return null;
  return {...out,axis,lower:a,upper:b};
}
// Body2: regional display-normal pass, never a topology or shape edit.
function body2Region(label){
  if(/ vertebra$/.test(label)||/^(Atlas|Axis)$/.test(label))return 'spine';
  if(/^(Left|Right) .+ rib$/.test(label)||/^Sternum$/i.test(label))return 'thorax';
  if(/^(Left|Right) hip bone$/.test(label)||/^(Sacrum|Coccyx)(?: \(reconstruction\))?$/.test(label))return 'pelvis';
  if(/phalanx of (left|right) .*(finger|thumb)$/.test(label)||/^(Left|Right) (?:.+ metacarpal bone|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetral)$/.test(label))return 'hands';
  if(/phalanx of (left|right) .*toe$/.test(label)||/^(Left|Right) (?:.+ metatarsal bone|calcaneus|cuboid bone|.+ cuneiform bone|talus)$/.test(label)||/^Navicular bone of (left|right) foot$/.test(label))return 'feet';
  return null;
}
function body2Normals(label,packed,ix){
  const region=body2Region(label),n=packed.length/6;
  if(!region||!Number.isInteger(n)||n<4||n>16000||ix.length>96000||ix.length%3||!packed.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))return null;
  // Smaller bones get a tighter feature-edge angle. Open edges and an extra
  // ring of neighboring vertices stay locked; the angular change is <=2 degrees.
  const limit=region==='hands'||region==='feet'?0.9781476007338057:0.965925826;
  const out=face2Normals(packed,ix,null,limit,true);
  if(!out)return null;
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)if(out.packed[i*6+k]!==packed[i*6+k])return null;
  return {...out,region};
}
// Body5: signed relief guard. Preserve possible depressions rather than
// attempting to classify anatomy. Tolerate small shading noise below 2°.
function body5ReliefEdge(p,a,b,la,lb){
  if(!(la>1e-8&&lb>1e-8))return true;
  const i=a*6,j=b*6,x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
  const l=Math.hypot(x,y,z),limit=Math.max(.005,.04*l);
  return l<.05||(x*p[i+3]+y*p[i+4]+z*p[i+5])/la>limit||
    -(x*p[j+3]+y*p[j+4]+z*p[j+5])/lb>limit;
}
// Body9: protect possible concave relief in the four eligible skull bones.
 // The existing geometry and normal solvers expand this mask independently.
async function body9ReliefMask(packed,ix,contact,pause=async()=>{}){
  const n=packed.length/6;
  if(!Number.isInteger(n)||contact.length!==n||ix.length%3)throw Error('Invalid relief input');
  const mask=contact.slice(),lengths=new Float64Array(n);
  for(let i=0;i<n;i++){const j=i*6+3;lengths[i]=Math.hypot(packed[j],packed[j+1],packed[j+2]);if(!(lengths[i]>1e-8))mask[i]=1;if((i&2047)===2047)await pause();}
  for(let i=0;i<ix.length;i+=3){
    for(let k=0;k<3;k++){
      const a=ix[i+k],b=ix[i+(k+1)%3];
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n||b>=n)throw Error('Invalid relief index');
      if(body5ReliefEdge(packed,a,b,lengths[a],lengths[b]))mask[a]=mask[b]=1;
    }
    if(i%3072===0)await pause();
  }
  return mask;
}
async function body5ContactMask(entry,packed,entries,bounds,index,profile,pause=async()=>{}){
  const n=packed.length/6,mask=new Uint8Array(n),own=bounds[index],m=profile.margin;
  if(!own||bounds.length!==entries.length||entries[index]!==entry||bounds.some(b=>!b)){mask.fill(1);return mask}
  const neighbors=bounds.filter((b,i)=>i!==index&&b&&b.lo.every((v,k)=>v-m<=own.hi[k]&&b.hi[k]+m>=own.lo[k]));
  const span=own.hi.map((v,k)=>v-own.lo[k]);let axis=0;for(let k=1;k<3;k++)if(span[k]>span[axis])axis=k;
  const elongated=span[axis]>2.5*Math.max(...span.filter((_,k)=>k!==axis));
  for(let i=0;i<n;i++){
    const j=i*6,x=packed[j]+entry.anchor[0],y=packed[j+1]+entry.anchor[1],z=packed[j+2]+entry.anchor[2];
    const q=axis===0?x:axis===1?y:z;
    if(elongated&&(q<=own.lo[axis]+.27*span[axis]||q>=own.hi[axis]-.27*span[axis]))mask[i]=1;
    else for(const b of neighbors)if(x>=b.lo[0]-m&&x<=b.hi[0]+m&&y>=b.lo[1]-m&&y<=b.hi[1]+m&&z>=b.lo[2]-m&&z<=b.hi[2]+m){mask[i]=1;break}
    if((i&255)===255)await pause();
  }
  return mask;
}
// Body4: exact integer edge ordering in cooperative radix passes. No native
// full-array sort on the UI thread; one scratch array, no per-edge objects.
// Body13: exact edge keys fit in uint32 up to 65536 vertices.
// Larger meshes retain Float64 keys; no truncation or topology changes.
function body13EdgeKeys(n,count){
  if(!Number.isSafeInteger(n)||n<1||n>160000||!Number.isSafeInteger(count)||count<0||count>960000)throw Error('Edge storage budget');
  return n<=65536?new Uint32Array(count):new Float64Array(count);
}
async function body4SortEdges(keys,maxKey,pause=async()=>{}){
  if(keys.length<2)return keys;
  const radix=2048,counts=new Uint32Array(radix);
  let src=keys,dst=keys instanceof Uint32Array?new Uint32Array(keys.length):new Float64Array(keys.length);
  for(let place=1;place<=maxKey;place*=radix){
    counts.fill(0);
    for(let i=0;i<src.length;i++){
      counts[Math.floor(src[i]/place)%radix]++;
      if((i&2047)===2047)await pause();
    }
    let offset=0;
    for(let d=0;d<radix;d++){const count=counts[d];counts[d]=offset;offset+=count;}
    await pause();
    for(let i=0;i<src.length;i++){
      const v=src[i],d=Math.floor(v/place)%radix;dst[counts[d]++]=v;
      if((i&2047)===2047)await pause();
    }
    const tmp=src;src=dst;dst=tmp;
    await pause();
  }
  return src;
}
// Body3/4: cooperative, bounded display-only pass. Sorted numeric edge keys
// avoid the per-edge Map overhead on the dense V38 comparison mesh.
// Body6: locally oscillating shading versus coherent curvature (heuristic).
function body6NormalScore(x,y,z,mx,my,mz){
  const coherence=Math.min(1,Math.hypot(mx,my,mz));
  const residual=Math.hypot(x-mx,y-my,z-mz);
  const rms=Math.sqrt(Math.max(0,2*(1-x*mx-y*my-z*mz)));
  return {residual,rms,coherence,ratio:rms>1e-8?residual/rms:0};
}
function body6PeakCandidate(i,curvature,adj){
  const c=curvature[i];if(!(c>0))return false;
  let count=0,total=0;
  for(const j of adj[i]){const v=curvature[j];if(Number.isFinite(v)){count++;total+=Math.abs(v);}}
  return count>=4&&count>=adj[i].length*.75&&c>=1.8*(total/count)+.002;
}
async function body8SortDenseEdges(keys,n,pause=async()=>{}){
  if(!(keys instanceof Float64Array)||n<=65536||keys.length<4*n)return body4SortEdges(keys,n*n-1,pause);
  const counts=new Uint32Array(n),scratch=new Float64Array(keys.length);
  let src=keys,dst=scratch;
  for(let pass=0;pass<2;pass++){
    counts.fill(0);
    for(let i=0;i<src.length;i++){
      const v=src[i],digit=pass===0?v%n:Math.floor(v/n);
      counts[digit]++;
      if((i&2047)===2047)await pause();
    }
    let offset=0;
    for(let d=0;d<n;d++){
      const count=counts[d];counts[d]=offset;offset+=count;
      if((d&2047)===2047)await pause();
    }
    for(let i=0;i<src.length;i++){
      const v=src[i],digit=pass===0?v%n:Math.floor(v/n);
      dst[counts[digit]++]=v;
      if((i&2047)===2047)await pause();
    }
    const tmp=src;src=dst;dst=tmp;await pause();
  }
  return src;
}
async function body5Normals(label,packed,ix,pause=async()=>{},contact=null){
  const region=body2Region(label),n=packed.length/6;
  const report={region,status:'invalid',changed:0,vertices:n};
  if(!region||!Number.isInteger(n)||n<4||!ix.length||ix.length%3)return report;
  if(n>160000||ix.length>960000)return {...report,status:'budget'};
  for(let i=0;i<packed.length;i++){if(!Number.isFinite(packed[i]))return report;if(i%16384===0)await pause();}
  let keys=body13EdgeKeys(n,ix.length);const locked=new Uint8Array(n),degree=new Uint32Array(n),sum=new Float64Array(n*3);
  const lengths=new Float64Array(n);
  if(contact){if(contact.length!==n)return report;locked.set(contact);}
  for(let i=0;i<n;i++){const j=i*6+3;lengths[i]=Math.hypot(packed[j],packed[j+1],packed[j+2]);if(lengths[i]<=1e-8)locked[i]=1;if(i%2048===0)await pause();}
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    if(!Number.isInteger(a)||a<0||a>=n||!Number.isInteger(b)||b<0||b>=n||!Number.isInteger(c)||c<0||c>=n)return report;
    // Degenerate triangles can only add locks; skip the area calculation
    // when all three vertices are already locked. Still emit all edge keys.
    if(!(locked[a]&&locked[b]&&locked[c])){
      const A=a*6,B=b*6,C=c*6,ux=packed[B]-packed[A],uy=packed[B+1]-packed[A+1],uz=packed[B+2]-packed[A+2],vx=packed[C]-packed[A],vy=packed[C+1]-packed[A+1],vz=packed[C+2]-packed[A+2];
      if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<=1e-10)locked[a]=locked[b]=locked[c]=1;
    }
    keys[i]=Math.min(a,b)*n+Math.max(a,b);keys[i+1]=Math.min(b,c)*n+Math.max(b,c);keys[i+2]=Math.min(c,a)*n+Math.max(c,a);
    if(i%6144===0)await pause();
  }
  keys=await body8SortDenseEdges(keys,n,pause);
  const limit=region==='hands'||region==='feet'?Math.cos(12*Math.PI/180):Math.cos(15*Math.PI/180);
  function cosine(a,b){const x=a*6+3,y=b*6+3;return lengths[a]*lengths[b]>1e-16?(packed[x]*packed[y]+packed[x+1]*packed[y+1]+packed[x+2]*packed[y+2])/(lengths[a]*lengths[b]):-1;}
  // Body8: compact sorted edges in place while classifying multiplicity.
  // Subsequent passes need each distinct edge only. An edge whose two
  // endpoints are already locked cannot extend the protected ring, enter
  // the unlocked average or contribute to the energy check. Drop it only
  // after multiplicity and relief classification; preserve the order of
  // every retained edge and all locked-to-unlocked connections.
  let visits=0,unique=0;
  for(let i=0;i<keys.length;){let j=i+1;while(j<keys.length&&keys[j]===keys[i]){j++;if((j&2047)===0)await pause();}const key=keys[i],a=Math.floor(key/n),b=key%n;if(!(locked[a]&&locked[b])&&(j-i!==2||a===b||!(cosine(a,b)>=limit)||body5ReliefEdge(packed,a,b,lengths[a],lengths[b])))locked[a]=locked[b]=1;if(!(locked[a]&&locked[b]))keys[unique++]=key;i=j;if(++visits%2048===0)await pause();}
  const ring=locked.slice();
  for(let i=0;i<unique;i++){const a=Math.floor(keys[i]/n),b=keys[i]%n;if(locked[a]||locked[b])ring[a]=ring[b]=1;if((i&2047)===2047)await pause();}
  for(let i=0;i<unique;i++){const a=Math.floor(keys[i]/n),b=keys[i]%n;
    if(!ring[a]&&!ring[b]&&a!==b){for(let k=0;k<3;k++){sum[a*3+k]+=packed[b*6+3+k]/lengths[b];sum[b*3+k]+=packed[a*6+3+k]/lengths[a];}degree[a]++;degree[b]++;}
    if((i&2047)===2047)await pause();
  }
  const out=packed.slice(),cap=Math.cos(2*Math.PI/180);let changed=0,protectedVertices=0,coherentSkipped=0;
  for(let i=0;i<n;i++){
    if(i%2048===0)await pause();
    if(ring[i]){protectedVertices++;continue;}if(degree[i]<3)continue;
    const j=i*6+3,k=i*3,len=lengths[i],a=packed[j]/len,b=packed[j+1]/len,c=packed[j+2]/len;
    const mx=sum[k]/degree[i],my=sum[k+1]/degree[i],mz=sum[k+2]/degree[i];
    const score=body6NormalScore(a,b,c,mx,my,mz);
    if(score.residual<.0015||score.ratio<.30||score.coherence<.98){coherentSkipped++;continue;}
    const strength=score.ratio>=.65?.4:.2;
    for(const w of [strength,strength*.5,strength*.25,strength*.125]){
      const x=(1-w)*a+w*mx,y=(1-w)*b+w*my,z=(1-w)*c+w*mz,l=Math.hypot(x,y,z);
      if(!(l>1e-8&&(x*a+y*b+z*c)/l>=cap+1e-8))continue;
      out[j]=x/l;out[j+1]=y/l;out[j+2]=z/l;
      if(out[j]!==packed[j]||out[j+1]!==packed[j+1]||out[j+2]!==packed[j+2])changed++;
      break;
    }
  }
  // Reject the candidate unless normalized edge energy decreases, including
  // edges connecting changed vertices to protected neighbors.
  let beforeEnergy=0,afterEnergy=0;
  // Memoize the exact post-pass normal length per vertex, not per edge.
  const afterLengths=changed?new Float64Array(n):null;
  function afterLength(i){const j=i*6+3;return afterLengths[i]||(afterLengths[i]=Math.hypot(out[j],out[j+1],out[j+2]));}
  if(changed)for(let i=0;i<unique;i++){
    const a=Math.floor(keys[i]/n),b=keys[i]%n;
    if(a!==b&&(!ring[a]||!ring[b])&&lengths[a]>1e-8&&lengths[b]>1e-8){
      const x=a*6+3,y=b*6+3,la=afterLength(a),lb=afterLength(b);
      beforeEnergy+=1-Math.max(-1,Math.min(1,cosine(a,b)));
      afterEnergy+=1-Math.max(-1,Math.min(1,(out[x]*out[y]+out[x+1]*out[y+1]+out[x+2]*out[y+2])/(la*lb)));
    }
    if((i&2047)===2047)await pause();
  }
  if(changed&&!(afterEnergy+1e-10<beforeEnergy))return {...report,status:'energy-rejected',protectedVertices,coherentSkipped,beforeEnergy,afterEnergy};
  return {...report,status:changed?'changed':'unchanged',changed,protectedVertices,coherentSkipped,beforeEnergy,afterEnergy,packed:changed?out:null};
}
// Body7: same-topology before/after metrics; no geometry writes.
// All positions in mm, normal angles in degrees. Does not certify contacts or anatomy.
async function body7MeshAudit(before,after,ix,pause=async()=>{},mask=null){
  const n=before.length/6;
  if(!Number.isInteger(n)||n<1||before.length!==after.length||ix.length%3||mask&&mask.length!==n)return null;
  let moved=0,normalChanged=0,maxMove=0,sumMove2=0,maxNormalAngle=0,normalSamples=0,protectedChanges=0;
  let maxAreaChange=0,areaSamples=0,flipped=0,degenerateBefore=0,degenerateAfter=0,newDegenerate=0;
  for(let i=0;i<n;i++){
    const j=i*6;
    for(let k=0;k<6;k++)if(!Number.isFinite(before[j+k])||!Number.isFinite(after[j+k]))return null;
    const d=Math.hypot(after[j]-before[j],after[j+1]-before[j+1],after[j+2]-before[j+2]);
    const changed=before[j+3]!==after[j+3]||before[j+4]!==after[j+4]||before[j+5]!==after[j+5];
    if(d>0)moved++;if(changed)normalChanged++;if(mask&&mask[i]&&(d>0||changed))protectedChanges++;
    maxMove=Math.max(maxMove,d);sumMove2+=d*d;
    const a=Math.hypot(before[j+3],before[j+4],before[j+5]),b=Math.hypot(after[j+3],after[j+4],after[j+5]);
    if(a>1e-8&&b>1e-8){normalSamples++;if(changed){const dot=(before[j+3]*after[j+3]+before[j+4]*after[j+4]+before[j+5]*after[j+5])/(a*b);maxNormalAngle=Math.max(maxNormalAngle,Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI);}}
    if((i&2047)===2047)await pause();
  }
  function crossAt(p,a,b,c){
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    return [y*w-z*v,z*u-x*w,x*v-y*u];
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    if(!Number.isInteger(a)||!Number.isInteger(b)||!Number.isInteger(c)||a<0||b<0||c<0||a>=n||b>=n||c>=n)return null;
    const A=crossAt(before,a*6,b*6,c*6),B=crossAt(after,a*6,b*6,c*6);
    const x=Math.hypot(...A),y=Math.hypot(...B);
    if(x<=1e-10)degenerateBefore++;if(y<=1e-10){degenerateAfter++;if(x>1e-10)newDegenerate++;}
    if(x>1e-10){areaSamples++;maxAreaChange=Math.max(maxAreaChange,Math.abs(y/x-1));if(y>1e-10&&A[0]*B[0]+A[1]*B[1]+A[2]*B[2]<=0)flipped++;}
    if(i%3072===0)await pause();
  }
  return {vertices:n,triangles:ix.length/3,moved,normalChanged,maxMove,rmsMove:Math.sqrt(sumMove2/n),maxNormalAngle,normalSamples,protectedChanges,maxAreaChange,areaSamples,flipped,degenerateBefore,degenerateAfter,newDegenerate};
}
// Body14: independent fail-closed acceptance gate for staged mesh edits.
// Normal-only candidates need no triangle scan if all positions match exactly.
// Body15: combine vertex checks in one pass; evaluate only faces with a
// changed position. Preserve the Body14 rejection thresholds.
async function body14Accept(before,after,ix,pause=async()=>{},mask=null,maxMove=0){
  if(before.length!==after.length||before.length%6||mask&&mask.length!==before.length/6)return false;
  const n=before.length/6;
  if(maxMove!==0&&(n<1||ix.length%3))return false;
  const moved=maxMove===0?null:new Uint8Array(n),cap=Math.cos(2.001*Math.PI/180);
  for(let i=0;i<before.length;i+=6){
    if((i%12288)===0)await pause();
    const vertex=i/6,locked=mask?.[vertex];
    for(let k=0;k<6;k++)if(!Number.isFinite(before[i+k])||!Number.isFinite(after[i+k])||locked&&before[i+k]!==after[i+k])return false;
    if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2]){
      if(!moved||Math.hypot(after[i]-before[i],after[i+1]-before[i+1],after[i+2]-before[i+2])>maxMove+.0001)return false;
      moved[vertex]=1;
    }
    if(before[i+3]!==after[i+3]||before[i+4]!==after[i+4]||before[i+5]!==after[i+5]){
      const a=Math.hypot(before[i+3],before[i+4],before[i+5]),b=Math.hypot(after[i+3],after[i+4],after[i+5]);
      if(!(a>1e-8&&Math.abs(b-1)<1e-5))return false;
      const cos=(before[i+3]*after[i+3]+before[i+4]*after[i+4]+before[i+5]*after[i+5])/(a*b);
      if(cos<cap)return false;
    }
  }
  if(!moved)return true;
  function crossAt(p,a,b,c){
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
    return [y*w-z*v,z*u-x*w,x*v-y*u];
  }
  for(let i=0;i<ix.length;i+=3){
    if(i%3072===0)await pause();
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    if(!Number.isInteger(a)||!Number.isInteger(b)||!Number.isInteger(c)||a<0||b<0||c<0||a>=n||b>=n||c>=n)return false;
    if(!moved[a]&&!moved[b]&&!moved[c])continue;
    const A=crossAt(before,a*6,b*6,c*6),B=crossAt(after,a*6,b*6,c*6),x=Math.hypot(...A),y=Math.hypot(...B);
    if(x>1e-10&&(y<=1e-10||Math.abs(y/x-1)>.060001||A[0]*B[0]+A[1]*B[1]+A[2]*B[2]<=0))return false;
  }
  return true;
}
// Body10: scale skull corrections by isolated curvature excess, not global smoothing.
const BODY10_SKULL_PROFILE=Object.freeze({strength:.18,maxMove:.035,adaptive:true,selfContact:true});
// Body11: conservative broad phase for new self-contact during a micro-sculpt.
// Test swept AABBs of nonincident faces; overlapping boxes are a risk, not proof.
function body11SweptBounds(ids,pts,candidate){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const i of ids)for(let k=0;k<3;k++){
    lo[k]=Math.min(lo[k],pts[i][k],candidate[i][k]);
    hi[k]=Math.max(hi[k],pts[i][k],candidate[i][k]);
  }
  return {lo,hi};
}
function body11ContactRisk(ids,other,a,b){
  if(ids.some(i=>other.includes(i)))return false;
  return a.lo.every((v,k)=>v<=b.hi[k]&&a.hi[k]>=b.lo[k]);
}
// Body12: accept a swept pair only when a fixed separating plane proves
// their entire convex swept envelopes disjoint. Ambiguous pairs remain locked.
function body12Separated(ids,other,pts,candidate){
  const A=ids.flatMap(i=>[pts[i],candidate[i]]),B=other.flatMap(i=>[pts[i],candidate[i]]);
  const sub=(a,b)=>a.map((v,k)=>v-b[k]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const origin=A[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function separates(axis){
    const l=Math.hypot(...axis);if(!(l>1e-10&&Number.isFinite(l)))return false;
    const u=axis.map(v=>v/l);let al=Infinity,ah=-Infinity,bl=Infinity,bh=-Infinity;
    for(const p of A){const q=dot(sub(p,origin),u);al=Math.min(al,q);ah=Math.max(ah,q);}
    for(const p of B){const q=dot(sub(p,origin),u);bl=Math.min(bl,q);bh=Math.max(bh,q);}
    return ah+1e-6<bl||bh+1e-6<al;
  }
  const ae=[],be=[],normals=[];
  for(const [P,E] of [[A,ae],[B,be]]){
    for(const j of [0,1]){
      const x=sub(P[j+2],P[j]),y=sub(P[j+4],P[j]);
      normals.push(cross(x,y));
      E.push(x,y,sub(P[j+4],P[j+2]));
    }
    for(let i=0;i<6;i+=2)E.push(sub(P[i+1],P[i]));
  }
  for(const n of normals){if(separates(n))return true;
    for(const e of [...ae,...be])if(separates(cross(n,e)))return true;}
  for(const x of ae)for(const y of be)if(separates(cross(x,y)))return true;
  return false;
}
async function body11CheckSelfContact(faces,pts,candidate,moved,grid,cell,pause){
  const key=(x,y,z)=>x+','+y+','+z;
  let visits=0;
  for(let f=0;f<faces.length;f++){
    if((f&511)===0)await pause();
    const ids=faces[f].ids;if(!ids.some(i=>moved.has(i)))continue;
    const a=body11SweptBounds(ids,pts,candidate);
    const lo=a.lo.map(v=>Math.floor(v/cell)),hi=a.hi.map(v=>Math.floor(v/cell)),seen=new Set();
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)for(const g of grid.get(key(x,y,z))||[]){
      if(++visits>240000)return 'contact-budget';
      if((visits&1023)===0)await pause();
      if(g===f||seen.has(g))continue;seen.add(g);
      const other=faces[g].ids;
      if(body11ContactRisk(ids,other,a,body11SweptBounds(other,pts,candidate))&&!body12Separated(ids,other,pts,candidate))return 'self-contact-risk';
    }
  }
  return null;
}
function body10Strength(i,curvature,adj,profile){
  if(!profile.adaptive)return profile.strength;
  const c=curvature[i];let sum=0,count=0;
  for(const j of adj[i])if(Number.isFinite(curvature[j])){sum+=Math.abs(curvature[j]);count++;}
  if(!(c>0&&count>=4&&count>=adj[i].length*.75))return 0;
  const excess=Math.max(0,Math.min(1,1-(sum/count)/c));
  return profile.strength*excess;
}
async function face2Geometry(packed,ix,pause=async()=>{},contact=null,profile=null,diagnostics=null){
  // Face2c: conservative single pass on original cranial vault meshes, in mm.
  const n=packed.length/6;
  if(!Number.isInteger(n)||n<4||n>12000||ix.length>72000||ix.length%3)return null;
  const pos=(p,i)=>[p[i*6],p[i*6+1],p[i*6+2]];
  const norm=i=>{const j=i*6+3,l=Math.hypot(packed[j],packed[j+1],packed[j+2]);return l>1e-8?[packed[j]/l,packed[j+1]/l,packed[j+2]/l]:null};
  const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  if(!packed.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))return null;
  const pts=Array.from({length:n},(_,i)=>pos(packed,i)),norms=Array.from({length:n},(_,i)=>norm(i));
  const edges=new Map(),adj=Array.from({length:n},()=>[]),locked=new Uint8Array(n),faces=[],grid=new Map();
  const cell=4,key=(x,y,z)=>x+','+y+','+z;
  function edge(a,b,f){const lo=Math.min(a,b),hi=Math.max(a,b),k=lo*n+hi;let e=edges.get(k);if(!e){e={a:lo,b:hi,f:[]};edges.set(k,e);adj[lo].push(hi);adj[hi].push(lo)}e.f.push(f)}
  let references=0;
  for(let i=0;i<ix.length;i+=3){
    const ids=[ix[i],ix[i+1],ix[i+2]],p=ids.map(j=>pts[j]),u=sub(p[1],p[0]),v=sub(p[2],p[0]),nn=cross(u,v),area=Math.hypot(...nn);
    if(!(area>1e-7)){for(const j of ids)locked[j]=1;}
    const f=faces.length;faces.push({ids,p,u,v,nn,area});
    edge(ids[0],ids[1],f);edge(ids[1],ids[2],f);edge(ids[2],ids[0],f);
    if(i%1536===0)await pause();
  }
  let edgeVisits=0;
  for(const e of edges.values()){
    if((++edgeVisits&1023)===0)await pause();
    const {a,b,f}=e;const A=norms[a],B=norms[b];
    if(f.length!==2||!A||!B||dot(A,B)<.984807753||faces[f[0]].area<1e-7||faces[f[1]].area<1e-7||dot(faces[f[0]].nn,faces[f[1]].nn)<.984807753*faces[f[0]].area*faces[f[1]].area)locked[a]=locked[b]=1;
    if(profile&&body5ReliefEdge(packed,a,b,A?Math.hypot(packed[a*6+3],packed[a*6+4],packed[a*6+5]):0,B?Math.hypot(packed[b*6+3],packed[b*6+4],packed[b*6+5]):0))locked[a]=locked[b]=1;
  }
  if(contact){if(contact.length!==n)return null;for(let i=0;i<n;i++)if(contact[i])locked[i]=1}
  // Two rings protect sutures, foramina, sharp edges and neighboring-bone contacts.
  let mask=locked.slice();for(let pass=0;pass<2;pass++){const next=mask.slice();let visits=0;for(let i=0;i<n;i++){if(mask[i])for(const j of adj[i]){next[j]=1;if((++visits&2047)===0)await pause();}if((i&1023)===0)await pause();}mask=next;}
  // No spatial index or thickness queries if topology/contact protection
  // has already ruled out every candidate. This is common on coarse bone meshes.
  if(diagnostics){diagnostics.vertices=n;diagnostics.locked=mask.reduce((s,v)=>s+v,0);diagnostics.gridReferences=0;}
  if(!mask.includes(0)){if(diagnostics)diagnostics.reason='feature-lock';return null;}
  for(let f=0;f<faces.length;f++){
    if(f%512===0)await pause();
    const p=faces[f].p;
    const lo=[0,1,2].map(k=>Math.floor((Math.min(...p.map(a=>a[k]))-.04)/cell)),hi=[0,1,2].map(k=>Math.floor((Math.max(...p.map(a=>a[k]))+.04)/cell));
    if((hi[0]-lo[0]+1)*(hi[1]-lo[1]+1)*(hi[2]-lo[2]+1)>512)return null;
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){if(++references>240000)return null;const k=key(x,y,z);let a=grid.get(k);if(!a){a=[];grid.set(k,a)}a.push(f)}
  }
  if(diagnostics)diagnostics.gridReferences=references;
  // Ray intersection: accept only the first hit and only an oppositely oriented face.
  function thickness(origin,dir,i,points){
    const end=origin.map((v,k)=>v+12*dir[k]),lo=origin.map((v,k)=>Math.floor((Math.min(v,end[k])-.04)/cell)),hi=origin.map((v,k)=>Math.floor((Math.max(v,end[k])+.04)/cell)),seen=new Set();
    let best=12.000001,opposite=false;
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)for(const f of grid.get(key(x,y,z))||[]){
      if(seen.has(f))continue;seen.add(f);if(seen.size>2000)return null;
      const F=faces[f];if(F.ids.includes(i))continue;
      const p=points===pts?F.p:F.ids.map(j=>points[j]),u=points===pts?F.u:sub(p[1],p[0]),v=points===pts?F.v:sub(p[2],p[0]);
      const h=cross(dir,v),det=dot(u,h);if(Math.abs(det)<1e-9)continue;
      const s=sub(origin,p[0]),a=dot(s,h)/det;if(a< -1e-7||a>1.0000001)continue;
      const q=cross(s,u),b=dot(dir,q)/det;if(b< -1e-7||a+b>1.0000001)continue;
      const t=dot(v,q)/det;if(t<=.001||t>=best)continue;
      const nn=cross(u,v),l=Math.hypot(...nn);best=t;opposite=l>1e-8&&dot(nn,dir)/l>.65;
    }
    return best<=12&&opposite?best:null;
  }
  // Signed local curvature estimate, only for regional profile.
  let curvature=null;
  if(profile){
    curvature=new Float64Array(n);curvature.fill(NaN);
    for(let i=0;i<n;i++){
      if((i&127)===0)await pause();
      const A=norms[i],neighbors=adj[i];if(!A||neighbors.length<4)continue;
      let signed=0,scale=0;
      for(const j of neighbors){const v=sub(pts[j],pts[i]);signed-=dot(v,A);scale+=dot(v,v);}
      if(scale>1e-8)curvature[i]=signed/scale;
    }
  }
  const candidate=pts.map(p=>p.slice()),changed=[],oldThickness=new Map();
  for(let i=0;i<n;i++){
    if(i%128===0)await pause();
    const A=norms[i],neighbors=adj[i];if(mask[i]||!A||neighbors.length<4)continue;
    if(curvature&&!body6PeakCandidate(i,curvature,adj))continue;
    let signed=0,minEdge=Infinity,convex=true;
    for(const j of neighbors){const v=sub(pts[j],pts[i]),l=Math.hypot(...v),d=dot(v,A);minEdge=Math.min(minEdge,l);signed+=d;if(d>Math.max(.005,.015*l))convex=false}
    signed/=neighbors.length;if(!convex||signed>-.005||minEdge<.05)continue;
    const dir=A.map(v=>-v),t=thickness(pts[i],dir,i,pts);
    if(t===null||t<2.5)continue;
    const strength=profile?body10Strength(i,curvature,adj,profile):.18;
    const step=Math.min(-signed*strength,profile?.maxMove??.035,minEdge*.025,t*.01);
    if(step<.002)continue;
    candidate[i]=pts[i].map((v,k)=>Math.fround(v+dir[k]*step));changed.push(i);oldThickness.set(i,t);
  }
  if(!changed.length){if(diagnostics)diagnostics.reason='no-candidate';return null;}
  // Reject the whole bone if any changed triangle distorts or any measured wall loses >1%.
  const moved=new Set(changed);
  if(profile?.selfContact){
    // Existing grid covers original faces with 0.04 mm padding. The maximum
    // skull displacement is 0.035 mm, so moved neighbors remain covered.
    const risk=await body11CheckSelfContact(faces,pts,candidate,moved,grid,cell,pause);
    if(risk){if(diagnostics)diagnostics.reason=risk;return null;}
  }
  const deltaNormals=new Map();let maxMove=0,maxLoss=0;
  for(let i=0;i<faces.length;i++){
    if(i%512===0)await pause();
    const F=faces[i];if(!F.ids.some(j=>moved.has(j)))continue;
    const [a,b,c]=F.ids.map(j=>candidate[j]),nn=cross(sub(b,a),sub(c,a)),area=Math.hypot(...nn);
    if(!(area>.94*F.area&&area<1.06*F.area&&dot(nn,F.nn)>.999*area*F.area))return null;
    for(const j of F.ids){if(mask[j])continue;let v=deltaNormals.get(j);if(!v){v=[0,0,0];deltaNormals.set(j,v)}for(let k=0;k<3;k++)v[k]+=nn[k]-F.nn[k]}
  }
  for(const e of edges.values())if(moved.has(e.a)||moved.has(e.b)){
    const before=Math.hypot(...sub(pts[e.a],pts[e.b])),after=Math.hypot(...sub(candidate[e.a],candidate[e.b]));if(!(before>0&&after/before>.97&&after/before<1.03))return null;
  }
  for(let j=0;j<changed.length;j++){
    if(j%64===0)await pause();
    const i=changed[j],dir=norms[i].map(v=>-v),old=oldThickness.get(i),next=thickness(candidate[i],dir,i,candidate);
    if(next===null||next<2.45||Math.abs(old-next)>.01*old+.0001)return null;
    maxLoss=Math.max(maxLoss,old-next);maxMove=Math.max(maxMove,Math.hypot(...sub(candidate[i],pts[i])));
  }
  const out=packed.slice();
  for(const i of changed)for(let k=0;k<3;k++)out[i*6+k]=candidate[i][k];
  // Rebuild local area-weighted normals only around changed triangles; preserve protected ring.
  const sums=new Map();for(const i of deltaNormals.keys())sums.set(i,[0,0,0]);
  for(let i=0;i<faces.length;i++){
    if(i%512===0)await pause();
    const F=faces[i];if(!F.ids.some(j=>sums.has(j)))continue;
    const [a,b,c]=F.ids.map(j=>candidate[j]),nn=cross(sub(b,a),sub(c,a));
    for(const j of F.ids)if(sums.has(j)){const q=sums.get(j);for(let k=0;k<3;k++)q[k]+=nn[k]}
  }
  for(const [i,v] of sums){const l=Math.hypot(...v);if(!(l>1e-8&&dot(v,norms[i])/l>.999390827))return null;for(let k=0;k<3;k++)out[i*6+3+k]=v[k]/l}
  return {packed:out,changed:changed.length,maxMove,maxLoss};
}
// Body3: guarded shape candidates, display only. All distances in mm.
const BODY3_PROFILES=Object.freeze({
 spine:Object.freeze({strength:.12,maxMove:.018,margin:1.5}),
 thorax:Object.freeze({strength:.15,maxMove:.025,margin:1.5}),
 pelvis:Object.freeze({strength:.12,maxMove:.020,margin:2}),
 hands:Object.freeze({strength:.10,maxMove:.012,margin:1}),
 feet:Object.freeze({strength:.10,maxMove:.012,margin:1})
});
function body3Bounds(entries){
 return entries.map(e=>{
  const v=e.packed||e.v,stride=e.packed?6:3;
  if(!v||!e.anchor||v.length%stride)return null;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<v.length;i+=stride)for(let k=0;k<3;k++){
   const q=v[i+k]+e.anchor[k];lo[k]=Math.min(lo[k],q);hi[k]=Math.max(hi[k],q);
  }
  return lo.every(Number.isFinite)&&hi.every(Number.isFinite)?{lo,hi}:null;
 });
}
function body3ContactMask(entry,packed,entries,bounds,index,profile){
 const n=packed.length/6,mask=new Uint8Array(n),own=bounds[index],m=profile.margin;
 if(!own||bounds.length!==entries.length||entries[index]!==entry||bounds.some(b=>!b)){mask.fill(1);return mask}
 const neighbors=bounds.filter((b,i)=>i!==index&&b&&b.lo.every((v,k)=>v-m<=own.hi[k]&&b.hi[k]+m>=own.lo[k]));
 const span=own.hi.map((v,k)=>v-own.lo[k]);let axis=0;for(let k=1;k<3;k++)if(span[k]>span[axis])axis=k;
 const elongated=span[axis]>2.5*Math.max(...span.filter((_,k)=>k!==axis));
 for(let i=0;i<n;i++){
  const p=[0,1,2].map(k=>packed[i*6+k]+entry.anchor[k]);
  if((elongated&&(p[axis]<=own.lo[axis]+.27*span[axis]||p[axis]>=own.hi[axis]-.27*span[axis]))||
   neighbors.some(b=>b.lo.every((v,k)=>p[k]>=v-m&&p[k]<=b.hi[k]+m)))mask[i]=1;
 }
 return mask;
}
async function body3Geometry(entry,packed,entries,bounds,index,pause=async()=>{}){
 const region=body2Region(entry.label),profile=BODY3_PROFILES[region];
 if(!profile)return {state:'outside'};
 const n=packed.length/6;
 if(!Number.isInteger(n)||n<4||n>12000||entry.ix.length>72000||entry.ix.length%3)return {state:'size',region};
 if(entry.label==='Coccyx (reconstruction)')return {state:'reference',region};
 // Body8: same contact predicate, scalar loop with cooperative cancellation.
 const mask=await body5ContactMask(entry,packed,entries,bounds,index,profile,pause);
 await pause();
 if(!mask.includes(0))return {state:'contact',region};
 const diagnostics={};
 const result=await face2Geometry(packed,entry.ix,pause,mask,profile,diagnostics);
 if(!result)return {state:diagnostics.reason||'unchanged',region,diagnostics};
 if(result.maxMove>profile.maxMove+.0001)return {state:'rejected',region};
 for(let i=0;i<n;i++)if(mask[i])for(let k=0;k<6;k++)if(result.packed[i*6+k]!==packed[i*6+k])return {state:'rejected',region};
 return {state:'changed',region,...result};
}
function face2Normals(packed,ix,contact=null,cosLimit=0.965925826,adaptive=false){
  // Face2a: display normals only; never move reference positions.
  const n=packed.length/6;
  if(!Number.isInteger(n)||n<3||n>80000||ix.length>360000||ix.length%3)return null;
  const edges=new Map(),locked=new Uint8Array(n),sum=new Float64Array(n*3),degree=new Uint32Array(n);
  if(contact){if(contact.length!==n)return null;locked.set(contact)}
  // Default skull guard: 15 degrees. Shaft-only caller may use 30 degrees.
  function edge(a,b){
    if(a===b){locked[a]=1;return}
    const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*n+hi;
    edges.set(key,(edges.get(key)||0)+1);
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    if(a>=n||b>=n||c>=n)return null;
    edge(a,b);edge(b,c);edge(c,a);
  }
  function cosine(a,b){
    const x=a*6+3,y=b*6+3;
    const an=Math.hypot(packed[x],packed[x+1],packed[x+2]),bn=Math.hypot(packed[y],packed[y+1],packed[y+2]);
    return an>1e-8&&bn>1e-8?(packed[x]*packed[y]+packed[x+1]*packed[y+1]+packed[x+2]*packed[y+2])/(an*bn):-1;
  }
  for(const [key,count] of edges){
    const a=Math.floor(key/n),b=key%n;
    if(count!==2||!(cosine(a,b)>=cosLimit)){locked[a]=1;locked[b]=1}
  }
  // Protect a ring around contact and feature edges before averaging normals.
  const protectedRing=locked.slice();for(const key of edges.keys()){const a=Math.floor(key/n),b=key%n;if(locked[a]||locked[b])protectedRing[a]=protectedRing[b]=1}
  locked.set(protectedRing);
  for(const [key,count] of edges){
    const a=Math.floor(key/n),b=key%n;
    if(count!==2||locked[a]||locked[b])continue;
    for(let k=0;k<3;k++){sum[a*3+k]+=packed[b*6+3+k];sum[b*3+k]+=packed[a*6+3+k]}
    degree[a]++;degree[b]++;
  }
  const out=packed.slice();let changed=0;
  for(let i=0;i<n;i++){
    if(locked[i]||degree[i]<3)continue;
    const j=i*6+3,k=i*3;
    const oldLen=Math.hypot(packed[j],packed[j+1],packed[j+2]);
    if(!(oldLen>1e-8&&Number.isFinite(oldLen)))continue;
    // Face2d: bounded adaptive averaging on occipital normals only.
    let x,y,z,len,accepted=false;
    for(const w of (adaptive?[.4,.2,.1,.05]:[.2])){
      x=(1-w)*packed[j]+w*sum[k]/degree[i];y=(1-w)*packed[j+1]+w*sum[k+1]/degree[i];z=(1-w)*packed[j+2]+w*sum[k+2]/degree[i];len=Math.hypot(x,y,z);
      if(len>1e-8&&Number.isFinite(len)&&(x*packed[j]+y*packed[j+1]+z*packed[j+2])/(len*oldLen)>=0.999390827){accepted=true;break;}
    }
    if(!accepted)continue; // max 2 degrees
    out[j]=x/len;out[j+1]=y/len;out[j+2]=z/len;
    if(out[j]!==packed[j]||out[j+1]!==packed[j+1]||out[j+2]!==packed[j+2])changed++;
  }
  return changed?{packed:out,changed}:null;
}
// Body20: keep the current primary geometry for the two largest measured deviations.
// This is an explicit reference fallback, not a new high-poly reconstruction.
const BODY20_REFERENCE = new Set(['Coccyx (reconstruction)','Sternum']);
// The primary packed vertices already contain the renderer's original normals.
/* Skeleton 38 — display-only comparison, independent of production geometry.
   BodyParts3D, © The Database Center for Life Science, CC BY 4.0.
   https://creativecommons.org/licenses/by/4.0/
   V38 derived experimental LOD, not clinical or collision geometry. */
globalThis.AnatomySkeletonCompareV18=(()=>{
'use strict';
const SMOOTH_SHA='6d065673cc40fb484fba018fc4b784a925ff4d2cd7061af5b232d0acfeddd5b0';
const SMOOTH2_SHA='22d44b483a2bcb3aa236fb7f7766a188e34070d91e6e4506895d216fb81757c4';
const SMOOTH3_SHA='59302769607ec87ea3e72fcb02075742d9c87605a7340cdaf7c4eeadd10dcea8';
const PACK_SHAS=new Set(['737e4d5ca415e20ae3edd69e828af38922f62594f6b03c5d7164812978c49c4d',SMOOTH_SHA,SMOOTH2_SHA,SMOOTH3_SHA]);
const PACK_BYTES=31052449, TRIANGLES=2056486;
const SOURCE_IDS=new Set(['55a8d22','c586f87d']);
const hex=a=>Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);assert(n>1e-8,'Вырожденная система координат');return a.map(v=>v/n)};
const point=(p,i)=>[p[i],p[i+1],p[i+2]];
function axes(a,b,c){const x=unit(sub(b,a)),z=unit(cross(x,sub(c,a)));return [x,cross(z,x),z]}
function frame(rest,start,end){
  const a=point(rest,start);let b=start,max=-1;
  for(let i=start+6;i<end;i+=6){const d=sub(point(rest,i),a),s=dot(d,d);if(s>max){max=s;b=i}}
  const x=unit(sub(point(rest,b),a));let c=start;max=-1;
  for(let i=start+6;i<end;i+=6){const d=cross(x,sub(point(rest,i),a)),s=dot(d,d);if(s>max){max=s;c=i}}
  return {ids:[start,b,c],origin:a,axes:axes(a,point(rest,b),point(rest,c))};
}
function transform(f,pose,anchor,m,t,read=offset=>point(pose,offset)){
  const [i,j,k]=f.ids,q=read(i),e=axes(q,read(j),read(k)),p=f.axes;
  for(let col=0;col<3;col++)for(let row=0;row<3;row++)m[col*3+row]=e[0][row]*p[0][col]+e[1][row]*p[1][col]+e[2][row]*p[2][col];
  const d=sub(anchor,f.origin);
  for(let row=0;row<3;row++)t[row]=q[row]+m[row]*d[0]+m[3+row]*d[1]+m[6+row]*d[2];
}
async function parsePack(blob,bones,fingerprint){
  assert(SOURCE_IDS.has(fingerprint),'Скелет приложения изменился: нужна повторная регистрация V38');
  assert(blob.size===PACK_BYTES,'Выбери файл Skeleton-38-Locked-Candidate.aev38');
  const buffer=await blob.arrayBuffer(),bytes=new Uint8Array(buffer);
  const digest=hex(await crypto.subtle.digest('SHA-256',buffer));assert(PACK_SHAS.has(digest),'Контрольная сумма V38 не совпадает');
  assert(new TextDecoder().decode(bytes.subarray(0,8))==='AEV38LOD','Неверный формат');
  const len=new DataView(buffer).getUint32(8,true),base=12+len;
  assert(len>0&&len<200000&&base<buffer.byteLength,'Неверный заголовок');
  const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(12,base)));
  assert(meta.format==='anatomy-compare-v38'&&meta.revision===38&&meta.units==='mm'&&meta.entries.length===206&&bones.length===206,'Несовместимый скелет');
  // V38 metadata is not 4-byte aligned; copy only its mesh payload into an aligned buffer.
  const meshBuffer=base%4===0?buffer:buffer.slice(base), meshBase=base%4===0?base:0;
  let nv=0,ni=0;
  const entries=meta.entries.map((e,i)=>{
    assert(e.label===bones[i][0]&&e.id==='bone-'+String(i+1).padStart(3,'0'),'Не совпадает идентификатор кости '+i);
    assert(Array.isArray(e.anchor)&&e.anchor.length===3&&e.anchor.every(Number.isFinite),'Неверная привязка');
    assert(Number.isInteger(e.vertices)&&e.vertices>=3&&e.vertices<500000&&Number.isInteger(e.indices)&&e.indices>=3&&e.indices%3===0,'Размер сетки');
    assert(e.indexType==='uint16'||e.indexType==='uint32','Тип индексов');
    const off=meshBase+e.vertexOffset,io=meshBase+e.indexOffset,sz=e.indexType==='uint16'?2:4;
    assert(off>=meshBase&&io>=meshBase&&off%4===0&&io%sz===0&&off+e.vertices*12<=meshBuffer.byteLength&&io+e.indices*sz<=meshBuffer.byteLength,'Границы сетки');
    const v=new Float32Array(meshBuffer,off,e.vertices*3),ix=sz===2?new Uint16Array(meshBuffer,io,e.indices):new Uint32Array(meshBuffer,io,e.indices);
    assert(v.every(n=>Number.isFinite(n)&&Math.abs(n)<3000)&&ix.every(n=>n<e.vertices),'Повреждённая сетка');
    const out={...e,v,ix,baseVertex:nv,firstIndex:ni};nv+=e.vertices;ni+=e.indices;return out;
  });
  assert(ni/3===TRIANGLES&&meta.triangleCount===TRIANGLES,'Неверное количество треугольников');
  return {entries,nv,ni,smooth:digest===SMOOTH3_SHA?3:digest===SMOOTH2_SHA?2:digest===SMOOTH_SHA?1:0};
}
function packVertices(v,ix){
  const n=v.length/3,out=new Float32Array(n*6);
  for(let i=0;i<n;i++){out[i*6]=v[i*3];out[i*6+1]=v[i*3+1];out[i*6+2]=v[i*3+2]}
  for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2],vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    for(let k=0;k<3;k++){const j=ix[i+k]*6+3;out[j]+=x;out[j+1]+=y;out[j+2]+=z}
  }
  for(let i=3;i<out.length;i+=6){const n=Math.hypot(out[i],out[i+1],out[i+2])||1;out[i]/=n;out[i+1]/=n;out[i+2]/=n}
  return out;
}
function program(gl,original){
  const vs='attribute vec3 pos,norm;uniform mat3 basis;uniform vec3 offset;uniform vec2 rot,scale,tilt,twist;uniform float factor;uniform vec3 camera;varying float light;void main(){vec3 v=basis*pos+offset;vec3 nn=basis*norm;float x=v.x*rot.x+(v.y+100.0)*rot.y;float z=-v.x*rot.y+(v.y+100.0)*rot.x;float y=v.z-782.895;vec3 q=vec3(x,y*tilt.x-z*tilt.y,y*tilt.y+z*tilt.x);q.xy=vec2(q.x*twist.x-q.y*twist.y,q.x*twist.y+q.y*twist.x);gl_Position=vec4(q.x*factor*scale.x*camera.x+camera.y,(-0.88+(q.y+853.375)*factor*scale.y)*camera.x+camera.z,q.z*factor/2200.0,1.0);vec3 n=vec3(nn.x*rot.x+nn.y*rot.y,nn.z,-nn.x*rot.y+nn.y*rot.x);n.yz=vec2(n.y*tilt.x-n.z*tilt.y,n.y*tilt.y+n.z*tilt.x);n.xy=vec2(n.x*twist.x-n.y*twist.y,n.x*twist.y+n.y*twist.x);light=0.55+0.45*abs(dot(n,normalize(vec3(-0.3,0.5,-1.0))));}';
  const fs='precision mediump float;uniform vec3 tint;varying float light;void main(){gl_FragColor=vec4(tint*light,1.0);}';
  const p=gl.createProgram();assert(p,'WebGL: программа не создана');const shaders=[];
  try{for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(kind);assert(s,'WebGL: шейдер не создан');shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);assert(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s)||'Ошибка шейдера');gl.attachShader(p,s)}
    const pos=gl.getAttribLocation(original,'pos'),norm=gl.getAttribLocation(original,'norm');
    assert(pos>=0&&norm>=0,'Атрибуты исходного рендера');
    gl.bindAttribLocation(p,pos,'pos');gl.bindAttribLocation(p,norm,'norm');gl.linkProgram(p);
    assert(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p)||'Ошибка программы');
    return {p,pos,norm,u:Object.fromEntries(['basis','offset','rot','scale','tilt','twist','factor','camera','tint'].map(k=>[k,gl.getUniformLocation(p,k)]))};
  }catch(e){gl.deleteProgram(p);throw e}finally{for(const s of shaders)gl.deleteShader(s)}
}
const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('anatomy-skeleton-compare-v38',1);r.onupgradeneeded=()=>r.result.createObjectStore('models');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Хранилище занято'))});
async function stored(value){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('models',value?'readwrite':'readonly'),store=tx.objectStore('models'),r=value?store.put(value,'v38'):store.get('v38');let result;r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Хранилище недоступно'))})}finally{d.close()}}
// Skull1: protect all 22 cranial/facial bones and six delicate auditory ossicles.
// Keep original geometry until a region-specific sculpt audit passes.
const SKULL_REFERENCE = new Set(["Mandible","Left maxilla","Right maxilla","Left zygomatic bone","Right zygomatic bone","Left nasal bone","Right nasal bone","Left lacrimal bone","Right lacrimal bone","Frontal bone","Sphenoid bone","Ethmoid","Left palatine bone","Right palatine bone","Left inferior nasal concha","Right inferior nasal concha","Vomer","Left parietal bone","Right parietal bone","Left temporal bone","Right temporal bone","Occipital bone","Left malleus (reconstruction)","Left incus (reconstruction)","Left stapes (reconstruction)","Right malleus (reconstruction)","Right incus (reconstruction)","Right stapes (reconstruction)"]);
// The primary packed vertices already contain the renderer's original normals.
function displayEntries(pack,rest,bones,referenceIndices){
  let nv=0,ni=0,protectedCount=0,body20ReferenceCount=0;
  const entries=pack.entries.map((e,i)=>{
    let entry=e;
    if((SKULL_REFERENCE.has(e.label)||BODY20_REFERENCE.has(e.label))&&referenceIndices){
      const b=bones[i],start=b[6]*6,end=i+1<bones.length?bones[i+1][6]*6:rest.length;
      assert(b[0]===e.label&&end>start&&(end-start)%6===0,'Неверная геометрия эталона: '+e.label);
      const vertices=(end-start)/6,ix=referenceIndices.slice(b[4],b[4]+b[5]);
      assert(ix.length===b[5]&&ix.length%3===0&&ix.every(j=>j<vertices),'Индексы эталона: '+e.label);
      const anchor=[rest[start],rest[start+1],rest[start+2]],packed=rest.slice(start,end);
      for(let j=0;j<packed.length;j+=6){for(let k=0;k<3;k++)packed[j+k]-=anchor[k]}
      entry={...e,anchor,vertices,indices:ix.length,ix,packed};
      if(SKULL_REFERENCE.has(e.label))protectedCount++;else body20ReferenceCount++;
    }
    const result={...entry,baseVertex:nv,firstIndex:ni};
    nv+=entry.vertices;ni+=entry.indices;return result;
  });
  assert(!referenceIndices||protectedCount===SKULL_REFERENCE.size,'Неполный набор эталонных костей черепа');
  assert(!referenceIndices||body20ReferenceCount===BODY20_REFERENCE.size,'Неполный набор эталонных костей Body20');
  return {...pack,entries,nv,ni,protectedCount,body20ReferenceCount};
}
// Compare the final display mesh against the primary rest mesh, once at load.
// Different index layouts have no proven vertex correspondence: mark the bone,
// not a guessed displacement. Equal layouts permit exact local triangle flags.
async function bodyDifference(entry,packed,rest,bones,referenceIndices,index,pause=async()=>{}){
  const b=bones[index],start=b[6]*6,end=index+1<bones.length?bones[index+1][6]*6:rest.length;
  const n=packed.length/6,ix=entry.ix;
  if(end-start!==packed.length||ix.length!==b[5])return {kind:'mesh',changedTriangles:ix.length/3,changedVertices:null};
  for(let i=0;i<ix.length;i++){
    if(ix[i]!==referenceIndices[b[4]+i])return {kind:'mesh',changedTriangles:ix.length/3,changedVertices:null};
    if((i&8191)===8191)await pause();
  }
  const mask=new Uint8Array(n);let changedVertices=0;
  for(let i=0;i<n;i++){
    const j=i*6;
    for(let k=0;k<6;k++){
      const expected=k<3?Math.fround(rest[start+j+k]-entry.anchor[k]):rest[start+j+k];
      if(Math.abs(packed[j+k]-expected)>(k<3?.0001:.000001)){mask[i]=1;changedVertices++;break;}
    }
    if((i&2047)===2047)await pause();
  }
  if(!changedVertices)return {kind:'same',changedTriangles:0,changedVertices:0};
  let changed=0;
  for(let i=0;i<ix.length;i+=3){if(mask[ix[i]]||mask[ix[i+1]]||mask[ix[i+2]])changed+=3;if(i%6144===0)await pause();}
  if(!changed||changed===ix.length)return {kind:'local',changedTriangles:changed/3,changedVertices};
  const ordered=new Uint32Array(ix.length);let unchanged=0,marked=ix.length-changed;
  for(let i=0;i<ix.length;i+=3){
    if(mask[ix[i]]||mask[ix[i+1]]||mask[ix[i+2]]){ordered[marked++]=ix[i];ordered[marked++]=ix[i+1];ordered[marked++]=ix[i+2];}
    else{ordered[unchanged++]=ix[i];ordered[unchanged++]=ix[i+1];ordered[unchanged++]=ix[i+2];}
    if(i%6144===0)await pause();
  }
  return {kind:'local',changedTriangles:changed/3,changedVertices,ordered};
}
function create({gl,original,rest,pose,bones,pointAt,referenceIndices,stage,restore,render,fingerprint}){
  const style=document.createElement('style');style.textContent='#aeSkeletonCompare18{position:absolute;z-index:11;bottom:7px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:3px;max-width:calc(100% - 78px);pointer-events:none}#aeSkeletonCompare18 .ae-skeleton-tabs{display:flex;gap:2px;padding:3px;border:1px solid rgba(220,220,235,.16);border-radius:18px;background:rgba(38,38,44,.88);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:0 3px 14px #0005;pointer-events:auto}#aeSkeletonCompare18 button{height:30px;min-height:30px;min-width:76px;padding:0 11px;margin:0;border:0;border-radius:14px;background:transparent;color:#e5e3df;font:600 11px system-ui;white-space:nowrap}#aeSkeletonCompare18 button[aria-pressed=true]{background:#d8b779;color:#171719}#aeSkeletonCompare18 button:disabled{opacity:.55}#aeSkeletonCompare18 output{max-width:100%;padding:2px 6px;border-radius:6px;color:#e6d6ae;background:rgba(27,27,30,.85);font:10px system-ui;text-align:center;overflow-wrap:anywhere;line-height:1.2}#aeSkeletonCompare18 output:empty{display:none}';
  document.head.append(style);
  const el=document.createElement('div');el.id='aeSkeletonCompare18';
  const tabs=document.createElement('div');tabs.className='ae-skeleton-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Сравнение скелетов');
  const a=document.createElement('button'),b=document.createElement('button'),diff=document.createElement('button'),status=document.createElement('output'),input=document.createElement('input');
  a.type=b.type='button';a.textContent='Исходный';b.textContent='Skeleton 38';a.title='Исходная модель приложения';b.title='Экспериментальная геометрия V38 — только отображение';
  diff.type='button';diff.textContent='Отличия';diff.title='Красный: отличающаяся сетка кости или изменённые треугольники';diff.hidden=true;diff.style.minWidth='64px';
  status.setAttribute('aria-live','polite');input.type='file';input.hidden=true;
  const importButton=document.createElement('button');importButton.type='button';importButton.textContent='Импорт V38';importButton.hidden=true;importButton.style.cssText='pointer-events:auto;background:#303035;min-height:44px;';input.accept='.aev38,.gz,application/octet-stream,application/gzip';tabs.append(a,b,diff);el.append(tabs,status,importButton,input);stage.append(el);
  let ready=null,active=false,wanted=false,loading=false,cached=null,lastLoadReport=null,showDifferences=true;
  const profileEnabled=new URLSearchParams(location.search).get('benchmark')==='1';
  const variantLabel=()=>(ready?.smooth?'V38 · Sculpt Smooth'+ready.smooth:'V38 · только внешний вид')+(ready?.protectedCount?' · череп: эталон '+ready.protectedCount:'')+(ready?.body20ReferenceCount?' · Body20: эталон '+ready.body20ReferenceCount:'')+(ready?.face2Bones?' · Face2d: '+ready.face2Bones+' кости / '+ready.face2GeometryVertices+' форма / '+ready.face2NormalVertices+' нормали':'')+(ready?.bodyBones?' · Body1: '+ready.bodyBones+' кости / '+ready.bodyNormalVertices+' нормали':'')+(ready?.body2Changed?' · Body7: '+ready.body2Changed+'/'+ready.body2Eligible+' кости / '+ready.body2Vertices+' нормали':'')+(ready?.body3?' · Body3: '+Object.values(ready.body3).reduce((s,r)=>s+r.changed,0)+'/'+Object.values(ready.body3).reduce((s,r)=>s+r.total,0)+' форма':'');
  async function unpack(blob){const head=new Uint8Array(await blob.slice(0,2).arrayBuffer());if(head[0]!==31||head[1]!==139)return blob;assert(typeof DecompressionStream==='function','Браузер не поддерживает распаковку V38');return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob()}
  async function fetchSmooth(){for(const [version,sha] of [[3,SMOOTH3_SHA],[2,SMOOTH2_SHA],[1,SMOOTH_SHA]]){try{if(cached?.size===PACK_BYTES&&hex(await crypto.subtle.digest('SHA-256',await cached.arrayBuffer()))===sha)return cached;const response=await fetch('./Skeleton-38-Sculpt-Smooth'+version+'.aev38.gz',{cache:'no-store'});if(!response.ok)continue;const blob=await unpack(await response.blob());if(blob.size===PACK_BYTES&&hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))===sha)return blob}catch{}}return null}
  const sync=()=>{a.setAttribute('aria-pressed',String(!active));b.setAttribute('aria-pressed',String(active));diff.hidden=!active;diff.setAttribute('aria-pressed',String(showDifferences&&active));b.disabled=loading;importButton.disabled=loading};
  const differenceLabel=()=>showDifferences&&ready?' · Красный: сетка/поверхность '+ready.differences.bones+'/'+ready.entries.length:' · Без подсветки';
  diff.onclick=()=>{if(!active)return;showDifferences=!showDifferences;status.textContent=variantLabel()+differenceLabel();sync();render();};
  const dispose=m=>{if(!m)return;gl.deleteBuffer(m.vbo);gl.deleteBuffer(m.ibo);gl.deleteProgram(m.shader.p)};
  const originalMode=(msg='')=>{wanted=false;active=false;importButton.hidden=true;status.textContent=msg;sync();render()};
  a.onclick=()=>originalMode();
  importButton.onclick=()=>{wanted=true;input.click()};
  b.onclick=async()=>{if(loading)return;showDifferences=true;wanted=true;importButton.hidden=true;if(ready){active=true;status.textContent=variantLabel()+differenceLabel();sync();render();return;}loading=true;sync();status.textContent='Загрузка Skeleton 38…';let blob=null;try{await cacheRead;blob=await fetchSmooth()||cached;if(!blob){let response=await fetch('./Skeleton-38-Locked-Candidate.aev38',{cache:'no-store'});if(response.ok){blob=await response.blob()}else{response=await fetch('./Skeleton-38-Locked-Candidate.aev38.gz',{cache:'no-store'});assert(response.ok,'Файл V38 ещё не опубликован');assert(typeof DecompressionStream==='function'&&response.body,'Браузер не поддерживает распаковку V38');blob=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob()}}}catch(error){if(wanted){status.textContent='V38 недоступен на сервере · импортируй файл один раз';importButton.hidden=false;}wanted=false;}finally{loading=false;sync();}if(blob&&wanted)await load(blob,true);};
  input.onchange=async()=>{const file=input.files&&input.files[0];input.value='';if(!file){originalMode();return}try{await load(await unpack(file),true)}catch(error){status.textContent='V38: '+(error.message||error);importButton.hidden=false}};
  input.addEventListener('cancel',()=>originalMode());
  async function load(blob,persist){
    if(loading)return;loading=true;sync();status.textContent='Проверка V38…';
    let shader=null,vbo=null,ibo=null;
    const loadStart=performance.now(),profile=profileEnabled?{version:'Body17',status:'loading',rows:[]}:null;
    if(profile)lastLoadReport=profile;
    try{
      assert(gl.getExtension('OES_element_index_uint'),'Устройство не поддерживает индексные буферы V38');
      assert(referenceIndices,'Индексы основного скелета недоступны');
      const p=displayEntries(await parsePack(blob,bones,fingerprint()),rest,bones,referenceIndices);assert(!gl.isContextLost(),'WebGL недоступен');
      if(profile)Object.assign(profile,{parseAndDisplayMs:performance.now()-loadStart,smooth:p.smooth,vertices:p.nv,triangles:p.ni/3,allocatedBufferBytes:p.nv*24+p.ni*4,sourceFingerprint:fingerprint()});
      const frames=bones.map((_,i)=>frame(rest,bones[i][6]*6,i+1<bones.length?bones[i+1][6]*6:rest.length));
      shader=program(gl,original);vbo=gl.createBuffer();ibo=gl.createBuffer();assert(vbo&&ibo,'Недостаточно памяти');
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,p.nv*24,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,p.ni*4,gl.STATIC_DRAW);
      assert(gl.getError()===gl.NO_ERROR,'WebGL: не удалось выделить память');restore();
      let face2Bones=0,face2GeometryVertices=0,face2NormalVertices=0,bodyBones=0,bodyNormalVertices=0,body2Changed=0,body2Eligible=0,body2Vertices=0;
      const body3=Object.fromEntries(Object.keys(BODY3_PROFILES).map(k=>[k,{total:0,changed:0,vertices:0,maxMove:0,skipped:{}}]));
      const bodyBounds=body3Bounds(p.entries),differenceEntries=[],differences={bones:0,meshBones:0,localBones:0,triangles:0};
      for(let i=0;i<p.entries.length;i++){
        const e=p.entries[i],boneStart=profile?performance.now():0;let verts=e.packed||packVertices(e.v,e.ix);const ix=new Uint32Array(e.ix.length);
        if(e.packed&&face2Eligible(e.label)){
          let slice=performance.now();const pause=async()=>{if(performance.now()-slice>=7){await new Promise(r=>setTimeout(r,0));slice=performance.now()}};
          const contact=await body9ReliefMask(verts,e.ix,await face2ContactMask(e,p.entries,pause),pause);
          const geometry=await face2Geometry(verts,e.ix,pause,contact,BODY10_SKULL_PROFILE);
          const geometryOK=geometry&&await body14Accept(verts,geometry.packed,e.ix,pause,contact,.035);
          if(geometryOK){verts=geometry.packed;face2GeometryVertices+=geometry.changed;}
          const result=face2Normals(verts,e.ix,contact,0.965925826,e.label==='Occipital bone');
          const normalOK=result&&await body14Accept(verts,result.packed,e.ix,pause,contact);
          if(normalOK){verts=result.packed;face2NormalVertices+=result.changed;}
          if(geometryOK||normalOK)face2Bones++;
          await pause();
        }else if(!e.packed){
          const body=bodyShaftNormals(e.label,verts,e.ix);
          if(body){verts=body.packed;bodyBones++;bodyNormalVertices+=body.changed;await new Promise(r=>setTimeout(r,0));}
          if(body2Region(e.label)){
            const region=body2Region(e.label),audit=body3[region];audit.total++;
            // Yield while auditing; bound active CPU per bone, preserve data on timeout.
            // No new work in draw() or the pose/physics engine.
            let slice=performance.now(),spent=0;const budgetStop={};
            const pause=async()=>{const elapsed=performance.now()-slice;if(spent+elapsed>=65||!wanted)throw budgetStop;if(elapsed>=6){spent+=elapsed;await new Promise(r=>setTimeout(r,0));slice=performance.now();}};
            let g;
            try{g=await body3Geometry(e,verts,p.entries,bodyBounds,i,pause);if(g.packed&&!await body14Accept(verts,g.packed,e.ix,pause,null,BODY3_PROFILES[region].maxMove))g={state:'quality-rejected'};await pause();}
            catch(error){if(error!==budgetStop)throw error;g={state:'budget'};}
            if(g.state==='changed'){verts=g.packed;audit.changed++;audit.vertices+=g.changed;audit.maxMove=Math.max(audit.maxMove,g.maxMove);}
            else audit.skipped[g.state]=(audit.skipped[g.state]||0)+1;
            body2Eligible++;
            // Body5: preserve Body3 shape and contact locks; dense normals only.
            let normalSlice=performance.now(),normalSpent=0;const stopNormals={};
            const normalPause=async()=>{const elapsed=performance.now()-normalSlice;if(normalSpent+elapsed>=250||!wanted)throw stopNormals;if(elapsed>=5){normalSpent+=elapsed;await new Promise(r=>setTimeout(r,0));normalSlice=performance.now();}};
            let refined;
            try{
              if(verts.length/6>160000||e.ix.length>960000)refined={status:'budget'};
              else if(e.label==='Coccyx (reconstruction)')refined={status:'reference'};
              else{const contact=await body5ContactMask(e,verts,p.entries,bodyBounds,i,BODY3_PROFILES[region],normalPause);refined=await body5Normals(e.label,verts,e.ix,normalPause,contact);if(refined.packed&&!await body14Accept(verts,refined.packed,e.ix,normalPause,contact))refined={status:'quality-rejected'};await normalPause();}
            }catch(error){if(error!==stopNormals)throw error;refined={status:'budget'};}
            audit.normalStatus??={};audit.normalStatus[refined.status]=(audit.normalStatus[refined.status]||0)+1;
            if(refined.status==='changed'){audit.normalEnergy??={before:0,after:0,bones:0};audit.normalEnergy.before+=refined.beforeEnergy;audit.normalEnergy.after+=refined.afterEnergy;audit.normalEnergy.bones++;}
            if(g.state==='changed')audit.maxThicknessLoss=Math.max(audit.maxThicknessLoss??0,g.maxLoss);
            if(refined.packed){verts=refined.packed;body2Changed++;body2Vertices+=refined.changed;}
            await new Promise(r=>setTimeout(r,0));
          }
        }
        let diffSlice=performance.now();
        const d=await bodyDifference(e,verts,rest,bones,referenceIndices,i,async()=>{if(performance.now()-diffSlice>=5){await new Promise(r=>setTimeout(r,0));diffSlice=performance.now();}});
        const changed=d.changedTriangles*3;
        if(changed){differences.bones++;differences[d.kind==='mesh'?'meshBones':'localBones']++;differences.triangles+=d.changedTriangles;}
        differenceEntries.push({anchor:e.anchor,count:e.indices,first:e.firstIndex,changed});
        const drawOrder=d.ordered||e.ix;
        for(let j=0;j<ix.length;j++)ix[j]=e.baseVertex+drawOrder[j];
        assert(!gl.isContextLost(),'Контекст WebGL потерян');
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferSubData(gl.ARRAY_BUFFER,e.baseVertex*24,verts);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,e.firstIndex*4,ix);
        assert(gl.getError()===gl.NO_ERROR,'WebGL: ошибка загрузки кости');restore();
        if(profile)profile.rows.push({label:e.label,vertices:e.vertices,triangles:e.indices/3,wallMs:performance.now()-boneStart});
        if(i%8===7){status.textContent='V38 · '+(i+1)+'/206';await new Promise(r=>setTimeout(r,0))}
      }
      const model={shader,vbo,ibo,frames,smooth:p.smooth,triangles:p.ni/3,protectedCount:p.protectedCount,body20ReferenceCount:p.body20ReferenceCount,face2Bones,face2GeometryVertices,face2NormalVertices,bodyBones,bodyNormalVertices,body2Changed,body2Eligible,body2Vertices,body3,differences,entries:differenceEntries};
      dispose(ready);ready=model;shader=vbo=ibo=null;active=wanted;cached=blob;
      if(profile)Object.assign(profile,{status:'ready',loadMs:performance.now()-loadStart,body3,differences,body20ReferenceCount:p.body20ReferenceCount,face2Bones,face2GeometryVertices,face2NormalVertices});
      status.textContent=active?variantLabel()+differenceLabel():'';
      if(persist)stored(blob).catch(()=>{if(active)status.textContent='V38 · сохранение только в этой сессии'});
    }catch(error){if(profile)Object.assign(profile,{status:'failed',loadMs:performance.now()-loadStart,error:String(error.message||error)});if(vbo)gl.deleteBuffer(vbo);if(ibo)gl.deleteBuffer(ibo);if(shader)gl.deleteProgram(shader.p);cached=null;active=false;wanted=false;importButton.hidden=false;status.textContent='V38: '+(error.message||error)}
    finally{restore();loading=false;sync();render()}
  }
  const cacheRead=stored().then(blob=>{if(blob instanceof Blob&&!cached)cached=blob}).catch(()=>{});
  const m=new Float32Array(9),t=new Float32Array(3),red=new Float32Array([1,.075,.055]);
  function draw(view,selection,normal,highlight){
    if(!active||!ready)return null;
    const {shader:{p,pos,norm,u},vbo,ibo,entries,frames}=ready;
    try{
      assert(!gl.isContextLost(),'Контекст WebGL потерян');
      gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
      gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
      gl.enableVertexAttribArray(norm);gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12);
      gl.uniform2f(u.rot,Math.cos(view.a),Math.sin(view.a));gl.uniform2f(u.tilt,Math.cos(view.pitch),Math.sin(view.pitch));gl.uniform2f(u.twist,Math.cos(view.roll),Math.sin(view.roll));
      gl.uniform2f(u.scale,2*view.s/view.w,2*view.s/view.h);gl.uniform1f(u.factor,view.f);gl.uniform3f(u.camera,view.mag,2*view.panX/view.w,-2*view.panY/view.h);
      let calls=0;
      for(let i=0;i<entries.length;i++){const e=entries[i];transform(frames[i],pose,e.anchor,m,t,pointAt?offset=>pointAt(i,offset):undefined);gl.uniformMatrix3fv(u.basis,false,m);gl.uniform3fv(u.offset,t);
        const marked=showDifferences?e.changed:0,plain=e.count-marked;
        if(plain){gl.uniform3fv(u.tint,selection.has(i)?highlight:normal);gl.drawElements(gl.TRIANGLES,plain,gl.UNSIGNED_INT,e.first*4);calls++;}
        if(marked){gl.uniform3fv(u.tint,red);gl.drawElements(gl.TRIANGLES,marked,gl.UNSIGNED_INT,(e.first+plain)*4);calls++;}
      }
      return {triangles:ready.triangles,calls};
    }catch(error){active=false;wanted=false;status.textContent='V38 отключён: '+(error.message||error);sync();gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);return null}
    finally{restore()}
  }
  sync();
  return {draw,mode:()=>active?'v18':'original',benchmarkSnapshot:()=>lastLoadReport?JSON.parse(JSON.stringify(lastLoadReport)):null,body3Audit:()=>ready?.body3?JSON.parse(JSON.stringify(ready.body3)):null};
}
return {create,frame,transform,packVertices,parsePack,displayEntries,face2Normals,face2Geometry,face2ContactMask,face2Eligible,bodyShaftNormals,body2Region,body2Normals,body3Bounds,body3ContactMask,body3Geometry,BODY3_PROFILES,body4SortEdges,body5Normals,body5ContactMask,body5ReliefEdge,body6NormalScore,body6PeakCandidate,body7MeshAudit,body9ReliefMask,body10Strength,BODY10_SKULL_PROFILE,bodyDifference,body11SweptBounds,body11ContactRisk,body11CheckSelfContact,body12Separated,body13EdgeKeys,body14Accept};
})();