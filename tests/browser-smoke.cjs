const {openPanel,openGroup,clickControl,selectControl}=require('./panel-controls.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyJointSpec==='function',{},{timeout:120000});
   // O02: verify each airway layer independently and together through real filter controls.
   {
    const read=()=>page.evaluate(()=>window.anatomyAirwayCartilage());
    const expectLayers=async(cartilage,organs,ligaments)=>{
     await page.waitForFunction(([c,o,l])=>{const s=window.anatomyAirwayCartilage(),d=s.layerDraws;return s.error===''&&s.layers?.cartilage===c&&s.layers?.organs===o&&s.layers?.ligaments===l&&(c?d.cartilage>0:d.cartilage===0)&&(o?d.organs>0:d.organs===0)&&(l?d.ligaments>0:d.ligaments===0);},[cartilage,organs,ligaments],{timeout:120000});
     const s=await read();if(!cartilage&&!organs&&!ligaments)assert.equal(s.totalDrawCalls,0);else{assert(s.loaded&&s.bronchLoaded);assert(s.layerMeshes.cartilage.length>0&&s.layerMeshes.organs.length>0&&s.layerMeshes.ligaments.length>0);const ids=Object.values(s.layerMeshes).flat();assert.equal(new Set(ids).size,ids.length,'airway geometry must belong to exactly one category');}
    };
    await expectLayers(false,false,false);
    await selectControl(page,'cartilageSelect','airway');await expectLayers(true,false,false);
    const organs=await openGroup(page,'organ');await organs.locator('input[value="airway"]').check();await expectLayers(true,true,false);
    await clickControl(page,'cartilageLayer');await expectLayers(false,true,false);
    const ligaments=await openGroup(page,'ligament');await ligaments.locator('input[value="airway"]').check();await expectLayers(false,true,true);
    await clickControl(page,'organLayer');if(await page.locator('#organLayer').getAttribute('aria-pressed')!=='false')await clickControl(page,'organLayer');await expectLayers(false,false,true);
    await clickControl(page,'jointLayer');await expectLayers(false,false,false);
    await clickControl(page,'filterReset');
    console.log(name+': O02 airway category isolation passed');
   }
   // Ligament integration: exercise actual collapsed multiselect UI.
   {
    const allLig=await page.evaluate(()=>window.anatomyLigaments());
    for(const [key,n] of [['knees',8],['elbows',10],['jaw',8],['hips',12],['ankles',30],['hands',80],['shoulders',17],['spine',164],['axialEnds',30],['thorax',124]])assert.equal(allLig[key].length,n,key);
    for(const key of ['elbow','jaw','hip','ankle','hand','shoulder','spine','axialEnd','thorax'])assert.deepEqual(allLig[key+'Errors'],[],key);
    await openGroup(page,'ligament');
    const checks=page.locator('#filterList-ligament input');
    assert.equal(await checks.count(),484+allLig.legacyShoulderBands);assert.equal(await page.locator('#filterList-ligament input[value="airway"]').count(),1);
    const values=await checks.evaluateAll(els=>els.map(e=>e.value));assert.equal(new Set(values).size,values.length);
    await page.locator('#filterList-ligament input[value="knee:left:ACL"]').check();
    await page.waitForFunction(()=>window.anatomyLigaments().triangles===3280);
    await page.locator('#filterList-ligament input[value="thorax:right:R12-RAD"]').check();
    await page.waitForFunction(()=>window.anatomyLigaments().triangles===3540);
    assert.deepEqual((await page.evaluate(()=>window.anatomyLigaments().selected)).sort(),['knee:left:ACL','thorax:right:R12-RAD']);
    // Exercise opt-in correction on the selected knee band and retain anchor coordinates.
    const preview=await page.evaluate(()=>{
     const anchors=window.anatomyLigaments().knees;
     const before=window.anatomyLigamentCollisionAudit({group:'knee'});
     const on=window.anatomyLigamentCorrection('knee');
     const after=window.anatomyLigamentCollisionAudit({group:'knee',corrected:true});
     const unchanged=JSON.stringify(anchors)===JSON.stringify(window.anatomyLigaments().knees);
     const off=window.anatomyLigamentCorrection(null);
     return {before,after,on,off,unchanged};
    });
    assert.equal(preview.before.models,8);assert.equal(preview.after.models,8);
    assert.equal(preview.on.enabled,true);assert.equal(preview.off.enabled,false);assert(preview.unchanged);
    assert(preview.after.reports.every(x=>Number.isFinite(x.maxDepthMm)));
    console.log(name+': ligament preview SDF audit '+JSON.stringify({before:preview.before.flaggedModels,after:preview.after.flaggedModels,loaded:preview.after.loadedBoneFields,total:preview.after.totalBones,unknown:preview.after.unknownSamples}));
    const geometry=await page.evaluate(()=>window.anatomyLigamentGeometryAudit());assert.equal(geometry.models,483);assert.equal(geometry.closed,483);assert.equal(geometry.flagged,0);
    if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');
    const tissueAudit=await page.evaluate(()=>window.anatomyLigamentMuscleContact({group:'elbow'}));
    assert.equal(tissueAudit.reports.length,10);
    assert.equal(tissueAudit.forceCoupling,false);
    assert(tissueAudit.reports.every(x=>x.status==='unavailable'));
    assert(tissueAudit.coverage.every(x=>x.availableMeshes===0));
    await clickControl(page,'filterReset');
    await page.waitForFunction(()=>window.anatomyLigaments().selected.length===0&&window.anatomyLigaments().triangles>=483*260);
    // Change only knee mechanics, then restore it: unaffected bands must be reused.
    const perfBefore=await page.evaluate(()=>window.anatomyLigamentPerformance());
    await page.evaluate(()=>window.anatomyLigamentMechanics('knee'));
    await page.waitForFunction(before=>window.anatomyLigamentPerformance().builds>before,perfBefore.builds);
    const perfAfter=await page.evaluate(()=>window.anatomyLigamentPerformance());
    assert.equal(perfBefore.studyModels,8);assert.equal(perfAfter.studyModels,0);
    assert(perfAfter.fullUploads+perfAfter.allocations>perfBefore.fullUploads+perfBefore.allocations,'Changed layout must allocate or upload a GPU buffer');
    assert.equal(perfBefore.bytes-perfAfter.bytes,8*(3280-260)*18*4);
    assert.equal(perfAfter.fibreVertices,perfAfter.triangles*3);
    await page.evaluate(()=>window.anatomyLigamentMechanics(null));
    await page.waitForFunction(before=>window.anatomyLigamentPerformance().builds>before,perfAfter.builds);
    console.log(name+': ligament incremental GPU transfer '+JSON.stringify({rebuilt:perfAfter.lastRebuilt,reused:perfAfter.lastReused,bytes:perfAfter.uploadedBytes-perfBefore.uploadedBytes,total:perfAfter.bytes}));
    await clickControl(page,'jointLayer');
    await page.waitForFunction(()=>!window.anatomyLigaments().visible);
    if(await page.locator('#assemblyToggle').getAttribute('aria-expanded')==='true')await page.locator('#assemblyToggle').click();
    console.log(name+': ligament registration, filter selection and reset passed');
   }
   const initial=await page.evaluate(()=>({joints:window.anatomyJointSpec(),info:document.getElementById('info').textContent,canvas:document.getElementById('c').width}));
   const limits=await page.evaluate(()=>window.anatomyJointLimitAudit());assert.equal(limits.joints,initial.joints.length);assert.equal(limits.modes,initial.joints.reduce((n,j)=>n+j.m.length,0));assert.deepEqual(limits.issues,[]);assert.deepEqual(await page.evaluate(()=>window.anatomyJointSpec()),initial.joints,'limit audit must restore all coordinates');console.log(name+': MP75 joint scalar limits '+JSON.stringify(limits));
   assert(initial.joints.length>=12);assert(await page.evaluate(()=>window.anatomyJointSpec().every((j,i)=>j.m.every((m,k)=>m.value===window.anatomyJointValue(i,k)))));await page.waitForFunction(()=>window.anatomyDental().vertices>0);const dental=await page.evaluate(()=>window.anatomyDental());assert.equal(dental.count,28);assert.equal(dental.fields,28);assert.equal(dental.teeth.filter(t=>t.parent===102).length,14);await page.locator("#joint").selectOption("13");await page.locator("#bend").fill("25");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value>24);await page.waitForFunction(before=>{const a=window.anatomyDental().teeth;return a.filter(t=>t.parent===102).every(t=>Math.hypot(...t.center.map((v,k)=>v-before.find(b=>b.id===t.id).center[k]))>1);},dental.teeth);const opened=await page.evaluate(()=>window.anatomyDental().teeth);assert(opened.filter(t=>t.parent!==102).every(t=>Math.hypot(...t.center.map((v,k)=>v-dental.teeth.find(b=>b.id===t.id).center[k]))<.01));for(const deg of [10,20,30]){await page.locator('#bend').fill(String(deg));await page.waitForFunction(a=>window.anatomyJaw().angle===a,deg);const j=await page.evaluate(()=>window.anatomyJaw());assert(j.condyles.every(c=>Math.abs(c.delta[1]-j.command.shift[1])<.02&&Math.abs(c.delta[2]-j.command.shift[2])<.02),JSON.stringify(j));console.log('C16_JAW_BROWSER '+JSON.stringify(j));}await page.locator("#bend").fill("0");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value===0);await page.waitForFunction(before=>window.anatomyDental().teeth.every(t=>Math.hypot(...t.center.map((v,k)=>v-before.find(b=>b.id===t.id).center[k]))<.01),dental.teeth);assert(await page.evaluate(()=>window.anatomyJaw().condyles.every(c=>Math.hypot(...c.delta)<.01)));assert(await page.evaluate(()=>window.anatomyJointSpec().every((j,i)=>j.m.every((m,k)=>m.value===window.anatomyJointValue(i,k)))));assert(initial.canvas>0);assert(!/Ошибка рендера|WebGL недоступен/.test(initial.info),initial.info);
   const releaseTitle=await page.title(),releaseHeader=(await page.locator('h2').textContent()).trim();const releaseMatch=releaseTitle.match(/^Anatomy Engine (\d+\.\d+\.\d+[a-z]?)(?: · (.+))?$/);assert(releaseMatch,'Unexpected release title: '+releaseTitle);assert(releaseHeader.startsWith('Anatomy Engine '+releaseMatch[1]+' · '),'Release header must match the document version');if(releaseMatch[2]&&!releaseMatch[2].startsWith('Organs '))assert.equal(releaseHeader,releaseTitle,'Release header must match the document title');
   assert.equal(await page.locator('#organLayer').getAttribute('aria-pressed'),'false');assert.equal(await page.evaluate(()=>window.anatomyOrgans().visible),false);await clickControl(page,'organLayer');await page.waitForFunction(()=>window.anatomyOrgans()?.loaded&&window.anatomyOrgans().error==='',{},{timeout:120000});const eyes=await page.evaluate(()=>window.anatomyOrgans());assert.equal(eyes.meshes.length,12);assert.equal(eyes.larynx.length,7);if(!eyes.visible)await clickControl(page,'organLayer');await page.waitForFunction(()=>window.anatomyOrgans().eyeDraws>0);await clickControl(page,'organLayer');await page.waitForFunction(()=>!window.anatomyOrgans().visible&&window.anatomyOrgans().eyeDraws===0);await clickControl(page,'nerveLayer');await page.waitForFunction(()=>window.anatomyOrgans().nervesVisible&&window.anatomyOrgans().visibleMeshes.length===2);await clickControl(page,'nerveLayer');await page.waitForFunction(()=>!window.anatomyOrgans().nervesVisible&&window.anatomyOrgans().visibleMeshes.length===0);
   {const list=await openGroup(page,'organ');await list.locator('input[value="airway"]').check();await page.waitForFunction(()=>window.anatomyAirwayCartilage().loaded&&window.anatomyAirwayCartilage().bronchLoaded&&window.anatomyAirwayCartilage().layerDraws.organs>0&&window.anatomyAirwayCartilage().layerDraws.cartilage===0,{},{timeout:120000});const airway=await page.evaluate(()=>window.anatomyAirwayCartilage());assert.equal(airway.error,'');assert(airway.meshes.length>0&&airway.vertices>0&&airway.triangles>0);assert.equal(await page.evaluate(()=>window.anatomyStructureSelection().organ.includes('airway')),true);await clickControl(page,'organLayer');if(await page.locator('#organLayer').getAttribute('aria-pressed')!=='false')await clickControl(page,'organLayer');await page.waitForFunction(()=>!window.anatomyAirwayCartilage().visible&&window.anatomyAirwayCartilage().drawCalls===0);}
   for(const width of [320,390,430]){await page.setViewportSize({width,height:844});for(const group of ['assembly','tools','filter']){await openPanel(page,group);const layout=await page.evaluate(name=>{const panel=document.getElementById(name+'Panel'),p=panel.getBoundingClientRect(),others=['assembly','tools','filter'].filter(x=>x!==name).map(x=>document.getElementById(x+'Panel'));return {width:p.width,height:p.height,left:p.left,right:p.right,viewport:innerWidth,exclusive:others.every(el=>el.inert&&el.getAttribute('aria-hidden')==='true')};},group);assert(layout.width>0&&layout.height>0&&layout.left>=-1&&layout.right<=layout.viewport+1&&layout.exclusive,JSON.stringify({width,group,layout}));}}await page.setViewportSize({width:390,height:844});await clickControl(page,'jointLayer');await page.waitForFunction(()=>window.anatomyLigaments()?.visible&&window.anatomyLigaments().triangles>0);const lig=await page.evaluate(()=>window.anatomyLigaments());assert.equal(lig.knees.length,8);assert(lig.knees.every(x=>Number.isFinite(x.lengthMm)&&x.lengthMm>0));assert.equal(await page.locator('#jointLayer').getAttribute('aria-label'),'Связки');await clickControl(page,'jointLayer');await page.waitForFunction(()=>!window.anatomyLigaments().visible);
   await page.evaluate(()=>{
    const gl=document.getElementById('c').getContext('webgl');
    const original=gl.drawArrays.bind(gl);
    window.musclePixels=0;
    gl.drawArrays=function(mode,first,count){
     original(mode,first,count);
     if(mode!==gl.TRIANGLES||count<1000||document.getElementById('layer').getAttribute('aria-pressed')!=='true')return;
     const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,pixels=new Uint8Array(w*h*4);
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
     let red=0;
     for(let i=0;i<pixels.length;i+=4)if(pixels[i]>50&&pixels[i]>pixels[i+1]*1.7&&pixels[i]>pixels[i+2]*1.5)red++;
     window.musclePixels=Math.max(window.musclePixels,red);
    };
   });
   await openPanel(page,'tools');const sideControls=await page.evaluate(()=>{const r=id=>document.getElementById(id).getBoundingClientRect();const s=r('resetView'),o=r('opacityBtn'),c=r('collisionLayer');return {aligned:Math.abs(s.left-o.left)<1&&Math.abs(o.left-c.left)<1,stack:s.bottom<=o.top+1&&o.bottom<=c.top+1,round:[s,o,c].every(x=>Math.abs(x.width-x.height)<1&&x.width>0)};});assert(sideControls.aligned&&sideControls.stack&&sideControls.round,JSON.stringify(sideControls));
   await openPanel(page,'filter');const categories=await page.locator('#filterPanel .ae-filter-scroll > details.ae-filter-group > summary > span:first-child').allTextContents();const expectedCategories=['Кости','Мышцы','Хрящи','Связки','Органы','Кровеносные сосуды','Нервная система'];expectedCategories.push('Лимфатическая система');assert.deepEqual(categories,expectedCategories,'Anatomical structure categories must match the release');const musclesList=await openGroup(page,'muscle');await musclesList.locator('input[value="biceps"]').check();await musclesList.locator('input[value="triceps"]').check();const cartList=await openGroup(page,'cartilage');await cartList.locator('input[value="knee"]').check();assert.deepEqual(await page.evaluate(()=>window.anatomyStructureSelection().muscle),['biceps','triceps']);assert.deepEqual(await page.evaluate(()=>window.anatomyStructureSelection().cartilage),['knee']);assert.equal(await page.locator('#filterCount').textContent(),'3 выбрано');await clickControl(page,'filterReset');assert(Object.values(await page.evaluate(()=>window.anatomyStructureSelection())).every(x=>x.length===0));assert.equal(await page.locator('#filterPanel input:checked').count(),0);assert(await page.locator('#filterReset').isDisabled());assert.equal(await page.locator('#filterCount').textContent(),'0 выбрано');if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');if(await page.locator('#cartilageLayer').getAttribute('aria-pressed')==='true')await clickControl(page,'cartilageLayer');const discResponse=await page.request.get('http://127.0.0.1:8000/disc-data.json');assert(discResponse.ok(),'Disc geometry imported');assert.equal((await discResponse.json()).meshes.length,23);const articularResponse=await page.request.get('http://127.0.0.1:8000/articular-data.json');assert(articularResponse.ok(),'Articular data imported');
   const response=await page.request.get('http://127.0.0.1:8000/sdf-regions/manifest.json');assert(response.ok(),'Regional manifest must be available');const manifest=await response.json();assert.equal(Object.values(manifest.regions).flatMap(x=>x.ids).length,188,'All regional SDF fields must be imported');await page.waitForFunction(()=>window.anatomyRegionalSdf().ready||window.anatomyRegionalSdf().error,{},{timeout:120000});assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().error),'');assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fieldIds.length),188);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fetches),16);assert(await page.evaluate(()=>window.anatomyRegionalSdf().decodedBytes<=24*1024*1024));await selectControl(page,'sel','-1');
   await clickControl(page,'cartilageLayer');await page.waitForFunction(()=>window.anatomyCartilage().visible&&window.anatomyCartilage().articularMeshes===546&&window.anatomyCartilage().vertices>0);await page.waitForFunction(()=>window.anatomyCartilage().meshes===627,{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyCartilage().error),'');await selectControl(page,'cartilageSelect','labrum');await page.waitForFunction(()=>window.anatomyLabra().meshes===4&&window.anatomyLabra().vertices>0&&window.anatomyLabra().contacts.every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyLabra().error),'');await selectControl(page,'cartilageSelect','wrist');await page.waitForFunction(()=>window.anatomyCartilage().contacts.filter(x=>x.id.includes(':wrist:')).length===6&&window.anatomyCartilage().contacts.filter(x=>x.id.includes(':wrist:')).every(x=>x.complete),{},{timeout:30000});await selectControl(page,'cartilageSelect','intertarsal');await page.waitForFunction(()=>{const a=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':intertarsal:'));return a.length>0&&a.every(x=>x.complete&&Number.isFinite(x.residualMm));},{},{timeout:30000});await selectControl(page,'cartilageSelect','meniscus');await page.waitForFunction(()=>window.anatomyMenisci().meshes===4&&window.anatomyMenisci().vertices>0||window.anatomyMenisci().error,{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyMenisci().error),'');assert(await page.evaluate(()=>window.anatomyMenisci().contacts.every(v=>v.complete&&Number.isFinite(v.residualMm))));await selectControl(page,'cartilageSelect','disc');await page.waitForFunction(()=>window.anatomyDiscs().meshes===23&&window.anatomyDiscs().vertices>0||window.anatomyDiscs().error,{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyDiscs().error),'');assert(await page.evaluate(()=>window.anatomyDiscs().volumes.every(v=>Number.isFinite(v.ratio)&&v.restVolume>0&&Math.abs(v.ratio-1)<.02)));for(const [joint,count] of [['facet',96],['costovertebral-head',80],['costotransverse',40]]){await selectControl(page,'cartilageSelect',joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await selectControl(page,'cartilageSelect','facet');await page.locator('#joint').selectOption('12');await page.locator('#bend').fill('15');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===15);await page.waitForFunction(()=>window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:')).every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:60000});console.log('C14_MOVEMENT '+JSON.stringify(await page.evaluate(()=>{const t=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:'));return {count:t.length,maxResidualMm:Math.max(...t.map(x=>x.residualMm))};})));await page.locator('#bend').fill('0');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===0);for(const [joint,count] of [['sacroiliac',4],['pubic-symphysis',2]]){await selectControl(page,'cartilageSelect',joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await page.waitForFunction(()=>window.anatomyPubicDisc().complete&&window.anatomyPubicDisc().vertices>0);const pelvisBefore=await page.evaluate(()=>window.anatomyPubicDisc());const pelvicJoint=await page.evaluate(()=>window.anatomyJointSpec().findIndex(j=>j.name==='Таз'));assert(pelvicJoint>=0);await page.locator('#joint').selectOption(String(pelvicJoint));await page.locator('#bend').fill('15');await page.waitForFunction(before=>{const d=window.anatomyPubicDisc();return d.complete&&Math.hypot(...d.center.map((v,k)=>v-before[k]))>1;},pelvisBefore.center);const pelvicAfter=await page.evaluate(()=>window.anatomyPubicDisc());assert(Math.abs(pelvicAfter.ratio-1)<.02&&pelvicAfter.residualMm<=.3,JSON.stringify(pelvicAfter));console.log('C15_MOVEMENT '+JSON.stringify(pelvicAfter));await page.locator('#bend').fill('0');await selectControl(page,'cartilageSelect','temporomandibular');await page.locator('#joint').selectOption('13');for(const deg of [0,5,10,15,20,25,30,0]){await page.locator('#bend').fill(String(deg));await page.waitForFunction(a=>{const state=window.anatomyC16Discs();return window.anatomyJaw().angle===a&&state.renderedPose?.[13]?.[0]===a&&state.meshes.filter(s=>s.joint==='temporomandibular').length===2&&state.meshes.filter(s=>s.joint==='temporomandibular').every(s=>s.complete&&Number.isFinite(s.residualMm));},deg);const d=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='temporomandibular'));assert.equal(d.length,2);assert(d.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify({deg,d}));console.log('C16_TMJ_BROWSER '+JSON.stringify({deg,d}));}await selectControl(page,'cartilageSelect','sternoclavicular');await page.waitForFunction(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular').every(s=>s.complete&&Number.isFinite(s.residualMm)));const sc=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular'));assert.equal(sc.length,2);assert(sc.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify(sc));console.log('C16_SC_REST '+JSON.stringify(sc));
   // Geometry-only pose audit: isolate the optional dynamic hybrid solver.
   // Its normal slider behavior remains covered by the preceding regression.
   await page.evaluate(()=>{window.__scAuditHybrid=window.anatomyHybrid;window.anatomyHybrid=null;});
   const scMotion=[];
   async function scPose(joint,mode,angle){
    await page.locator('#joint').selectOption(String(joint));
    await page.locator('#motion').selectOption(String(mode));
    const spec=await page.evaluate(([j,m])=>window.anatomyJointSpec()[j].m[m],[joint,mode]);
    assert(angle>=spec.lo&&angle<=spec.hi,JSON.stringify({joint,mode,angle,spec}));
    if(spec.value!==angle)await page.locator('#bend').fill(String(angle));
    await page.waitForFunction(([j,m,a])=>{const state=window.anatomyC16Discs(),live=window.anatomyJointSpec();return live[j].m[m].value===a&&state.renderedPose?.every((row,k)=>row.every((v,n)=>v===live[k].m[n].value))&&state.meshes.filter(s=>s.joint==='sternoclavicular').every(s=>s.complete);},[joint,mode,angle]);
    return page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular'));
   }
   for(const joint of [0,6]){await scPose(joint,0,0);await scPose(joint,1,0);}
   for(const [joint,side] of [[0,'left'],[6,'right']]){
    const baseline=(await scPose(joint,0,0)).find(s=>s.id.endsWith(':'+side));
    for(const [mode,angles] of [[0,[30,60,90,120,0]],[1,[30,60,90,120,150,180,0]]]){
     for(const angle of angles){
      const d=await scPose(joint,mode,angle);
      assert(d.every(s=>s.complete&&Number.isFinite(s.residualMm)&&Number.isFinite(s.ratio)));
      const active=d.find(s=>s.id===baseline.id),delta=Math.hypot(...active.center.map((v,k)=>v-baseline.center[k]));
      const result={side,mode,angle,deltaMm:delta,discs:d};scMotion.push(result);console.log('C16_SC_MOTION '+JSON.stringify(result));
     }
    }
   }
   for(const joint of [0,6])await scPose(joint,1,77);
   await page.evaluate(()=>{window.anatomyHybrid=window.__scAuditHybrid;delete window.__scAuditHybrid;});
   assert(scMotion.every(x=>x.angle===0?x.deltaMm<.05:x.deltaMm>=0),'clavicle disc must return');for(const side of ['left','right'])assert(scMotion.some(x=>x.side===side&&x.angle>=120&&x.deltaMm>.1),'clavicle disc must move '+side);
   assert(scMotion.every(x=>x.discs.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02)),'sternoclavicular disc surface/volume audit');
   await selectControl(page,'cartilageSelect','auricular');await page.waitForFunction(()=>window.anatomyEarCartilage().meshes.length===2&&window.anatomyEarCartilage().meshes.every(m=>m.uploads>0));const ears=await page.evaluate(()=>window.anatomyEarCartilage());assert.equal(ears.error,'');assert.deepEqual(ears.meshes.map(m=>m.bone),[188,94]);assert(ears.meshes.every(m=>m.vertices===16176&&m.triangles===32348));await selectControl(page,'cartilageSelect','nasal');await page.waitForFunction(()=>window.anatomyNasal().meshes===5&&window.anatomyNasal().vertices>0);
   await page.evaluate(()=>{window.__nasalHybrid=window.anatomyHybrid;window.anatomyHybrid=null;});
   // Establish a deterministic neutral pose after the previous pelvis and shoulder tests.
   const beforeRevision=await page.evaluate(()=>window.anatomyNasal().poseRevision);
   await clickControl(page,'resetView');
   await page.waitForFunction(r=>{const s=window.anatomyNasal();return s.geometryCurrent&&s.poseRevision>r;},beforeRevision);
   async function nasalPoseAt(j,a){
    await page.locator('#joint').selectOption(String(j));await page.locator('#motion').selectOption('0');
    await page.locator('#bend').fill(String(a));
    await page.waitForFunction(([j,a])=>{const s=window.anatomyNasal(),live=window.anatomyJointSpec();return live[j].m[0].value===a&&s.geometryCurrent&&s.pose?.every((row,k)=>row.every((v,n)=>v===live[k].m[n].value));},[j,a]);
    return page.evaluate(()=>window.anatomyNasal());
   }
   const d=(a,b)=>Math.max(...a.map((p,i)=>Math.hypot(...p.map((x,k)=>x-b[i][k]))));
   const rest=await nasalPoseAt(13,0),jaw=await nasalPoseAt(13,30);
   console.log('C17_JAW '+JSON.stringify({rest,jaw,frameDelta:d(rest.frame,jaw.frame),centerDelta:d(rest.centers,jaw.centers)}));
   assert(d(rest.frame,jaw.frame)<.0001,'nasal skull frame must not follow jaw');assert(d(rest.centers,jaw.centers)<.01,'nasal cartilage must not follow jaw');assert(jaw.poseRevision>rest.poseRevision,'jaw pose must be acknowledged');if(JSON.stringify(rest.frame)===JSON.stringify(jaw.frame))assert.equal(jaw.revision,rest.revision,'unchanged skull frame must reuse nasal geometry');
   await nasalPoseAt(13,0);const head=await nasalPoseAt(12,20);
   console.log('C17_HEAD '+JSON.stringify({frameDelta:d(rest.frame,head.frame),centerDelta:d(rest.centers,head.centers)}));
   assert(head.centers.every((p,i)=>Math.hypot(...p.map((x,k)=>x-rest.centers[i][k]))>1),'nasal cartilage must follow skull');
   const returned=await nasalPoseAt(12,0);assert(d(rest.centers,returned.centers)<.01,'nasal return');
   await page.evaluate(()=>{window.anatomyHybrid=window.__nasalHybrid;delete window.__nasalHybrid;});
   console.log('C17_NASAL_BROWSER '+JSON.stringify({meshes:5,vertices:returned.vertices,jawFixed:true,headMoves:true,return:true}));
   await selectControl(page,'cartilageSelect','knee');assert.equal(await page.evaluate(()=>window.anatomyCartilage().filter),'knee');await selectControl(page,'cartilageSelect','all');await page.waitForFunction(()=>window.anatomyCartilage().contacts.length===546&&window.anatomyCartilage().contacts.every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:30000});await clickControl(page,'cartilageLayer');assert.equal(await page.evaluate(()=>window.anatomyCartilage().visible),false);
   await clickControl(page,'layer');
   await page.waitForFunction(()=>typeof window.anatomyMuscleDiagnostics==='function',{}, {timeout:30000});
   const groups=await page.evaluate(()=>window.anatomyMuscleGroups());
   assert.equal(groups.length,6);
   assert.deepEqual([...new Set(groups.map(g=>g.side))].sort((a,b)=>a-b),[0,6]);
   assert(groups.filter(g=>g.role==='deltoid').every(g=>g.segments.length===3));
   const muscles=await page.evaluate(()=>window.anatomyMuscleDiagnostics());
   assert.equal(muscles.length,16,'expected 16 arm muscle meshes');
   assert(muscles.every(m=>Number.isFinite(m.restVolume)&&m.restVolume>0&&Number.isFinite(m.volumeRatio)),'finite muscle geometry');
   await page.waitForFunction(()=>window.anatomyLigamentMuscleContact({group:'elbow'}).coverage.every(x=>x.availableMeshes>0),{},{timeout:30000});
   for(const group of ['elbow','shoulder-girdle']){
    const tissue=await page.evaluate(group=>({vertices:window.anatomyLigamentMuscleContact({group}),surface:window.anatomyLigamentMuscleContact({group,mode:'surface'})}),group);
    assert.equal(tissue.surface.reports.length,tissue.vertices.reports.length);
    assert(tissue.surface.coverage.every(x=>x.indexedTriangles>0));
    assert.equal(tissue.surface.signedPenetration,false);
    assert.equal(tissue.surface.forceCoupling,false);
    for(const r of tissue.surface.reports){
     assert(r.status!=='unavailable');
     assert(r.minDistanceMm===null||r.minDistanceMm<=2+1e-8);
    }
    console.log(name+': LIGAMENT_TISSUE_SURFACE '+JSON.stringify({group,coverage:tissue.surface.coverage,nearbyModels:tissue.surface.reports.filter(r=>r.status==='nearby-vertices').length,nearMixed:tissue.surface.reports.reduce((n,r)=>n+r.nearMixed,0)}));
   }

   assert.equal(await page.locator('#layer').getAttribute('aria-pressed'),'true');
   const tissueReuse=await page.evaluate(()=>{
    const first=window.anatomyLigamentMuscleContact({group:'elbow',mode:'surface'});
    const before=window.anatomyLigamentTissueCache();
    const second=window.anatomyLigamentMuscleContact({group:'elbow',mode:'surface'});
    const after=window.anatomyLigamentTissueCache();
    return {before,after,equal:JSON.stringify(first.reports)===JSON.stringify(second.reports)};
   });
   assert(tissueReuse.equal);assert.equal(tissueReuse.after.builds,tissueReuse.before.builds);
   assert.equal(tissueReuse.after.hits-tissueReuse.before.hits,2);
   console.log(name+': LIGAMENT_TISSUE_CACHE '+JSON.stringify(tissueReuse));
   const clearanceReport=await page.evaluate(()=>{
    const before=JSON.stringify(window.anatomyLigaments());
    const report=window.anatomyLigamentMuscleContact({group:'elbow',mode:'surface',clearancePreview:true});
    return {report,unchanged:before===JSON.stringify(window.anatomyLigaments())};
   });
   assert(clearanceReport.unchanged);assert(clearanceReport.report.previewOnly);
   for(const r of clearanceReport.report.reports){assert(r.clearance);if(r.clearance.before){assert(r.clearance.after.count<=r.clearance.before.count);assert(r.clearance.after.worst<=r.clearance.before.worst+1e-8);}}
   console.log(name+': LIGAMENT_CLEARANCE '+JSON.stringify({completeBoneCoverage:clearanceReport.report.completeBoneCoverage,results:clearanceReport.report.reports.map(r=>({key:r.key,...r.clearance}))}));
   // Exercise actual posed tissue index invalidation and recovery, not only repeated queries.
   const tissueMotion=[];
   const elbowStart=await page.evaluate(()=>window.anatomyJointValue(1,0));
   await page.locator('#joint').selectOption('1');
   await page.locator('#motion').selectOption('0');
   try{
    for(const angle of [45,90].filter(a=>Math.abs(a-elbowStart)>.01)){
     const prior=await page.evaluate(()=>window.anatomyLigamentTissueCache());
     await page.locator('#bend').fill(String(angle));
     await page.waitForFunction(a=>Math.abs(window.anatomyJointValue(1,0)-a)<.01,angle);
     await page.waitForFunction(()=>window.anatomyLigamentMuscleContact({group:'elbow'}).coverage.every(x=>x.availableMeshes===x.totalMeshes&&x.availableMeshes>0),{},{timeout:30000});
     const result=await page.evaluate(()=>{
      const a=window.anatomyLigamentMuscleContact({group:'elbow',mode:'surface'});
      const first=window.anatomyLigamentTissueCache();
      const b=window.anatomyLigamentMuscleContact({group:'elbow',mode:'surface'});
      const second=window.anatomyLigamentTissueCache();
      return {first,second,equal:JSON.stringify(a.reports)===JSON.stringify(b.reports),available:a.coverage.every(x=>x.indexedTriangles>0),models:a.reports.length};
     });
     assert(result.first.revision>prior.revision);assert(result.first.builds>prior.builds);
     assert(result.available&&result.equal);assert.equal(result.models,10);
     assert.equal(result.second.builds,result.first.builds);assert.equal(result.second.hits-result.first.hits,2);
     tissueMotion.push({angle,...result});
    }
   }finally{
    await page.locator('#bend').fill(String(elbowStart));
    await page.waitForFunction(a=>Math.abs(window.anatomyJointValue(1,0)-a)<.01,elbowStart);
   }
   console.log(name+': LIGAMENT_TISSUE_MOTION '+JSON.stringify(tissueMotion));
   await clickControl(page,'skeletal');
   await page.waitForTimeout(500);
   assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'false');
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   assert(await page.evaluate(()=>window.musclePixels)>100,'muscle layer must produce visible red pixels');
   assert.deepEqual(errors,[]);
   await selectControl(page,'muscleSelect','biceps');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===4);
   assert.equal(await page.evaluate(()=>window.anatomyMuscleSelection().visible.length),4);
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   await selectControl(page,'muscleSelect','triceps');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===12);
   assert.equal(await page.evaluate(()=>window.anatomyMuscleSelection().visible.length),6);
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   await selectControl(page,'muscleSelect','all');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===16);
   await clickControl(page,'collisionLayer');
   await page.waitForFunction(()=>{const d=window.anatomyCollisionVisual();return (d.enabled&&d.red===0&&d.green>0&&new Set(d.fieldIds).size===234&&window.anatomyRegionalSdf().fieldIds.length===188)||window.anatomyRegionalSdf().error;},{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().error),'');assert.equal(await page.locator('#collisionLegend').isVisible(),true);assert(await page.evaluate(()=>{const d=window.anatomyCollisionVisual();return d.resolutions.filter(([id])=>id>=200&&id<206).length===6&&d.resolutions.filter(([id])=>id>=200&&id<206).every(([,step])=>step===.25)&&d.fieldIds.includes(60)&&d.fieldIds.includes(167);}));
   assert(await page.evaluate(()=>[90,99,154,193,0,74,75,88,95,101,169,170,183,189].every(id=>window.anatomyCollisionVisual().fieldIds.includes(id))));
   await clickControl(page,'collisionLayer');
   assert.equal(await page.locator('#collisionLegend').isVisible(),false);const released=await page.evaluate(()=>window.anatomyCollisionVisual());assert.equal(released.surfaceCacheBytes,0);assert.equal(released.visualBufferBytes,0);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fieldIds.length),188);const fetches=await page.evaluate(()=>window.anatomyRegionalSdf().fetches);await clickControl(page,'collisionLayer');await page.waitForFunction(()=>window.anatomyCollisionVisual().enabled&&window.anatomyCollisionVisual().green>0);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fetches),fetches);const rebuilt=await page.evaluate(()=>window.anatomyCollisionVisual());assert(rebuilt.surfaceCacheBytes>0&&rebuilt.visualBufferBytes>0);await clickControl(page,'collisionLayer');
   await page.locator('#zoom').click();assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'),'true');
   await clickControl(page,'resetView');
   await page.waitForTimeout(1000);
   assert(!/Ошибка рендера|WebGL недоступен/.test(await page.locator('#info').textContent()));
   assert.deepEqual(errors,[]);
   console.log(name+': initialization, zoom and reset passed');
   // T04: genuine WebGL loss, offline restoration and guarded online restart.
   const canLose=await page.evaluate(()=>{window.__mp70Loss=document.getElementById('c').getContext('webgl').getExtension('WEBGL_lose_context');return !!window.__mp70Loss;});
   if(canLose){
    await page.evaluate(()=>{sessionStorage.removeItem('anatomy-webgl-restart-v1');window.__mp70Loss.loseContext();});
    await page.waitForFunction(()=>window.anatomyContextRecovery().state==='lost');
    await page.context().setOffline(true);
    try{
     await page.evaluate(()=>window.__mp70Loss.restoreContext());
     await page.waitForFunction(()=>window.anatomyContextRecovery().state==='restored');
     assert.equal(await page.evaluate(()=>window.anatomyContextRecovery().reloads),0,'offline recovery must not reload');
    }finally{await page.context().setOffline(false);}
    await page.waitForFunction(()=>sessionStorage.getItem('anatomy-webgl-restart-v1')!==null&&window.anatomyContextRecovery?.().state==='healthy'&&typeof window.anatomyJointSpec==='function',{}, {timeout:120000});
    assert(!/Ошибка рендера|WebGL недоступен/.test(await page.locator('#info').textContent()));
    assert.deepEqual(errors,[]);
    console.log(name+': MP70 real WebGL recovery passed');
   }else console.log(name+': MP70 real WebGL recovery unavailable (extension absent)');

  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
