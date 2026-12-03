// Body18 browser integration: real V38 loading and opt-in benchmark evidence.
// Desktop browser/SwiftShader is not an iPhone performance measurement.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 fs.mkdirSync('body18-evidence',{recursive:true});
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   for(const enabled of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8000/index.html'+(enabled?'?benchmark=1':''),{waitUntil:'load',timeout:120000});
    await page.waitForFunction(()=>typeof window.anatomyBenchmarkStart==='function'&&document.querySelector('#aeSkeletonCompare18 button'),{},{timeout:120000});
    const original=page.locator('#aeSkeletonCompare18 button').filter({hasText:'Исходный'});
    const v38=page.locator('#aeSkeletonCompare18 button').filter({hasText:'Skeleton 38'});
    const snapshot=()=>page.evaluate(async()=>{
     window.anatomyBenchmarkStart();
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     return window.anatomyBenchmarkStop();
    });
    const first=await snapshot();assert(first?.start&&first?.end);assert.equal(first.start.sculpt,null);assert.equal(first.end.sculpt,null);
    if(enabled)await page.screenshot({path:'body18-evidence/'+name+'-original.png'});
    await v38.click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('#aeSkeletonCompare18 button')).some(b=>b.textContent==='Skeleton 38'&&b.getAttribute('aria-pressed')==='true'),{},{timeout:180000});
    const report=await snapshot();assert(report?.start&&report?.end);
    assert(report.start.scene.includes('skeleton:v18'));
    if(enabled){
     const x=report.start.sculpt;
     assert(x&&x.status==='ready');assert.equal(x.rows.length,206);
     assert.equal(new Set(x.rows.map(r=>r.label)).size,206);
     assert(x.rows.every(r=>Number.isFinite(r.wallMs)&&r.wallMs>=0&&r.vertices>0&&r.triangles>0));
     assert.equal(x.rows.reduce((a,r)=>a+r.vertices,0),x.vertices);
     assert.equal(x.rows.reduce((a,r)=>a+r.triangles,0),x.triangles);
     assert.equal(x.allocatedBufferBytes,x.vertices*24+x.triangles*12);
     assert(x.loadMs>=x.parseAndDisplayMs&&x.parseAndDisplayMs>=0);
     assert.deepEqual(report.end.sculpt,x);
     await page.screenshot({path:'body18-evidence/'+name+'-v38.png'});
     fs.writeFileSync('body18-evidence/'+name+'-benchmark.json',JSON.stringify(report,null,2));
    }else{assert.equal(report.start.sculpt,null);assert.equal(report.end.sculpt,null);}
    await original.click();assert.equal(await original.getAttribute('aria-pressed'),'true');
    const end=await snapshot();assert(end.start.scene.includes('skeleton:original'));
    assert.deepEqual(errors,[]);
    await page.close();
   }
   console.log(name+': Body18 real asset, mode switch and opt-in telemetry passed');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
