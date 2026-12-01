// Audit actual packed skeletal meshes before backface culling or LOD.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const data=vm.runInNewContext(fs.readFileSync('skeleton-data.js','utf8')+'\n;({raw,ix,bones})');
const v=new Int16Array(Uint8Array.from(Buffer.from(data.raw,'base64')).buffer),indices=new Uint16Array(Uint8Array.from(Buffer.from(data.ix,'base64')).buffer);
assert.equal(data.bones.length,206);assert(v.length%3===0&&indices.length%3===0);
const rows=[];
for(let id=0;id<data.bones.length;id++){
 const b=data.bones[id],end=id+1<data.bones.length?data.bones[id+1][6]:v.length/3,vertexCount=end-b[6],edges=new Map();
 let degenerate=0,volume6=0;const origin=Array.from(v.slice(3*b[6],3*b[6]+3));let maxIndex=0;
 for(let i=b[4];i<b[4]+b[5];i+=3){
  const tri=[indices[i],indices[i+1],indices[i+2]];assert(tri.every(x=>x<vertexCount));maxIndex=Math.max(maxIndex,...tri);
  const pts=tri.map(x=>[0,1,2].map(k=>(v[(b[6]+x)*3+k]-origin[k])/10));
  const A=pts[0],B=pts[1],C=pts[2],u=B.map((x,k)=>x-A[k]),w=C.map((x,k)=>x-A[k]);
  if(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])<1e-10)degenerate++;
  volume6+=A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]);
  for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],key=Math.min(a,b)*vertexCount+Math.max(a,b);const e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}
 }
 let boundary=0,nonmanifold=0,inconsistent=0;for(const [n,d] of edges.values()){if(n===1)boundary++;else if(n!==2)nonmanifold++;else if(d!==0)inconsistent++;}
 rows.push({id,name:b[0],vertices:vertexCount,triangles:b[5]/3,degenerate,boundaryEdges:boundary,nonmanifoldEdges:nonmanifold,inconsistentEdges:inconsistent,signedVolumeMm3:volume6/6,closedConsistentCandidate:boundary===0&&nonmanifold===0&&inconsistent===0&&degenerate===0&&volume6>0});
}
const sum=k=>rows.reduce((n,r)=>n+r[k],0);
const report={scope:'packed C17 skeletal geometry, index topology, not welded; no self-intersection proof, component-wise winding or shader face orientation verification',bones:rows.length,vertices:sum('vertices'),triangles:sum('triangles'),degenerate:sum('degenerate'),boundaryEdges:sum('boundaryEdges'),nonmanifoldEdges:sum('nonmanifoldEdges'),inconsistentEdges:sum('inconsistentEdges'),closedConsistentCandidates:rows.filter(r=>r.closedConsistentCandidate).length,rows};
assert.equal(report.triangles,indices.length/3);
fs.mkdirSync('c20-render-audit',{recursive:true});fs.writeFileSync('c20-render-audit/skeleton-topology.json',JSON.stringify(report,null,2));console.log('C20_SKELETON_TOPOLOGY '+JSON.stringify({...report,rows:undefined}));
