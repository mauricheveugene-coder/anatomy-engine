const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{fs.mkdirSync('c22-report',{recursive:true});for(const [name,type] of Object.entries({chromium,webkit})){
 const browser=await type.launch(name==='chromium'?{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});try{
 const page=await browser.newPage({viewport:{width:520,height:940},deviceScaleFactor:2,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/index.html?c20test=1&c20adaptive=0',{waitUntil:'load',timeout:120000});
 await page.locator('#cartilageLayer').click();await page.waitForFunction(()=>window.anatomyRegionalSdf()?.ready&&window.anatomyCartilage()?.meshes===601,{},{timeout:120000});
 const oracle=await page.evaluate(()=>window.anatomyC22OracleTest());assert.deepEqual(oracle,{closed:true,inside:-.5,outside:1,surface:0,openClosed:false,openInside:null,openOutside:1});
 const cases=await page.evaluate(()=>window.anatomyC22Cases());assert(cases.length>60);const rows=[];let worst=null,best=null;
 const metric=(a,b)=>b.loss<=a.loss+1e-8&&b.maxMm<=a.maxMm+1e-8&&b.penetrating<=a.penetrating&&b.unknown===0&&b.meshUnresolved===0&&b.outsideNegative<=a.outsideNegative;
 const compact=({boneRows,cartRows,marks,...r})=>({...r,worst:marks.slice(0,15)});
 for(const s of cases){const before=await page.evaluate(s=>window.anatomyC22Case(s),s);assert.equal(before.coverage.bones,206);assert.equal(before.coverage.boneFields,206);assert.equal(before.coverage.cartilageMeshes,546);assert.equal(before.coverage.cartVertices,64298);assert.equal(before.coverage.sourceVertices,155223);for(const q of [...before.boneRows,...before.cartRows]){assert.equal(q.sampled,q.inGrid+q.unknown+q.outsideBounds+q.meshOnly);assert(q.minMm===null||Number.isFinite(q.minMm));}if(s.full)assert.equal(before.coverage.boneSamples,before.coverage.sourceVertices);
 const item={case:s,before:compact(before)};if(s.full)fs.writeFileSync('c22-report/initial-'+name+'.json',JSON.stringify(before,null,2));
 if(s.candidate){const after=await page.evaluate(s=>window.anatomyC22Case(s,true),s);assert.deepEqual(before.coverage.missingBones,after.coverage.missingBones);assert.equal(after.actual,before.actual);item.after=compact(after);
 // Candidate acceptance is deliberately conservative, and only local to
 // these sampled cases. Do not silently hide regressions on other bones.
 const all=(a,b)=>{const bm=new Map(a.map(r=>[r.id?JSON.stringify([r.id,r.opponent,r.part]):r.bone+':'+r.opponent,r]));return b.every(r=>{const prev=bm.get(r.id?JSON.stringify([r.id,r.opponent,r.part]):r.bone+':'+r.opponent);return r.unknown===0&&r.meshUnresolved===0&&(prev? r.maxMm<=prev.maxMm+.1&&r.penetrating<=prev.penetrating&&r.outsideNegative<=prev.outsideNegative : r.penetrating===0&&r.outsideNegative===0);});};
 item.accepted=metric(before.bone,after.bone)&&metric(before.cartilage,after.cartilage)&&all(before.boneRows,after.boneRows)&&all(before.cartRows,after.cartRows);const gain=before.cartilage.loss-after.cartilage.loss;if(!best||gain>best.gain)best={case:s,gain,accepted:item.accepted,before:before.cartilage,after:after.cartilage};
 }
 rows.push(item);const residual=Math.max(item.before.bone.maxMm,item.before.cartilage.maxMm);if(!worst||residual>worst.residual)worst={case:s,residual,worst:item.before.worst};
 }
 // Save actual paired canvas images for the largest candidate improvement,
 // explicitly label a rejected candidate as such in the report.
 if(best){for(const flag of [false,true]){const r=await page.evaluate(({s,flag})=>window.anatomyC22Render(s,flag),{s:best.case,flag});assert.equal(r.reference.type,'undeformed-articular-shells');assert(r.reference.vertices>0);const expected=flag?best.after:best.before;assert.deepEqual(r.reference.cartilage,expected);const data=Buffer.from(r.pixels,'base64');const png=await page.evaluate(({bytes,width,height})=>{const src=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)),c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d'),im=x.createImageData(width,height);for(let y=0;y<height;y++)im.data.set(src.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);x.putImageData(im,0,0);return c.toDataURL('image/png').split(',')[1];},{bytes:r.pixels,width:r.width,height:r.height});assert.equal(data.length,r.width*r.height*4);fs.writeFileSync('c22-report/candidate-'+(flag?'after':'before')+'-'+name+'.png',Buffer.from(png,'base64'));}}
 const hip=await page.evaluate(()=>window.anatomyC22HipBoundary());assert.equal(hip.rows.length,6);for(const q of hip.rows){assert.equal(q.samples.length,20);assert(q.safe);assert(q.acceptedAngle>=-20&&q.acceptedAngle<=0);const first=q.samples.find(x=>!x.safe);assert.equal(q.acceptedAngle,first?first.angle+1:-20);}
 fs.writeFileSync('c22-report/hip-boundary-'+name+'.json',JSON.stringify(hip,null,2));console.log('C22_HIP_BOUNDARY '+JSON.stringify({name,rows:hip.rows.map(({samples,...r})=>r)}));
 assert.deepEqual(errors,[]);const groups=[...new Set(rows.filter(r=>r.after).map(r=>r.case.k))].map(k=>{const tests=rows.filter(r=>r.after&&r.case.k===k);return {joint:k,cases:tests.length,passing:tests.filter(r=>r.accepted).length,allSampledCasesPass:tests.every(r=>r.accepted)};});const result={groups,browser:name,cases:rows.length,coverage:rows[0].before.coverage,worst,best,candidates:rows.filter(r=>r.after).length,accepted:rows.filter(r=>r.accepted).length,rows};fs.writeFileSync('c22-report/global-'+name+'.json',JSON.stringify(result,null,2));console.log('C22_GLOBAL '+JSON.stringify({...result,rows:undefined}));
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
