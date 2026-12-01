const {chromium,webkit}=require('playwright');
const {clickControl}=require('./panel-controls.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c21-contact-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit}).filter(([name])=>!process.env.C21_BROWSER||name===process.env.C21_BROWSER)){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const results={};
 for(const mode of ['legacy','c21-preview','c21-flex','c21-sc']){
  const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let phase='navigation';const poses=[];try{
   await page.goto('http://127.0.0.1:8000/index.html?c21audit=1'+(mode==='legacy'?'':'&shoulder=c21'+(['c21-flex','c21-sc'].includes(mode)?'&c21flex=1':'')+(mode==='c21-sc'?'&c21sc=1&c21lig=1'+(process.env.C21_MOTION==='1'?'&c21motion=1':''):'')),{waitUntil:'load',timeout:120000});
   phase='SDF readiness';await page.waitForFunction(()=>window.anatomyShoulderMechanics?.()&&window.anatomyRegionalSdf()?.ready,{},{timeout:120000});
   assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().mode),['c21-flex','c21-sc'].includes(mode)?'c21-preview':mode);assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().flexCandidate),['c21-flex','c21-sc'].includes(mode));assert.equal(await page.evaluate(()=>window.anatomyShoulderMechanics().scCandidate),mode==='c21-sc');
   if(await page.evaluate(()=>window.anatomyOrgans().visible))await clickControl(page,'organLayer');
   if(await page.locator('#layer').getAttribute('aria-pressed')==='true')await clickControl(page,'layer');
   if(await page.locator('#cartilageLayer').getAttribute('aria-pressed')!=='true')await clickControl(page,'cartilageLayer');
   phase='cartilage readiness';await page.waitForFunction(()=>window.anatomyCartilage()?.articularMeshes===546&&window.anatomyCartilage().contacts.every(x=>x.complete),{},{timeout:120000});
   await page.waitForFunction(()=>!/загрузка/i.test(document.getElementById('hybridStatus').textContent),{},{timeout:120000});
   await page.evaluate(()=>{window.anatomyHybrid=null;}); // isolate geometry, not force solver
   async function command(k,mi,a){await page.locator('#joint').selectOption(String(k));await page.locator('#motion').selectOption(String(mi));await page.locator('#bend').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},a);await page.waitForFunction(([k,mi,a])=>Math.abs(window.anatomyJointValue(k,mi)-a)<1e-6,[k,mi,a],{timeout:60000});}
   for(const [label,flex,abd] of [['neutral',0,0],['abduction90',0,90],['abduction180',0,180],['flexion90',90,0],['combined90-56',56,90]]){
    phase=label+' commands';for(const k of [0,6]){await command(k,0,0);await command(k,1,abd);await command(k,0,flex);}
    await page.waitForFunction(()=>!window.anatomyUpdateBusy());
    const mechanics=await page.evaluate(()=>window.anatomyShoulderMechanics());if(mode!=='legacy')for(const shoulder of mechanics.shoulders){assert(shoulder.acGap<.001&&shoulder.ghGap<.001);if(abd===180)assert(Math.abs(shoulder.elevation-180)<.01);}phase=label+' SDF sampling';let previous=null;if(mode==='c21-sc'){await page.evaluate(()=>window.anatomyC21SetContactCorrection(false));previous=await page.evaluate(()=>window.anatomyC21ContactAudit());await page.evaluate(()=>window.anatomyC21SetContactCorrection(true));}const audit=await page.evaluate(()=>window.anatomyC21ContactAudit());if(previous){const correction=await page.evaluate(()=>window.anatomyC21TranslationStatus());for(const r of correction.shoulders){assert(Math.hypot(...r.shift)<=5.000001&&Math.abs(r.shift[2])<=2.000001);if(r.accepted){assert(r.final.maxMm<=r.initial.maxMm+1e-6&&r.final.loss<=r.initial.loss+1e-6&&r.final.unknown<=r.initial.unknown);}}console.log('C21_CORRECTION '+JSON.stringify({name,label,correction,before:{bone:previous.bone,cartilage:previous.cartilageEquilibrium},after:{bone:audit.bone,cartilage:audit.cartilageEquilibrium}}));}assert(audit.cartilageMeshes>0&&audit.bone.sampled>0&&audit.cartilage.sampled>0);for(const kind of ['bone','cartilage','cartilageRendered','cartilageEquilibrium','ligamentCenterline']){const c=audit.coverage[kind],keys=['unknownMissingField','unknownOutsideGrid','unknownNonfinite','unknownWorldGate'];assert.equal(c.unresolved,keys.reduce((n,k)=>n+c[k],0));assert.equal(c.unresolved+c.unknownOutsideLocal,audit[kind].unknown);assert.equal(c.byOpponent.reduce((n,r)=>n+r.unknown,0),audit[kind].unknown);}console.log('C21_COVERAGE '+JSON.stringify({name,mode,label,coverage:audit.coverage}));assert.equal(audit.shoulderBands.length,10);assert.equal(new Set(audit.shoulderBands.map(b=>b.id)).size,10);for(const b of audit.shoulderBands){assert(b.finite&&b.interiorSamples>0&&b.restMm>0&&b.slackMm>0&&b.pathMm+1e-5>=b.lengthMm&&b.modelTensionN>=0);assert(b.anchorErrorsMm.every(x=>Number.isFinite(x)&&x<.02),JSON.stringify(b));const r=b.routeCandidate;assert(r&&r.points.length===13&&r.points.flat().every(Number.isFinite));assert(r.final.unknown<=r.initial.unknown&&r.final.maxMm<=r.initial.maxMm+1e-6&&r.final.loss<=r.initial.loss+1e-6&&r.lengthMm<=b.pathMm*1.15+1e-6);}console.log('C21_LIGAMENTS '+JSON.stringify({name,mode,label,bands:audit.shoulderBands,contacts:audit.ligamentCenterline,coverage:audit.coverage.ligamentCenterline,topPairs:audit.topPairs.ligamentCenterline}));
    for(const band of audit.shoulderBands){const {original,candidate}=band.attachmentProfiles;assert.equal(original.length,2);assert.equal(candidate.length,2);for(let i=0;i<2;i++){assert.equal(original[i].bone,candidate[i].bone);if(original[i].available&&candidate[i].available){assert.equal(original[i].values.length,5);assert.equal(candidate[i].values.length,5);assert.equal(original[i].values[0].signedMm,candidate[i].values[0].signedMm);}}}console.log('C21_INSERTIONS '+JSON.stringify({name,mode,label,bands:audit.shoulderBands.map(b=>({id:b.id,profiles:b.attachmentProfiles}))}));
    for(const band of audit.shoulderBands){const p=band.humeralProposal;assert(p&&p.clinicalValidated===false);assert(p.shiftMm<=15+1e-6);if(p.valid){assert(Math.abs(p.finalMm)<=.15&&p.point.every(Number.isFinite)&&p.worldPoint.every(Number.isFinite));assert(p.route.final.unknown<=p.route.initial.unknown&&p.route.final.maxMm<=p.route.initial.maxMm+1e-6&&p.route.final.loss<=p.route.initial.loss+1e-6);assert(p.route.final.unknown<=p.route.preRefinement.unknown&&p.route.final.maxMm<=p.route.preRefinement.maxMm+1e-5&&p.route.final.loss<=p.route.preRefinement.loss+1e-5);assert(p.route.lengthMm<=p.baselinePathMm*1.15+1e-5);assert(p.route.refinementSteps>=0&&p.route.refinementSteps<=12);}}console.log('C21_HUMERAL_PROPOSALS '+JSON.stringify({name,mode,label,bands:audit.shoulderBands.map(b=>({id:b.id,proposal:b.humeralProposal}))}));assert.equal(audit.cartilageRendered.rows,audit.cartilage.rows);assert.equal(audit.cartilageRendered.sampled,audit.cartilage.sampled);assert(audit.renderedState.every(x=>x.valid));assert.equal(audit.cartilageEquilibrium.rows,audit.cartilage.rows);assert.equal(audit.cartilageEquilibrium.sampled,audit.cartilage.sampled);assert(audit.equilibriumState.every(x=>x.valid&&!x.active&&x.steps<=161));console.log('C21_EQUILIBRIUM '+JSON.stringify({name,mode,label,equilibrium:audit.cartilageEquilibrium,complete:audit.equilibriumComplete,clear:audit.equilibriumClear,topPairs:audit.topPairs.cartilageEquilibrium}));assert.equal(audit.renderedClear,audit.renderedComplete&&[audit.bone,audit.cartilageRendered].every(x=>!x.unknown&&!x.contradictory&&!x.penetrating));poses.push({label,...audit});console.log('C21_RENDERED '+JSON.stringify({name,mode,label,rendered:audit.cartilageRendered,complete:audit.renderedComplete,clear:audit.renderedClear,topPairs:audit.topPairs}));console.log('C21_CONTACT '+JSON.stringify({name,mode,label,bone:audit.bone,cartilage:audit.cartilage,clear:audit.clear}));
    fs.writeFileSync('c21-contact-report/'+name+'-'+mode+'-'+label+'.json',JSON.stringify({name,mode,label,...audit},null,2));
    if(['abduction180','flexion90','combined90-56'].includes(label)){
     if(await page.locator('#skeletal').getAttribute('aria-pressed')!=='true')await clickControl(page,'skeletal');
     const frame=await page.evaluate(()=>window.anatomyC21CaptureFrame());assert(frame.foreground>100);
     const prefix='c21-contact-report/'+name+'-'+mode+'-'+label;
     const savePng=(suffix,png)=>{assert(png.startsWith('data:image/png;base64,'));fs.writeFileSync(prefix+suffix+'.png',Buffer.from(png.split(',')[1],'base64'));};
     savePng('',frame.png);
     console.log('C21_FRAME '+JSON.stringify({name,mode,label,width:frame.width,height:frame.height,foreground:frame.foreground}));
     const composite=async variant=>page.evaluate(async ({png,marks,paths,view,variant})=>{
       const img=new Image();img.src=png;await img.decode();
       const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
       const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
       ctx.scale(canvas.width/view.width,canvas.height/view.height);
       if(variant==='marked'){
        ctx.strokeStyle='#ff3030';ctx.lineWidth=1.5;
        for(const m of marks){const [x,y]=m.pixel,d=Math.max(2,Math.min(7,m.depthMm));ctx.beginPath();ctx.moveTo(x-d,y-d);ctx.lineTo(x+d,y+d);ctx.moveTo(x-d,y+d);ctx.lineTo(x+d,y-d);ctx.stroke();}
        ctx.fillStyle='#ff7070';ctx.font='11px system-ui';ctx.fillText('Red: deepest sampled penetration per pair ('+marks.length+')',8,view.height-12);
       }else{
        ctx.lineJoin='round';ctx.lineCap='round';
        for(const p of paths){const pts=p[variant];ctx.strokeStyle=variant==='before'?'#ff6868':p.accepted?'#47db91':'#f1c653';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.stroke();ctx.fillStyle='#6fb8ff';for(const [x,y] of [pts[0],pts.at(-1)]){ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}}
        ctx.fillStyle='#161619';ctx.fillRect(4,4,Math.min(view.width-8,300),34);ctx.fillStyle='#fff';ctx.font='11px system-ui';ctx.fillText(variant==='before'?'Original ligament paths (projected)':'Candidate paths (green improved; yellow unchanged)',8,17);ctx.fillText('Diagnostic overlay; blue = fixed attachments',8,30);
       }
       return canvas.toDataURL('image/png');
     },{png:frame.png,marks:audit.marks,paths:audit.ligamentPaths,view:audit.view,variant});
     savePng('-marked',await composite('marked'));
     if(mode==='c21-sc'){
      assert.equal(audit.ligamentPaths.length,10);
      for(const path of audit.ligamentPaths){assert.equal(path.before.length,13);assert.equal(path.after.length,13);assert.deepEqual(path.before[0],path.after[0]);assert.deepEqual(path.before[12],path.after[12]);assert(path.before.flat().every(Number.isFinite)&&path.after.flat().every(Number.isFinite));}
      for(const variant of ['before','after'])savePng('-ligament-'+variant,await composite(variant));
      const off=await page.evaluate(()=>window.anatomyC21LigamentPreview(false));assert.equal(off.active,false);
      const oldFrame=await page.evaluate(()=>window.anatomyC21CaptureFrame());savePng('-3d-original',oldFrame.png);
      const on=await page.evaluate(()=>window.anatomyC21LigamentPreview(true));assert(on.active&&on.count===10&&!on.clinicalValidated&&!on.forceModelChanged);
      for(const path of on.paths){const b=audit.shoulderBands.find(b=>b.id===path.id);assert(b&&b.humeralProposal.valid);assert.deepEqual(path.points,b.humeralProposal.route.points);}
      const newFrame=await page.evaluate(()=>window.anatomyC21CaptureFrame());savePng('-3d-proposed',newFrame.png);
      const rendered=await page.evaluate(()=>window.anatomyLigaments());assert(rendered.visible&&rendered.triangles>0);
      console.log('C21_3D_PREVIEW '+JSON.stringify({name,mode,label,count:on.count,triangles:rendered.triangles,originalForeground:oldFrame.foreground,proposedForeground:newFrame.foreground,identicalFrames:oldFrame.png===newFrame.png}));
      await page.evaluate(()=>window.anatomyC21LigamentPreview(false));
     }
    }
   }
   if(mode==='c21-sc'&&process.env.C21_MOTION==='1'){
     phase='continuous motion sweep';
     for(const k of [0,6]){await command(k,0,0);await command(k,1,0);}
     await page.waitForFunction(()=>!window.anatomyUpdateBusy());
     await page.evaluate(()=>window.anatomyC21LigamentPreview(true));
     const samples=[];
     for(const angle of [0,15,30,45,60,75,90,105,120,135,150,165,180,165,150,135,120,105,90,75,60,45,30,15,0]){
      for(const k of [0,6])await command(k,1,angle);
      await page.waitForFunction(()=>!window.anatomyUpdateBusy());
      const m=await page.evaluate(()=>window.anatomyC21MotionStatus());
      assert(m.active&&m.reports.length===10&&m.count+m.fallback===10&&Number.isFinite(m.ms));
      for(const r of m.reports.filter(x=>x.accepted)){assert(r.anchorErrorMm<.001&&r.final.unknown===0&&r.final.maxMm<=r.initial.maxMm+1e-6&&r.final.loss<=r.initial.loss+1e-6);assert(r.beforeOptimization&&r.final.maxMm<=r.beforeOptimization.maxMm+1e-6&&r.final.loss<=r.beforeOptimization.loss+1e-6&&r.optimizationSteps<=4);}
      samples.push({angle,...m});console.log('C21_MOTION '+JSON.stringify({name,angle,count:m.count,fallback:m.fallback,ms:m.ms,optimized:m.reports.filter(r=>r.optimized).length,maxBefore:Math.max(...m.reports.map(r=>r.initial?.maxMm||0)),maxAfter:Math.max(...m.reports.map(r=>(r.final||r.initial)?.maxMm||0)),lossBefore:m.reports.reduce((s,r)=>s+(r.initial?.loss||0),0),lossAfter:m.reports.reduce((s,r)=>s+((r.final||r.initial)?.loss||0),0)}));
     }
     fs.writeFileSync('c21-contact-report/'+name+'-motion.json',JSON.stringify(samples,null,2));
     await page.evaluate(()=>window.anatomyC21LigamentPreview(false));
    }
    assert.deepEqual(errors,[]);results[mode]=poses;
  }catch(err){const state=await page.evaluate(()=>({url:location.href,info:document.getElementById('info')?.textContent,cartilage:window.anatomyCartilage?.(),mechanics:window.anatomyShoulderMechanics?.(),sdf:window.anatomyRegionalSdf?.(),busy:window.anatomyUpdateBusy?.()})).catch(()=>null);fs.writeFileSync('c21-contact-report/'+name+'-'+mode+'-failure.json',JSON.stringify({phase,message:err.message,completed:poses.map(p=>p.label),errors,state},null,2));throw err;}finally{await page.close();}
 }
 const comparison=results.legacy.map((a,i)=>{const b=results['c21-preview'][i];assert.equal(a.label,b.label);return {pose:a.label,legacy:{bone:a.bone,cartilage:a.cartilage,clear:a.clear},preview:{bone:b.bone,cartilage:b.cartilage,clear:b.clear}};});
 const flexComparison=results['c21-preview'].map((a,i)=>{const b=results['c21-flex'][i];assert.equal(a.label,b.label);return {pose:a.label,baseline:{bone:a.bone,cartilage:a.cartilage,rendered:a.cartilageRendered,equilibrium:a.cartilageEquilibrium},candidate:{bone:b.bone,cartilage:b.cartilage,rendered:b.cartilageRendered,equilibrium:b.cartilageEquilibrium},coverageComplete:b.renderedComplete&&!b.bone.unknown&&!b.cartilageRendered.unknown&&!b.bone.contradictory&&!b.cartilageRendered.contradictory,improved:b.bone.maxMm<=a.bone.maxMm&&b.bone.loss<=a.bone.loss&&b.cartilageRendered.loss<=a.cartilageRendered.loss};});console.log('C21_FLEX_COMPARE '+JSON.stringify({name,flexComparison}));const scComparison=results['c21-flex'].map((a,i)=>{const b=results['c21-sc'][i];assert.equal(a.label,b.label);const keys=['bone','cartilage','cartilageEquilibrium'];const noRegression=keys.every(k=>b[k].maxMm<=a[k].maxMm+1e-5&&b[k].loss<=a[k].loss+1e-4&&b[k].contradictory<=a[k].contradictory&&b.coverage[k].unresolved<=a.coverage[k].unresolved);return {pose:a.label,noRegression,boneBefore:a.bone.maxMm,boneAfter:b.bone.maxMm,cartilageBefore:a.cartilageEquilibrium.maxMm,cartilageAfter:b.cartilageEquilibrium.maxMm,coverage:b.coverage,equilibriumComplete:b.equilibriumComplete};});console.log('C21_SC_COMPARE '+JSON.stringify({name,scComparison}));fs.writeFileSync('c21-contact-report/'+name+'.json',JSON.stringify({name,comparison,flexComparison,scComparison,results},null,2));console.log('C21_CONTACT_COMPARE '+JSON.stringify({name,comparison}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
