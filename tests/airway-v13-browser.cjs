const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{selectControl,clickControl}=require('./panel-controls.cjs');
(async()=>{fs.mkdirSync('airway-v13-browser',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>typeof window.anatomyAirwayCartilage==='function',{},{timeout:120000});
await selectControl(page,'cartilageSelect','airway');
await page.waitForFunction(()=>{const a=window.anatomyAirwayCartilage();return a.loaded&&a.version==='V13'&&a.drawCalls===19},{},{timeout:120000});
const a=await page.evaluate(()=>window.anatomyAirwayCartilage());assert.equal(a.error,'');assert.equal(a.vertices,175899);assert.equal(a.triangles,350310);assert(a.meshes.includes('carina-soft-wall-v12-preview'));assert.equal(a.components,378);assert.equal(a.wallDraws,2);assert.equal(a.primaryWalls.length,2);assert.equal(a.totalDrawCalls,21);assert.equal(a.lowerRegistration.bronchialComponents,360);
await page.locator('#c').screenshot({path:'airway-v13-browser/'+name+'-application.png'});fs.writeFileSync('airway-v13-browser/'+name+'.json',JSON.stringify(a,null,2));
await clickControl(page,'cartilageLayer');await page.waitForFunction(()=>!window.anatomyAirwayCartilage().visible&&window.anatomyAirwayCartilage().drawCalls===0);
assert.deepEqual(errors,[]);console.log('AIRWAY_V13_BROWSER '+JSON.stringify({name,...a}));
}finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1;});
