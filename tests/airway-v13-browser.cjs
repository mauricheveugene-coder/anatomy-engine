const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),{openPanel,openGroup,clickControl}=require('./panel-controls.cjs');
(async()=>{fs.mkdirSync('airway-v13-browser',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>typeof window.anatomyAirwayCartilage==='function',{},{timeout:120000});
assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'true');
for(const id of ['layer','jointLayer','cartilageLayer','organLayer','nerveLayer','vascularLayer','lymphLayer','airwayOrganToggle'])assert.equal(await page.locator('#'+id).getAttribute('aria-pressed'),'false');
assert.equal(await page.evaluate(()=>window.anatomyOrgans().visible),false);
assert.equal(await page.evaluate(()=>window.anatomyAirway().visible),false);
const cart=await openGroup(page,'cartilage');assert.equal(await cart.locator('input[value="airway"]').count(),1);
const organs=await openGroup(page,'organ');assert.equal(await organs.locator('input[value="airway"]').count(),1);
await openPanel(page,'organMenu');await page.locator('#airwayOrganToggle').click();
await page.waitForFunction(()=>{const a=window.anatomyAirwayCartilage();return a.loaded&&a.version==='V13'&&a.layerDraws.organs===4&&a.layerDraws.cartilage===0&&a.layerDraws.ligaments===0},{},{timeout:120000});
const a=await page.evaluate(()=>window.anatomyAirwayCartilage());assert.equal(a.error,'');assert.equal(a.vertices,175899);assert.equal(a.triangles,350310);assert(a.meshes.includes('carina-soft-wall-v12-preview'));assert.equal(a.components,378);assert.equal(a.wallDraws,2);assert.equal(a.primaryWalls.length,2);assert.equal(a.totalDrawCalls,4);assert.equal(a.lowerRegistration.bronchialComponents,360);
await page.locator('#c').screenshot({path:'airway-v13-browser/'+name+'-application.png'});fs.writeFileSync('airway-v13-browser/'+name+'.json',JSON.stringify(a,null,2));
assert.equal(a.primaryWallExteriorOnly,true);
assert.equal(await page.evaluate(()=>window.anatomyOrgans().visible),false);
await clickControl(page,'cartilageLayer');await page.waitForFunction(()=>window.anatomyAirway().layerDraws.cartilage===17&&window.anatomyAirway().layerDraws.organs===4);
await openPanel(page,'organMenu');await page.locator('#airwayOrganToggle').click();await page.waitForFunction(()=>window.anatomyAirway().layerDraws.cartilage===17&&window.anatomyAirway().layerDraws.organs===0);
await clickControl(page,'cartilageLayer');
await page.waitForFunction(()=>!window.anatomyAirway().visible&&window.anatomyAirway().drawCalls===0&&window.anatomyOrgans().cartDraws===0);
await clickControl(page,'organLayer');await page.waitForFunction(()=>window.anatomyOrgans().eyeDraws>0&&window.anatomyAirway().drawCalls>0,{},{timeout:120000});
await clickControl(page,'organLayer');await page.waitForFunction(()=>!window.anatomyOrgans().visible&&!window.anatomyAirway().visible&&window.anatomyOrgans().eyeDraws===0&&window.anatomyOrgans().cartDraws===0);
assert.deepEqual(errors,[]);console.log('AIRWAY_V13_BROWSER '+JSON.stringify({name,...a}));
}finally{await browser.close()}}})().catch(e=>{console.error(e);process.exitCode=1;});
