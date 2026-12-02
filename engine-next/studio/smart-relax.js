// Smart Relax 0.2.0; original implementation, offline, millimetres.
function smartRelax(vertices,tri,options={}){
 const {pins=[],protectRings=1,passes=4,strength=.35,maxVertexMoveMm=.15,maxVolumeChangeFraction=.005,acceptCandidate=null,obstacles=[],collisionOptions={},createCollision=(typeof module!=='undefined'&&module.exports?require('./smart-collision.js').createCollisionGuard:globalThis.AnatomySmartCollision.createCollisionGuard),createGuard=(typeof module!=='undefined'&&module.exports?require('./geometry-guard.js').createGeometryGuard:globalThis.AnatomyGeometryGuard.createGeometryGuard)}=options;
 if(!Number.isInteger(passes)||passes<1||passes>20||!Number.isInteger(protectRings)||protectRings<0||protectRings>3||!Number.isFinite(strength)||strength<=0||strength>1||!Number.isFinite(maxVertexMoveMm)||maxVertexMoveMm<=0||maxVertexMoveMm>1||!Number.isFinite(maxVolumeChangeFraction)||maxVolumeChangeFraction<0||maxVolumeChangeFraction>.05||(acceptCandidate!==null&&typeof acceptCandidate!=='function'))throw Error('Invalid relax settings');
 const f=Array.from(tri),base=vertices.map(p=>Array.from(p)),n=base.length;
 const guard=createGuard(base,f,{pins,maxVertexMoveMm,maxVolumeChangeFraction});
 const collision=createCollision(f,obstacles,collisionOptions),initialCollision=collision.check(base);
 if(!initialCollision.ok)throw Error('Unsafe baseline: '+initialCollision.reason);
 const adj=Array.from({length:n},()=>new Set()),locked=new Set(pins);
 for(let k=0;k<f.length;k+=3){const [a,b,c]=f.slice(k,k+3);for(const [i,j] of [[a,b],[b,c],[c,a]]){adj[i].add(j);adj[j].add(i);}}
 for(let ring=0;ring<protectRings;ring++){for(const i of Array.from(locked))for(const j of adj[i])locked.add(j);}
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a);
 function stats(v){let min=1,sum=0;for(let k=0;k<f.length;k+=3){const [a,b,c]=f.slice(k,k+3).map(i=>v[i]),u=sub(b,a),w=sub(c,a),e=sub(c,b),q=2*Math.sqrt(3)*length(cross(u,w))/(dot(u,u)+dot(w,w)+dot(e,e));min=Math.min(min,q);sum+=q;}return {min,mean:sum/(f.length/3)};}
 let current=base.map(p=>p.slice()),before=stats(current),after=before,acceptedSteps=0,guardVetoes=0,externalVetoes=0,qualityVetoes=0,collisionVetoes=0;
 for(let pass=0;pass<passes;pass++){
 const normals=Array.from({length:n},()=>[0,0,0]);
 for(let k=0;k<f.length;k+=3){const [a,b,c]=f.slice(k,k+3),N=cross(sub(current[b],current[a]),sub(current[c],current[a]));for(const i of [a,b,c])for(let j=0;j<3;j++)normals[i][j]+=N[j];}
 const directions=current.map((p,i)=>{if(locked.has(i)||!adj[i].size)return [0,0,0];const len=length(normals[i]);if(len<1e-12)return [0,0,0];const normal=normals[i].map(x=>x/len),avg=[0,0,0];for(const j of adj[i])for(let k=0;k<3;k++)avg[k]+=(current[j][k]-p[k])/adj[i].size;const d=avg.map((x,k)=>x-dot(avg,normal)*normal[k]),l=length(d);return d.map(x=>x*Math.min(1,maxVertexMoveMm/Math.max(l,1e-15)));});
 let accepted=false;
 for(let attempt=0;attempt<10;attempt++){
 const alpha=strength/2**attempt;
 const candidate=current.map((p,i)=>p.map((x,k)=>x+alpha*directions[i][k]));
 const g=guard.check(candidate);if(!g.ok){guardVetoes++;continue;}
 const q=stats(candidate);if(q.min<after.min-1e-10||q.mean<after.mean-1e-10||Math.max(q.min-after.min,q.mean-after.mean)<1e-9){qualityVetoes++;continue;}
 if(!collision.check(candidate).ok){collisionVetoes++;continue;}
 if(acceptCandidate&&!acceptCandidate(candidate.map(p=>p.slice()),f.slice())){externalVetoes++;continue;}
 current=candidate;after=q;acceptedSteps++;accepted=true;break;
 }
 if(!accepted)break;
 }
 const final=guard.check(current);return {vertices:current,tri:f,before,after,acceptedSteps,guardVetoes,externalVetoes,qualityVetoes,collisionVetoes,nonadjacentSurfaceCheckComplete:true,containmentVerified:false,sweptVerified:false,protectedVertices:locked.size,maxMoveMm:final.maxMoveMm,maxVolumeChangeFraction:final.maxVolumeChangeFraction,selfIntersectionsVerified:false,externalValidatorUsed:!!acceptCandidate};
}
if(typeof module!=='undefined'&&module.exports)module.exports={smartRelax};else globalThis.AnatomySmartRelax={smartRelax};
