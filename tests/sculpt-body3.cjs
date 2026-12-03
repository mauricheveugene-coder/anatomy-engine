// Body3: actual reference classification, input invariance, contact protection.
const fs=require('node:fs'),assert=require('node:assert/strict');
const S=new Function(fs.readFileSync('skeleton-compare-v18.js','utf8')+'\nreturn globalThis.AnatomySkeletonCompareV18;')();
const {bones,raw,ix}=new Function(fs.readFileSync('skeleton-data.js','utf8')+'\nreturn {bones,raw,ix};')();
const R=new Function(fs.readFileSync('renderer.js','utf8')+'\nreturn AnatomyRenderer;')();
(async()=>{
 const counts={};for(const b of bones){const r=S.body2Region(b[0]);if(r)counts[r]=(counts[r]||0)+1;}
 assert.deepEqual(counts,{pelvis:4,spine:24,feet:52,hands:54,thorax:25});
 const {v,indices}=R.prepareMesh({getExtension:()=>null},raw,ix,bones);
 const entries=bones.map((b,i)=>{const a=b[6]*6,end=(bones[i+1]?.[6]??v.length/6)*6,packed=v.slice(a,end),anchor=[v[a],v[a+1],v[a+2]];for(let j=0;j<packed.length;j+=6)for(let k=0;k<3;k++)packed[j+k]-=anchor[k];return {label:b[0],anchor,packed,ix:indices.slice(b[4],b[4]+b[5])};});
 const bounds=S.body3Bounds(entries),report={};let early=0;
 for(let i=0;i<entries.length;i++){
  const e=entries[i],r=S.body2Region(e.label);if(!r)continue;
  const before=e.packed.slice(),oldIx=e.ix.slice(),g=await S.body3Geometry(e,e.packed,entries,bounds,i);
  assert.deepEqual(e.packed,before);assert.deepEqual(e.ix,oldIx);
  if(g.state==='feature-lock'){early++;assert.equal(g.diagnostics.locked,g.diagnostics.vertices);assert.equal(g.diagnostics.gridReferences,0);}
  const a=report[r]??(report[r]={total:0,changed:0,vertices:0,states:{}});a.total++;a.states[g.state]=(a.states[g.state]||0)+1;
  if(g.state==='changed'){a.changed++;a.vertices+=g.changed;assert(g.maxMove<=S.BODY3_PROFILES[r].maxMove+.0001);assert(g.packed.every(Number.isFinite));const q=await S.body7MeshAudit(before,g.packed,e.ix);assert(q&&q.flipped===0&&q.degenerateBefore===q.degenerateAfter);a.maxMove=Math.max(a.maxMove??0,q.maxMove);a.maxAreaChange=Math.max(a.maxAreaChange??0,q.maxAreaChange);}
 }
 // Audit the normal-only path on the repository's original regional geometry.
 const normals={};
 for(let i=0;i<entries.length;i++){
  const e=entries[i],region=S.body2Region(e.label);if(!region)continue;
  const a=normals[region]??={total:0,states:{},normalChanged:0,maxAngle:0,moved:0,energyBefore:0,energyAfter:0};a.total++;
  if(e.label==='Coccyx (reconstruction)'){a.states.reference=1;continue;}
  const mask=await S.body5ContactMask(e,e.packed,entries,bounds,i,S.BODY3_PROFILES[region]);
  const r=await S.body5Normals(e.label,e.packed,e.ix,async()=>{},mask);
  a.states[r.status]=(a.states[r.status]??0)+1;
  if(r.packed){
    const q=await S.body7MeshAudit(e.packed,r.packed,e.ix,async()=>{},mask);
    assert(q&&q.moved===0&&q.protectedChanges===0&&q.flipped===0&&q.maxNormalAngle<=2.001&&q.maxAreaChange===0);
    assert(r.afterEnergy<r.beforeEnergy);
    a.normalChanged+=q.normalChanged;a.maxAngle=Math.max(a.maxAngle,q.maxNormalAngle);a.moved+=q.moved;a.energyBefore+=r.beforeEnergy;a.energyAfter+=r.afterEnergy;
  }
 }
 console.log('BODY7_REFERENCE_NORMALS '+JSON.stringify(normals));
 const pos=[0,0,5],tri=[],lat=24,lon=48;
 for(let j=1;j<lat;j++)for(let k=0;k<lon;k++){const a=Math.PI*j/lat,b=2*Math.PI*k/lon;pos.push(5*Math.sin(a)*Math.cos(b),5*Math.sin(a)*Math.sin(b),5*Math.cos(a));}
 const bottom=pos.length/3;pos.push(0,0,-5);
 const id=(j,k)=>1+(j-1)*lon+(k%lon);
 for(let k=0;k<lon;k++){tri.push(0,id(1,k),id(1,k+1));for(let j=1;j<lat-1;j++){const a=id(j,k),b=id(j+1,k),c=id(j+1,k+1),d=id(j,k+1);tri.push(a,b,c,a,c,d);}tri.push(id(lat-1,k),bottom,id(lat-1,k+1));}
 const e={label:'Left capitate',anchor:[0,0,0],ix:Uint32Array.from(tri),packed:S.packVertices(Float32Array.from(pos),Uint32Array.from(tri))};
 const base=e.packed.slice(),result=await S.body3Geometry(e,e.packed,[e],S.body3Bounds([e]),0);
 assert.equal(result.state,'no-candidate');assert(!result.packed);assert.deepEqual(e.packed,base);
 // Isolated convex peak on a double-sided slab with 4 mm wall spacing.
 const side=13,N=side*side,points=[],triangles=[];
 for(let z=0;z<2;z++)for(let y=0;y<side;y++)for(let x=0;x<side;x++)points.push(x,y,z===0?4+(x===6&&y===6?.05:0):0);
 for(let y=0;y<side-1;y++)for(let x=0;x<side-1;x++){const i=y*side+x;triangles.push(i,i+1,i+side,i+1,i+side+1,i+side,N+i,N+i+side,N+i+1,N+i+1,N+i+side,N+i+side+1);}
 const peakIx=Uint32Array.from(triangles),peak={label:'Left capitate',anchor:[0,0,0],ix:peakIx,packed:S.packVertices(Float32Array.from(points),peakIx)};
 const peakBefore=peak.packed.slice(),peakIndices=peakIx.slice();
 const g=await S.body3Geometry(peak,peak.packed,[peak],S.body3Bounds([peak]),0);
 assert.equal(g.state,'changed');assert.equal(g.changed,1);assert(g.maxMove>0&&g.maxMove<=.0121);assert(g.maxLoss<=.0401);
 assert.deepEqual(peak.packed,peakBefore);assert.deepEqual(peakIx,peakIndices);
 const metrics=await S.body7MeshAudit(peakBefore,g.packed,peakIx);
 assert.equal(metrics.moved,1);assert.equal(metrics.flipped,0);assert.equal(metrics.degenerateBefore,metrics.degenerateAfter);
 assert(metrics.maxAreaChange<.06);assert(metrics.maxNormalAngle<=2.001);
 assert(g.packed[(6*side+6)*6+2]<peakBefore[(6*side+6)*6+2]);
 const covering={label:'Neighbor',anchor:[0,0,0],v:Float32Array.from([-6,-6,-6,6,6,6])};
 const all=[e,covering];assert.equal((await S.body3Geometry(e,e.packed,all,S.body3Bounds(all),0)).state,'contact');
 assert.equal((await S.body3Geometry({...e,label:'Mandible'},e.packed,[],[],0)).state,'outside');
 assert(early>0,'Expected protected coarse reference geometry');
 console.log('BODY3 '+JSON.stringify({counts,report,early,synthetic:{sphere:result.state,peak:metrics}}));
})().catch(e=>{console.error(e);process.exitCode=1;});
