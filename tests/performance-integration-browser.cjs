const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const name=process.argv[2],gpu=process.argv[3];
assert(['chromium','webkit'].includes(name));assert(['0','1'].includes(gpu));
(async()=>{const browser=await ({chromium,webkit})[name].launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:393,height:852},screen:{width:393,height:852},deviceScaleFactor:3,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?mobilePerf=1&gpuRigid='+gpu,{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.anatomyPerformanceDiagnostics?.().render?.pixels>0,null,{timeout:120000});
 const snap=()=>page.evaluate(()=>window.anatomyPerformanceDiagnostics());
 const organStart=await page.evaluate(()=>window.anatomyOrgans());assert.equal(organStart.visible,false);assert.equal(organStart.eyeDraws,0);assert.equal(organStart.loading,false);assert.equal(await page.locator('#organLayer').getAttribute('aria-pressed'),'false');
 let q=await snap();assert.equal(q.enabled,false);assert.equal(q.frames,0);assert.equal(q.mobileProfile,true);
 if(gpu==='0')assert.equal(q.rigidGpuEnabled,false);else assert.equal(q.rigidGpuEnabled,true,'GPU rigid requested but unavailable');
 const trigger=page.locator('#fpsMeter'),panel=page.locator('#performanceDiagnostics');
 assert.equal(await trigger.evaluate(e=>getComputedStyle(e).pointerEvents),'auto');assert.equal(await trigger.evaluate(e=>e.tagName),'BUTTON');
 const size=await trigger.boundingBox();await trigger.tap();await panel.waitFor({state:'visible'});assert.equal(await trigger.getAttribute('aria-expanded'),'true');
 await page.waitForFunction(()=>window.anatomyPerformanceDiagnostics().frames>0);
 const start=(await snap()).frames;
 await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
 await page.waitForFunction(start=>{const q=window.anatomyPerformanceDiagnostics();return q.frames>start||(start===q.capacity&&q.frames===q.capacity);},start,{timeout:120000});
 q=await snap();assert(q.frames>=start&&q.frames<=120);assert(q.cpuSubmission?.p95>=0);assert(q.stages['skeleton+setup']?.samples>0);
 await panel.getByRole('button',{name:'Сбросить выборку'}).click();assert((await snap()).frames<=1);
 await panel.getByRole('button',{name:'Закрыть диагностику'}).click();await panel.waitFor({state:'hidden'});assert.equal((await snap()).enabled,false);
 // Turn on all main tissue groups using their actual controls before reopening the profiler.
 for(const id of ['skeletal','layer','cartilageLayer','jointLayer','organLayer','nerveLayer']){if(await page.locator('#'+id).getAttribute('aria-pressed')!=='true')await clickControl(page,id);}
 if(await page.locator('#assemblyToggle').getAttribute('aria-expanded')==='true')await page.locator('#assemblyToggle').click();
 await page.waitForFunction(()=>{const s=window.anatomyC20Render?.();return s?.dynamic?.muscles?.fullTriangles>0&&s.dynamic.cartilage.fullTriangles>0&&s.dynamic.dental.fullTriangles>0;},null,{timeout:120000});
 // Jaw movement exercises bone transforms and rigid GPU/CPU dental paths.
 await page.locator('#joint').selectOption('13');
 await page.locator('#bend').fill('20');
 await page.waitForFunction(()=>window.anatomyJaw?.().angle===20,null,{timeout:120000});
 const size2=await trigger.boundingBox();assert.equal(size2.width,size.width);assert.equal(size2.height,size.height);
 await trigger.tap();await panel.waitFor({state:'visible'});
 await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
 await page.waitForFunction(()=>{const q=window.anatomyPerformanceDiagnostics();return q.stages['cartilage']&&q.stages['muscles+skin']&&q.stages['organs+eyes']&&q.stages['joints+collision'];},null,{timeout:120000});
 q=await snap();assert(q.render.boneTriangles>0);assert(q.render.dynamic.muscles.fullTriangles>0);assert(q.render.dynamic.cartilage.fullTriangles>0);
 assert.equal(q.contextLost,false);assert(q.trackedBoneUploadBytes>=0);
 await panel.getByRole('button',{name:'Закрыть диагностику'}).click();await panel.waitFor({state:'hidden'});
 await trigger.focus();await trigger.press('Enter');await panel.waitFor({state:'visible'});await panel.getByRole('button',{name:'Закрыть диагностику'}).press('Escape');await panel.waitFor({state:'hidden'});
 await clickControl(page,'resetView');
 await page.waitForFunction(()=>window.anatomyC20Render()?.zoom===1);
 assert.equal((await snap()).frames,0);assert.deepEqual(errors,[]);
 console.log('PERFORMANCE_V13_3 '+JSON.stringify({name,gpu,stages:Object.keys(q.stages),frames:q.frames,boneTriangles:q.render.boneTriangles,activeFps:q.activeFps,cpuSubmission:q.cpuSubmission,errors}));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
