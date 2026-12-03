const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('../studio/surface-fit.js'),G=require('../studio/geometry-guard.js'),{boneSnapshot}=require('../studio/sculpt-native-adapters.js'),{rebuildSdfPreview,rebuildAdaptiveSdfPreview,auditSdfInterpolation,rebuildQualitySdfPreview}=require('../studio/sdf-preview.js');
const {bones,raw,ix}=new Function(fs.readFileSync(path.join(__dirname,'../skeleton-data.js'),'utf8')+'\nreturn {bones,raw,ix};')();
const decode=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer,packed=new Int16Array(decode(raw)),positions=new Float32Array(packed.length*2),indices=new Uint16Array(decode(ix));
for(let i=0;i<packed.length/3;i++)for(let j=0;j<3;j++)positions[i*6+j]=packed[i*3+j]/10;
const expected=[[88,11934,1433],[183,11934,1432],[200,576,2],[201,720,1],[202,448,0],[203,576,3],[204,720,1],[205,448,0]],report=[];
for(const [id,count,inside] of expected){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v20'),before=JSON.stringify(mesh);
 const r=rebuildSdfPreview(mesh,F,G,{stepMm:2,quantizationMm:.001,paddingMm:4});
 assert.equal(r.samples.length,count);assert.equal(r.inside,inside);assert.equal(r.readyForCommit,false);assert.equal(r.selfIntersectionsVerified,false);
 assert.equal(r.inside+r.outside+r.surface,count);assert(r.maxQuantizationErrorMm<=.00050001);assert.equal(JSON.stringify(mesh),before);
 // The entire padded grid boundary must be outside.
 const [nx,ny,nz]=r.dims;for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++)if(x===0||y===0||z===0||x===nx-1||y===ny-1||z===nz-1)assert(r.samples[i]>0);
 assert.throws(()=>rebuildSdfPreview({...mesh,tri:mesh.tri.slice(3)},F,G,{quantizationMm:.001}));
 report.push({id,name:mesh.name,samples:count,inside,underResolved:inside===0,quantizationErrorMm:r.maxQuantizationErrorMm});
}
console.log('REAL BONE SDF '+JSON.stringify(report));

 // Adaptive audit: keep the original coarse field when it detects interior;
 // refine only the two under-resolved bones. No partial field on failure.
const adaptiveReport=[];
for(const [id,count,inside] of expected){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v21'),before=JSON.stringify(mesh);
 const r=rebuildAdaptiveSdfPreview(mesh,F,G);
 assert(r.ok,'Adaptive SDF remains under-resolved for bone '+id);
 assert(r.inside>0);assert(r.samples.some(v=>v<0));assert.equal(r.readyForCommit,false);assert.equal(r.coverageVerified,false);
 assert.equal(r.attempts[0].samples,count);assert.equal(r.attempts[0].inside,inside);
 if(inside===0){assert(r.stepMm<2);assert(r.attempts.length>1);}else{assert.equal(r.stepMm,2);assert.equal(r.attempts.length,1);}
 assert.equal(r.totalSamples,r.attempts.reduce((n,a)=>n+a.samples,0));assert(r.totalSamples<=100000);
 assert.equal(r.totalSignWork,r.attempts.reduce((n,a)=>n+a.signWork,0));assert(r.totalSignWork<=5000000);
 assert(r.maxQuantizationErrorMm<=.00050001);
 const [nx,ny,nz]=r.dims;for(let z=0,i=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++)if(x===0||y===0||z===0||x===nx-1||y===ny-1||z===nz-1)assert(r.samples[i]>0);
 assert.equal(JSON.stringify(mesh),before);
 adaptiveReport.push({id,stepMm:r.stepMm,inside:r.inside,samples:r.samples.length,totalSamples:r.totalSamples,attempts:r.attempts});
}
const tiny={revision:'adaptive-tiny',vertices:[[.2,.2,.2],[1.2,.2,.2],[1.2,1.2,.2],[.2,1.2,.2],[.2,.2,1.2],[1.2,.2,1.2],[1.2,1.2,1.2],[.2,1.2,1.2]],tri:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
const a=rebuildAdaptiveSdfPreview(tiny,F,G);assert.equal(a.stepMm,1);assert.equal(a.inside,1);assert.equal(a.attempts[0].inside,0);
const b=rebuildAdaptiveSdfPreview(tiny,F,G,{minStepMm:2});assert.equal(b.ok,false);assert.equal(b.reason,'under-resolved');assert.equal(b.samples,undefined);
assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{maxSamples:a.attempts[0].samples}));assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{maxSignWork:1}));assert.throws(()=>rebuildAdaptiveSdfPreview(tiny,F,G,{minStepMm:0}));
console.log('ADAPTIVE REAL BONE SDF '+JSON.stringify(adaptiveReport));

 // Compare off-grid signed probes against exact nearest distance + winding.
const cube={...tiny,revision:'audit-cube',vertices:tiny.vertices.map(p=>p.map(x=>(x-.2)*4))};
const cubeField=rebuildSdfPreview(cube,F,G),cubeAudit=auditSdfInterpolation(cube,cubeField,F,G);
assert.equal(cubeAudit.probes,80);assert.equal(cubeAudit.signedProbes,24);assert.equal(cubeAudit.surfaceProbes,56);
assert.equal(cubeAudit.ok,true);assert.equal(cubeAudit.ambiguousProbes,0);assert.equal(cubeAudit.validSignedProbes,24);assert.equal(cubeAudit.signMismatches,0);assert(cubeAudit.maxSurfaceErrorMm<1e-8);
const inverted={...cubeField,samples:Int16Array.from(cubeField.samples,x=>-x)};
assert.equal(auditSdfInterpolation(cube,inverted,F,G).signMismatches,24);
assert.throws(()=>auditSdfInterpolation({...cube,revision:'stale'},cubeField,F,G));
assert.throws(()=>auditSdfInterpolation(cube,cubeField,F,G,{maxProbes:79}));
assert.throws(()=>auditSdfInterpolation(cube,cubeField,F,G,{maxSignWork:287}));
const interpolationReport=[];
for(const id of [200,201,202,203,204,205]){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v22'),before=JSON.stringify(mesh);
 for(const stepMm of [2,1,.5]){
  let field;try{field=rebuildSdfPreview(mesh,F,G,{stepMm,quantizationMm:.001,paddingMm:2});}catch(e){if(!['ambiguous-winding','quantization-sign-loss'].includes(e.code))throw e;assert.equal(e.point.length,3);interpolationReport.push({id,stepMm,ok:false,reason:e.code,point:e.point,winding:e.winding,distanceMm:e.distanceMm});continue;}
  const fieldBefore=field.samples.slice(),r=auditSdfInterpolation(mesh,field,F,G);
  assert.equal(r.probes,mesh.vertices.length+2*mesh.tri.length);assert.equal(r.signedProbes,2*mesh.tri.length/3);
  assert.equal(r.validSignedProbes+r.ambiguousProbes,r.signedProbes);assert(r.signMismatches<=r.validSignedProbes-r.nearSurfaceProbes);
  assert.equal(r.ok,r.ambiguousProbes===0);assert.equal(r.ambiguousExamples.length,Math.min(32,r.ambiguousProbes));
  const bound=Math.sqrt(3)*stepMm/2+.0005+1e-7;
  const boundExceeded=r.maxSurfaceErrorMm>bound||(r.maxSignedErrorMm!==null&&r.maxSignedErrorMm>bound);
  assert.equal(r.readyForCommit,false);assert.equal(r.coverageVerified,false);
  assert.deepEqual(field.samples,fieldBefore);assert.equal(JSON.stringify(mesh),before);
  interpolationReport.push({id,samples:field.samples.length,inside:field.inside,boundExceeded,...r});
 }
}
console.log('INTERPOLATION REAL BONE SDF '+JSON.stringify(interpolationReport));

assert.equal(interpolationReport.length,18);
assert(interpolationReport.some(r=>r.reason==='ambiguous-reference'||r.reason==='ambiguous-winding'),'Previously observed winding issue must remain visible');
const overlap={revision:'overlap-cubes',vertices:[...cube.vertices,...cube.vertices.map(p=>p.map(x=>1+x/2))],tri:[...cube.tri,...cube.tri.map(i=>i+8)]};
const badAudit=auditSdfInterpolation(overlap,{...cubeField,sourceRevision:overlap.revision},F,G);
assert.equal(badAudit.ok,false);assert.equal(badAudit.reason,'ambiguous-reference');assert(badAudit.ambiguousProbes>0);
assert.equal(badAudit.validSignedProbes+badAudit.ambiguousProbes,badAudit.signedProbes);assert(badAudit.ambiguousExamples.every(e=>e.winding>1.5&&e.point.length===3&&Number.isInteger(e.face)));
const blocked=rebuildQualitySdfPreview(overlap,F,G);assert.equal(blocked.ok,false);assert.equal(blocked.reason,'ambiguous-winding');assert.equal(blocked.samples,undefined);
const coarse=rebuildQualitySdfPreview(cube,F,G,{maxErrorMm:2});assert(coarse.ok);assert.equal(coarse.stepMm,2);assert.equal(coarse.qualityPassed,true);
const refined=rebuildQualitySdfPreview(tiny,F,G,{maxErrorMm:2,maxSignMismatches:24});assert(refined.ok);assert(refined.stepMm<2);
const noQuality=rebuildQualitySdfPreview(tiny,F,G,{minStepMm:2});assert.equal(noQuality.ok,false);assert.equal(noQuality.reason,'quality-not-met');assert.equal(noQuality.samples,undefined);
const limited=rebuildQualitySdfPreview(cube,F,G,{maxProbes:79});assert.equal(limited.reason,'quality-budget-exhausted');assert.equal(limited.samples,undefined);
const qualityReport=[];
for(const id of [200,201,202,203,204,205]){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-sdf-v23'),before=JSON.stringify(mesh);
 const r=rebuildQualitySdfPreview(mesh,F,G,{maxErrorMm:.25,minStepMm:.5});
 assert.equal(r.readyForCommit,false);assert.equal(r.coverageVerified,false);assert.equal(JSON.stringify(mesh),before);
 if(r.ok){assert(r.qualityPassed);const a=r.attempts.at(-1).audit;assert(a.ok);assert.equal(a.signMismatches,0);assert(a.maxSurfaceErrorMm<=.25&&a.maxSignedErrorMm<=.25);assert(r.inside>0);}
 else assert.equal(r.samples,undefined);
 qualityReport.push({id,ok:r.ok,reason:r.reason||null,stepMm:r.stepMm||null,attempts:r.attempts.map(a=>({stepMm:a.stepMm,samples:a.samples,inside:a.inside,ambiguousProbes:a.audit.ambiguousProbes,signMismatches:a.audit.signMismatches,maxSurfaceErrorMm:a.audit.maxSurfaceErrorMm,maxSignedErrorMm:a.audit.maxSignedErrorMm})),diagnostic:r.diagnostic?{point:r.diagnostic.point,ambiguousProbes:r.diagnostic.ambiguousProbes,ambiguousExamples:r.diagnostic.ambiguousExamples?.slice(0,2)}:null});
}
console.log('QUALITY REAL BONE SDF '+JSON.stringify(qualityReport));

 // Shell diagnostics: surface contacts and nested same-orientation shells are different defects.
const {auditMeshShells,createCollisionGuard}=require('../studio/smart-collision.js');
const shellPair=(transform,reverse=false)=>({revision:'shell-pair',vertices:[...cube.vertices,...cube.vertices.map(transform)],tri:[...cube.tri,...cube.tri.map((i,k)=>8+(reverse&&k%3===1?cube.tri[k+1]:reverse&&k%3===2?cube.tri[k-1]:i))]});
const separate=shellPair(p=>p.map(x=>x+8)),nestedShell=shellPair(p=>p.map(x=>1+x/2)),crossing=shellPair(p=>p.map(x=>x+2));
const separateAudit=auditMeshShells(separate,G);assert.equal(separateAudit.components.length,2);assert.equal(separateAudit.contacts.contactPairs,0);assert.equal(separateAudit.nested.length,0);assert(separateAudit.containmentComplete);
const nestedAudit=auditMeshShells(nestedShell,G);assert.equal(nestedAudit.contacts.contactPairs,0);assert.equal(nestedAudit.nested.length,1);assert.equal(nestedAudit.nested[0].sameOrientation,true);assert.equal(nestedAudit.markedFaces.length,12);assert(nestedAudit.containmentComplete);
const cavityAudit=auditMeshShells(shellPair(p=>p.map(x=>1+x/2),true),G);assert.equal(cavityAudit.nested[0].sameOrientation,false);
const crossingAudit=auditMeshShells(crossing,G,{maxExamples:1});assert(crossingAudit.contacts.complete);assert(crossingAudit.contacts.contactPairs>1);assert.equal(crossingAudit.contacts.examples.length,1);assert(crossingAudit.markedFaces.length>1);assert(!crossingAudit.containmentComplete);
const limitedAudit=auditMeshShells(crossing,G,{maxPairs:1});assert.equal(limitedAudit.contacts.complete,false);
const guard=createCollisionGuard(crossing.tri);assert.equal(guard.check(crossing.vertices).ok,false);assert.equal(guard.audit(crossing.vertices).contactPairs,crossingAudit.contacts.contactPairs);
const shellReport=[];
for(const id of [200,201,202,203,204,205]){
 const mesh=boneSnapshot(bones,positions,indices,id,'real-bone-shell-v24'),before=JSON.stringify(mesh);
 const r=auditMeshShells(mesh,G,{maxExamples:8});
 assert.equal(r.components.reduce((s,c)=>s+c.faceCount,0),mesh.tri.length/3);
 assert.equal(r.components.reduce((s,c)=>s+c.vertexCount,0),mesh.vertices.length);
 assert(r.contacts.complete);assert.equal(r.readyForCommit,false);assert.equal(r.selfIntersectionsVerified,false);
 assert(r.markedFaces.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.tri.length/3));assert.equal(JSON.stringify(mesh),before);
 shellReport.push({id,components:r.components,contactPairs:r.contacts.contactPairs,markedFaces:r.markedFaces.length,examples:r.contacts.examples,nested:r.nested,ambiguous:r.ambiguous,containmentComplete:r.containmentComplete,testedPairs:r.contacts.testedPairs,visitedNodes:r.contacts.visitedNodes});
}
console.log('REAL BONE SHELL DIAGNOSTICS '+JSON.stringify(shellReport));

 // Defect view: bind exact marked face IDs to the real packed mesh, independent of camera orientation.
const {buildDefectFrame}=require('../studio/shell-defect-view.js');
const counts=[[200,0,0],[201,41,34],[202,317,121],[203,0,0],[204,45,36],[205,235,114]];
for(const [id,pairs,marked] of counts){
 const mesh=boneSnapshot(bones,positions,indices,id,'defect-view-v25:'+id),r=auditMeshShells(mesh,G),before=JSON.stringify({mesh,r});
 assert.equal(r.contacts.contactPairs,pairs);assert.equal(r.markedFaces.length,marked);
 for(const yawDeg of [0,45,90,180])for(const pitchDeg of [-45,0,45]){
  const frame=buildDefectFrame(mesh,r,{yawDeg,pitchDeg});
  assert.equal(frame.points.length,mesh.vertices.length);assert.equal(frame.faces.length,mesh.tri.length/3);assert.equal(frame.markedCount,marked);
  assert.deepEqual(frame.faces.filter(f=>f.marked).map(f=>f.id).sort((a,b)=>a-b),r.markedFaces);
  assert(frame.points.every(p=>p.every(Number.isFinite)));
  for(const f of frame.faces)assert.deepEqual(f.ids,mesh.tri.slice(f.id*3,f.id*3+3));
  assert(frame.faces.every((f,i)=>i===0||frame.faces[i-1].depth<=f.depth));
 }
 assert.throws(()=>buildDefectFrame(mesh,{...r,sourceRevision:'stale'}));
 assert.throws(()=>buildDefectFrame(mesh,{...r,markedFaces:[mesh.tri.length/3]}));
 assert.equal(JSON.stringify({mesh,r}),before);
}
console.log('PASS 72 real-bone defect projection views, exact face mapping, stale revision, immutable input');

 // 2.6 offline shell-union candidate: never replace packed source or approve commits.
const {proposeShellUnion}=require('../studio/shell-union-preview.js');
const unionC=require('../studio/smart-collision.js');
const unionRun=(m,o)=>proposeShellUnion(m,G,unionC,F,o);
const uBox=(l,h)=>({vertices:[[l[0],l[1],l[2]],[h[0],l[1],l[2]],[h[0],h[1],l[2]],[l[0],h[1],l[2]],[l[0],l[1],h[2]],[h[0],l[1],h[2]],[h[0],h[1],h[2]],[l[0],h[1],h[2]]],tri:cube.tri.slice()});
const uCombine=(...meshes)=>{const vertices=[],tri=[];for(const m of meshes){tri.push(...m.tri.map(i=>i+vertices.length));vertices.push(...m.vertices);}return{revision:'union-fixture',vertices,tri}};
const uA=uBox([0,0,0],[2,2,2]),uB=uBox([1,1,1],[3,3,3]),uPair=uCombine(uA,uB),uBefore=JSON.stringify(uPair);
const u=unionRun(uPair,{stepMm:.5,landmarkIds:[0]});assert(u.ok);assert.equal(u.volumeMm3,15);assert.equal(u.components,1);assert.equal(u.maxSampledDrift,0);assert.equal(u.readyForCommit,false);assert.equal(u.landmarksChecked,1);assert.equal(JSON.stringify(uPair),uBefore);
assert.equal(unionRun(uPair,{stepMm:.5,landmarkIds:[6]}).reason,'landmark-lost');
assert.equal(unionRun(uPair,{stepMm:.5,maxCells:1}).reason,'cell-budget');
assert.equal(unionRun(uPair,{stepMm:.5,maxWork:1}).reason,'work-budget');
assert.equal(unionRun(uPair,{stepMm:.5,maxFaces:1}).reason,'face-budget');
assert.equal(unionRun(uCombine(uA,uBox([4,4,4],[5,5,5])),{stepMm:.5}).reason,'candidate-component-count');
assert(!unionRun(uPair,{stepMm:.5,voidPaths:[[[-1,1,1],[4,1,1]]]}).ok);
const uRing=uCombine(uBox([0,0,0],[4,1,1]),uBox([0,3,0],[4,4,1]),uBox([0,0,0],[1,4,1]),uBox([3,0,0],[4,4,1]));
const uHole=unionRun(uRing,{stepMm:.5,voidPaths:[[[2,2,-1],[2,2,2]]]});assert(uHole.ok);assert.equal(uHole.volumeMm3,12);assert.equal(uHole.voidPathsChecked,1);
const uReport=[];
for(const [id,reason] of [[200,'no-multiple-shells'],[201,'candidate-topology'],[202,'source-shell-self-contact'],[203,'no-multiple-shells'],[204,'candidate-topology'],[205,'source-shell-self-contact']]){
 const m=boneSnapshot(bones,positions,indices,id,'union-real:'+id),before=JSON.stringify(m),r=unionRun(m);
 assert.equal(r.ok,false);assert.equal(r.reason,reason);assert.equal(r.candidate,undefined);assert.equal(r.readyForCommit,false);assert.equal(JSON.stringify(m),before);
 uReport.push({id,reason:r.reason,cells:r.cells,work:r.work});
}
console.log('SHELL UNION 2.6 '+JSON.stringify(uReport));

 // 2.7: local repair preserves source IDs and accepts only strict contact-subset improvement.
const {proposeLocalRepair}=require('../studio/local-repair-preview.js');
const repair=(m,o)=>proposeLocalRepair(m,G,unionC,o);
assert.equal(repair({...uA,revision:'clean'}).reason,'no-within-shell-contact');
assert.equal(repair(uPair).reason,'no-within-shell-contact');
assert.equal(repair(uPair,{protection:{sourceRevision:'stale',vertexIds:[],faceIds:[]}}).reason,'invalid-or-stale-protection');
assert.equal(repair(uPair,{maxPairs:1}).reason,'contact-audit-incomplete');
const lrReport=[];
for(const [id,pairs] of counts){
 const m=boneSnapshot(bones,positions,indices,id,'local-repair-v27:'+id),before=JSON.stringify(m);
 const protection={sourceRevision:m.revision,vertexIds:[0],faceIds:[0]};
 const r=repair(m,{protection,maxTrials:48});
 assert.equal(r.readyForCommit,false);assert.equal(r.previewOnly,true);assert.equal(JSON.stringify(m),before);
 assert.equal(r.before.total,pairs);
 assert.equal(r.before.total,r.before.withinShell+r.before.betweenShell);
 if(id===202||id===205)assert(r.before.withinShell>0);
 if(r.ok){
  assert(r.after.withinShell<r.before.withinShell);assert(r.after.betweenShell<=r.before.betweenShell);
  assert.deepEqual(r.candidate.tri,m.tri);
  const fixed=new Set([0,...m.tri.slice(0,3)]);
  for(const i of fixed)assert.deepEqual(r.candidate.vertices[i],m.vertices[i]);
  assert(r.changedVertexIds.every(i=>!fixed.has(i)));
  assert(r.maxMoveMm<=.1+1e-10);assert(r.maxVolumeChangeFraction<=.005+1e-10);
  const original=unionC.createCollisionGuard(m.tri).audit(m.vertices,{maxExamples:4096});
  const after=unionC.createCollisionGuard(m.tri).audit(r.candidate.vertices,{maxExamples:4096});
  const keys=new Set(original.examples.map(e=>e.face+':'+e.otherFace));
  assert(after.complete);assert(after.examples.every(e=>keys.has(e.face+':'+e.otherFace)));
  assert.equal(r.sdfRebuildRequired,true);assert.equal(r.attachmentInventoryVerified,false);
 }else assert.equal(r.candidate,undefined);
 if(r.before.withinShell){
  const locked=repair(m,{protection:{sourceRevision:m.revision,vertexIds:m.vertices.map((_,i)=>i),faceIds:[]}});
  assert.equal(locked.reason,'all-defect-vertices-protected');assert.equal(locked.candidate,undefined);
 }
 lrReport.push({id,ok:r.ok,reason:r.reason,before:r.before,after:r.after,trials:r.trials,changed:r.changedVertexIds?.length,maxMoveMm:r.maxMoveMm,maxVolumeChangeFraction:r.maxVolumeChangeFraction});
}
console.log('LOCAL REPAIR 2.7 '+JSON.stringify(lrReport));
