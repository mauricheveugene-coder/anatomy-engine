const CartilageCore=typeof module!=='undefined'?require('./cartilage-core.js'):AnatomyCartilageCore;
// Reduced-order viscoelastic articular shell model; experimental, not clinical.
// Fixed bone attachment; compression acts along each rest extrusion vector.
const AnatomyArticular=Object.freeze({
 create(mesh){const n=mesh.baseVertexCount; if(mesh.v.length!==n*6||mesh.thickness.length!==n)throw Error('Articular topology');return {mesh,strain:new Float32Array(n),pos:new Float32Array(mesh.v),active:false};},
 step(state,load,dt){return CartilageCore.step(state,load,dt);},
 volume(state){const {pos:p,mesh:m}=state;let v=0;const ox=p[0],oy=p[1],oz=p[2];for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}return v;}
});
if(typeof module!=='undefined')module.exports=AnatomyArticular;
