const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const name=process.argv[2];assert(['chromium','webkit'].includes(name));
(async()=>{const browser=await ({chromium,webkit})[name].launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:3,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?mobilePerf=1',{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.anatomyC20Render?.()?.totalBones>0&&typeof window.anatomyLigamentGeometryAudit==='function',null,{timeout:120000});
 const audit=async(label,opts,count)=>{
 const q=await page.evaluate(opts=>window.anatomyLigamentGeometryAudit({...opts,renderNormals:true}),opts);
 assert.equal(q.models,count);let repaired=0,rawFlagged=0,afterFlagged=0,positionErrors=0,idempotenceErrors=0;const failures=[];
 const topologyKeys=['triangles','vertices','closed','invalid','degenerate','boundaryEdges','nonmanifoldEdges','inconsistentEdges','minAreaMm2'];
 for(const r of q.reports){const p=r.renderNormalPreview,a=p.topology;repaired+=p.repaired;rawFlagged+=Number(!r.closed||!!r.nonUnitNormals||!!r.reversedNormals);afterFlagged+=Number(!a.closed||!!a.nonUnitNormals||!!a.reversedNormals);positionErrors+=Number(!p.positionsUnchanged);idempotenceErrors+=Number(!p.idempotent);
 if(!p.positionsUnchanged||!p.idempotent||topologyKeys.some(k=>!Object.is(r[k],a[k]))||!a.closed||a.nonUnitNormals||a.reversedNormals)failures.push({key:r.key,raw:{closed:r.closed,reversed:r.reversedNormals},preview:p});
 }
 console.log('LIGAMENT_NORMAL_REAL '+JSON.stringify({name,label,models:q.models,rawFlagged,afterFlagged,repaired,positionErrors,idempotenceErrors,failures}));
 assert.deepEqual(failures,[],'Correction must preserve geometry and pass strict normal checks');
 };
 await audit('rest-standard',{},483);
 await audit('rest-render-resolution',{renderResolution:true},483);
 if(await page.locator('#jointLayer').getAttribute('aria-pressed')!=='true')await clickControl(page,'jointLayer');
 await page.waitForFunction(()=>window.anatomyLigamentPerformance?.().normalPreviewStats.builds>0,null,{timeout:120000});
 const before=await page.evaluate(()=>window.anatomyLigamentPerformance());assert.equal(before.normalPreview,true);assert(before.normalPreviewStats.repaired>0);
 await page.locator('#joint').selectOption('13');await page.locator('#bend').fill('20');
 await page.waitForFunction(()=>window.anatomyJaw?.().angle===20,null,{timeout:120000});
 await audit('jaw-20deg',{group:'jaw',renderResolution:true},8);
 assert.deepEqual(errors,[]);
 // The raw diagnostic escape hatch must not accidentally activate repair.
 const rawPage=await browser.newPage({viewport:{width:393,height:852},serviceWorkers:'block'});try{await rawPage.goto('http://127.0.0.1:8000/index.html?ligamentNormalRepair=0',{timeout:120000});await rawPage.waitForFunction(()=>typeof window.anatomyLigamentPerformance==='function',null,{timeout:120000});assert.equal(await rawPage.evaluate(()=>window.anatomyLigamentPerformance().normalPreview),false);}finally{await rawPage.close();}
 console.log('LIGAMENT_NORMAL_CACHE '+JSON.stringify({name,stats:before.normalPreviewStats}));
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
