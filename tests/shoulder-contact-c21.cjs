const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c21-contact-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit}).filter(([name])=>!process.env.C21_BROWSER||name===process.env.C21_BROWSER)){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const results={};
 for(const mode of ['legacy','c21-preview','c21-flex']){
  const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let phase='navigation';const poses=[];try{
   await page.goto('http://127.0.0.1:8000/index.html?c21audit=1'+(mode==='legacy'?'':'&shoulder=c21'+(mode==='c21-flex'?'&c21flex=1':'')),{waitUntil:'load',timeout:120000});
   phase='SDF readiness';await page.waitForFunction(()=>window.anatomyShoulderMechanics?.()&&window.anatomyRegionalSdf()?.ready,{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().mode),mode==='c21-flex'?'c21-preview':mode);assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().flexCandidate),mode==='c21-flex');
   if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'organLayer');
   if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');
   if(await page.locator('#cartilageLayer').getAttribute('aria-pressed')!=='true')await clickControl(page,'cartilageLayer');
   phase='cartilage readiness';await page.waitForFunction(()=>window.anatomyCartilage()?.meshes===626&&window.anatomyCartilage().contacts.every(x=>x.complete),{},{timeout:120000});
   await page.waitForFunction(()=>!/загрузка/i.test(document.getElementById('hybridStatus').textContent),{},{timeout:120000});
   await page.evaluate(()=>{window.anatomyHybrid=null;}); // isolate geometry, not force solver
   async function command(k,mi,a){await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption(String(mi));await page.locator('#bend').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.waitForFunction(([k,mi,a])=>Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,[k,mi,a],{timeout:60000});}
   for(const [label,flex,abd] of [['neutral',0,0],['abduction90',0,90],['abduction180',0,180],['flexion90',90,0],['combined90-56',56,90]]){
    phase=label+' commands';for(const k of [0,6]){await command(k,0,0);await command(k,1,abd);await command(k,0,flex);}
    await page.waitForFunction(()=>!window.anatomyUpdateBusy());
    const mechanics=await page.evaluate(()=>window.anatomyShoulderMechanics());if(mode!=='legacy')for(const shoulder of mechanics.shoulders){assert(shoulder.acGap<.001&&shoulder.ghGap<.001);if(abd===180)assert(Math.abs(shoulder.elevation-180)<.01);}phase=label+' SDF sampling';const audit=await page.evaluate(()=>window.anatomyC21ContactAudit());assert(audit.cartilageMeshes>0&&audit.bone.sampled>0&&audit.cartilage.sampled>0);assert.equal(audit.cartilageRendered.rows,audit.cartilage.rows);assert.equal(audit.cartilageRendered.sampled,audit.cartilage.sampled);assert(audit.renderedState.every(x=>x.valid));assert.equal(audit.renderedClear,audit.renderedComplete&&[audit.bone,audit.cartilageRendered].every(x=>!x.unknown&&!x.contradictory&&!x.penetrating));poses.push({label,...audit});console.log('C21_RENDERED '+JSON.stringify({name,mode,label,rendered:audit.cartilageRendered,complete:audit.renderedComplete,clear:audit.renderedClear,topPairs:audit.topPairs}));console.log('C21_CONTACT '+JSON.stringify({name,mode,label,bone:audit.bone,cartilage:audit.cartilage,clear:audit.clear}));
    fs.writeFileSync('c21-contact-report/'+name+'-'+mode+'-'+label+'.json',JSON.stringify({name,mode,label,...audit},null,2));
    if(label==='abduction180'){
     await page.screenshot({path:'c21-contact-report/'+name+'-'+mode+'-180.png'});
     await page.evaluate(({marks,view})=>{const base=document.getElementById('c'),r=base.getBoundingClientRect(),overlay=document.createElement('canvas');overlay.id='c21AuditMarks';overlay.width=Math.round(r.width*2);overlay.height=Math.round(r.height*2);Object.assign(overlay.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',pointerEvents:'none',zIndex:'9999'});document.body.append(overlay);const ctx=overlay.getContext('2d');ctx.scale(2*r.width/view.width,2*r.height/view.height);ctx.strokeStyle='#ff3030';ctx.lineWidth=1.5;for(const m of marks){const [x,y]=m.pixel,d=Math.max(2,Math.min(7,m.depthMm));ctx.beginPath();ctx.moveTo(x-d,y-d);ctx.lineTo(x+d,y+d);ctx.moveTo(x-d,y+d);ctx.lineTo(x+d,y-d);ctx.stroke();}ctx.fillStyle='#ff7070';ctx.font='11px system-ui';ctx.fillText('Red: deepest sampled penetration per pair ('+marks.length+')',8,view.height-12);},audit);
     try{await page.screenshot({path:'c21-contact-report/'+name+'-'+mode+'-180-marked.png'});}finally{await page.evaluate(()=>document.getElementById('c21AuditMarks')?.remove());}
    }
   }
   assert.deepEqual(errors,[]);results[mode]=poses;
  }catch(err){const state=await page.evaluate(()=>({url:location.href,info:document.getElementById('info')?.textContent,cartilage:window.anatomyCartilage?.(),mechanics:window.anatomyShoulderMechanics?.(),sdf:window.anatomyRegionalSdf?.(),busy:window.anatomyUpdateBusy?.()})).catch(()=>null);fs.writeFileSync('c21-contact-report/'+name+'-'+mode+'-failure.json',JSON.stringify({phase,message:err.message,completed:poses.map(p=>p.label),errors,state},null,2));throw err;}finally{await page.close();}
 }
 const comparison=results.legacy.map((a,i)=>{const b=results['c21-preview'][i];assert.equal(a.label,b.label);return {pose:a.label,legacy:{bone:a.bone,cartilage:a.cartilage,clear:a.clear},preview:{bone:b.bone,cartilage:b.cartilage,clear:b.clear}};});
 const flexComparison=results['c21-preview'].map((a,i)=>{const b=results['c21-flex'][i];assert.equal(a.label,b.label);return {pose:a.label,baseline:{bone:a.bone,cartilage:a.cartilage,rendered:a.cartilageRendered},candidate:{bone:b.bone,cartilage:b.cartilage,rendered:b.cartilageRendered},coverageComplete:b.renderedComplete&&!b.bone.unknown&&!b.cartilageRendered.unknown&&!b.bone.contradictory&&!b.cartilageRendered.contradictory,improved:b.bone.maxMm<=a.bone.maxMm&&b.bone.loss<=a.bone.loss&&b.cartilageRendered.loss<=a.cartilageRendered.loss};});console.log('C21_FLEX_COMPARE '+JSON.stringify({name,flexComparison}));fs.writeFileSync('c21-contact-report/'+name+'.json',JSON.stringify({name,comparison,flexComparison,results},null,2));console.log('C21_CONTACT_COMPARE '+JSON.stringify({name,comparison}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
