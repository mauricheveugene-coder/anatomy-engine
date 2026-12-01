const {clickControl}=require('./panel-controls.cjs');
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c21-preview-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const options={viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'};
 const url='http://127.0.0.1:8000/index.html';
 // A fresh context per mode prevents a service-worker takeover from
 // reloading the document during a geometry/controller experiment.
 const legacy=await browser.newContext(options);
 try{const p=await legacy.newPage();await p.goto(url);await p.waitForFunction(()=>window.anatomyShoulderMechanics?.().mode==='legacy');}finally{await legacy.close();}
 const context=await browser.newContext(options),page=await context.newPage(),errors=[],navigations=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('framenavigated',f=>{if(f===page.mainFrame())navigations.push(f.url());});
 await page.addInitScript(()=>{window.__previewDocumentId=String(Math.random());});
 await page.goto(url+'?shoulder=c21');await page.waitForFunction(()=>window.anatomyShoulderMechanics?.().mode==='c21-preview');
 const documentId=await page.evaluate(()=>window.__previewDocumentId);
 assert.equal(await page.evaluate(()=>typeof window.anatomyUpdateBusy),'function');
 await clickControl(page,'resetView');
 const rows=[];let phase='initial';
 const command=async(k,mi,a)=>{phase='joint '+k+' axis '+mi+' target '+a;await page.locator('#bend').evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},a);try{await page.waitForFunction(({k,mi,a})=>typeof window.anatomyJointValue==='function'&&Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,{k,mi,a},{timeout:60000});}catch(err){const info=await page.evaluate(()=>({selected:document.getElementById('joint').value,axis:document.getElementById('motion').value,slider:document.getElementById('bend').value,min:document.getElementById('bend').min,max:document.getElementById('bend').max,hybrid:document.getElementById('hybridStatus').textContent,mechanics:window.anatomyShoulderMechanics?.()??null,joints:window.anatomyJointSpec?.()??null,url:location.href,documentId:window.__previewDocumentId,renderError:document.getElementById('info')?.textContent}));fs.writeFileSync('c21-preview-report/failure-'+name+'.json',JSON.stringify({phase,info,errors,navigations,documentId},null,2));throw Error(phase+' '+JSON.stringify(info.mechanics)+' '+err.message);}};
 for(const k of [0,6]){
  await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption('0');await command(k,0,0);
  await page.locator('#motion').selectOption('1');
  for(const a of [0,45,90,135,180]){await command(k,1,a);const row=await page.evaluate(k=>window.anatomyShoulderMechanics().shoulders.find(x=>x.joint===k),k);assert(row.acGap<.001&&row.ghGap<.001,JSON.stringify(row));assert(row.ikHand.every(Number.isFinite));if(a===180)assert(Math.abs(row.elevation-180)<.01,JSON.stringify(row));rows.push(row);}
  await clickControl(page,'resetView');
 }
 // Exercise the actual range's pointer path at both endpoints as well as input events.
 await page.locator('#joint').selectOption('0');await page.locator('#motion').selectOption('1');const box=await page.locator('#bend').boundingBox();assert(box&&box.width>17);
 await page.mouse.click(box.x+box.width-1,box.y+box.height/2);await page.waitForFunction(()=>Math.abs(window.anatomyJointValue(0,1)-180)<1e-6,{},{timeout:60000});
 await page.mouse.click(box.x+1,box.y+box.height/2);await page.waitForFunction(()=>Math.abs(window.anatomyJointValue(0,1)-window.anatomyJointSpec()[0].m[1].lo)<1e-6,{},{timeout:60000});
 await clickControl(page,'resetView');
 // Verify ordinary muscle drawing and finite outputs under new mechanics.
 await clickControl(page,'layer');await page.waitForFunction(()=>typeof window.anatomyMuscleDiagnostics==='function',{},{timeout:120000});
 await page.locator('#joint').selectOption('0');await page.locator('#motion').selectOption('1');await command(0,1,120);
 await page.waitForFunction(()=>window.anatomyMuscleDiagnostics().every(m=>Number.isFinite(m.volumeRatio))&&document.getElementById('muscleRenderError').hidden);
 await page.screenshot({path:'c21-preview-report/muscle-'+name+'.png'});
 await clickControl(page,'layer');await clickControl(page,'resetView');await clickControl(page,'jointLayer');await page.waitForFunction(()=>window.anatomyLigaments().visible&&window.anatomyLigaments().triangles>0);
 assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>window.__previewDocumentId),documentId,'preview document unexpectedly reloaded');assert.equal(navigations.length,1,JSON.stringify(navigations));fs.writeFileSync('c21-preview-report/'+name+'.json',JSON.stringify({name,rows,mechanics:await page.evaluate(()=>window.anatomyShoulderMechanics())},null,2));console.log('C21_RUNTIME_PREVIEW '+JSON.stringify({name,rows}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
