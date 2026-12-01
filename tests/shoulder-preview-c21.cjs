const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c21-preview-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:8000/index.html';
 await page.goto(url);await page.waitForFunction(()=>window.anatomyShoulderMechanics?.().mode==='legacy');
 await page.goto(url+'?shoulder=c21');await page.waitForFunction(()=>window.anatomyShoulderMechanics?.().mode==='c21-preview');
 await page.locator('#resetView').click();
 const rows=[];
 for(const k of [0,6]){
  await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption('0');await page.locator('#bend').fill('0');await page.waitForFunction(k=>window.anatomyJointValue(k,0)===0,k);
  await page.locator('#motion').selectOption('1');
  for(const a of [0,45,90,135,180]){await page.locator('#bend').fill(String(a));await page.waitForFunction(({k,a})=>window.anatomyJointValue(k,1)===a,{k,a});const row=await page.evaluate(k=>window.anatomyShoulderMechanics().shoulders.find(x=>x.joint===k),k);assert(row.acGap<.001&&row.ghGap<.001,JSON.stringify(row));assert(row.ikHand.every(Number.isFinite));if(a===180)assert(Math.abs(row.elevation-180)<.01,JSON.stringify(row));rows.push(row);}
  await page.locator('#resetView').click();
 }
 // Verify ordinary muscle drawing and finite outputs under new mechanics.
 await page.locator('#layer').click();await page.waitForFunction(()=>typeof window.anatomyMuscleDiagnostics==='function',{},{timeout:120000});
 await page.locator('#joint').selectOption('0');await page.locator('#motion').selectOption('1');await page.locator('#bend').fill('120');await page.waitForFunction(()=>window.anatomyJointValue(0,1)===120);
 await page.waitForFunction(()=>window.anatomyMuscleDiagnostics().every(m=>Number.isFinite(m.volumeRatio))&&document.getElementById('muscleRenderError').hidden);
 await page.screenshot({path:'c21-preview-report/muscle-'+name+'.png'});
 await page.locator('#layer').click();await page.locator('#resetView').click();await page.locator('#jointLayer').click();await page.waitForFunction(()=>window.anatomyLigaments().visible&&window.anatomyLigaments().triangles>0);
 assert.deepEqual(errors,[]);fs.writeFileSync('c21-preview-report/'+name+'.json',JSON.stringify({name,rows},null,2));console.log('C21_RUNTIME_PREVIEW '+JSON.stringify({name,rows}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
