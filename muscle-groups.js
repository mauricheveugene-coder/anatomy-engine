// Logical muscle groups; preserve each segment's geometry and biomechanics.
const AnatomyMuscleGroups=Object.freeze({
 create(meshes){
  const groups=new Map();
  for(const m of meshes){
   const role=m.del?'deltoid':m.bic?'biceps':/FJ(?:1480|1477|1479)/.test(m.name)?'triceps':m.name;
   const key=m.k+':'+role;
   if(!groups.has(key))groups.set(key,{key,side:m.k,role,segments:[]});
   groups.get(key).segments.push(m);
  }
  return [...groups.values()].sort((a,b)=>Number(b.role==='deltoid')-Number(a.role==='deltoid'));
 },
 describe(groups){return groups.map(g=>({key:g.key,side:g.side,role:g.role,segments:g.segments.map(m=>m.name)}));}
});
