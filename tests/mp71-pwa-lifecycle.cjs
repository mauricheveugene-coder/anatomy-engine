'use strict';
// Actual ServiceWorker + production updater, served with a small deterministic asset fixture.
// The large anatomy payloads are intentionally replaced by sentinel data in this lifecycle test.
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'),update=fs.readFileSync(path.join(root,'update.js'),'utf8');
let version=1,failed=false,outage=false,outageRequests=0;
const cacheName=v=>'anatomy-mp71-test-'+v;
const html=()=>`<!doctype html><meta charset="utf-8"><input id="autoUpdate" type="checkbox"><button id="updateCheck">Check</button><small id="updateStatus"></small><div id="version">${version}</div><script>window.anatomyUpdateBusy=()=>window.testBusy===true;sessionStorage.setItem('loads',String(Number(sessionStorage.getItem('loads')||0)+1));</script><script src="./update.js"></script>`;
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 if(outage){if(pathname!=='/sw.js'&&pathname!=='/favicon.ico')outageRequests++;req.socket.destroy();return;}
 res.setHeader('Cache-Control','no-store');
 if(failed&&pathname==='/icon-512.png'){res.writeHead(503);return res.end('injected install failure');}
 if(pathname==='/sw.js'){res.setHeader('Content-Type','application/javascript');return res.end(sw.replace(/const CACHE='[^']+';/,"const CACHE='"+cacheName(version)+"';"));}
 if(pathname==='/update.js'){res.setHeader('Content-Type','application/javascript');return res.end(update);}
 if(pathname==='/'||pathname==='/index.html'){res.setHeader('Content-Type','text/html');return res.end(html());}
 res.setHeader('Content-Type','text/plain');res.end('asset-version-'+version);
});
const listen=()=>new Promise(r=>server.listen(0,'127.0.0.1',r));
(async()=>{
 await listen();const url='http://127.0.0.1:'+server.address().port+'/index.html';
 try{for(const [name,type] of Object.entries({chromium,webkit})){
  version=1;failed=false;outage=false;outageRequests=0;const browser=await type.launch();const context=await browser.newContext({serviceWorkers:'allow'});const page=await context.newPage();const errors=[],networkFailures=[];let phase='initial install';page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',q=>networkFailures.push({phase,url:q.url(),error:q.failure()?.errorText}));
  const controlled=()=>page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',{}, {timeout:30000});
  const cacheState=()=>page.evaluate(async()=>({controller:navigator.serviceWorker.controller?.state??null,script:navigator.serviceWorker.controller?.scriptURL??null,online:navigator.onLine,loads:Number(sessionStorage.getItem('loads')),caches:await Promise.all((await caches.keys()).map(async key=>({key,asset:!!(await (await caches.open(key)).match(new URL('./icon-192.png',location.href).href)),document:!!(await (await caches.open(key)).match(new URL('./index.html',location.href).href))})))}));
  try{
   await page.goto(url);await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:30000});
   // Start with an already controlled page so the updater sees the original controller.
   await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
   const asset=()=>page.evaluate(async()=>{const r=await fetch('./icon-192.png');return r.text();});
   assert.equal(await asset(),'asset-version-1');
   const initial=await cacheState();assert(initial.caches.some(c=>c.key===cacheName(1)&&c.asset&&c.document),'initial document and icon must be cached');
   phase='real socket outage';
   // Transport outage with actual socket termination, independent of Playwright offline emulation.
   outage=true;
   try{
    const missed=await page.evaluate(async()=>{const r=await fetch('./mp73-uncached-probe.txt');return r.status===503&&(await r.text()).includes('not cached');});
    assert(missed&&outageRequests>0,'uncached request must fail at the network');
    const before=outageRequests;assert.equal(await asset(),'asset-version-1');phase='real socket outage reload';await page.reload();assert.equal(await page.locator('#version').textContent(),'1');await controlled();
    const afterReload=await cacheState();assert(afterReload.caches.some(c=>c.key===cacheName(1)&&c.asset&&c.document),'cache lost after real outage reload');
    assert.equal(await asset(),'asset-version-1');assert.equal(outageRequests,before,'cached page and assets must not use network during outage');
    console.log(name+': MP73 actual transport outage cache and reload passed');
   }finally{outage=false;}
   // Playwright >=1.64 includes upstream WebKit offline service-worker fix #42894.
   // Both engines must pass real transport outage AND native offline emulation, no skips.
   phase='offline emulation';await context.setOffline(true);
   try{
    assert.equal(await asset(),'asset-version-1');await page.reload();assert.equal(await page.locator('#version').textContent(),'1');await controlled();assert.equal(await asset(),'asset-version-1');
    console.log(name+': offline emulation cache and reload passed');
   }finally{await context.setOffline(false);}
   // Hold automatic reload. A failed install must keep version 1 and remove partial cache.
   await page.locator('#autoUpdate').uncheck();
   phase='failed install';failed=true;version=2;
   const failedState=await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;return new Promise((resolve,reject)=>{let timer;const cleanup=()=>{clearTimeout(timer);r.removeEventListener('updatefound',found);};function found(){const w=r.installing;if(!w)return;const state=()=>{if(w.state==='redundant'||w.state==='activated'){cleanup();resolve(w.state);}};w.addEventListener('statechange',state);state();}r.addEventListener('updatefound',found);timer=setTimeout(()=>{cleanup();reject(Error('Failed install state not observed'));},30000);r.update().catch(err=>{cleanup();reject(err);});});});
   assert.equal(failedState,'redundant','failed version must never activate');assert.equal(await asset(),'asset-version-1');assert.equal(await page.evaluate(k=>caches.has(k),cacheName(2)),false);
   // New source bytes ensure the browser attempts the next install after failure.
   phase='manual busy update';failed=false;version=3;const oldLoads=await page.evaluate(()=>Number(sessionStorage.getItem('loads')));
   await page.evaluate(()=>{window.testBusy=true;window.oldController=navigator.serviceWorker.controller;});
   await page.locator('#updateCheck').click();
   await page.waitForFunction(()=>navigator.serviceWorker.controller!==window.oldController&&!!navigator.serviceWorker.controller,{}, {timeout:30000});
   await page.waitForTimeout(2500);assert.equal(await page.evaluate(()=>Number(sessionStorage.getItem('loads'))),oldLoads,'busy runtime must not reload');
   assert.equal(await asset(),'asset-version-3');
   await page.evaluate(()=>window.testBusy=false);
   await page.waitForFunction(n=>Number(sessionStorage.getItem('loads'))===n+1,oldLoads,{timeout:30000});
   assert.equal(await page.locator('#version').textContent(),'3');
   assert.equal(await page.evaluate(k=>caches.has(k),cacheName(1)),false);
   await page.waitForTimeout(2500);assert.equal(await page.evaluate(()=>Number(sessionStorage.getItem('loads'))),oldLoads+1,'exactly one reload');
   assert.deepEqual(errors,[]);
   console.log(name+': MP71 PWA install, offline cache, failed update, manual busy-aware update passed');
   // A first visit should observe future controllers even without a manual page reload.
   phase='first visit and offline update deferral';version=4;const fresh=await browser.newContext({serviceWorkers:'allow'}),fp=await fresh.newPage(),freshErrors=[];fp.on('pageerror',e=>freshErrors.push(e.message));
   try{
    await fp.goto(url);await fp.waitForFunction(()=>!!navigator.serviceWorker.controller,{}, {timeout:30000});
    assert.equal(await fp.evaluate(()=>Number(sessionStorage.getItem('loads'))),1,'first control must not reload');
    await fp.evaluate(()=>{window.testBusy=true;window.oldController=navigator.serviceWorker.controller;});version=5;
    await fp.locator('#updateCheck').click();await fp.waitForFunction(()=>!!navigator.serviceWorker.controller&&navigator.serviceWorker.controller!==window.oldController,{}, {timeout:30000});
    await fresh.setOffline(true);await fp.evaluate(()=>window.testBusy=false);
    try{await fp.waitForTimeout(2500);assert.equal(await fp.evaluate(()=>Number(sessionStorage.getItem('loads'))),1,'offline update must defer reload');}finally{await fresh.setOffline(false);}
    await fp.waitForFunction(()=>Number(sessionStorage.getItem('loads'))===2,{}, {timeout:30000});assert.equal(await fp.locator('#version').textContent(),'5');assert.deepEqual(freshErrors,[]);
    console.log(name+': MP72 first-visit update and offline deferral passed');
   }finally{await fresh.close();}
  }catch(error){console.error('PWA_FAILURE '+JSON.stringify({name,phase,outageRequests,networkFailures,errors,state:await cacheState().catch(e=>({error:String(e)}))}));throw error;}finally{await browser.close();}
 }}finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
