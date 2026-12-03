// Contact-driven compression of an attached articular shell.
// Sampling is in world coordinates through caller-provided rigid bone frames.
// Experimental geometric constraint, not a force or pressure solver.
const ArticularElasticity=typeof module!=='undefined'?require('./articular-engine.js'):AnatomyArticular;
const AnatomyArticularContact=Object.freeze({
 create(state){return {state,load:new Float32Array(state.mesh.baseVertexCount),missing:[],residual:0,contacts:0,loadKey:undefined,loadMargin:undefined,loadMissing:[],loadBuilds:0,loadHits:0};},
 update(contact,{toWorld,toWorldInto,sample,dt=.016,margin=.05,loadKey}){const s=contact.state,m=s.mesh,n=m.baseVertexCount;const reuse=loadKey!==undefined&&contact.loadKey===loadKey&&contact.loadMargin===margin;const missing=new Set(reuse?contact.loadMissing:[]);let contacts=reuse?contact.contacts:0;
 const sampleWorld=w=>{let d=Infinity;for(const id of m.opponents){const v=sample(id,w);if(v==null||!Number.isFinite(v)){missing.add(id);continue;}d=Math.min(d,v);}return d;};
 const distance=p=>sampleWorld(toWorld(m.bone,p));
 // The explicit scalar callback writes into one private scratch vector.
 // Same operation order and eight bisections as reference, no per-sample arrays.
 const world=toWorldInto?[0,0,0]:null;
 const scalarDistance=(x,y,z)=>{toWorldInto(m.bone,x,y,z,world);return sampleWorld(world);};
 if(!reuse){
 if(toWorldInto){const v=m.v;for(let i=0;i<n;i++){
  const j=i*3,k=(i+n)*3,bx=v[k],by=v[k+1],bz=v[k+2];
  const d=scalarDistance(bx,by,bz);if(d>=margin){contact.load[i]=0;continue;}contacts++;
  const ax=v[j],ay=v[j+1],az=v[j+2],dx=bx-ax,dy=by-ay,dz=bz-az;
  const compressed=q=>scalarDistance(ax+dx*(1-q),ay+dy*(1-q),az+dz*(1-q));
  let lo=0,hi=.22;if(compressed(hi)<margin){contact.load[i]=1;continue;}
  for(let k=0;k<8;k++){const mid=(lo+hi)/2;if(compressed(mid)>=margin)hi=mid;else lo=mid;}
  contact.load[i]=hi/.22;
 }}else{
 const compressed=(a,b,q)=>a.map((x,l)=>x+(b[l]-x)*(1-q));for(let i=0;i<n;i++){const j=i*3,k=(i+n)*3,b=m.v.slice(k,k+3);const d=distance(b);if(d>=margin){contact.load[i]=0;continue;}contacts++;const a=m.v.slice(j,j+3);
 // Find first feasible compression along the attached extrusion vector.
 let lo=0,hi=.22;if(distance(compressed(a,b,hi))<margin){contact.load[i]=1;continue;}
 for(let k=0;k<8;k++){const mid=(lo+hi)/2;if(distance(compressed(a,b,mid))>=margin)hi=mid;else lo=mid;}
 contact.load[i]=hi/.22;
 }}
 // Only the rest-extrusion target is cached. Residuals are sampled from
 // the current deformed shell every step; missing target fields stay visible.
 contact.loadKey=loadKey;contact.loadMargin=margin;contact.loadMissing=[...missing];contact.loadBuilds++;
 }else contact.loadHits++;
 const status=ArticularElasticity.step(s,contact.load,dt);let residual=0,penetrating=0;
 for(let i=0;i<n;i++){const k=(i+n)*3,d=toWorldInto?scalarDistance(s.pos[k],s.pos[k+1],s.pos[k+2]):distance([s.pos[k],s.pos[k+1],s.pos[k+2]]);if(d<0){penetrating++;residual=Math.max(residual,-d);}}
 contact.missing=[...missing];contact.residual=residual;contact.contacts=contacts;
 return {...status,contacts,penetrating,residualMm:residual,missing:contact.missing,complete:missing.size===0};
 }
});
if(typeof module!=='undefined')module.exports=AnatomyArticularContact;
