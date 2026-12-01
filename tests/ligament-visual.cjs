const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:430,height:932},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  fs.mkdirSync('ligament-visual-audit',{recursive:true});
  await page.goto('http://127.0.0.1:8000/index.html?c20test=1',{waitUntil:'load',timeout:120000});
  await page.waitForFunction(()=>typeof window.anatomyLigamentGeometryAudit==='function',{},{timeout:120000});
  const groups=['knee','elbow','jaw','hip','ankle','hand','shoulder-girdle','spine','axial','thorax'];
  const report=[];
  const kneeCollision=await page.evaluate(()=>({before:window.anatomyLigamentCollisionAudit({group:'knee'}),after:window.anatomyLigamentCollisionAudit({group:'knee',corrected:true})}));
  fs.writeFileSync('ligament-visual-audit/knee-collisions.json',JSON.stringify(kneeCollision,null,2));
  console.log('KNEE_REMAINING '+JSON.stringify(kneeCollision.after.reports.filter(r=>r.penetrating>0)));

  for(const group of groups){
   const audit=await page.evaluate(group=>window.anatomyLigamentGeometryAudit({group}),group);
   assert(audit.models>0);
   await page.evaluate(group=>{
    const inputs=[...document.querySelectorAll('#filterList-ligament input')];
    const wanted=inputs.filter(i=>i.value.startsWith(group+':'));
    for(const input of inputs.filter(i=>i.checked&&!wanted.includes(i))){input.checked=false;input.dispatchEvent(new Event('change'));}
    for(const input of wanted.filter(i=>!i.checked)){input.checked=true;input.dispatchEvent(new Event('change'));}
   },group);
   await page.waitForFunction(n=>window.anatomyLigaments().selected.length===n&&window.anatomyLigaments().visible&&window.anatomyLigaments().triangles>0,audit.models);
   await page.evaluate(()=>window.anatomyC20Capture({view:{a:0,mag:1}}));
   await page.screenshot({path:'ligament-visual-audit/'+group+'-front.png'});
   await page.evaluate(()=>window.anatomyC20Capture({view:{a:Math.PI/2,mag:1}}));
   await page.screenshot({path:'ligament-visual-audit/'+group+'-side.png'});
   report.push(audit);
  }
  assert.equal(report.reduce((n,r)=>n+r.models,0),483);
  fs.writeFileSync('ligament-visual-audit/topology.json',JSON.stringify(report,null,2));
  console.log('LIGAMENT_VISUAL_AUDIT '+JSON.stringify(report.map(({group,models,closed,flagged,reports})=>({group:reports[0].group,models,closed,flagged}))));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
