// Read-only orthographic defect view; independent of the runtime renderer.
function buildDefectFrame(mesh,report,{yawDeg=0,pitchDeg=0,width=600,height=500,zoom=1}={}){
 if(!mesh||!report||report.sourceRevision!==mesh.revision||!Array.isArray(mesh.vertices)||!mesh.vertices.length||!Array.isArray(mesh.tri)||!mesh.tri.length||mesh.tri.length%3||!Array.isArray(report.markedFaces)||![yawDeg,pitchDeg,width,height,zoom].every(Number.isFinite)||width<=0||height<=0||zoom<.5||zoom>4)throw Error('Invalid defect view');
 const v=mesh.vertices,t=mesh.tri,marked=new Set(report.markedFaces);
 if(!v.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||!t.every(i=>Number.isSafeInteger(i)&&i>=0&&i<v.length)||marked.size!==report.markedFaces.length||[...marked].some(i=>!Number.isSafeInteger(i)||i<0||i>=t.length/3))throw Error('Invalid defect geometry');
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const p of v)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 const center=lo.map((x,k)=>(x+hi[k])/2),radius=Math.hypot(...hi.map((x,k)=>(x-lo[k])/2));
 if(!Number.isFinite(radius)||radius<=0)throw Error('Invalid defect bounds');
 const y=yawDeg*Math.PI/180,p=pitchDeg*Math.PI/180,cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(p),sp=Math.sin(p),scale=Math.min(width,height)*.42*zoom/radius;
 const points=v.map(q=>{const [a,b,c]=q.map((x,k)=>x-center[k]),x=cy*a-sy*b,d=sy*a+cy*b,z=cp*c-sp*d;return [width/2+scale*x,height/2-scale*z,sp*c+cp*d];});
 const faces=[];
 for(let i=0;i<t.length;i+=3){const ids=t.slice(i,i+3),depth=ids.reduce((s,j)=>s+points[j][2],0)/3;faces.push({id:i/3,ids,depth,marked:marked.has(i/3)});}
 faces.sort((a,b)=>a.depth-b.depth||a.id-b.id);
 return {sourceRevision:mesh.revision,points,faces,markedCount:marked.size,scale};
}
if(typeof module!=='undefined'&&module.exports)module.exports={buildDefectFrame};else globalThis.AnatomyShellDefectView={buildDefectFrame};
