// V141 full-resolution bone surface audit, on demand.
const AnatomyBoneAuditV141=(function createBoneAuditV141(surface){
 const finite=(x)=>Number.isFinite(x);
 function run(parts,bones,pose,indices,options={}){
  if(!ArrayBuffer.isView(pose)||pose.length%6||!ArrayBuffer.isView(indices))throw Error('Invalid full-resolution bone buffers');
  const maxWork=Math.max(0,Math.min(3000000,Math.floor(options.maxWork??1000000))),budget={used:0,max:maxWork},limit=Math.max(0,Math.min(10000,Math.floor(options.maxPairs??5000)));
  const boneMeshes=bones.map((b,id)=>{const start=b[6],end=bones[id+1]?.[6]??pose.length/6;if(start<0||end<=start||end>pose.length/6||b[4]<0||b[4]+b[5]>indices.length||b[5]%3)throw Error('Bone metadata '+id);
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let j=start*6;j<end*6;j+=6)for(let k=0;k<3;k++){const x=pose[j+k];if(!finite(x))throw Error('Nonfinite bone coordinate '+id);lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);}
   return {id,name:b[0],lo,hi,start,end,offset:b[4],count:b[5]};
  });
  const overlap=(a,b)=>a.lo.every((x,k)=>x<=b.hi[k]+1e-7&&b.lo[k]<=a.hi[k]+1e-7);
  const candidates=[];for(const p of parts)if(p.geometry?.vertices?.length&&p.geometry?.tri?.length)for(const b of boneMeshes)if(overlap(p,b))candidates.push({p,b});
  const trees=new Map(),issues={bone:0,soft:0};
  function getTree(x,bone=false){if(!trees.has(x)){const g=bone?{vertices:Array.from({length:x.end-x.start},(_,i)=>Array.from(pose.subarray((x.start+i)*6,(x.start+i)*6+3))),tri:indices.subarray(x.offset,x.offset+x.count)}:x.geometry;const q=surface.inspect(g),bad=q.quality.invalid||q.quality.nonfinite||q.quality.degenerate;
    if(bad)issues[bone?'bone':'soft']++;trees.set(x,{tree:q.faces.length?surface.tree(q.faces):null,bad:!!bad});}return trees.get(x);}
  const contacts=[],unresolvedPairs=[];let separated=0,checked=0;
  for(let i=0;i<candidates.length;i++){const {p,b}=candidates[i],entry={structure:p.system+'/'+p.id,bone:b.name,boneId:b.id};let result='unresolved';if(i<limit&&budget.used<maxWork){const a=getTree(p),c=getTree(b,true);if(a.tree&&c.tree){result=surface.pair(a.tree,c.tree,budget);if(result==='no-surface-contact'&&(a.bad||c.bad))result='unresolved';}}
   if(result==='surface-contact'){contacts.push(entry);checked++;}else if(result==='no-surface-contact'){separated++;checked++;}else unresolvedPairs.push(entry);
  }
  return {structures:parts.filter(p=>p.geometry?.vertices?.length&&p.geometry?.tri?.length).length,bones:bones.length,boneTriangles:indices.length/3,candidates:candidates.length,checked,separated,contacts,unresolvedPairs,work:budget.used,meshesWithInvalidOrDegenerateFaces:issues,method:'full-resolution current-pose bone triangles vs visible cached soft-tissue meshes; surface contact only; intended interfaces, containment and continuous movement not classified'};
 }
 return {run};
})(AnatomySurfaceAuditV120);
