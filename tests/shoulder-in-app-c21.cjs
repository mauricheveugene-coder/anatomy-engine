const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const {openPanel}=require('./panel-controls.cjs');
(async()=>{for(const [name,type] of Object.entries({chromium,webkit}).filter(([n])=>!process.env.C21_BROWSER||n===process.env.C21_BROWSER)){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>window.anatomyC21InApp&&window.anatomyRegionalSdf);
 assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().mode),'legacy');
 const originalUrl=page.url();const organs=await page.locator('#organLayer').getAttribute('aria-pressed');
 await page.evaluate(()=>{window.anatomyHybrid=null;});
 async function command(k,mi,a){await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption(String(mi));await page.locator('#bend').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.waitForFunction(([k,mi,a])=>Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,[k,mi,a],{timeout:60000});}
 for(const k of [0,6]){await command(k,0,0);await command(k,1,0);}
 await openPanel(page,'assembly');await page.locator('#c21ShoulderMode').click();
 await page.waitForFunction(()=>!window.anatomyC21InApp().busy,{},{timeout:120000});
 assert(await page.evaluate(()=>window.anatomyC21InApp().enabled),await page.locator('#c21ShoulderStatus').textContent());
 assert.equal(page.url(),originalUrl);assert.equal(await page.locator('#organLayer').getAttribute('aria-pressed'),organs);
 for(const angle of [0,45,90,135,180,90,0]){for(const k of [0,6])await command(k,1,angle);const s=await page.evaluate(()=>window.anatomyC21MotionStatus());assert(s.active&&s.count+s.fallback===10&&s.reports.length===10);console.log('C21_NATIVE '+JSON.stringify({name,angle,count:s.count,fallback:s.fallback,ms:s.ms}));}
 await openPanel(page,'assembly');await page.locator('#c21ShoulderMode').click();
 assert.equal(await page.evaluate(()=>window.anatomyC21InApp().enabled),false);assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().mode),'legacy');assert.equal(page.url(),originalUrl);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exit(1)});
