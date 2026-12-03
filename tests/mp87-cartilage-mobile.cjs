const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const origin=process.env.ANATOMY_TEST_ORIGIN||'http://127.0.0.1:8000';
const ready=()=>{const c=window.anatomyCartilage?.();return c?.visible&&c.meshes===627&&c.vertices>0&&c.contacts.length===546&&c.contacts.every(x=>x.complete&&Number.isFinite(x.residualMm));};
async function trackRings(page){
 await page.addInitScript(()=>{
  const p=CanvasRenderingContext2D.prototype,{clearRect,arc,fill}=p;
  let last=false;window.cartilageTestRings=[];
  p.clearRect=function(...a){if(this.canvas.id==='r'){window.cartilageTestRings=[];last=false;}return clearRect.apply(this,a);};
  p.arc=function(x,y,r,start,end,...a){if(this.canvas.id==='r'){last=end-start===2*Math.PI;if(last){const b=this.canvas.getBoundingClientRect();window.cartilageTestRings.push({x:x+b.left,y:y+b.top,r});}}return arc.call(this,x,y,r,start,end,...a);};
  p.fill=function(...a){if(this.canvas.id==='r'&&last){window.cartilageTestRings.pop();last=false;}return fill.apply(this,a);};
 });
}
async function run(browser,label,fast,cartilage,airway=false,localCache=false,articularGpu=false){
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await trackRings(page);
  await page.goto(origin+'/index.html?mobilePerf=1&gpuBoneLazyPositions=1&gpuBonePalette=0&cartilageFast='+Number(fast)+'&cartilageAirway='+Number(airway)+'&cartilageAirwayAudit=1&cartilageLarynxCache='+Number(localCache)+'&articularGpu='+Number(articularGpu)+'&articularGpuAudit=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>window.anatomyDental?.().vertices>0&&window.anatomyC20Render?.()?.lodReady&&typeof window.anatomyCartilageFast==='function');
  assert.equal(await page.evaluate(()=>window.anatomyCartilage().visible),false);
  if(cartilage){
   await clickControl(page,'cartilageLayer');
   await page.waitForFunction(ready,{},{timeout:120000});
   if(await page.locator('#assemblyToggle').getAttribute('aria-expanded')==='true')await page.locator('#assemblyToggle').click();
  }
  await page.locator('#zoom').click();
  await page.waitForFunction(()=>window.cartilageTestRings.length===11);
  const chest=await page.evaluate(()=>window.cartilageTestRings[6]);
  const before=await page.evaluate(()=>({policy:window.anatomyCartilageFast(),shader:window.anatomyBoneShader(),bones:window.anatomyGpuBones().normalWork,ik:window.anatomyIKPerformance()}));
  assert.equal(before.policy.active,fast&&cartilage);
  assert(before.policy.compact,'compact shader unavailable');
  await page.evaluate(()=>{window.anatomyPerformance(true);window.anatomyBenchmarkStart();});
  await page.mouse.move(chest.x,chest.y);await page.mouse.down();
  for(let i=1;i<=16;i++){await page.mouse.move(chest.x+Math.sin(i*Math.PI/8)*12,chest.y+Math.sin(i*Math.PI/8)*5);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
  await page.mouse.up();
  const report=await page.evaluate(()=>{const b=window.anatomyBenchmarkStop(),p=window.anatomyPerformance(),c=window.anatomyCartilage(),bones=window.anatomyGpuBones();return {policy:window.anatomyCartilageFast(),shader:window.anatomyBoneShader(),bones:bones.normalWork,ik:window.anatomyIKPerformance(),stages:p.stagesMs,workCpu:p.workCpu,groups:b.groups,work:b.workMs,render:p.render,airway:window.anatomyAirwayCartilage(),larynx:window.anatomyOrgans().localPoseCache,cartilage:{visible:c.visible,meshes:c.meshes,vertices:c.vertices,contacts:c.contacts.map(q=>({id:q.id,complete:q.complete,residualMm:q.residualMm}))}};});
  assert.equal(report.cartilage.visible,cartilage);assert(report.groups.some(g=>g.interactiveFrames>0),'no interactive samples');assert(report.ik.solves>before.ik.solves,'IK not exercised');assert.deepEqual(errors,[]);
  if(cartilage){assert.equal(report.cartilage.meshes,627);assert.equal(report.cartilage.contacts.length,546);assert(report.cartilage.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm)));assert(report.render.dynamic.cartilage.fullTriangles>0);}
  if(fast&&cartilage){assert(report.shader.frames>before.shader.frames,'compact shader not used in cartilage scene');assert.equal(report.render.boneChunks.culledTriangles,0);assert.equal(report.render.softOcclusion.enabled,false);}
  if(cartilage&&!fast)assert.equal(report.shader.frames,before.shader.frames,'reference unexpectedly used compact shader');
  assert.equal(report.larynx.enabled,localCache);if(localCache){assert(report.larynx.positionBuilds>0&&report.larynx.normalBuilds>0&&report.larynx.hits>0,'larynx local cache was not exercised');}
  let audit=null,armReuse=null,articularAudit=null;
  if(cartilage&&airway){
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const previous=await page.evaluate(()=>({uploads:window.anatomyAirwayCartilage().uploads,reuses:window.anatomyAirwayCartilage().poseDependencies.reuses,revision:window.anatomyPoseWork().revision}));
   await page.evaluate(()=>{const joint=document.getElementById('joint'),motion=document.getElementById('motion');joint.value='0';joint.dispatchEvent(new Event('change',{bubbles:true}));motion.value='0';motion.dispatchEvent(new Event('change',{bubbles:true}));});
   const oldArm=await page.evaluate(()=>document.getElementById('bend').value);
   await page.evaluate(()=>{const el=document.getElementById('bend');el.value=el.value==='10'?'20':'10';el.dispatchEvent(new Event('input',{bubbles:true}));});
   await page.waitForFunction(p=>window.anatomyPoseWork().revision>p.revision&&window.anatomyAirwayCartilage().poseDependencies.reuses>p.reuses,previous,{timeout:30000});
   armReuse=await page.evaluate(()=>window.anatomyAirwayCartilage());
   assert.equal(armReuse.uploads,previous.uploads,'unrelated arm motion rebuilt airway');
   await page.evaluate(async old=>{const el=document.getElementById('bend');el.value=old;el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},oldArm);
  }
  const motionProfiles=[];
  if(cartilage&&fast){
   for(const [joint,label] of [[0,'shoulder'],[1,'elbow'],[3,'hip'],[4,'knee'],[12,'neck'],[13,'jaw'],[14,'lumbar']]){
    await page.evaluate(id=>{const j=document.getElementById('joint'),m=document.getElementById('motion');j.value=String(id);j.dispatchEvent(new Event('change',{bubbles:true}));m.value='0';m.dispatchEvent(new Event('change',{bubbles:true}));},joint);
    const profile=await page.evaluate(async()=>{
     const el=document.getElementById('bend'),old=Number(el.value),lo=Number(el.min),hi=Number(el.max),target=old+10<=hi?old+10:Math.max(lo,old-10),wait=()=>new Promise(r=>requestAnimationFrame(r)),samples=[];
     const start=window.anatomyAirwayCartilage();window.anatomyPerformance(true);
     for(const a of [target,old]){const t=performance.now();el.value=String(a);el.dispatchEvent(new Event('input',{bubbles:true}));await wait();await wait();samples.push(performance.now()-t);}
     const end=window.anatomyAirwayCartilage(),p=window.anatomyPerformance();
     return {samples,workCpu:p.workCpu,stages:p.stagesMs,airwayUploads:end.uploads-start.uploads,airwayReuses:end.poseDependencies.reuses-start.poseDependencies.reuses,contacts:end.contact};
    });
    motionProfiles.push({joint,label,...profile});
   }
   assert.deepEqual(errors,[]);
  }
  if(cartilage&&airway){audit=await page.evaluate(()=>window.anatomyAirwayPoseAudit());assert.equal(audit.bones,12);assert(audit.checked>0);assert.equal(audit.different,0);}
  if(cartilage&&articularGpu){articularAudit=await page.evaluate(()=>({state:window.anatomyArticularGpu(),audit:window.anatomyArticularGpuAudit()}));const {state,audit}=articularAudit;assert(state.active&&state.frames>0&&state.groups>0&&state.drawCalls>0&&state.fallbacks===0);assert(audit.vertices>0);assert.equal(audit.vertices,audit.triangles*3);assert.equal(audit.invalid,0);assert.equal(state.vertices,audit.vertices);assert(audit.maxPositionMm<=.003&&audit.maxNormalDelta<=.1&&audit.maxLightDelta<=.03);}
  return {label,motionProfiles,audit,armReuse,articularAudit,airway:report.airway,larynx:report.larynx,normalMaterializations:report.bones.normalMaterializations-before.bones.normalMaterializations,policy:report.policy,cartilage:report.cartilage,groups:report.groups,work:report.work,workCpu:report.workCpu,stages:report.stages,render:report.render,positionMaterializations:report.bones.positionMaterializations-before.bones.positionMaterializations,compactFrames:report.shader.frames-before.shader.frames};
 }finally{await page.close();}
}
(async()=>{
 const results=[];
 for(const [name,type] of Object.entries({chromium,webkit})){
  if(process.env.ANATOMY_TEST_BROWSER&&process.env.ANATOMY_TEST_BROWSER!==name)continue;
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const skeleton=await run(browser,'skeleton',false,false),reference=await run(browser,'cartilage-reference',false,true),candidate=await run(browser,'cartilage-fast',true,true),scoped=await run(browser,'cartilage-airway',true,true,true),cached=await run(browser,'cartilage-larynx-cache',true,true,true,true),combined=await run(browser,'cartilage-combined-mp874',true,true,true,true,true);
   assert.equal(candidate.cartilage.vertices,reference.cartilage.vertices,'cartilage vertex inventory changed');assert.deepEqual(candidate.cartilage.contacts.map(x=>x.id),reference.cartilage.contacts.map(x=>x.id));
   assert.equal(scoped.cartilage.vertices,reference.cartilage.vertices);assert.deepEqual(scoped.cartilage.contacts.map(x=>x.id),reference.cartilage.contacts.map(x=>x.id));
   assert.equal(cached.cartilage.vertices,scoped.cartilage.vertices);assert.deepEqual(cached.cartilage.contacts.map(x=>x.id),scoped.cartilage.contacts.map(x=>x.id));
   assert.equal(combined.cartilage.vertices,reference.cartilage.vertices);assert.deepEqual(combined.cartilage.contacts.map(x=>x.id),reference.cartilage.contacts.map(x=>x.id));
   results.push({name,results:[skeleton,reference,candidate,scoped,cached,combined]});
   console.log('MP88_CARTILAGE_AB '+JSON.stringify({name,results:[skeleton,reference,candidate,scoped,cached,combined].map(x=>({label:x.label,articularAudit:x.articularAudit,larynx:x.larynx,audit:x.audit,airwayUploads:x.airway.uploads,airwayDependencies:x.airway.poseDependencies,normalMaterializations:x.normalMaterializations,groups:x.groups,stages:x.stages,work:x.work,workCpu:x.workCpu,positionMaterializations:x.positionMaterializations,compactFrames:x.compactFrames,boneTriangles:x.render.submittedBoneTriangles,cartilage:x.render.dynamic.cartilage}))}));
  }finally{await browser.close();}
 }
 fs.mkdirSync('mp87-report',{recursive:true});fs.writeFileSync('mp87-report/cartilage.json',JSON.stringify({scope:'Same browser pointer sequence on fresh mobile pages. CPU and rendered-frame intervals, not physical iPhone FPS. Contact residuals remain reported; no anatomical acceptance claim.',results},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
