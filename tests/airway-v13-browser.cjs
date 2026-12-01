const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
fs.mkdirSync('airway-v13-browser',{recursive:true});
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
  for(const enabled of [false,true]){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html'+(enabled?'?airwayV13=1':''));await page.waitForFunction(()=>typeof window.anatomyAirwayCartilage==='function',{},{timeout:120000});
   await page.locator('#cartilageSelect').evaluate(s=>{s.value='airway';s.dispatchEvent(new Event('change',{bubbles:true}));});
   await page.waitForFunction(()=>{const a=anatomyAirwayCartilage();return a.loaded&&!a.loading&&a.drawCalls>0},{},{timeout:120000});
   const a=await page.evaluate(()=>anatomyAirwayCartilage());
   assert.equal(a.previewV13,enabled);assert.equal(a.vertices,enabled?175899:138766);assert.equal(a.triangles,enabled?350310:276040);assert.equal(a.drawCalls,enabled?19:16);assert.equal(a.error,'');assert.equal(a.meshes.includes('carina-soft-wall-v13'),enabled);assert.deepEqual(errors,[]);
   await page.locator('#c').screenshot({path:'airway-v13-browser/'+name+'-'+(enabled?'V13':'baseline')+'.png'});
   console.log('AIRWAY_BROWSER '+JSON.stringify({name,enabled,...a}));await page.close();
  }
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
