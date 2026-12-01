const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c21-contact-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const results={};
 for(const mode of ['legacy','c21-preview']){
  const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:8000/index.html?c21audit=1'+(mode==='c21-preview'?'&shoulder=c21':''),{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>window.anatomyShoulderMechanics?.()&&window.anatomyRegionalSdf()?.ready,{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().mode),mode);
   if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'organLayer');
   if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');
   if(await page.locator('#cartilageLayer').getAttribute('aria-pressed')!=='true')await clickControl(page,'cartilageLayer');
   await page.waitForFunction(()=>window.anatomyCartilage()?.meshes===626&&window.anatomyCartilage().contacts.every(x=>x.complete),{},{timeout:120000});
   await page.waitForFunction(()=>!/загрузка/i.test(document.getElementById('hybridStatus').textContent),{},{timeout:120000});
   await page.evaluate(()=>{window.anatomyHybrid=null;}); // isolate geometry, not force solver
   async function command(k,mi,a){await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption(String(mi));await page.locator('#bend').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.waitForFunction(([k,mi,a])=>Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,[k,mi,a],{timeout:60000});}
   const poses=[];
   for(const [label,flex,abd] of [['neutral',0,0],['abduction90',0,90],['abduction180',0,180],['flexion90',90,0],['combined90-56',56,90]]){
    for(const k of [0,6]){await command(k,0,0);await command(k,1,abd);await command(k,0,flex);}
    await page.waitForFunction(()=>!window.anatomyUpdateBusy());
    const audit=await page.evaluate(()=>window.anatomyC21ContactAudit());assert(audit.cartilageMeshes>0&&audit.bone.sampled>0&&audit.cartilage.sampled>0);poses.push({label,...audit});console.log('C21_CONTACT '+JSON.stringify({name,mode,label,bone:audit.bone,cartilage:audit.cartilage,clear:audit.clear}));
    if(label==='abduction180')await page.screenshot({path:'c21-contact-report/'+name+'-'+mode+'-180.png'});
   }
   assert.deepEqual(errors,[]);results[mode]=poses;
  }finally{await page.close();}
 }
 const comparison=results.legacy.map((a,i)=>{const b=results['c21-preview'][i];assert.equal(a.label,b.label);return {pose:a.label,legacy:{bone:a.bone,cartilage:a.cartilage,clear:a.clear},preview:{bone:b.bone,cartilage:b.cartilage,clear:b.clear}};});
 fs.writeFileSync('c21-contact-report/'+name+'.json',JSON.stringify({name,comparison,results},null,2));console.log('C21_CONTACT_COMPARE '+JSON.stringify({name,comparison}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
