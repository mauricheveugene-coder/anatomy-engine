const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {clickControl,openGroup}=require('../../tests/panel-controls.cjs');
(async()=>{for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.request().resourceType()==='script'&&r.status()>=400)errors.push('Script HTTP '+r.status()+': '+r.url());});
 await page.goto('http://127.0.0.1:8001/engine-next/index.html',{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>['ready','error'].includes(window.anatomyStartup?.status),{},{timeout:120000});
 const startup=await page.evaluate(()=>window.anatomyStartup);assert.equal(startup.status,'ready',JSON.stringify(startup));
 assert.equal(await page.title(),'Anatomy Engine Next 0.2.16');assert.equal(await page.evaluate(()=>window.anatomyModules().modules.length),14);
 assert(await page.evaluate(()=>window.anatomyC20Render()?.submittedBoneTriangles>0));
 assert.equal(await page.locator('#organMenuPanel,#thoracicV60Breath,#thoracicV60Play,#muscleBreath').count(),0);
 assert.equal(await page.locator('#organMenuToggle').getAttribute('aria-pressed'),'false');
 assert.equal(await page.evaluate(()=>window.anatomyM37Enable(true)),false);
 assert.equal(await page.evaluate(()=>window.anatomyM37().phase),0);
 for(const id of ['layer','jointLayer','cartilageLayer','organLayer','nerveLayer'])assert.equal(await page.locator('#'+id).getAttribute('aria-pressed'),'false',id);
 await clickControl(page,'skeletal');assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'false');
 await clickControl(page,'skeletal');assert.equal(await page.locator('#skeletal').getAttribute('aria-pressed'),'true');
 await clickControl(page,'layer');await page.waitForFunction(()=>window.anatomyMuscleCore()?.solves>0,{},{timeout:120000});
 await clickControl(page,'layer');assert.equal(await page.locator('#layer').getAttribute('aria-pressed'),'false');
 const list=await openGroup(page,'ligament');await list.locator('input[value="knee:left:ACL"]').check();
 await page.waitForFunction(()=>window.anatomyLigaments()?.triangles>0,{},{timeout:120000});
 await clickControl(page,'jointLayer');await page.waitForFunction(()=>!window.anatomyLigaments().visible);
 await clickControl(page,'resetView');assert.equal(await page.evaluate(()=>window.anatomyStartup.status),'ready');
 assert.deepEqual(errors,[]);console.log(name+': Next startup, skeleton, muscle, selected ligament and reset passed');
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});