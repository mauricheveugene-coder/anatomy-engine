// C18.8: extend chain to the original seventh costal cartilage on both sides.
// Existing C18.7 callers remain supported; full-chain callers supply original costal data.
// Rest offsets are preserved relative to the parent vertex under its rib-frame rotation;
// nearest-vertex correspondence is experimental, not a validated cartilage joint.
const AnatomyCostalChainC18=(()=>{
 function create(meshes,original=[]){
  const roots=original.filter(m=>m.id==='FJ3255'||m.id==='FJ3345').map(m=>({...m,id:'COSTAL-'+(m.id==='FJ3255'?'left':'right')+'-7'}));
  if(original.length&&roots.length!==2)throw Error('missing bilateral seventh costal cartilage');
  meshes=[...roots,...meshes];
  const sorted=meshes.slice().sort((a,b)=>Number(a.id.split('-').at(-1))-Number(b.id.split('-').at(-1)));
  const seen=new Map();
  return sorted.map(m=>{
   const match=/^COSTAL-(left|right)-(\d+)$/.exec(m.id);
   if(!match||m.v.length%4||m.v.some((x,i)=>!Number.isFinite(x)||(i%4===3&&(x<0||x>1))))throw Error('invalid costal mesh '+m.id);
   const rib=Number(match[2]),parent=(rib===8&&roots.length||rib===9||rib===10)?seen.get('COSTAL-'+match[1]+'-'+(rib-1)):null;
   if((rib===8&&roots.length||rib===9||rib===10)&&!parent)throw Error('missing parent for '+m.id);
   const map=new Int32Array(m.v.length/4);map.fill(-1);
   if(parent)for(let i=0;i<m.v.length;i+=4){if(m.v[i+3]===0)continue;let best=Infinity;for(let j=0;j<parent.mesh.v.length;j+=4){let q=parent.mesh.v,dist=(m.v[i]-q[j])**2+(m.v[i+1]-q[j+1])**2+(m.v[i+2]-q[j+2])**2;if(dist<best){best=dist;map[i/4]=j/4;}}}
   const node={mesh:m,parent,map};seen.set(m.id,node);return node;
  });
 }
 function pose(nodes,transform,follow=true,correct=null){
  const result=new Map();
  for(const node of nodes){
   const m=node.mesh,p=new Float64Array(m.v.length/4*3),parent=node.parent;
   for(let i=0,j=0;i<m.v.length;i+=4,j+=3){
    const q=m.v.slice(i,i+3),w=m.v[i+3],a=transform(m.bone,q),b=transform(m.sternum,q);
    let delta=[0,0,0];const ix=node.map[i/4];
    if(follow&&parent&&ix>=0){const v=parent.mesh.v.slice(ix*4,ix*4+3),rigid=transform(m.sternum,v),actual=result.get(parent.mesh.id);delta=rigid.map((x,k)=>actual[ix*3+k]-x);}
    for(let k=0;k<3;k++)p[j+k]=(1-w)*a[k]+w*(b[k]+delta[k]);
   }
   result.set(m.id,correct?correct(node,p):p);
  }return result;
 }
 return {create,pose};
})();
if(typeof module!=='undefined')module.exports=AnatomyCostalChainC18;
