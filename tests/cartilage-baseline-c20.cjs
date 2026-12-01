const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

// Support both the original controls and the collapsible assembly/filter/tools UI.
async function reveal(page,selector){
 const control=page.locator(selector);
 const panel=await control.evaluate(el=>{const p=el.closest('.ae-panel');return p?.id&&p.getAttribute('aria-hidden')==='true'?p.id:null;});
 if(panel){const button=page.locator('[aria-controls="'+panel+'"]');await button.click();await control.waitFor({state:'visible'});}
 return control;
}
async function clickControl(page,selector){await (await reveal(page,selector)).click();}
async function chooseControl(page,selector,value){await (await reveal(page,selector)).selectOption(value);}
(async()=>{
 const results=[];
 for(const [name,type] of Object.entries({chromium,webkit})){
  const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
  try{
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/index.html',{waitUntil:'load',timeout:120000});
 await page.waitForFunction(()=>typeof window.anatomyOrgans==='function');if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'#organLayer');
   await page.waitForFunction(()=>typeof window.anatomyCartilage==='function');
   await clickControl(page,'#cartilageLayer');
   await page.waitForFunction(()=>{const s=window.anatomyCartilage();return s.meshes===626&&s.vertices>0&&s.contacts.length===546&&s.contacts.every(c=>c.complete&&Number.isFinite(c.residualMm));},{},{timeout:120000});
   const snapshot=await page.evaluate(()=>{
    const c=window.anatomyCartilage(),d=window.anatomyDiscs(),m=window.anatomyMenisci(),l=window.anatomyLabra(),n=window.anatomyNasal(),p=window.anatomyPubicDisc(),j=window.anatomyC16Discs();
    return {total:c.meshes,airway:c.airwayMeshes,vertices:c.vertices,costal:c.costalMeshes,articular:c.articularMeshes,discs:d.meshes,menisci:m.meshes,labra:l.meshes,nasal:n.meshes,ears:c.earMeshes,pubic:p.loaded?1:0,jointDiscs:j.meshes.length,errors:[c.error,d.error,m.error,l.error,n.error].filter(Boolean),maxArticularResidualMm:Math.max(...c.contacts.map(x=>x.residualMm)),contactCount:c.contacts.length};
   });
   assert.equal(snapshot.total,snapshot.costal+snapshot.articular+snapshot.discs+snapshot.menisci+snapshot.labra+snapshot.nasal+snapshot.ears+snapshot.pubic+snapshot.jointDiscs+snapshot.airway);
   assert.deepEqual(snapshot.errors,[]);
   assert.equal(snapshot.total,626);assert.equal(snapshot.ears,2);assert.equal(snapshot.airway,23);
   // Measure end-to-end UI input handling plus the next two animation callbacks,
   // not GPU time or device FPS. No absolute CI timing gate.
   async function trial(on){
    const visible=await page.evaluate(()=>window.anatomyCartilage().visible);
    if(visible!==on)await clickControl(page,'#cartilageLayer');
    await page.locator('#joint').selectOption('12');
    await page.locator('#motion').selectOption('0');
    return page.evaluate(async()=>{
     const el=document.getElementById('bend'),old=el.value;
     const frames=[];const wait=()=>new Promise(r=>requestAnimationFrame(r));
     for(const a of [5,10,15,20,15,10,5,0]){
      const t=performance.now();el.value=String(a);el.dispatchEvent(new Event('input',{bubbles:true}));await wait();await wait();frames.push(performance.now()-t);
     }
     el.value=old;el.dispatchEvent(new Event('input',{bubbles:true}));
     const sorted=frames.slice().sort((a,b)=>a-b);
     return {samplesMs:frames,medianMs:(sorted[3]+sorted[4])/2,maxMs:sorted[7]};
    });
   }
   const disabled=await trial(false),enabled=await trial(true);
   await page.evaluate(()=>{window.anatomyC20Samples=[];window.anatomyC20Profile=true;});
   await trial(true);
   const profile=await page.evaluate(()=>{window.anatomyC20Profile=false;return window.anatomyC20Samples||[];});
   assert(profile.length>0,'missing opt-in articular profile');
   const options=await page.locator('#cartilageSelect option').evaluateAll(a=>a.map(o=>o.value));
   for(const filter of options){
    await chooseControl(page,'#cartilageSelect',filter);
    assert.equal(await page.evaluate(()=>window.anatomyCartilage().filter),filter);
   }
   await chooseControl(page,'#cartilageSelect','all');
   assert.equal(await page.evaluate(()=>window.anatomyCartilage().meshes),626);
   assert.deepEqual(errors,[]);
   results.push({browser:name,snapshot,disabled,enabled,profile,filters:options});
  }finally{await browser.close();}
 }
 fs.mkdirSync('c20-report',{recursive:true});fs.writeFileSync('c20-report/baseline.json',JSON.stringify({scope:'Current C20 baseline including integrated airway and laryngeal cartilage; headless synthetic input-to-two-rAF timing, not physical iPhone FPS',results},null,2));console.log('C20_BASELINE '+JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1;});
