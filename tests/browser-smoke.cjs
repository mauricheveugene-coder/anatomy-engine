const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');

// Support both the original controls and the collapsible assembly/filter/tools UI.
async function reveal(page,selector){
 const control=page.locator(selector);
 const panel=await control.evaluate(el=>{const p=el.closest('.ae-panel');return p?.id&&p.getAttribute('aria-hidden')==='true'?p.id:null;});
 if(panel){const button=page.locator('[aria-controls="'+panel+'"]');await button.click();await control.waitFor({state:'visible'});}
 return control;
}
async function clickControl(page,selector){await (await reveal(page,selector)).click();}
async function chooseControl(page,selector,value){await (await reveal(page,selector)).selectOption(value);}
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyJointSpec==='function',{},{timeout:120000});
   const initial=await page.evaluate(()=>({joints:window.anatomyJointSpec(),info:document.getElementById('info').textContent,canvas:document.getElementById('c').width}));
   assert(initial.joints.length>=12);assert(await page.evaluate(()=>window.anatomyJointSpec().every((j,i)=>j.m.every((m,k)=>m.value===window.anatomyJointValue(i,k)))));await page.waitForFunction(()=>window.anatomyDental().vertices>0);const dental=await page.evaluate(()=>window.anatomyDental());assert.equal(dental.count,28);assert.equal(dental.fields,28);assert.equal(dental.teeth.filter(t=>t.parent===102).length,14);await page.locator("#joint").selectOption("13");await page.locator("#bend").fill("25");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value>24);await page.waitForFunction(before=>{const a=window.anatomyDental().teeth;return a.filter(t=>t.parent===102).every(t=>Math.hypot(...t.center.map((v,k)=>v-before.find(b=>b.id===t.id).center[k]))>1);},dental.teeth);const opened=await page.evaluate(()=>window.anatomyDental().teeth);assert(opened.filter(t=>t.parent!==102).every(t=>Math.hypot(...t.center.map((v,k)=>v-dental.teeth.find(b=>b.id===t.id).center[k]))<.01));for(const deg of [10,20,30]){await page.locator('#bend').fill(String(deg));await page.waitForFunction(a=>window.anatomyJaw().angle===a,deg);const j=await page.evaluate(()=>window.anatomyJaw());assert(j.condyles.every(c=>Math.abs(c.delta[1]-j.command.shift[1])<.02&&Math.abs(c.delta[2]-j.command.shift[2])<.02),JSON.stringify(j));console.log('C16_JAW_BROWSER '+JSON.stringify(j));}await page.locator("#bend").fill("0");await page.waitForFunction(()=>window.anatomyJointSpec()[13].m[0].value===0);await page.waitForFunction(before=>window.anatomyDental().teeth.every(t=>Math.hypot(...t.center.map((v,k)=>v-before.find(b=>b.id===t.id).center[k]))<.01),dental.teeth);assert(await page.evaluate(()=>window.anatomyJaw().condyles.every(c=>Math.hypot(...c.delta)<.01)));assert(await page.evaluate(()=>window.anatomyJointSpec().every((j,i)=>j.m.every((m,k)=>m.value===window.anatomyJointValue(i,k)))));assert(initial.canvas>0);assert(!/Ошибка рендера|WebGL недоступен/.test(initial.info),initial.info);
   const pageTitle=await page.title();assert.match(pageTitle,/^Anatomy Engine \d+\.\d+\.\d+$/);assert.equal((await page.locator('h2').textContent()).trim(),pageTitle+' · C20');
   await page.waitForFunction(()=>window.anatomyOrgans()?.loaded&&window.anatomyOrgans().error==='',{},{timeout:120000});const org=await page.evaluate(()=>window.anatomyOrgans());assert.equal(org.meshes.length,12);assert.equal(org.larynx.length,7);assert.equal(org.eyeCenters.length,2);if(!org.visible)await clickControl(page,'#organLayer');await page.waitForFunction(()=>window.anatomyOrgans().eyeDraws===12);await clickControl(page,'#organLayer');await page.waitForFunction(()=>!window.anatomyOrgans().visible&&window.anatomyOrgans().eyeDraws===0);
   if(await page.locator('#assemblyToggle').count()){
    for(const width of [320,390,430]){
     await page.setViewportSize({width,height:844});
     await reveal(page,'#organLayer');
     const layout=await page.evaluate(()=>{const stage=document.querySelector('.stage').getBoundingClientRect(),items=['skeletal','layer','jointLayer','cartilageLayer','organLayer'].map(id=>document.getElementById(id).getBoundingClientRect());return {expanded:document.getElementById('assemblyToggle').getAttribute('aria-expanded'),enabled:!document.getElementById('cartilageLayer').disabled,inside:items.every(r=>r.width>0&&r.height>0&&r.left>=stage.left-1&&r.right<=stage.right+1),nonoverlap:items.every((r,i)=>items.slice(i+1).every(q=>r.right<=q.left+1||q.right<=r.left+1||r.bottom<=q.top+1||q.bottom<=r.top+1))};});
     assert(layout.expanded==='true'&&layout.enabled&&layout.inside&&layout.nonoverlap,JSON.stringify(layout));
    }
   }else{for(const width of [320,390,430]){await page.setViewportSize({width,height:844});const layout=await page.evaluate(()=>{const rect=id=>document.getElementById(id).getBoundingClientRect();const m=rect('layer'),b=rect('skeletal'),j=rect('jointLayer'),c=rect('cartilageLayer'),p=rect('sel'),q=rect('muscleSelect'),stage=document.querySelector('.stage').getBoundingClientRect();return {center:Math.abs((m.left+j.right)/2-(stage.left+stage.right)/2),aligned:Math.abs(m.left-c.left),same:Math.abs(p.width-q.width),round:Math.abs(c.width-c.height),overlap:j.right>p.left,disabled:document.getElementById('cartilageLayer').disabled};});assert(layout.center<1&&layout.aligned<1&&layout.same<1&&layout.round<1&&!layout.overlap&&!layout.disabled,JSON.stringify(layout));}}
   await page.setViewportSize({width:390,height:844});await clickControl(page,'#jointLayer');await page.waitForFunction(()=>window.anatomyLigaments()?.visible&&window.anatomyLigaments().triangles>0);const lig=await page.evaluate(()=>window.anatomyLigaments());assert.equal(lig.knees.length,8);assert.deepEqual(lig.elbowErrors,[]);assert.deepEqual(lig.jawErrors,[]);assert.deepEqual(lig.hipErrors,[]);assert.equal(lig.elbows.length,10);assert.equal(lig.jaw.length,8);assert.equal(lig.hips.length,12);assert.deepEqual(lig.ankleErrors,[]);assert.equal(lig.ankles.length,30);assert.deepEqual(lig.handErrors,[]);assert.equal(lig.hands.length,80);assert.deepEqual(lig.shoulderErrors,[]);assert.equal(lig.shoulders.length,17);assert.deepEqual(lig.spineErrors,[]);assert.equal(lig.spine.length,164);assert.deepEqual(lig.axialEndErrors,[]);assert.equal(lig.axialEnds.length,30);assert.deepEqual(lig.thoraxErrors,[]);assert.equal(lig.thorax.length,124);assert(lig.triangles>=((8+8+8+12+30+80+17+164+30+124)*260+2*420),'Active ligament draw must include every procedural mesh');assert(lig.knees.every(x=>Number.isFinite(x.lengthMm)&&x.lengthMm>0));assert.equal(await page.locator('#jointLayer').getAttribute('aria-label'),'Связки');await clickControl(page,'#jointLayer');await page.waitForFunction(()=>!window.anatomyLigaments().visible);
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
   if(await page.locator('#toolsToggle').count()){
    await reveal(page,'#resetView');
    assert(await page.locator('#resetView').isVisible());assert(await page.locator('#opacityBtn').isVisible());
    assert.equal(await page.locator('#toolsToggle').getAttribute('aria-expanded'),'true');
    assert.equal(await page.locator('#assemblyToggle').getAttribute('aria-expanded'),'false');
    await page.keyboard.press('Escape');assert.equal(await page.locator('#toolsToggle').getAttribute('aria-expanded'),'false');
    await reveal(page,'#sel');
   }else{const sideControls=await page.evaluate(()=>{const r=id=>document.getElementById(id).getBoundingClientRect();const z=r('zoom'),f=r('fpsMeter'),s=r('resetView'),o=r('opacityBtn'),stage=document.querySelector('.stage').getBoundingClientRect();return {fps:f.left>=z.right&&Math.abs(f.top-z.top)<1,reset:Math.abs(s.left-z.left)<1&&s.top>=z.bottom,opacity:Math.abs(o.left-stage.left-46)<1&&Math.abs(o.top-s.top)<1&&Math.abs(o.width-s.width)<1&&Math.abs(o.height-s.height)<1&&Math.abs(o.width-o.height)<1&&getComputedStyle(document.getElementById('opacityBtn')).borderRadius==='50%'};});assert(sideControls.fps&&sideControls.reset&&sideControls.opacity,JSON.stringify(sideControls));}
   const selectors=await page.evaluate(()=>['sel','muscleSelect','cartilageSelect'].map(id=>{const r=document.getElementById(id).parentElement.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));assert(selectors.every(x=>x.x===selectors[0].x&&x.w===selectors[0].w&&x.h===selectors[0].h));assert(selectors[1].y>selectors[0].y+selectors[0].h&&selectors[2].y>selectors[1].y+selectors[1].h);const discResponse=await page.request.get('http://127.0.0.1:8000/disc-data.json');assert(discResponse.ok(),'Disc geometry imported');assert.equal((await discResponse.json()).meshes.length,23);const articularResponse=await page.request.get('http://127.0.0.1:8000/articular-data.json');assert(articularResponse.ok(),'Articular data imported');
   const response=await page.request.get('http://127.0.0.1:8000/sdf-regions/manifest.json');assert(response.ok(),'Regional manifest must be available');const manifest=await response.json();assert.equal(Object.values(manifest.regions).flatMap(x=>x.ids).length,188,'All regional SDF fields must be imported');await page.waitForFunction(()=>window.anatomyRegionalSdf().ready||window.anatomyRegionalSdf().error,{},{timeout:120000});assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().error),'');assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fieldIds.length),188);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fetches),16);assert(await page.evaluate(()=>window.anatomyRegionalSdf().decodedBytes<=24*1024*1024));await chooseControl(page,'#sel','-1');
   await clickControl(page,'#cartilageLayer');await page.waitForFunction(()=>window.anatomyCartilage().visible&&window.anatomyCartilage().articularMeshes===546&&window.anatomyCartilage().vertices>0);await page.waitForFunction(()=>window.anatomyCartilage().meshes===626&&window.anatomyAirwayCartilage().bronchLoaded,{},{timeout:120000});const airway=await page.evaluate(()=>window.anatomyAirwayCartilage());assert.equal(airway.meshes.length,16);assert.equal(airway.vertices,138766);assert.equal(airway.triangles,276040);assert.equal(airway.error,'');assert.equal(await page.evaluate(()=>window.anatomyCartilage().error),'');await chooseControl(page,'#cartilageSelect','labrum');await page.waitForFunction(()=>window.anatomyLabra().meshes===4&&window.anatomyLabra().vertices>0&&window.anatomyLabra().contacts.every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyLabra().error),'');await chooseControl(page,'#cartilageSelect','wrist');await page.waitForFunction(()=>window.anatomyCartilage().contacts.filter(x=>x.id.includes(':wrist:')).length===6&&window.anatomyCartilage().contacts.filter(x=>x.id.includes(':wrist:')).every(x=>x.complete),{},{timeout:30000});await chooseControl(page,'#cartilageSelect','intertarsal');await page.waitForFunction(()=>{const a=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':intertarsal:'));return a.length>0&&a.every(x=>x.complete&&Number.isFinite(x.residualMm));},{},{timeout:30000});await chooseControl(page,'#cartilageSelect','meniscus');await page.waitForFunction(()=>window.anatomyMenisci().meshes===4&&window.anatomyMenisci().vertices>0||window.anatomyMenisci().error,{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyMenisci().error),'');assert(await page.evaluate(()=>window.anatomyMenisci().contacts.every(v=>v.complete&&Number.isFinite(v.residualMm))));await chooseControl(page,'#cartilageSelect','disc');await page.waitForFunction(()=>window.anatomyDiscs().meshes===23&&window.anatomyDiscs().vertices>0||window.anatomyDiscs().error,{},{timeout:30000});assert.equal(await page.evaluate(()=>window.anatomyDiscs().error),'');assert(await page.evaluate(()=>window.anatomyDiscs().volumes.every(v=>Number.isFinite(v.ratio)&&v.restVolume>0&&Math.abs(v.ratio-1)<.02)));for(const [joint,count] of [['facet',96],['costovertebral-head',80],['costotransverse',40]]){await chooseControl(page,'#cartilageSelect',joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await chooseControl(page,'#cartilageSelect','facet');await page.locator('#joint').selectOption('12');await page.locator('#bend').fill('15');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===15);await page.waitForFunction(()=>window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:')).every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:60000});console.log('C14_MOVEMENT '+JSON.stringify(await page.evaluate(()=>{const t=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':facet:'));return {count:t.length,maxResidualMm:Math.max(...t.map(x=>x.residualMm))};})));await page.locator('#bend').fill('0');await page.waitForFunction(()=>window.anatomyJointSpec()[12].m[0].value===0);for(const [joint,count] of [['sacroiliac',4],['pubic-symphysis',2]]){await chooseControl(page,'#cartilageSelect',joint);await page.waitForFunction(([j,n])=>{const x=window.anatomyCartilage().contacts.filter(x=>x.id.includes(':'+j+':'));return x.length===n&&x.every(t=>t.complete&&Number.isFinite(t.residualMm));},[joint,count],{timeout:60000});}
   await page.waitForFunction(()=>window.anatomyPubicDisc().complete&&window.anatomyPubicDisc().vertices>0);const pelvisBefore=await page.evaluate(()=>window.anatomyPubicDisc());const pelvicJoint=await page.evaluate(()=>window.anatomyJointSpec().findIndex(j=>j.name==='Таз'));assert(pelvicJoint>=0);await page.locator('#joint').selectOption(String(pelvicJoint));await page.locator('#bend').fill('15');await page.waitForFunction(before=>{const d=window.anatomyPubicDisc();return d.complete&&Math.hypot(...d.center.map((v,k)=>v-before[k]))>1;},pelvisBefore.center);const pelvicAfter=await page.evaluate(()=>window.anatomyPubicDisc());assert(Math.abs(pelvicAfter.ratio-1)<.02&&pelvicAfter.residualMm<=.3,JSON.stringify(pelvicAfter));console.log('C15_MOVEMENT '+JSON.stringify(pelvicAfter));await page.locator('#bend').fill('0');await chooseControl(page,'#cartilageSelect','temporomandibular');await page.locator('#joint').selectOption('13');for(const deg of [0,5,10,15,20,25,30,0]){await page.locator('#bend').fill(String(deg));await page.waitForFunction(a=>{const state=window.anatomyC16Discs();return window.anatomyJaw().angle===a&&state.renderedPose?.[13]?.[0]===a&&state.meshes.filter(s=>s.joint==='temporomandibular').length===2&&state.meshes.filter(s=>s.joint==='temporomandibular').every(s=>s.complete&&Number.isFinite(s.residualMm));},deg);const d=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='temporomandibular'));assert.equal(d.length,2);assert(d.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify({deg,d}));console.log('C16_TMJ_BROWSER '+JSON.stringify({deg,d}));}await chooseControl(page,'#cartilageSelect','sternoclavicular');await page.waitForFunction(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular').every(s=>s.complete&&Number.isFinite(s.residualMm)));const sc=await page.evaluate(()=>window.anatomyC16Discs().meshes.filter(s=>s.joint==='sternoclavicular'));assert.equal(sc.length,2);assert(sc.every(s=>s.residualMm<=.3&&Math.abs(s.ratio-1)<=.02),JSON.stringify(sc));console.log('C16_SC_REST '+JSON.stringify(sc));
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
   await chooseControl(page,'#cartilageSelect','auricular');await page.waitForFunction(()=>window.anatomyEarCartilage().meshes.length===2&&window.anatomyEarCartilage().meshes.every(m=>m.uploads>0));const ears=await page.evaluate(()=>window.anatomyEarCartilage());assert.equal(ears.error,'');assert.deepEqual(ears.meshes.map(m=>m.bone),[188,94]);assert(ears.meshes.every(m=>m.vertices===16176&&m.triangles===32348));await chooseControl(page,'#cartilageSelect','nasal');await page.waitForFunction(()=>window.anatomyNasal().meshes===5&&window.anatomyNasal().vertices>0);
   await page.evaluate(()=>{window.__nasalHybrid=window.anatomyHybrid;window.anatomyHybrid=null;});
   // Establish a deterministic neutral pose after the previous pelvis and shoulder tests.
   const beforeRevision=await page.evaluate(()=>window.anatomyNasal().revision);
   await clickControl(page,'#resetView');
   await page.waitForFunction(r=>window.anatomyNasal().revision>r,beforeRevision);
   async function nasalPoseAt(j,a){
    await page.locator('#joint').selectOption(String(j));await page.locator('#motion').selectOption('0');
    await page.locator('#bend').fill(String(a));
    await page.waitForFunction(([j,a])=>{const s=window.anatomyNasal(),live=window.anatomyJointSpec();return live[j].m[0].value===a&&s.pose?.every((row,k)=>row.every((v,n)=>v===live[k].m[n].value));},[j,a]);
    return page.evaluate(()=>window.anatomyNasal());
   }
   const d=(a,b)=>Math.max(...a.map((p,i)=>Math.hypot(...p.map((x,k)=>x-b[i][k]))));
   const rest=await nasalPoseAt(13,0),jaw=await nasalPoseAt(13,30);
   console.log('C17_JAW '+JSON.stringify({rest,jaw,frameDelta:d(rest.frame,jaw.frame),centerDelta:d(rest.centers,jaw.centers)}));
   assert(d(rest.frame,jaw.frame)<.0001,'nasal skull frame must not follow jaw');assert(d(rest.centers,jaw.centers)<.01,'nasal cartilage must not follow jaw');
   await nasalPoseAt(13,0);const head=await nasalPoseAt(12,20);
   console.log('C17_HEAD '+JSON.stringify({frameDelta:d(rest.frame,head.frame),centerDelta:d(rest.centers,head.centers)}));
   assert(head.centers.every((p,i)=>Math.hypot(...p.map((x,k)=>x-rest.centers[i][k]))>1),'nasal cartilage must follow skull');
   const returned=await nasalPoseAt(12,0);assert(d(rest.centers,returned.centers)<.01,'nasal return');
   await page.evaluate(()=>{window.anatomyHybrid=window.__nasalHybrid;delete window.__nasalHybrid;});
   console.log('C17_NASAL_BROWSER '+JSON.stringify({meshes:5,vertices:returned.vertices,jawFixed:true,headMoves:true,return:true}));
   await chooseControl(page,'#cartilageSelect','knee');assert.equal(await page.evaluate(()=>window.anatomyCartilage().filter),'knee');await chooseControl(page,'#cartilageSelect','all');await page.waitForFunction(()=>window.anatomyCartilage().contacts.length===546&&window.anatomyCartilage().contacts.every(x=>x.complete&&Number.isFinite(x.residualMm)),{},{timeout:30000});await clickControl(page,'#cartilageLayer');assert.equal(await page.evaluate(()=>window.anatomyCartilage().visible),false);
   await clickControl(page,'#layer');
   await page.waitForFunction(()=>typeof window.anatomyMuscleDiagnostics==='function',{}, {timeout:30000});
   const groups=await page.evaluate(()=>window.anatomyMuscleGroups());
   assert.equal(groups.length,6);
   assert.deepEqual([...new Set(groups.map(g=>g.side))].sort((a,b)=>a-b),[0,6]);
   assert(groups.filter(g=>g.role==='deltoid').every(g=>g.segments.length===3));
   const muscles=await page.evaluate(()=>window.anatomyMuscleDiagnostics());
   assert.equal(muscles.length,16,'expected 16 arm muscle meshes');
   assert(muscles.every(m=>Number.isFinite(m.restVolume)&&m.restVolume>0&&Number.isFinite(m.volumeRatio)),'finite muscle geometry');
   assert.equal(await page.locator('#layer').getAttribute('aria-pressed'),'true');
   await clickControl(page,'#skeletal');
   await page.waitForTimeout(500);
   assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'false');
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   assert(await page.evaluate(()=>window.musclePixels)>100,'muscle layer must produce visible red pixels');
   assert.deepEqual(errors,[]);
   await chooseControl(page,'#muscleSelect','biceps');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===4);
   assert.equal(await page.evaluate(()=>window.anatomyMuscleSelection().visible.length),4);
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   await chooseControl(page,'#muscleSelect','triceps');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===12);
   assert.equal(await page.evaluate(()=>window.anatomyMuscleSelection().visible.length),6);
   assert.equal(await page.locator('#muscleRenderError').isVisible(),false);
   await chooseControl(page,'#muscleSelect','all');
   await page.waitForFunction(()=>window.anatomyMuscleSelection().computed.length===16);
   await clickControl(page,'#collisionLayer');
   await page.waitForFunction(()=>{const d=window.anatomyCollisionVisual();return (d.enabled&&d.red===0&&d.green>0&&new Set(d.fieldIds).size===234&&window.anatomyRegionalSdf().fieldIds.length===188)||window.anatomyRegionalSdf().error;},{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().error),'');assert.equal(await page.locator('#collisionLegend').isVisible(),true);assert(await page.evaluate(()=>{const d=window.anatomyCollisionVisual();return d.resolutions.filter(([id])=>id>=200&&id<206).length===6&&d.resolutions.filter(([id])=>id>=200&&id<206).every(([,step])=>step===.25)&&d.fieldIds.includes(60)&&d.fieldIds.includes(167);}));
   assert(await page.evaluate(()=>[90,99,154,193,0,74,75,88,95,101,169,170,183,189].every(id=>window.anatomyCollisionVisual().fieldIds.includes(id))));
   await clickControl(page,'#collisionLayer');
   assert.equal(await page.locator('#collisionLegend').isVisible(),false);const released=await page.evaluate(()=>window.anatomyCollisionVisual());assert.equal(released.surfaceCacheBytes,0);assert.equal(released.visualBufferBytes,0);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fieldIds.length),188);const fetches=await page.evaluate(()=>window.anatomyRegionalSdf().fetches);await clickControl(page,'#collisionLayer');await page.waitForFunction(()=>window.anatomyCollisionVisual().enabled&&window.anatomyCollisionVisual().green>0);assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().fetches),fetches);const rebuilt=await page.evaluate(()=>window.anatomyCollisionVisual());assert(rebuilt.surfaceCacheBytes>0&&rebuilt.visualBufferBytes>0);await clickControl(page,'#collisionLayer');
   await page.locator('#zoom').click();assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'),'true');
   await clickControl(page,'#resetView');
   await page.waitForTimeout(1000);
   assert(!/Ошибка рендера|WebGL недоступен/.test(await page.locator('#info').textContent()));
   assert.deepEqual(errors,[]);
   console.log(name+': initialization, zoom and reset passed');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
