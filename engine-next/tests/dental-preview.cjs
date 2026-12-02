const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const [name,port] of [['before',8001],['after',8000]]){
const page=await browser.newPage({viewport:{width:430,height:844},deviceScaleFactor:2,hasTouch:true});
await page.goto('http://127.0.0.1:'+port+'/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction(()=>typeof window.anatomyJointSpec==='function',{},{timeout:120000});
if(name==='after')await page.waitForFunction(()=>window.anatomyDental().vertices>0);
await page.evaluate(()=>{a=.22;pitch=.025;roll=0;mag=9;zoomMode=false;const c=document.getElementById('c'),w=c.clientWidth,h=c.clientHeight,f=Number(document.getElementById('height').value)*10/1706.75,s=Math.min((w-65)/1800,h*.84/2100);panX=0;const z=(1485-782.895)*Math.cos(pitch)-(-145+100)*Math.cos(a)*Math.sin(pitch);panY=(-.88+(z+853.375)*f*2*s/h)*mag*h/2;window.dispatchEvent(new Event('resize'));});
await page.waitForTimeout(600);
await page.locator('#c').screenshot({path:'dental-comparison/'+name+'.png'});await page.close();
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
