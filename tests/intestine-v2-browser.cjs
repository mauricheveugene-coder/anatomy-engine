const {openGroup,clickControl}=require('./panel-controls.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/intestine-v2-\d+\.bin$/.test(r.url()))requests.push(r.url());});
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>typeof window.anatomyOrgansV110==='function'&&typeof window.anatomyJointSpec==='function',{},{timeout:120000});
   const read=()=>page.evaluate(()=>window.anatomyOrgansV110().digestive);
   assert.equal((await read()).visible,false);assert.equal(requests.length,0);
   const list=await openGroup(page,'organ');await list.locator('input[value="small-intestine"]').check();
   await page.waitForFunction(()=>{const d=window.anatomyOrgansV110().digestive;return d.activeV2&&d.v2.loaded&&d.parts.find(p=>p.id==='small-intestine').triangles===74000&&d.drawCalls>0;},{},{timeout:120000});
   const s=await read();assert.equal(s.error,'');assert.equal(s.v2.triangles,130164);assert.equal(s.parts.length,4);assert.equal(requests.length,9);
   await list.locator('input[value="appendix"]').check();
   await page.waitForFunction(()=>window.anatomyOrgansV110().digestive.parts.some(p=>p.id==='appendix'&&p.triangles===1984),{},{timeout:60000});
   await list.locator('input[value="small-intestine"]').uncheck();
   await page.waitForFunction(()=>window.anatomyStructureSelection().organ.join(',')==='appendix');
   await clickControl(page,'organLayer');if(await page.locator('#organLayer').getAttribute('aria-pressed')!=='false')await clickControl(page,'organLayer');
   await page.waitForFunction(()=>!window.anatomyOrgansV110().digestive.visible&&window.anatomyOrgansV110().digestive.drawCalls===0,{},{timeout:60000});
   assert.deepEqual(errors,[]);
   console.log(name+': intestine V2 actual organ filters, lazy loading, hide verified');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
