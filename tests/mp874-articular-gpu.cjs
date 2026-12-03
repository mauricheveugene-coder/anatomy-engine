'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const origin=process.env.ANATOMY_TEST_ORIGIN||'http://127.0.0.1:8000';
(async()=>{
 fs.mkdirSync('c20-report',{recursive:true});
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('page crash'));
   await page.goto(origin+'/index.html?mobilePerf=1&gpuBoneLazyPositions=1&articularGpu=1&articularGpuAudit=1',{waitUntil:'load',timeout:120000});
   await clickControl(page,'cartilageLayer');
   await page.waitForFunction(()=>{const c=window.anatomyCartilage?.(),g=window.anatomyArticularGpu?.();return c?.meshes===627&&c.contacts.length===546&&c.contacts.every(x=>x.complete&&Number.isFinite(x.residualMm))&&g?.active&&g.frames>0;},{},{timeout:120000});
   const initial=await page.evaluate(()=>({gpu:window.anatomyArticularGpu(),audit:window.anatomyArticularGpuAudit(),cart:window.anatomyCartilage().vertices}));
   const validate=a=>{assert(a.vertices>0);assert.equal(a.vertices,a.triangles*3);assert.equal(a.invalid,0);assert(a.maxPositionMm<=.003,'local transform precision '+JSON.stringify(a));assert(a.maxNormalDelta<=.1,'normal deviation '+JSON.stringify(a));assert(a.maxLightDelta<=.03,'lighting deviation '+JSON.stringify(a));};
   validate(initial.audit);assert.equal(initial.gpu.vertices,initial.audit.vertices);assert(initial.gpu.groups>0&&initial.gpu.groups<546);assert(initial.gpu.drawCalls>0&&initial.gpu.uploads>0);
   async function trial(fast){
    await page.evaluate(v=>window.anatomyArticularGpuMode(v),fast);
    await page.waitForFunction(v=>window.anatomyArticularGpu().active===v,fast,{timeout:120000});
    const before=await page.evaluate(()=>window.anatomyArticularGpu());
    await page.evaluate(()=>{window.anatomyC20Samples=[];window.anatomyC20Profile=true;window.anatomyBenchmarkStart();});
    const audits=[];
    for(const joint of [0,4,12,14]){
     await page.locator('#joint').selectOption(String(joint));await page.locator('#motion').selectOption('0');
     for(const value of [10,0]){
      const current=await page.evaluate(()=>window.anatomyPoseWork().revision);
      await page.evaluate(v=>{const el=document.getElementById('bend');el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);
      await page.waitForFunction(r=>window.anatomyPoseWork().revision>r,current,{timeout:120000});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const audit=await page.evaluate(()=>window.anatomyArticularGpuAudit());validate(audit);audits.push(audit);
     }
    }
    const report=await page.evaluate(()=>{window.anatomyC20Profile=false;const c=window.anatomyCartilage(),g=window.anatomyArticularGpu();return {gpu:g,vertices:c.vertices,meshCount:c.meshes,contacts:c.contacts.map(q=>({id:q.id,complete:q.complete,residualMm:q.residualMm})),samples:window.anatomyC20Samples,benchmark:window.anatomyBenchmarkStop()};});
    assert.equal(report.meshCount,627);assert.equal(report.contacts.length,546);assert(report.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm)));assert.equal(report.vertices,initial.cart);assert(report.samples.length>0);assert.equal(report.gpu.active,fast);if(fast)assert(report.gpu.frames>before.frames&&report.gpu.drawCalls>before.drawCalls);
    await page.locator('#c').screenshot({path:'c20-report/mp874-'+name+'-'+(fast?'local':'reference')+'.png',timeout:120000});
    return {fast,before,after:report.gpu,audits,vertices:report.vertices,contacts:report.contacts.map(q=>q.id),samples:report.samples,benchmark:report.benchmark};
   }
   const reference=await trial(false),local=await trial(true);assert.deepEqual(local.contacts,reference.contacts);assert.deepEqual(errors,[]);
   console.log('MP874_ARTICULAR_GPU '+JSON.stringify({name,initial,reference,local}));
   fs.writeFileSync('c20-report/mp874-'+name+'.json',JSON.stringify({name,initial,reference,local},null,2));
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
