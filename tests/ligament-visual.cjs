const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:430,height:932},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  fs.mkdirSync('ligament-visual-audit',{recursive:true});
  await page.goto('http://127.0.0.1:8000/index.html?c20test=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>typeof window.anatomyLigamentGeometryAudit==='function',{},{timeout:120000});
  const groups=['knee','elbow','jaw','hip','ankle','hand','shoulder-girdle','spine','axial','thorax'];
  const report=[];
  const kneeCollision=await page.evaluate(()=>({before:window.anatomyLigamentCollisionAudit({group:'knee'}),after:window.anatomyLigamentCollisionAudit({group:'knee',corrected:true})}));
  fs.writeFileSync('ligament-visual-audit/knee-collisions.json',JSON.stringify(kneeCollision,null,2));
  console.log('KNEE_REMAINING '+JSON.stringify(kneeCollision.after.reports.filter(r=>r.penetrating>0)));

  // Sweep both knees without changing anatomy or claiming clinical joint limits.
  const kneeSweep=[];
  for(const joint of [4,10]){
   const original=await page.evaluate(j=>window.anatomyJointSpec()[j].m[0],joint);
   await page.locator('#joint').selectOption(String(joint));
   try{
    for(const angle of [0,30,60,90]){
     if(angle<original.lo||angle>original.hi)continue;
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(({joint,angle})=>Math.abs(window.anatomyJointValue(joint,0)-angle)<.01,{joint,angle});
     const result=await page.evaluate(()=>({before:window.anatomyLigamentCollisionAudit({group:'knee'}),after:window.anatomyLigamentCollisionAudit({group:'knee',corrected:true}),geometry:window.anatomyLigamentGeometryAudit({group:'knee',corrected:true})}));
     assert.equal(result.after.models,8);assert(result.geometry.reports.every(r=>r.invalid===0));
     kneeSweep.push({joint,angle,...result});
    }
   }finally{
    await page.locator('#bend').fill(String(original.value));
    await page.waitForFunction(({joint,value})=>Math.abs(window.anatomyJointValue(joint,0)-value)<.01,{joint,value:original.value});
   }
  }
  fs.writeFileSync('ligament-visual-audit/knee-pose-sweep.json',JSON.stringify(kneeSweep,null,2));
  console.log('KNEE_SWEEP '+JSON.stringify(kneeSweep.map(r=>({joint:r.joint,angle:r.angle,before:r.before.flaggedModels,after:r.after.flaggedModels,geometryFlagged:r.geometry.flagged,remaining:r.after.reports.filter(x=>x.penetrating>0).map(x=>({id:x.id,side:x.side,depth:x.maxDepthMm}))}))));
  // Regional motion audit, using the existing UI and the actual achieved angles.
  // A diagnostic flag is not an anatomical diagnosis; no thresholds are hidden.
  const regionCases=[
   ['elbow',1,0,[45,90]],['elbow',7,0,[45,90]],
   ['elbow',1,1,[-45,45]],['elbow',7,1,[-45,45]],
   ['jaw',13,0,[15,30]],
   ['hip',3,0,[45,90]],['hip',9,0,[45,90]],
   ['hip',3,1,[20]],['hip',9,1,[20]],
   ['ankle',5,0,[-20,15]],['ankle',11,0,[-20,15]],
   ['hand',2,0,[-30,30]],['hand',8,0,[-30,30]],
   ['hand',15,5,[45,90]],['hand',16,5,[45,90]],
   ['shoulder-girdle',0,1,[90,150]],['shoulder-girdle',6,1,[90,150]],
   ['spine',12,0,[20]],['spine',14,0,[20]],['spine',17,2,[-15,15]],
   ['axial',12,2,[-30,30]],['axial',18,0,[10]],
   ['thorax',17,0,[15,25]],['thorax',17,2,[-15,15]]
  ];
  const regionalSweep=[];
  for(const [group,joint,axis,angles] of regionCases){
   const spec=await page.evaluate(()=>window.anatomyJointSpec());
   assert(spec[joint]?.m[axis],JSON.stringify({joint,axis}));
   const original=spec[joint].m[axis].value;
   await page.locator('#joint').selectOption(String(joint));
   await page.locator('#motion').selectOption(String(axis));
   try{
    for(const angle of angles){
     const limits=await page.evaluate(({joint,axis})=>window.anatomyJointSpec()[joint].m[axis],{joint,axis});
     if(angle<limits.lo||angle>limits.hi){regionalSweep.push({group,joint,axis,requestedAngle:angle,status:'outside-engine-range'});continue;}
     await page.locator('#bend').fill(String(angle));
     let reached=true;
     try{await page.waitForFunction(({joint,axis,angle})=>Math.abs(window.anatomyJointValue(joint,axis)-angle)<.01,{joint,axis,angle},{timeout:4000});}
     catch(error){if(error.name!=='TimeoutError')throw error;reached=false;}
     const result=await page.evaluate(({group,joint,axis})=>({
      actualAngle:window.anatomyJointValue(joint,axis),
      before:window.anatomyLigamentCollisionAudit({group}),
      after:window.anatomyLigamentCollisionAudit({group,corrected:true}),
      baselineGeometry:window.anatomyLigamentGeometryAudit({group}),
      geometry:window.anatomyLigamentGeometryAudit({group,corrected:true})
     }),{group,joint,axis});
     assert.equal(result.before.models,result.after.models);
     assert.equal(result.after.models,result.geometry.models);
     assert(result.geometry.reports.every(r=>r.invalid===0));
     const baseline=new Map(result.baselineGeometry.reports.map(r=>[r.key,r]));
     for(const r of result.geometry.reports){const b=baseline.get(r.key);assert(b);for(const field of ['invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','nonUnitNormals','reversedNormals'])assert(r[field]<=b[field],JSON.stringify({group,joint,axis,angle,key:r.key,field,before:b[field],after:r[field]}));}
     regionalSweep.push({group,joint,axis,requestedAngle:angle,status:reached?'reached':'constrained',...result});
     fs.writeFileSync('ligament-visual-audit/regional-pose-sweep.json',JSON.stringify(regionalSweep,null,2));
    }
   }finally{
    await page.locator('#bend').fill(String(original));
    await page.waitForFunction(({joint,axis,original})=>Math.abs(window.anatomyJointValue(joint,axis)-original)<.01,{joint,axis,original},{timeout:10000});
   }
  }
  console.log('REGIONAL_SWEEP '+JSON.stringify(regionalSweep.map(r=>({group:r.group,joint:r.joint,axis:r.axis,requested:r.requestedAngle,actual:r.actualAngle,status:r.status,before:r.before?.flaggedModels,after:r.after?.flaggedModels,unknown:r.after?.unknownSamples,coverage:r.after?.completeFieldCoverage,geometry:r.geometry?.flagged,maxDepthMm:r.after?Math.max(0,...r.after.reports.map(x=>x.maxDepthMm)):null}))));
  const attachmentReports=[];
  for(const group of ['spine','thorax']){
   const result=await page.evaluate(group=>({before:window.anatomyLigamentAttachmentAudit({group}),after:window.anatomyLigamentAttachmentAudit({group,corrected:true})}),group);
   assert.equal(result.before.models,result.after.models);
   assert.equal(result.before.endpoints,result.before.models*2);
   for(let i=0;i<result.before.reports.length;i++)assert.deepEqual(result.before.reports[i].attachments.map(a=>a.pointMm),result.after.reports[i].attachments.map(a=>a.pointMm));
   attachmentReports.push({group,...result});
  }
  fs.writeFileSync('ligament-visual-audit/attachment-exit-audit.json',JSON.stringify(attachmentReports,null,2));
  console.log('ATTACHMENT_EXIT_AUDIT '+JSON.stringify(attachmentReports.map(r=>({group:r.group,models:r.before.models,endpoints:r.before.endpoints,unknown:r.before.unknownEndpoints,soft:r.before.softEndpoints,insideBefore:r.before.insideExitEndpoints,insideAfter:r.after.insideExitEndpoints}))));
  const tensionReports=[];
  for(const group of ['knee','spine','thorax']){
   const result=await page.evaluate(group=>({before:window.anatomyLigamentTension({group}),after:window.anatomyLigamentTension({group,corrected:true})}),group);
   assert.equal(result.before.models,result.after.models);
   for(const r of result.after.reports){
    assert(Number.isFinite(r.pathLengthMm)&&Number.isFinite(r.pathStrain)&&Number.isFinite(r.tensionIndex));
    assert(r.pathLengthMm+1e-6>=r.chordLengthMm);
    assert.equal(r.measuredFromMesh,true);
    assert.equal(r.limit.status,'uncalibrated');
   }
   tensionReports.push({group,...result});
  }
  fs.writeFileSync('ligament-visual-audit/measured-tension.json',JSON.stringify(tensionReports,null,2));
  console.log('MEASURED_TENSION '+JSON.stringify(tensionReports.map(r=>({group:r.group,models:r.after.models,maxRouteDeltaMm:Math.max(...r.after.reports.map(x=>x.routeLengthDeltaMm)),maxRelativeStrain:Math.max(...r.after.reports.map(x=>x.pathStrain))}))));
  const volumeReports=[];
  for(const group of ['knee','spine','thorax']){
   const result=await page.evaluate(group=>({before:window.anatomyLigamentTension({group,corrected:true}),after:window.anatomyLigamentTension({group,corrected:true,mechanics:true})}),group);
   assert.equal(result.before.models,result.after.models);
   for(const r of result.after.reports){assert(Number.isFinite(r.volumeRatio)&&r.volumeRatio>0);assert(r.volumeProxy);}
   const summarize=r=>({models:r.models,meanAbsoluteVolumeError:r.reports.reduce((n,x)=>n+Math.abs(x.volumeRatio-1),0)/r.models,maxAbsoluteVolumeError:Math.max(...r.reports.map(x=>Math.abs(x.volumeRatio-1)))});
   volumeReports.push({group,before:summarize(result.before),after:summarize(result.after),reports:result.after.reports});
  }
  fs.writeFileSync('ligament-visual-audit/volume-mechanics.json',JSON.stringify(volumeReports,null,2));
  console.log('VOLUME_MECHANICS '+JSON.stringify(volumeReports.map(({group,before,after})=>({group,before,after}))));
  const focused=[];
  for(const group of ['knee','spine','thorax']){
   const result=await page.evaluate(group=>{
    const standard=window.anatomyLigamentCollisionAudit({group,corrected:true});
    const selected=standard.reports.filter(r=>r.penetrating>0).sort((a,b)=>b.maxDepthMm-a.maxDepthMm).slice(0,4);
    const keys=selected.map(r=>r.key);
    if(!keys.length)return {group,keys,standard:[],refined:[],fixed:true};
    const before=JSON.stringify(window.anatomyLigaments());
    const refined=window.anatomyLigamentCollisionAudit({group,individualKeys:keys});
    const fixed=before===JSON.stringify(window.anatomyLigaments());
    return {group,keys,standard:selected,refined:refined.reports,fixed};
   },group);
   assert(result.fixed);assert.equal(result.keys.length,result.refined.length);
   for(const r of result.refined)assert(result.keys.includes(r.key));
   focused.push(result);
  }
  fs.writeFileSync('ligament-visual-audit/individual-refinement.json',JSON.stringify(focused,null,2));
  console.log('INDIVIDUAL_REFINEMENT '+JSON.stringify(focused.map(r=>({group:r.group,models:r.keys.length,results:r.refined.map(q=>({key:q.key,before:r.standard.find(s=>s.key===q.key).maxDepthMm,after:q.maxDepthMm}))}))));
  // Compare insertion distance only with the published endpoint direction;
  // intermediate samples expose local reversals without imposing unsupported targets.
  const evidenceReports=[];
  for(const [joint,side] of [[4,'left'],[10,'right']]){
   const initial=await page.evaluate(j=>window.anatomyJointSpec()[j].m[0],joint);
   if(initial.lo>0||initial.hi<120){evidenceReports.push({side,status:'range-unavailable'});continue;}
   await page.locator('#joint').selectOption(String(joint));
   await page.locator('#motion').selectOption('0');
   const samples=[];
   try{
    for(const angle of [0,30,60,90,120]){
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(({joint,angle})=>Math.abs(window.anatomyJointValue(joint,0)-angle)<.01,{joint,angle});
     const sample=await page.evaluate(({joint,side})=>{
      const anchors=window.anatomyLigaments().knees.filter(r=>r.side===side);
      const measured=window.anatomyLigamentTension({group:'knee',corrected:true}).reports.filter(r=>r.side===side);
      return {angle:window.anatomyJointValue(joint,0),jointControls:window.anatomyJointSpec()[joint].m,models:measured.map(r=>{
       const a=anchors.find(x=>x.id===r.id);
       return {id:r.id,chord:r.chordLengthMm,pathMm:r.pathLengthMm,routeDeltaMm:r.routeLengthDeltaMm,from:a.from,to:a.to,bones:a.bones,registrationMm:a.registrationMm};
      })};
     },{joint,side});
     assert.equal(sample.models.length,4);
     sample.coupledKnee=await page.evaluate(side=>{
      const before=JSON.stringify(window.anatomyLigaments());
      const report=window.anatomyKneeCoupledPreview({side});
      return {...report,unchanged:before===JSON.stringify(window.anatomyLigaments())};
     },side);
     assert(sample.coupledKnee.unchanged);
     assert.equal(sample.coupledKnee.status,'compared');
     // Compare both system states on the same captured pose and same assets.
     const system=await page.evaluate(async({side,angle})=>{
      const before=JSON.stringify(window.anatomyLigaments());
      // Compare the actual prior and corrected application poses, not an endpoint-only preview.
      const current=await window.anatomyKneeSystemAudit({side,includeGeometry:angle===120,includeCoupled:false});
      let prior;
      try{window.anatomyKneeGeometryMode(false);prior=await window.anatomyKneeSystemAudit({side,includeGeometry:angle===120,includeCoupled:false});}
      finally{window.anatomyKneeGeometryMode(true);}
      const report={...current,baseline:prior.baseline,coupled:current.baseline,comparison:'legacy-versus-corrected-live-axes'};
      if(current.status!=='compared'||prior.status!=='compared')throw Error('Knee geometry comparison unavailable');
      const images=[];
      if(report.status==='compared'&&angle===120){
       // Use the application's own WebGL shader on cropped, actual model triangles.
       // Same scale, pivot, colours and camera for both conditions.
       const canvas=document.createElement('canvas');canvas.width=720;canvas.height=720;
       const gl=canvas.getContext('webgl',{antialias:true,preserveDrawingBuffer:true});if(!gl)throw Error('Knee render WebGL unavailable');
       const program=AnatomyRenderer.createProgram(gl),buffer=gl.createBuffer(),u=name=>gl.getUniformLocation(program,name);
       gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,720,720);
       const colors={bone:[.86,.80,.68],cartilage:[.25,.68,.82],meniscus:[.34,.83,.68],ligament:[.94,.91,.84]};
       const scale=2/180;
       gl.uniform2f(u('scale'),scale,scale);gl.uniform1f(u('factor'),1);
       gl.uniform2f(u('tilt'),1,0);gl.uniform2f(u('twist'),1,0);
       gl.uniform3f(u('camera'),1,0,.88-853.375*scale);
       gl.uniform1f(u('fibreStrength'),0);
       for(const [name,state] of [['before',report.baseline],['after',report.coupled]]){
        for(const [view,rot,hideBone] of [['side',Math.PI/2,false],['soft-tissues',Math.PI/2,true],['front',0,false]]){
         gl.clearColor(.106,.106,.118,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(u('rot'),Math.cos(rot),Math.sin(rot));
         for(const surface of state.surfaces){
          if(hideBone&&surface.kind==='bone')continue;
          const data=Float32Array.from(surface.data);
          for(let i=0;i<data.length;i+=6){data[i]-=report.renderPivot[0];data[i+1]-=report.renderPivot[1]+100;data[i+2]+=782.895-report.renderPivot[2];}
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
          for(const [attr,offset] of [['pos',0],['norm',12]]){const loc=gl.getAttribLocation(program,attr);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,offset);}
          gl.uniform3fv(u('tint'),colors[surface.kind]);gl.drawArrays(gl.TRIANGLES,0,data.length/6);
         }
         if(gl.getError()!==gl.NO_ERROR)throw Error('Knee comparison render failed');
         images.push({name:side+'-120-'+name+'-'+view+'.png',png:canvas.toDataURL('image/png').split(',')[1]});
        }
        delete state.surfaces;
       }
       gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
      return {report,images,unchanged:before===JSON.stringify(window.anatomyLigaments())};
     },{side,angle});
     assert(system.unchanged);assert.equal(system.report.status,'compared');
     for(const scenario of [system.report.baseline,system.report.coupled]){
      assert.equal(scenario.cartilage.length,3);assert.equal(scenario.menisci.length,2);
      assert.equal(scenario.ligaments.length,6);
      assert(scenario.boneContacts.every(x=>x.sampled>0&&x.unknown===0));
      assert(scenario.cartilage.every(x=>x.complete&&Number.isFinite(x.residualMm)));
      assert(scenario.menisci.every(x=>x.complete&&Number.isFinite(x.residualMm)));
      assert(scenario.ligaments.every(x=>x.bone.sampled===1400&&x.bone.unknown===0&&x.topology.closed));
     }
     // The actual engine's corrected femur/tibia and femur/patella poses must pass
     // the same sampled SDF check as the exhaustive offline calibration.
     assert(system.report.coupled.boneContacts.every(x=>x.maxDepthMm<=.5+1e-6),JSON.stringify({side,angle,bones:system.report.coupled.boneContacts}));
     if(angle===0){
      assert.deepEqual(system.report.baseline.boneContacts,system.report.coupled.boneContacts);
      assert.deepEqual(system.report.baseline.cartilage,system.report.coupled.cartilage);
      assert.deepEqual(system.report.baseline.menisci,system.report.coupled.menisci);
     }
     for(const img of system.images)fs.writeFileSync('ligament-visual-audit/'+img.name,Buffer.from(img.png,'base64'));
     sample.systemAudit=system.report;

     for(const r of sample.coupledKnee.reports)assert(Number.isFinite(r.combinedChordMm)&&r.previewOnly);
     sample.pclCandidates=await page.evaluate(side=>window.anatomyPclBundlePreview({side,collision:true}),side);
     sample.reviewedPcl=await page.evaluate(({side,angle})=>window.anatomyPclBundlePreview({side,collision:true,reviewed:true,dense:angle>=90,graph:angle>=90}),{side,angle});
     assert.equal(sample.reviewedPcl.models+sample.reviewedPcl.errors.length*2,2);
     for(const r of sample.reviewedPcl.reports){
      assert(r.topology.closed&&r.contacts.anchorsFixed);
      if(r.graphReview){
       const g=r.graphReview;assert(g.anchorsFixed&&g.topology.closed);
       assert(g.after.maxDepthMm<=g.before.maxDepthMm+1e-6);
       assert(g.after.penetrating<=g.before.penetrating);
       assert(g.after.sum<=g.before.sum+1e-6);
      }
      if(r.denseReview){
       const d=r.denseReview;
       assert(d.anchorsFixed&&d.topology.closed);
       assert.equal(d.standard.sampled,1400);
       assert(d.after.maxDepthMm<=d.standard.maxDepthMm+1e-6);
       assert(d.after.penetrating<=d.standard.penetrating);
       assert(d.after.sum<=d.standard.sum+1e-6);
      }
      if(sample.reviewedPcl.completeFieldCoverage){
       assert(r.contacts.after&&r.contacts.correctedTopology.closed);
       assert(r.contacts.after.maxDepthMm<=r.contacts.before.maxDepthMm+1e-6);
      }
     }
     assert.equal(sample.pclCandidates.models+sample.pclCandidates.errors.length*2,2);
     for(const r of sample.pclCandidates.reports){
      assert(r.topology.closed&&Number.isFinite(r.pathLengthMm));
      assert(r.contacts.anchorsFixed);
      if(sample.pclCandidates.completeFieldCoverage){
       assert(r.contacts.after);
       assert.equal(r.contacts.after.unknown,0);
       assert(r.contacts.after.maxDepthMm<=r.contacts.before.maxDepthMm+1e-6);
       assert(r.contacts.correctedTopology.closed);
      }else assert.equal(r.contacts.after,null);
     }

     if(angle===120){
      sample.rotationSensitivity=await page.evaluate(side=>{
       const before=JSON.stringify(window.anatomyLigaments());
       const scenarios=[0,14,18,22].map(internalDeg=>window.anatomyKneeRotationPreview({side,internalDeg}));
       return {scenarios,unchanged:before===JSON.stringify(window.anatomyLigaments())};
      },side);
      assert(sample.rotationSensitivity.unchanged);
      for(const scenario of sample.rotationSensitivity.scenarios){
       assert.equal(scenario.reports.length,4);assert(scenario.previewOnly);
       for(const r of scenario.reports)assert(Number.isFinite(r.deltaMm));
      }
     }
     samples.push(sample);
    }
    const comparisons=samples[0].models.map(r=>{
     const last=samples[samples.length-1].models.find(x=>x.id===r.id);
     return {...require('../ligament-engine.js').kneeEvidenceComparison(r.id,r.chord,last.chord),registrationMm:r.registrationMm,poseSamples:samples.map(s=>({angle:s.angle,...s.models.find(x=>x.id===r.id)}))};
    });
    const rotationScenarios=samples[samples.length-1].rotationSensitivity.scenarios;
    const rotationEvidence=comparisons.map(r=>require('../ligament-engine.js').kneeRotationEvidence(r.id,r.fromMm,rotationScenarios.map(q=>q.reports.find(x=>x.id===r.id))));
    assert.equal(rotationEvidence.length,4);
    const pclCandidates=samples[0].pclCandidates.reports.map(r=>({
     id:r.id,registrationMm:r.registrationMm,separationMm:r.separationMm,areaShare:r.areaShare,
     samples:samples.map(s=>{const b=s.pclCandidates.reports.find(x=>x.id===r.id);return {angle:s.angle,chordMm:b.lengthMm,pathMm:b.pathLengthMm,contacts:b.contacts};})
    }));
    const reviewedPcl=samples[0].reviewedPcl.reports.map(r=>({
     id:r.id,shiftMm:r.reviewShiftMm,separationMm:r.separationMm,
     samples:samples.map(s=>{
      const b=s.reviewedPcl.reports.find(x=>x.id===r.id),old=s.pclCandidates.reports.find(x=>x.id===r.id);
      return {angle:s.angle,chordMm:b.lengthMm,oldChordMm:old.lengthMm,depthMm:b.contacts.after?.maxDepthMm??null,oldDepthMm:old.contacts.after?.maxDepthMm??null,correctedPathMm:b.contacts.correctedPathMm,oldCorrectedPathMm:old.contacts.correctedPathMm,denseReview:b.denseReview,graphReview:b.graphReview};
     })
    }));
    const coupledKnee=samples.map(s=>({angle:s.angle,reports:s.coupledKnee.reports}));
    const kneeSystem=samples.map(s=>s.systemAudit);
    evidenceReports.push({side,status:'compared',comparisons,rotationEvidence,pclCandidates,reviewedPcl,coupledKnee,kneeSystem,reviewedErrors:samples[0].reviewedPcl.errors,pclRegistrationErrors:samples[0].pclCandidates.errors,controls:samples.map(s=>({angle:s.angle,jointControls:s.jointControls})),referenceTibialInternalRotationDeg:{mean:18,sd:4},rotationComparisonAvailable:false,rotationSensitivity:samples[samples.length-1].rotationSensitivity});
   }finally{
    const restore=Math.max(initial.lo,Math.min(initial.hi,Math.round(initial.value)));
    await page.locator('#bend').fill(String(restore));
    await page.waitForFunction(({joint,restore})=>Math.abs(window.anatomyJointValue(joint,0)-restore)<.01,{joint,restore});
   }
  }
  fs.writeFileSync('ligament-visual-audit/knee-evidence.json',JSON.stringify(evidenceReports,null,2));
  console.log('KNEE_EVIDENCE '+JSON.stringify(evidenceReports.map(r=>({side:r.side,status:r.status,comparisons:r.comparisons?.map(({id,fromMm,toMm,expected,observed,directionMatches,registrationMm})=>({id,fromMm,toMm,expected,observed,directionMatches,registrationMm}))}))));
  console.log('KNEE_ROTATION_EVIDENCE '+JSON.stringify(evidenceReports.map(r=>({side:r.side,status:r.status,rotationEvidence:r.rotationEvidence}))));
  console.log('PCL_BUNDLE_CANDIDATES '+JSON.stringify(evidenceReports.map(r=>({side:r.side,errors:r.pclRegistrationErrors,pclCandidates:r.pclCandidates?.map(b=>({id:b.id,registrationMm:b.registrationMm,separationMm:b.separationMm,samples:b.samples.map(s=>({angle:s.angle,chordMm:s.chordMm,pathMm:s.pathMm,depthBefore:s.contacts.before.maxDepthMm,depthAfter:s.contacts.after?.maxDepthMm??null,anchorsFixed:s.contacts.anchorsFixed,correctedPathMm:s.contacts.correctedPathMm}))}))}))));
  console.log('PCL_REVIEWED_COMPARISON '+JSON.stringify(evidenceReports.map(r=>({side:r.side,reviewed:r.reviewedPcl,errors:r.reviewedErrors}))));
  console.log('PCL_DENSE_REFINEMENT '+JSON.stringify(evidenceReports.flatMap(r=>(r.reviewedPcl||[]).flatMap(b=>b.samples.filter(s=>s.denseReview).map(s=>({side:r.side,id:b.id,angle:s.angle,status:s.denseReview.status,evaluated:s.denseReview.evaluated,depthBefore:s.denseReview.standard.maxDepthMm,depthAfter:s.denseReview.after.maxDepthMm,samplesBefore:s.denseReview.standard.penetrating,samplesAfter:s.denseReview.after.penetrating}))))));
  console.log('PCL_GRAPH_ROUTE '+JSON.stringify(evidenceReports.flatMap(r=>(r.reviewedPcl||[]).flatMap(b=>b.samples.filter(s=>s.graphReview).map(s=>({side:r.side,id:b.id,angle:s.angle,status:s.graphReview.status,states:s.graphReview.states,evaluated:s.graphReview.evaluated,depthBefore:s.graphReview.before.maxDepthMm,depthAfter:s.graphReview.after.maxDepthMm,samplesBefore:s.graphReview.before.penetrating,samplesAfter:s.graphReview.after.penetrating}))))));
  console.log('KNEE_COUPLED_SENSITIVITY '+JSON.stringify(evidenceReports.flatMap(r=>(r.coupledKnee||[]).map(s=>({side:r.side,angle:s.angle,reports:s.reports.map(({id,baselineChordMm,rotatedChordMm,combinedChordMm})=>({id,baselineChordMm,rotatedChordMm,combinedChordMm}))})))));
  fs.writeFileSync('ligament-visual-audit/knee-system.json',JSON.stringify(evidenceReports.flatMap(r=>r.kneeSystem||[]),null,2));
  console.log('KNEE_AXES_BEFORE_AFTER '+JSON.stringify(evidenceReports.flatMap(r=>(r.kneeSystem||[]).map(s=>({side:r.side,angle:s.angle,baseline:{boneDepth:Math.max(...s.baseline.boneContacts.map(x=>x.maxDepthMm)),cartilageDepth:Math.max(...s.baseline.cartilage.map(x=>x.residualMm)),meniscusDepth:Math.max(...s.baseline.menisci.map(x=>x.residualMm)),ligamentDepth:Math.max(...s.baseline.ligaments.map(x=>x.bone.maxDepthMm))},coupled:{boneDepth:Math.max(...s.coupled.boneContacts.map(x=>x.maxDepthMm)),cartilageDepth:Math.max(...s.coupled.cartilage.map(x=>x.residualMm)),meniscusDepth:Math.max(...s.coupled.menisci.map(x=>x.residualMm)),ligamentDepth:Math.max(...s.coupled.ligaments.map(x=>x.bone.maxDepthMm))}})))));
  // Track sampled solver offsets during both directions of movement.
  const continuity=[];
  for(const [group,joint] of [['knee',4],['elbow',1]]){
   const initial=await page.evaluate(j=>window.anatomyJointSpec()[j].m[0],joint);
   await page.locator('#joint').selectOption(String(joint));
   await page.locator('#motion').selectOption('0');
   const angles=[0,10,20,30,40,50,60,70,80,90,80,70,60,50,40,30,20,10,0].filter(a=>a>=initial.lo&&a<=initial.hi);
   let previous=null,previousStable=null;const firstVisit=new Map(),frames=[];
   try{
    for(const angle of angles){
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(({joint,angle})=>Math.abs(window.anatomyJointValue(joint,0)-angle)<.01,{joint,angle});
     const current=await page.evaluate(group=>window.anatomyLigamentMotionSnapshot({group}),group);
     const delta=previous?await page.evaluate(([a,b])=>window.anatomyLigamentMotionDelta(a,b),[previous,current]):null;
     const recovery=firstVisit.has(angle)?await page.evaluate(([a,b])=>window.anatomyLigamentMotionDelta(a,b),[firstVisit.get(angle),current]):null;
     for(const r of current.reports)assert(Number.isFinite(r.volumeMm3)&&Number.isFinite(r.pathLengthMm));
     for(const r of delta?.reports||[])assert(Number.isFinite(r.center.maxMm)&&Number.isFinite(r.surface.maxMm));
     const stable=await page.evaluate(({group,previous})=>window.anatomyLigamentStabilizationPreview({group,previous}),{group,previous:previousStable});
     assert(stable.previewOnly);
     for(const r of stable.reports)assert(r.stabilization.afterStepMm<=r.stabilization.beforeStepMm+1e-8);
     frames.push({angle,delta,recovery,stabilization:stable.reports.map(r=>({key:r.key,...r.stabilization}))});
     previousStable=stable;
     if(!firstVisit.has(angle))firstVisit.set(angle,current);
     previous=current;
    }
   }finally{
    // The range control has an integer step; restore the nearest representable pose.
    const restore=Math.max(initial.lo,Math.min(initial.hi,Math.round(initial.value)));
    await page.locator('#bend').fill(String(restore));
    await page.waitForFunction(({joint,value})=>Math.abs(window.anatomyJointValue(joint,0)-value)<.01,{joint,value:restore});
   }
   continuity.push({group,joint,frames});
   fs.writeFileSync('ligament-visual-audit/motion-continuity.json',JSON.stringify(continuity,null,2));
  }
  console.log('LIGAMENT_STABILIZATION '+JSON.stringify(continuity.map(r=>({group:r.group,accepted:r.frames.flatMap(f=>f.stabilization).filter(x=>x.status==='stabilized').length,maxBeforeMm:Math.max(0,...r.frames.flatMap(f=>f.stabilization.map(x=>x.beforeStepMm))),maxAfterMm:Math.max(0,...r.frames.flatMap(f=>f.stabilization.map(x=>x.afterStepMm)))}))));
  console.log('LIGAMENT_CONTINUITY '+JSON.stringify(continuity.map(r=>({group:r.group,frames:r.frames.length,maxCenterStepMm:Math.max(0,...r.frames.flatMap(f=>(f.delta?.reports||[]).map(x=>x.center.maxMm))),maxSurfaceStepMm:Math.max(0,...r.frames.flatMap(f=>(f.delta?.reports||[]).map(x=>x.surface.maxMm))),maxRepeatOffsetMm:Math.max(0,...r.frames.flatMap(f=>(f.recovery?.reports||[]).map(x=>x.surface.maxMm)))}))));
  for(const group of groups){
   const audit=await page.evaluate(group=>window.anatomyLigamentGeometryAudit({group}),group);
   assert(audit.models>0);
   await page.evaluate(group=>{
    const inputs=[...document.querySelectorAll('#filterList-ligament input')];
    const wanted=inputs.filter(i=>i.value.startsWith(group+':'));
    for(const input of inputs.filter(i=>i.checked&&!wanted.includes(i))){input.checked=false;input.dispatchEvent(new Event('change'));}
    for(const input of wanted.filter(i=>!i.checked)){input.checked=true;input.dispatchEvent(new Event('change'));}
   },group);
   await page.waitForFunction(n=>window.anatomyLigaments().selected.length===n&&window.anatomyLigaments().visible&&window.anatomyLigaments().triangles>0,audit.models);
   await page.evaluate(()=>window.anatomyC20Capture({view:{a:0,mag:1}}));
   await page.screenshot({path:'ligament-visual-audit/'+group+'-front.png'});
   await page.evaluate(()=>window.anatomyC20Capture({view:{a:Math.PI/2,mag:1}}));
   await page.screenshot({path:'ligament-visual-audit/'+group+'-side.png'});
   report.push(audit);
  }
  assert.equal(report.reduce((n,r)=>n+r.models,0),483);
  fs.writeFileSync('ligament-visual-audit/topology.json',JSON.stringify(report,null,2));
  console.log('LIGAMENT_VISUAL_AUDIT '+JSON.stringify(report.map(({group,models,closed,flagged,reports})=>({group:reports[0].group,models,closed,flagged}))));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
