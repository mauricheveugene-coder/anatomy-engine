'use strict';
const {webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('engine.js','utf8');
const needle='clOps=[[clAxis,-side*scSpin],[yAxis,scElev],[[0,0,side],scRetract-6*flexWeight]]';
assert.equal(source.split(needle).length,2,'C21 coefficients changed; review sweep');
const candidates=[
 ['current',0,0,0],['elevPlus',4,0,0],['elevMinus',-4,0,0],['spinPlus',0,8,0],['spinMinus',0,-8,0],['retractPlus',0,0,6],['retractMinus',0,0,-6]
];
const poses=[['abduction90',0,90],['abduction135',0,135],['abduction180',0,180]];
const scap=new Set([92,186]),ribs=new Set([54,55,56,148,149,150]),clav=new Set([60,167]);
function pairMetric(rows,a,b){const r=rows.filter(x=>x.kind==='bone'&&((a.has(x.id)&&b.has(x.opponent))||(b.has(x.id)&&a.has(x.opponent))));return {rows:r.length,maxMm:Math.max(0,...r.map(x=>x.maxMm)),loss:r.reduce((s,x)=>s+x.loss,0),unknown:r.reduce((s,x)=>s+x.unknown,0),contradictory:r.reduce((s,x)=>s+x.contradictory,0)};}
(async()=>{fs.mkdirSync('c21-sc-sweep-report',{recursive:true});const browser=await webkit.launch(),results={};try{
 for(const [name,elevation,spin,retract] of candidates){
  const w='(t=>t*t*(3-2*t))(Math.max(0,Math.min(1,(abd-90)/90)))';
  const replacement='clOps=[[clAxis,-side*(scSpin+('+spin+')*'+w+')],[yAxis,scElev+('+elevation+')*'+w+'],[[0,0,side],scRetract-6*flexWeight+('+retract+')*'+w+']]';
  const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:1,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];let intercepted=0;
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.route(/\/engine\.js(?:\?.*)?$/,route=>{intercepted++;return route.fulfill({status:200,contentType:'application/javascript',body:source.replace(needle,replacement)});});
   await page.goto('http://127.0.0.1:8000/index.html?c21audit=1&shoulder=c21&c21flex=1',{waitUntil:'load',timeout:120000});
   await page.waitForFunction(()=>window.anatomyShoulderMechanics?.().flexCandidate&&window.anatomyRegionalSdf()?.ready,{},{timeout:120000});assert(intercepted>0,'engine interception absent');
   if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'organLayer');
   if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');
   if(await page.locator('#cartilageLayer').getAttribute('aria-pressed')!=='true')await clickControl(page,'cartilageLayer');
   await page.waitForFunction(()=>window.anatomyCartilage()?.meshes===626&&window.anatomyCartilage().contacts.every(x=>x.complete),{},{timeout:120000});
   await page.waitForFunction(()=>!/загрузка/i.test(document.getElementById('hybridStatus').textContent),{},{timeout:120000});
   await page.evaluate(()=>{window.anatomyHybrid=null;});
   async function command(k,mi,a){await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption(String(mi));await page.locator('#bend').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.waitForFunction(([k,mi,a])=>Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,[k,mi,a],{timeout:60000});}
   const measurements=[];
   for(const [label,flex,abd] of poses){
    for(const k of [0,6]){await command(k,0,0);await command(k,1,abd);await command(k,0,flex);}
    await page.waitForFunction(()=>!window.anatomyUpdateBusy());
    const mechanics=await page.evaluate(()=>window.anatomyShoulderMechanics());for(const q of mechanics.shoulders){assert(q.acGap<.001&&q.ghGap<.001);if(abd===180)assert(Math.abs(q.elevation-180)<.01);}
    const a=await page.evaluate(()=>window.anatomyC21ContactAudit());assert(a.equilibriumState.every(x=>x.valid&&!x.active));
    const row={label,bone:a.bone,cartilage:a.cartilageEquilibrium,coverage:a.coverage,equilibriumComplete:a.equilibriumComplete,scapulaRibs:pairMetric(a.rows,scap,ribs),clavicleSternum:pairMetric(a.rows,clav,new Set([198])),topPairs:a.topPairs};
    measurements.push(row);console.log('C21_SC_SWEEP '+JSON.stringify({name,elevation,spin,retract,...row}));
    fs.writeFileSync('c21-sc-sweep-report/'+name+'-'+label+'.json',JSON.stringify({name,elevation,spin,retract,...a},null,2));
    if(label==='abduction180')await page.screenshot({path:'c21-sc-sweep-report/'+name+'-'+label+'.png'});
   }
   assert.deepEqual(errors,[]);results[name]=measurements;
  }finally{await page.close();}
 }
 const baseline=results.current;
 const metrics=['bone','cartilage','scapulaRibs','clavicleSternum'];
 const rank=Object.entries(results).map(([name,rows])=>({name,eligible:rows.every((r,i)=>r.equilibriumComplete&&metrics.every(k=>r[k].maxMm<=baseline[i][k].maxMm+1e-5&&r[k].loss<=baseline[i][k].loss+1e-4&&r[k].unknown<=baseline[i][k].unknown&&r[k].contradictory<=baseline[i][k].contradictory)),clavicleSternumLoss:rows.reduce((n,r)=>n+r.clavicleSternum.loss,0),totalBoneLoss:rows.reduce((n,r)=>n+r.bone.loss,0)})).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||a.clavicleSternumLoss-b.clavicleSternumLoss||a.totalBoneLoss-b.totalBoneLoss);
 fs.writeFileSync('c21-sc-sweep-report/summary.json',JSON.stringify({rank,results,scope:'WebKit high-abduction SC screening only; no release approval'},null,2));console.log('C21_SC_SWEEP_RANK '+JSON.stringify(rank));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
