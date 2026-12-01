const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const options={viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'};
   const url='http://127.0.0.1:8000/index.html';
   // Check production in its own document/context; do not navigate away while
   // the engine's asynchronous SDF fetches are still in flight.
   const normal=await browser.newPage(options);
   const normalErrors=[];normal.on('pageerror',e=>normalErrors.push(e.message));
   await normal.goto(url,{waitUntil:'load',timeout:120000});
   await normal.waitForFunction(()=>typeof window.anatomyLarynx==='function');
   assert.equal(await normal.locator('#cartilageSelect option[value="larynx-preview"]').count(),0);
   await normal.locator('#cartilageLayer').click();
   await normal.waitForFunction(()=>{const s=window.anatomyCartilage();return s.meshes===601&&s.contacts.length===546&&s.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
   assert.equal(await normal.evaluate(()=>window.anatomyRegionalSdf().error),'');
   assert.deepEqual(normalErrors,[]);
   await normal.close();
   const page=await browser.newPage(options);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url+'?preview=c19',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>window.anatomyLarynx?.().enabled);
   assert.equal(await page.evaluate(()=>window.anatomyLarynx().meshes),0);
   await page.locator('#cartilageSelect').selectOption('larynx-preview');
   await page.waitForFunction(()=>{const s=window.anatomyLarynx();return s.vertices>0||s.error;},{},{timeout:120000});
   const rest=await page.evaluate(()=>window.anatomyLarynx());
   assert.equal(rest.error,'');assert.equal(rest.meshes,9);assert(rest.parents.every(x=>x===47));assert(rest.centers.flat().every(Number.isFinite));
   await page.evaluate(()=>{window.anatomyHybrid=null;});
   await page.locator('#joint').selectOption('12');await page.locator('#motion').selectOption('0');
   await page.locator('#bend').fill('15');
   await page.waitForFunction(()=>window.anatomyLarynx().pose?.[12]?.[0]===15,{},{timeout:120000});
   const moved=await page.evaluate(()=>window.anatomyLarynx());
   assert(moved.centers.some((p,i)=>Math.hypot(...p.map((v,k)=>v-rest.centers[i][k]))>.1));
   await page.locator('#bend').fill('0');await page.waitForFunction(()=>window.anatomyLarynx().pose?.[12]?.[0]===0);
   const back=await page.evaluate(()=>window.anatomyLarynx());assert(back.centers.every((p,i)=>Math.hypot(...p.map((v,k)=>v-rest.centers[i][k]))<.01));
   await page.locator('#cartilageSelect').selectOption('all');await page.waitForFunction(()=>{const s=window.anatomyCartilage();return s.meshes===601&&s.contacts.length===546&&s.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyRegionalSdf().error),'');
   assert.equal(await page.evaluate(()=>window.anatomyLarynx().visible),false);assert.deepEqual(errors,[]);
   console.log('C19_PREVIEW_BROWSER '+JSON.stringify({browser:name,previewMeshes:rest.meshes,vertices:rest.vertices,rigidAttachment:true,baselineCount:601}));
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
