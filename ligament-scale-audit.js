// Measurement-only audit of current Anatomy Engine geometry. Coordinates in mm.
// Neither nearest-vertex distance nor closed topology validates an anatomical enthesis.
const AnatomyLigamentScaleAudit=(()=>{
 const BASE=1706.75,round=x=>Math.round(x*100)/100,dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
 const bounds=(v,lo=0,hi=v.length)=>{const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let j=lo;j<hi;j+=6)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[j+k]);max[k]=Math.max(max[k],v[j+k]);}return {min:min.map(round),max:max.map(round),extent:max.map((x,i)=>round(x-min[i]))};};
 function inspect({bones,vertices,groups,ligaments,study,heightCm=175,topology=true}){
  if(!Number.isFinite(heightCm)||heightCm<=0)throw Error('Invalid stature');
  const factor=heightCm*10/BASE,skel=bounds(vertices),boneBounds=bones.map((b,i)=>({id:i,name:b[0],...bounds(vertices,b[6]*6,(bones[i+1]?.[6]??vertices.length/6)*6)}));
  const nearest=(id,p)=>{let d=Infinity;for(let j=bones[id][6]*6;j<(bones[id+1]?.[6]??vertices.length/6)*6;j+=6)d=Math.min(d,(vertices[j]-p[0])**2+(vertices[j+1]-p[1])**2+(vertices[j+2]-p[2])**2);return round(Math.sqrt(d));};
  const rows=[],regional=[];
  for(const [region,label,g] of groups){
   const start=rows.length;
   for(const [ring,list] of [[false,g.bands],[true,g.rings||[]]])for(const b of list){
    const from=ring?b.path[0].rest:b.A.rest,to=ring?b.path.at(-1).rest:b.B.rest,profile=region==='knee'?study?.profiles[b.id]:null,nuchal=!!b.nuchalNodes;
    const endpointMm=[nearest(b.bones[0],from),nearest(b.bones[1],to)],seedResidualMm=(b.registrationMm||[]).map(round),flags=[];
    if(endpointMm.some(x=>x>1))flags.push('endpoint-not-on-vertex-or-soft-tissue');
    if(seedResidualMm.some(x=>x>10))flags.push('landmark-seed-residual-over-10mm');
    if(b.id==='PFL'&&region==='hip')flags.push('review-capsular-blend-not-distal-bony-insertion');
    if(nuchal)flags.push('review-septum-and-dorsal-raphe');
    if(region==='spine'&&/-LF-/.test(b.id))flags.push('review-interlaminar-sheet-not-cord');
    if(region==='spine'&&/-(ALL|PLL)$/.test(b.id))flags.push('review-continuous-longitudinal-ligament');
    const data=topology?(ring?ligaments.ringMesh(b):profile?study.packed(b):ligaments.mesh(b,nuchal?28:12,nuchal?20:10)):null;
    const q=data?ligaments.auditTopology(data):null;
    if(q&&(!q.closed||q.reversedNormals||q.nonUnitNormals))flags.push('render-topology-review');
    const chord=dist(from,to),length=ring?b.path.slice(1).reduce((s,p,i)=>s+dist(p.rest,b.path[i].rest),0):chord;
    rows.push({region,id:b.id,name:b.name,side:b.side,bones:b.bones.map(id=>({id,name:bones[id][0]})),fromMm:from.map(round),toMm:to.map(round),chordMm:round(chord),restPathOrChordMm:round(length),scaledLengthMm:round(length*factor),sectionWidthMm:round(profile?profile.width[2]:b.surfaceProfile?b.surfaceProfile.widthA+b.surfaceProfile.widthB:b.width*2),sectionDepthMm:round(profile?profile.depth[2]:b.surfaceProfile?b.surfaceProfile.depthA+b.surfaceProfile.depthB:b.depth*2),scaledSectionWidthMm:round((profile?profile.width[2]:b.surfaceProfile?b.surfaceProfile.widthA+b.surfaceProfile.widthB:b.width*2)*factor),scaledSectionDepthMm:round((profile?profile.depth[2]:b.surfaceProfile?b.surfaceProfile.depthA+b.surfaceProfile.depthB:b.depth*2)*factor),sectionKind:nuchal?'variable septum; nominal legacy width/depth only':profile?'study midpoint':'nominal model diameter before flare',endpointMm,seedResidualMm,geometry:profile?'studio-knee':nuchal?'nuchal-v2':ring?'annular':b.surfaceProfile?'regional-'+b.surfaceProfile.kind:'procedural',topology:q?{triangles:q.triangles,closed:q.closed,reversedNormals:q.reversedNormals,nonUnitNormals:q.nonUnitNormals}:null,flags,anatomicallyValidated:false});
   }
   const rr=rows.slice(start);regional.push({region,label,models:rr.length,registrationErrors:g.errors||[],closed:topology?rr.filter(r=>r.topology?.closed).length:null,flagged:rr.filter(r=>r.flags.length).length,minLengthMm:round(Math.min(...rr.map(r=>r.restPathOrChordMm))),maxLengthMm:round(Math.max(...rr.map(r=>r.restPathOrChordMm)))});
  }
  const pairs=[];const byKey=new Map(rows.map(r=>[r.region+':'+r.id+':'+r.side,r]));for(const r of rows.filter(r=>r.side==='left')){const p=byKey.get(r.region+':'+r.id+':right');if(!p)continue;const difference=round(200*Math.abs(r.restPathOrChordMm-p.restPathOrChordMm)/Math.max(.01,r.restPathOrChordMm+p.restPathOrChordMm));if(difference>25)pairs.push({region:r.region,id:r.id,leftMm:r.restPathOrChordMm,rightMm:p.restPathOrChordMm,differencePercent:difference});}
  return {schema:1,boneCount:bones.length,referenceScaleMm:BASE,selectedHeightCm:heightCm,scaleFactor:factor,skeletonBoundsMm:skel,scaledSkeletonHeightMm:round(skel.extent[2]*factor),heightIsStatureControlNotMeasuredSoftTissue:true,boneBounds,models:rows.length,regions:regional,rows,bilateralDifferenceOver25Percent:pairs,limitations:['Nominal section dimensions, not measured footprints','Nearest vertex distance is not exact surface distance','Left/right differences are review candidates, not proven defects','Pose and collision sweep is separate','No clinical validation']};
 }
 return {BASE,inspect};
})();if(typeof module!=='undefined')module.exports=AnatomyLigamentScaleAudit;
