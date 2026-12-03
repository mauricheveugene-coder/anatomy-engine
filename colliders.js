// Independent signed-distance-field collision helpers, extracted unchanged.
function sdfSample(f,x,y,z){const step=f.step||2;let a=(x-f.o[0])/step,b=(y-f.o[1])/step,c=(z-f.o[2])/step;const [nx,ny,nz]=f.n;if(a<0||b<0||c<0||a>=nx-1||b>=ny-1||c>=nz-1)return 100;const i=Math.floor(a),j=Math.floor(b),k=Math.floor(c);a-=i;b-=j;c-=k;const aa=1-a,bb=1-b,cc=1-c,base=(i*ny+j)*nz+k,next=base+ny*nz,data=f.d;let d=0;d+=data[base]*aa*bb*cc;d+=data[base+1]*aa*bb*c;d+=data[base+nz]*aa*b*cc;d+=data[base+nz+1]*aa*b*c;d+=data[next]*a*bb*cc;d+=data[next+1]*a*bb*c;d+=data[next+nz]*a*b*cc;d+=data[next+nz+1]*a*b*c;return d*(f.quant||.125);}
// MP37: optionally reuse an exact center sample from the same field and point.
function sdfWorldSample(f,x,y,z){const o=f.contactOrigin,u=f.contactAxes,rx=x-o[0],ry=y-o[1],rz=z-o[2];return sdfSample(f,0+u[0][0]*rx+u[0][1]*ry+u[0][2]*rz,0+u[1][0]*rx+u[1][1]*ry+u[1][2]*rz,0+u[2][0]*rx+u[2][1]*ry+u[2][2]*rz);}
function sdfPush(f,x,y,z,knownDistance,cutoff){const o=f.contactOrigin||f.frame[0].now,u=f.contactAxes||f.frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k])),rx=x-o[0],ry=y-o[1],rz=z-o[2],u0=u[0],u1=u[1],u2=u[2],a=u0[0]*rx+u0[1]*ry+u0[2]*rz,b=u1[0]*rx+u1[1]*ry+u1[2]*rz,c=u2[0]*rx+u2[1]*ry+u2[2]*rz,d=knownDistance===undefined?sdfSample(f,a,b,c):knownDistance,margin=Math.min(.5,(f.step||2)/4);if(cutoff!==undefined&&(!Number.isFinite(d)||d>=cutoff))return null;if(d>=margin)return null;const h=margin,g0=sdfSample(f,a+h,b,c)-sdfSample(f,a-h,b,c),g1=sdfSample(f,a,b+h,c)-sdfSample(f,a,b-h,c),g2=sdfSample(f,a,b,c+h)-sdfSample(f,a,b,c-h),l=Math.hypot(g0,g1,g2);if(l<1e-6)return null;const scale=Math.min(3,(margin-d)/Math.max(.5,l/(2*h)));return [scale*(u0[0]*g0+u1[0]*g1+u2[0]*g2)/l,scale*(u0[1]*g0+u1[1]*g1+u2[1]*g2)/l,scale*(u0[2]*g0+u1[2]*g1+u2[2]*g2)/l];}

function boneSdfPoints(field,pivot){const out=[];for(let i=1;i<field.n[0]-1;i+=2)for(let j=1;j<field.n[1]-1;j+=2)for(let k=1;k<field.n[2]-1;k+=2){const p=[i,j,k].map((x,a)=>field.o[a]+(field.step||2)*x);if(Math.hypot(...p.map((x,a)=>x-pivot[a]))>38)continue;if(Math.abs(sdfSample(field,...p))<=1.2)out.push(p);}return out;}


// Conservative world-space bounds of the sampled field, including rotated bones.
function sdfWorldBounds(f){
 const o=f.contactOrigin,u=f.contactAxes,lo=f.o,hi=lo.map((x,k)=>x+(f.step||2)*(f.n[k]-1));
 return [0,1,2].map(k=>{
  let a=o[k],b=o[k];
  for(let j=0;j<3;j++){const v=u[j][k]*lo[j],w=u[j][k]*hi[j];a+=Math.min(v,w);b+=Math.max(v,w);}
  return [a-0.01,b+0.01];
 });
}
// Exact per-field frame cache: never approximate a moved collider or omit candidates.
function refreshSdfFrame(f,cache,force=false){
 const frame=f.frame,origin=frame[0].now,old=cache.get(f),step=f.step||2;
 let same=!force&&!!old&&f.contactAxes===old.axes&&f.worldBounds===old.bounds&&Object.is(step,old.step)&&old.coords.length===frame.length*3;
 if(same){outer:for(let i=0;i<frame.length;i++){const p=frame[i].now;for(let k=0;k<3;k++)if(!Object.is(p[k],old.coords[i*3+k])){same=false;break outer;}}}
 if(same)for(let k=0;k<3;k++)if(!Object.is(f.o[k],old.o[k])||!Object.is(f.n[k],old.n[k])){same=false;break;}
 if(same){f.contactOrigin=origin;return false;}
 f.contactOrigin=origin;f.contactAxes=frame.slice(1).map(a=>a.now.map((v,k)=>v-origin[k]));f.worldBounds=sdfWorldBounds(f);
 const entry=old&&old.coords.length===frame.length*3?old:{coords:new Float64Array(frame.length*3),o:new Float64Array(3),n:new Float64Array(3)};
 for(let i=0;i<frame.length;i++)for(let k=0;k<3;k++)entry.coords[i*3+k]=frame[i].now[k];
 for(let k=0;k<3;k++){entry.o[k]=f.o[k];entry.n[k]=f.n[k];}
 entry.step=step;entry.axes=f.contactAxes;entry.bounds=f.worldBounds;cache.set(f,entry);return true;
}
function sdfContainsWorld(f,x,y,z){
 const b=f.worldBounds;return !b||(x>=b[0][0]&&x<=b[0][1]&&y>=b[1][0]&&y<=b[1][1]&&z>=b[2][0]&&z<=b[2][1]);
}
// Exact broad phase: preserve original field order and inclusive bounds.
function createSdfBroadPhase(){
 let root=null,fields=[],versions=[],fallback=[],leaves=[],kinds=[],refitsSinceBuild=0,leafCount=0,treeCost=0,buildCost=0;
 const stats={builds:0,reuses:0,queries:0,nodeChecks:0,fieldChecks:0,baselineChecks:0,refits:0,refittedLeaves:0,refittedNodes:0,reusedLeaves:0,changedFields:0,topologyRebuilds:0,periodicRebuilds:0,qualityRebuilds:0};
 const kind=b=>!b?0:b.length===3&&b.every(q=>q.length===2&&q.every(Number.isFinite)&&q[0]<=q[1])?1:2;
 function area(n){const x=n.hi[0]-n.lo[0],y=n.hi[1]-n.lo[1],z=n.hi[2]-n.lo[2];return x*y+x*z+y*z;}
 function bounds(n){for(let k=0;k<3;k++){let lo=Infinity,hi=-Infinity;if(n.items){for(const i of n.items){const b=versions[i];lo=Math.min(lo,b[k][0]);hi=Math.max(hi,b[k][1]);}}else{lo=Math.min(n.left.lo[k],n.right.lo[k]);hi=Math.max(n.left.hi[k],n.right.hi[k]);}n.lo[k]=lo;n.hi[k]=hi;}}
 function rebuild(list){fields=list.slice();versions=list.map(f=>f.worldBounds);kinds=versions.map(kind);fallback=[];leafCount=0;treeCost=0;leaves=new Array(fields.length);const items=[];for(let i=0;i<fields.length;i++){if(kinds[i]===1)items.push(i);else if(kinds[i]===2)fallback.push(i);}
 function build(a,parent=null){if(!a.length)return null;const n={lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],parent};for(const i of a)for(let k=0;k<3;k++){n.lo[k]=Math.min(n.lo[k],versions[i][k][0]);n.hi[k]=Math.max(n.hi[k],versions[i][k][1]);}treeCost+=area(n);if(a.length<=4){n.items=a;leafCount++;for(const i of a)leaves[i]=n;return n;}const ext=n.hi.map((x,k)=>x-n.lo[k]),axis=ext.indexOf(Math.max(...ext));a.sort((i,j)=>(versions[i][axis][0]+versions[i][axis][1])-(versions[j][axis][0]+versions[j][axis][1])||i-j);const mid=a.length>>1;n.left=build(a.slice(0,mid),n);n.right=build(a.slice(mid),n);return n;}
 root=build(items);buildCost=treeCost;stats.builds++;refitsSinceBuild=0;}
 function refresh(list){
  if(list.length!==fields.length||list.some((f,i)=>f!==fields[i])){stats.topologyRebuilds++;rebuild(list);return;}
  const changed=[];for(let i=0;i<list.length;i++)if(list[i].worldBounds!==versions[i])changed.push(i);
  if(!changed.length){stats.reuses++;return;}stats.changedFields+=changed.length;
  if(changed.some(i=>kind(list[i].worldBounds)!==kinds[i])){stats.topologyRebuilds++;rebuild(list);return;}
  if(refitsSinceBuild>=32){stats.periodicRebuilds++;rebuild(list);return;}
  const dirty=new Set(),dirtyLeaves=new Set();for(const i of changed){versions[i]=list[i].worldBounds;const leaf=leaves[i];if(leaf){dirtyLeaves.add(leaf);for(let n=leaf;n&&!dirty.has(n);n=n.parent)dirty.add(n);}}
  function refit(n){if(!n||!dirty.has(n))return;if(!n.items){refit(n.left);refit(n.right);}const prior=area(n);bounds(n);treeCost+=area(n)-prior;stats.refittedNodes++;}
  refit(root);stats.refits++;stats.refittedLeaves+=dirtyLeaves.size;stats.reusedLeaves+=leafCount-dirtyLeaves.size;refitsSinceBuild++;if(Number.isFinite(treeCost)&&Number.isFinite(buildCost)&&treeCost>Math.max(1,buildCost)*1.35){stats.qualityRebuilds++;rebuild(list);}
 }
 function query(lo,hi,pad=0){stats.queries++;stats.baselineChecks+=fields.length;const l=lo.map(x=>x-pad),h=hi.map(x=>x+pad);const exact=f=>f.worldBounds&&f.worldBounds.every(([a,b],k)=>b>=l[k]&&a<=h[k]);if(!l.every(Number.isFinite)||!h.every(Number.isFinite)||l.some((x,k)=>x>h[k])||l.length!==3||h.length!==3)return fields.filter(exact);const [lx,ly,lz]=l,[hx,hy,hz]=h,ids=[];function visit(n){if(!n)return;stats.nodeChecks++;const a=n.lo,b=n.hi;if(a[0]>hx||b[0]<lx||a[1]>hy||b[1]<ly||a[2]>hz||b[2]<lz)return;if(n.items){for(const i of n.items){stats.fieldChecks++;const q=versions[i];if(q[0][1]>=lx&&q[0][0]<=hx&&q[1][1]>=ly&&q[1][0]<=hy&&q[2][1]>=lz&&q[2][0]<=hz)ids.push(i);}}else{visit(n.left);visit(n.right);}}visit(root);for(const i of fallback){stats.fieldChecks++;if(exact(fields[i]))ids.push(i);}return ids.sort((a,b)=>a-b).map(i=>fields[i]);}
 return {refresh,query,stats:()=>({...stats,fields:fields.length,refitsSinceBuild,qualityRatio:buildCost>0&&Number.isFinite(treeCost)?treeCost/buildCost:null})};
}

// MP65: exact point query, preserve field order (including equal push magnitudes).
function mp65LigamentCandidates(near,threshold=12){
 const valid=f=>f.worldBounds?.length===3&&f.worldBounds.every(q=>q.length===2&&q.every(Number.isFinite)&&q[0]<=q[1]);
 // Missing or malformed bounds retain the original exhaustive path.
 const indexed=near.length>=threshold&&near.every(valid),tree=indexed?createSdfBroadPhase():null;
 if(tree)tree.refresh(near);
 let queries=0,candidates=0;
 return {query(p){queries++;const q=tree&&p.length===3&&p.every(Number.isFinite)?tree.query(p,p):near;candidates+=q.length;return q;},stats:()=>({indexed,queries,candidates,baseline:queries*near.length})};
}
// MP52: identical SDF contact callback on main and worker threads.
function createLigamentContactPush(near,individual=false){
 const candidates=mp65LigamentCandidates(near);
 const push=p=>{
  let best=null,mag=0;
  for(const f of candidates.query(p)){
   if(!sdfContainsWorld(f,...p))continue;
   const v=sdfPush(f,...p,undefined,-.5);if(!v||v.length!==3||!Array.from(v).every(Number.isFinite))continue;
   const n=Math.hypot(...v);if(n>mag){mag=n;best=Array.from(v);}
  }
  return best;
 }; push.penetration=p=>{
  let depth=0;
  for(const f of candidates.query(p)){
   if(!sdfContainsWorld(f,...p))continue;
   const d=sdfWorldSample(f,...p);
   if(Number.isFinite(d))depth=Math.max(depth,-d-0.5);
  }
  return depth;
 };
 push.attachmentNormal=(id,p)=>{
  const f=near.find(f=>f.id===id);if(!f)return null;
  const gradient=[];
  for(let k=0;k<3;k++){
   const a=p.slice(),b=p.slice();a[k]+=.5;b[k]-=.5;
   const x=ownerDistance(f,a),y=ownerDistance(f,b);
   if(x===null||y===null)return null;gradient.push(x-y);
  }
  const n=Math.hypot(...gradient);return n>1e-8?gradient.map(x=>x/n):null;
 };
 function ownerDistance(f,p){if(!f||!sdfContainsWorld(f,...p))return null;const d=sdfWorldSample(f,...p);return Number.isFinite(d)?d:null;}
 push.individual=individual;push.nearCount=near.length;push.localFields=near;push.broadPhaseStats=candidates.stats;return push;
}
