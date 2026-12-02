// Anatomy Sculpt 2.6: bounded, offline voxel-union candidate. Millimetres.
function proposeShellUnion(mesh,G,C,F,opt={}){
 const {stepMm=.25,maxCells=100000,maxWork=5000000,maxFaces=50000,maxDriftMm=.25,landmarkIds=[],voidPaths=[],expectedComponents=1}=opt;
 const fail=(reason,extra={})=>({ok:false,reason,previewOnly:true,readyForCommit:false,...extra});
 const v=mesh.vertices,t=mesh.tri;
 if(typeof mesh.revision!=='string'||!mesh.revision||!Number.isFinite(stepMm)||stepMm<.01||stepMm>2||!Number.isFinite(maxDriftMm)||maxDriftMm<0||![maxCells,maxWork,maxFaces,expectedComponents].every(n=>Number.isSafeInteger(n)&&n>0)||maxCells>1000000||maxWork>20000000||maxFaces>200000||!Array.isArray(v)||!Array.isArray(t)||v.length>300000||t.length>600000||!Array.isArray(landmarkIds)||!Array.isArray(voidPaths)||landmarkIds.length>4096||voidPaths.length>64)throw Error('Invalid union settings');
 G.createGeometryGuard(v,t);
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const parent=Int32Array.from(v,(_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i;};
 for(let i=0;i<t.length;i+=3){const a=root(t[i]);parent[root(t[i+1])]=a;parent[root(t[i+2])]=a;}
 const groups=new Map();
 for(let i=0;i<t.length;i+=3){const id=root(t[i]);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(t.slice(i,i+3));}
 const shells=[];
 for(const faces of groups.values()){
  const ids=[...new Set(faces.flat())],map=new Map(ids.map((id,i)=>[id,i])),sv=ids.map(i=>v[i]),st=faces.flat().map(i=>map.get(i)),o=sv[0];
  let volume=0;for(const f of faces){const [a,b,c]=f.map(i=>sub(v[i],o));volume+=dot(a,cross(b,c))/6;}
  if(!(volume>0))return fail('nonpositive-shell-or-cavity');
  const audit=C.createCollisionGuard(st).audit(sv);
  if(!audit.complete||audit.contactPairs)return fail('source-shell-self-contact');
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of sv)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
  shells.push({faces,lo,hi});
 }
 if(shells.length<2)return fail('no-multiple-shells');
 const lo=[0,1,2].map(k=>Math.floor(Math.min(...shells.map(s=>s.lo[k]))/stepMm)-1),hi=[0,1,2].map(k=>Math.ceil(Math.max(...shells.map(s=>s.hi[k]))/stepMm)+1),dims=hi.map((x,k)=>x-lo[k]),[nx,ny,nz]=dims;
 const cells=nx*ny*nz;
 if(!lo.concat(hi).every(Number.isSafeInteger)||!Number.isSafeInteger(cells)||cells>maxCells)return fail('cell-budget');
 let work=0;
 function inside(p){
  let occupied=false;
  for(const s of shells){
   if(p.some((x,k)=>x<s.lo[k]||x>s.hi[k]))continue;
   work+=s.faces.length;if(work>maxWork)throw Error('work-budget');
   let angle=0;for(const f of s.faces){const [a,b,c]=f.map(i=>sub(v[i],p)),la=Math.hypot(...a),lb=Math.hypot(...b),lc=Math.hypot(...c);if(Math.min(la,lb,lc)<1e-10)throw Error('ambiguous-grid-point');angle+=2*Math.atan2(dot(a,cross(b,c)),la*lb*lc+dot(a,b)*lc+dot(a,c)*lb+dot(b,c)*la);}
   const w=angle/(4*Math.PI),n=Math.round(w);if(!Number.isFinite(w)||Math.abs(w-n)>1e-5||n<0||n>1)throw Error('ambiguous-grid-point');
   occupied ||= n===1;
  }return occupied;
 }
 const grid=new Uint8Array(cells),index=(x,y,z)=>x+nx*(y+ny*z),at=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<nx&&y<ny&&z<nz&&grid[index(x,y,z)]===1;
 let occupied=0;
 try{for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(inside([x,y,z].map((n,k)=>(n+lo[k]+.5)*stepMm))){grid[index(x,y,z)]=1;occupied++;}
 // Explicit reviewed void paths. Sample each segment at <= step/4; check all cells touching each sample (incl. boundaries).
 let probes=0;
 for(const path of voidPaths){
  if(!Array.isArray(path)||path.length<2||path.length>4096||!path.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('invalid-void-path');
  for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))*4/stepMm));
   if(!Number.isSafeInteger(n)||probes+n+1>20000)throw Error('void-probe-budget');
   for(let j=0;j<=n;j++){probes++;const p=a.map((x,k)=>x+(b[k]-x)*j/n);if(inside(p))throw Error('source-void-blocked');
    const q=p.map((x,k)=>x/stepMm-lo[k]),choices=q.map(x=>Math.abs(x-Math.round(x))<1e-8?[Math.round(x)-1,Math.round(x)]:[Math.floor(x)]);
    for(const x of choices[0])for(const y of choices[1])for(const z of choices[2])if(at(x,y,z))throw Error('candidate-void-blocked');
   }
  }
 }
 }catch(e){return fail(e.message,{cells,work});}
 if(!occupied)return fail('empty-union',{cells,work});
 const vertices=[],tri=[],ids=new Map();
 function vertex(p){const key=p.join(',');if(!ids.has(key)){ids.set(key,vertices.length);vertices.push(p.map((x,k)=>(x+lo[k])*stepMm));}return ids.get(key);}
 const sides=[
 [[-1,0,0],[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]],[[1,0,0],[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
 [[0,-1,0],[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],[[0,1,0],[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]],
 [[0,0,-1],[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]],[[0,0,1],[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]]];
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(at(x,y,z))for(const [d,corners] of sides)if(!at(x+d[0],y+d[1],z+d[2])){
  if(tri.length/3+2>maxFaces)return fail('face-budget',{cells,work});
  const [a,b,c,dv]=corners.map(p=>vertex([x+p[0],y+p[1],z+p[2]]));tri.push(a,b,c,a,c,dv);
 }
 let topology;try{topology=G.createGeometryGuard(vertices,tri);}catch(e){return fail('candidate-topology',{detail:e.message,cells,work});}
 if(topology.components!==expectedComponents)return fail('candidate-component-count',{components:topology.components,cells,work});
 // A vertex link must be one connected cycle; rejects point-touching closed surfaces.
 const links=vertices.map(()=>new Map());
 for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){const a=tri[i+j],b=tri[i+(j+1)%3],c=tri[i+(j+2)%3],m=links[a];if(!m.has(b))m.set(b,[]);if(!m.has(c))m.set(c,[]);m.get(b).push(c);m.get(c).push(b);}
 for(const m of links){const start=m.keys().next().value,seen=new Set([start]),stack=[start];while(stack.length){const a=stack.pop();if(m.get(a).length!==2)return fail('candidate-vertex-link');for(const b of m.get(a))if(!seen.has(b)){seen.add(b);stack.push(b);}}if(seen.size!==m.size)return fail('candidate-vertex-link');}
 const audit=C.createCollisionGuard(tri).audit(vertices);
 if(!audit.complete||audit.contactPairs)return fail('candidate-contact',{contactPairs:audit.contactPairs,cells,work});
 const source=F.createSurfaceFit(v,t),candidate=F.createSurfaceFit(vertices,tri);
 let maxSampledDrift=0;for(const p of vertices)maxSampledDrift=Math.max(maxSampledDrift,source.nearest(p).distance);
 // Surface vertices of the input that are buried by the union are intentionally excluded from reverse comparison.
 if(maxSampledDrift>maxDriftMm+1e-9)return fail('candidate-drift',{maxSampledDrift,cells,work});
 for(const id of landmarkIds){if(!Number.isInteger(id)||id<0||id>=v.length)throw Error('Invalid landmark ID');if(candidate.nearest(v[id]).distance>1e-8)return fail('landmark-lost',{id,cells,work});}
 return {ok:true,previewOnly:true,readyForCommit:false,sourceRevision:mesh.revision,candidate:{revision:mesh.revision+':voxel-union:'+stepMm,vertices,tri},cells,work,occupied,components:topology.components,maxSampledDrift,volumeMm3:occupied*stepMm**3,voidPathsChecked:voidPaths.length,landmarksChecked:landmarkIds.length,anatomyVerified:false,attachmentRemapVerified:false,selfIntersectionsVerified:false};
}
if(typeof module!=='undefined'&&module.exports)module.exports={proposeShellUnion};else globalThis.AnatomyShellUnion={proposeShellUnion};
