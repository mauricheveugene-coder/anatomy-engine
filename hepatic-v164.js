// V164 candidate: peritoneal fold, not a cable; partial round-ligament segment.
// Original geometry retained and no new external asset.
const AnatomyHepaticV164=(()=>{
 function parts(A){const base=A.hepaticPreview(),out=base.map(p=>({...p}));
 const fold=out.find(p=>p.id==='falciform'),round=out.find(p=>p.id==='round-ligament');
 const v=fold.mesh.vertices.map(p=>p.slice()),smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 // Preserve attachment trough and end rings. Develop the membrane toward
 // the anterior abdominal wall, rather than inflate the ridge into a tube.
 for(let j=1;j<88;j++){const t=j/88,b=j*8,root=v[b+6].slice(),crest=v[b+2].slice(),axis=crest.map((x,k)=>x-root[k]),d2=axis.reduce((s,x)=>s+x*x,0);
 if(d2<1e-8)continue;const w=smooth((t-.18)/.32)*smooth((1-t)/.18),offset=[-2*w,-7*w,-1.5*w];
 for(let i=0;i<8;i++){const p=v[b+i],d=p.map((x,k)=>x-root[k]),u=d.reduce((s,x,k)=>s+x*axis[k],0)/d2;v[b+i]=root.map((x,k)=>x+u*(axis[k]+offset[k])+.48*(d[k]-u*axis[k]));}}
 fold.mesh=A.mesh(v,Array.from(fold.mesh.tri));fold.color=[.69,.55,.49];fold.materialId='hepatic-falciform-v164';
 // Maintain the proximal junction; shape the truncated free round ligament
 // gently toward the anterior midline. No invented full umbilical attachment.
 const rv=round.mesh.vertices.map(p=>p.slice()),n=24;for(let j=1;j<=24;j++){const t=j/24,w=smooth(t);for(let i=0;i<n;i++){const p=rv[j*n+i];p[0]-=2.3*w;p[1]-=3*w;p[2]-=2*w;}}
 for(let k=0;k<3;k++)rv[601][k]-=[2.3,3,2][k];
 round.mesh=A.mesh(rv,Array.from(round.mesh.tri));round.color=[.66,.53,.45];round.materialId='hepatic-round-v164';return out;}
 function layout(A,bones){const center=i=>bones[i][2].map((x,k)=>(x+bones[i][3][k])/2),lumbar=[4,6,9,12,15],thoracic=[5,7,10,13,16,18,20,21,22,1,2,3];return A.layout(bones,center,lumbar,thoracic).find(p=>p.id==='liver');}
 return {parts,layout};
})();if(typeof module!=='undefined')module.exports=AnatomyHepaticV164;
