const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyJointSpec==='function',{},{timeout:120000});
   const initial=await page.evaluate(()=>({joints:window.anatomyJointSpec(),info:document.getElementById('info').textContent,canvas:document.getElementById('c').width}));
   assert(initial.joints.length>=12);assert(initial.canvas>0);assert(!/Ошибка рендера|WebGL недоступен/.test(initial.info),initial.info);
   await page.locator('#layer').click();
   await page.waitForFunction(()=>typeof window.anatomyMuscleDiagnostics==='function',{}, {timeout:30000});
   const muscles=await page.evaluate(()=>window.anatomyMuscleDiagnostics());
   assert(muscles.length>=6,'expected six deltoid meshes');
   assert(muscles.every(m=>Number.isFinite(m.restVolume)&&m.restVolume>0&&Number.isFinite(m.volumeRatio)),'finite muscle geometry');
   assert.equal(await page.locator('#layer').getAttribute('aria-pressed'),'true');
   await page.locator('#skeletal').click();
   await page.waitForTimeout(500);
   assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'false');
   assert.deepEqual(errors,[]);
   await page.locator('#zoom').click();assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'),'true');
   await page.locator('#resetView').click();
   await page.waitForTimeout(1000);
   assert(!/Ошибка рендера|WebGL недоступен/.test(await page.locator('#info').textContent()));
   assert.deepEqual(errors,[]);
   console.log(name+': initialization, zoom and reset passed');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
