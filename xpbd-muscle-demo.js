// Original tapered block test; not anatomical geometry.
function makeMuscle(segments=8){
 if(!Number.isInteger(segments)||segments<2||segments>32)throw Error("Invalid segments");
 const rest=[],tets=[],invMass=[],length=4;
 const id=(i,j,k)=>4*i+2*j+k;
 for(let i=0;i<=segments;i++){const u=i/segments,rad=.35+.55*Math.sin(Math.PI*u);for(let j=0;j<2;j++)for(let k=0;k<2;k++){rest.push(length*(u-.5),rad*(2*j-1),rad*(2*k-1));invMass.push(i===0||i===segments?0:1)}}
 const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
 for(let i=0;i<segments;i++)for(const p of permutations){let a=[i,0,0],tet=[id(...a)];for(const k of p){a[k]++;tet.push(id(...a))}tets.push(...tet)}
 const faces=new Map();for(let i=0;i<tets.length;i+=4){const a=tets.slice(i,i+4);for(let j=0;j<4;j++){const f=a.filter((_,k)=>k!==j),key=f.slice().sort((x,y)=>x-y).join(",");if(faces.has(key))faces.get(key).count++;else faces.set(key,{f,count:1})}}
 return {rest,tets,invMass,segments,length,surface:[...faces.values()].filter(f=>f.count===1).flatMap(f=>f.f)};
}
function ringArea(x,i){let a=0;const q=[0,1,3,2];for(let j=0;j<4;j++){const p=3*(4*i+q[j]),r=3*(4*i+q[(j+1)%4]);a+=x[p+1]*x[r+2]-x[p+2]*x[r+1]}return Math.abs(a)/2}
function createTrial(createXPBD,segments=8){
 const mesh=makeMuscle(segments),solver=createXPBD(mesh.rest,mesh.tets,mesh.invMass,{edgeCompliance:.02}),mid=Math.floor(segments/2),area=ringArea(mesh.rest,mid);
 function advance(strain){if(!Number.isFinite(strain)||strain<0||strain>.3+1e-12)throw Error("Invalid strain");const anchors=[];for(let i=0;i<mesh.invMass.length;i++)if(!mesh.invMass[i])anchors.push({i,p:[mesh.rest[3*i]*(1-strain),mesh.rest[3*i+1],mesh.rest[3*i+2]]});const r=solver.step(1/60,{iterations:40,damping:.3,anchors});return {...r,areaRatio:ringArea(solver.positions,mid)/area,volumeRatio:r.currentVolume/r.restVolume}}
 return {mesh,solver,advance};
}
function createActiveTrial(createXPBD, fixed=false, segments=8){
 const mesh=makeMuscle(segments);
 if(!fixed)for(let i=mesh.invMass.length-4;i<mesh.invMass.length;i++)mesh.invMass[i]=1;
 const solver=createXPBD(mesh.rest,mesh.tets,mesh.invMass,{edgeCompliance:.001,fiberAxis:[1,0,0],maxShortening:.25}),mid=Math.floor(segments/2),area=ringArea(mesh.rest,mid);
 function measure(r=solver.diagnostics()){
 const mean=i=>(solver.positions[12*i]+solver.positions[12*i+3]+solver.positions[12*i+6]+solver.positions[12*i+9])/4;
 return {...r,lengthRatio:(mean(segments)-mean(0))/mesh.length,areaRatio:ringArea(solver.positions,mid)/area,volumeRatio:r.currentVolume/r.restVolume};
 }
 function advance(activation){return measure(solver.step(1/60,{iterations:40,damping:.3,activation}))}
 return {mesh,solver,advance,measure};
}
function createTendonTrial(createXPBD,fixed=true,contact=null){
 const segments=12,mesh=makeMuscle(segments);
 const weights=mesh.invMass.map((_,i)=>{const u=Math.floor(i/4)/segments,z=Math.min(u,1-u);return Math.max(0,Math.min(1,(z-1/6)/(1/6)))});
 for(let i=0;i<weights.length;i++){const j=Math.floor(i/4);if(j<=2||j>=10)weights[i]=0;else if(j>=4&&j<=8)weights[i]=1;}
 mesh.activeWeights=weights;if(contact)mesh.contact=contact;
 if(!fixed)for(let i=mesh.invMass.length-4;i<mesh.invMass.length;i++)mesh.invMass[i]=1;
 const solver=createXPBD(mesh.rest,mesh.tets,mesh.invMass,{edgeCompliance:.002,passiveCompliance:.0002,activeWeights:weights,fiberAxis:[1,0,0],maxShortening:.25,...(contact?{sdf:contact.sdf,contactMargin:.01,surfaceSamples:4,sweepSamples:3}:{})});
 const mean=(p,i)=>(p[12*i]+p[12*i+3]+p[12*i+6]+p[12*i+9])/4,span=(p,i,j)=>mean(p,j)-mean(p,i),ratio=(i,j)=>span(solver.positions,i,j)/span(mesh.rest,i,j);
 function measure(r=solver.diagnostics()){
 return {...r,lengthRatio:ratio(0,12),tendonLeftRatio:ratio(0,2),tendonRightRatio:ratio(10,12),bellyRatio:ratio(4,8),areaRatio:ringArea(solver.positions,6)/ringArea(mesh.rest,6),volumeRatio:r.currentVolume/r.restVolume};
 }
 function advance(activation){return measure(solver.step(1/60,{iterations:60,damping:.3,activation}))}
 return {mesh,solver,advance,measure};
}
function createContactTrial(createXPBD,curved=false){
 const plane=-.95,cy=-2.05,cz=.6,radius=1.1;
 const contact=curved?{kind:"cylinder",cy,cz,radius,sdf:(x,y,z)=>Math.hypot(y-cy,z-cz)-radius}:{kind:"plane",plane,sdf:(x,y,z)=>y-plane};
 return createTendonTrial(createXPBD,false,contact);
}
if(typeof module!=='undefined'&&module.exports)module.exports={makeMuscle,ringArea,createTrial,createActiveTrial,createTendonTrial,createContactTrial};else globalThis.AnatomyXPBDTrial={makeMuscle,ringArea,createTrial,createActiveTrial,createTendonTrial,createContactTrial};
