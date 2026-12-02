// Reduced-order viscoelastic articular shell model; experimental, not clinical.
// Fixed bone attachment; compression acts along each rest extrusion vector.
const AnatomyArticular=Object.freeze({
 create(mesh){const n=mesh.baseVertexCount; if(mesh.v.length!==n*6||mesh.thickness.length!==n)throw Error('Articular topology');return {mesh,strain:new Float32Array(n),pos:new Float32Array(mesh.v),active:false};},
 step(state,load,dt){const {mesh:m,strain:s,pos:p}=state,n=m.baseVertexCount;dt=Math.max(0,Math.min(.1,Number(dt)||0));const compressDecay=Math.exp(-dt/.18),recoverDecay=Math.exp(-dt/.65);let active=false,max=0;
 for(let i=0;i<n;i++){const raw=typeof load==='number'?load:load[i];const target=.22*Math.max(0,Math.min(1,Number(raw)||0));const decay=target>s[i]?compressDecay:recoverDecay;let q=target+(s[i]-target)*decay;if(Math.abs(q-target)<1e-5)q=target;s[i]=q;max=Math.max(max,q);if(Math.abs(q-target)>1e-5)active=true;for(let k=0;k<3;k++){const a=i*3+k,b=(i+n)*3+k;p[a]=m.v[a];p[b]=m.v[a]+(m.v[b]-m.v[a])*(1-q);}}
 state.active=active;return {active,maxStrain:max};
 },
 volume(state){const {pos:p,mesh:m}=state;let v=0;const ox=p[0],oy=p[1],oz=p[2];for(let i=0;i<m.tri.length;i+=3){const a=m.tri[i]*3,b=m.tri[i+1]*3,c=m.tri[i+2]*3,ax=p[a]-ox,ay=p[a+1]-oy,az=p[a+2]-oz,bx=p[b]-ox,by=p[b+1]-oy,bz=p[b+2]-oz,cx=p[c]-ox,cy=p[c+1]-oy,cz=p[c+2]-oz;v+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;}return v;}
});
if(typeof module!=='undefined')module.exports=AnatomyArticular;
