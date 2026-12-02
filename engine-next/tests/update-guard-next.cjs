const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','update.js'),'utf8');
function harness({first=false,auto=true}={}){
 let now=0,id=0,reloads=0,moving=false;const timers=new Map(),events={},listeners={},workerA={},workerB={},status={textContent:''},button={},preference={},document={hidden:false,getElementById:k=>({updateStatus:status,updateCheck:button,autoUpdate:preference}[k]),addEventListener:(k,f)=>listeners[k]=f};
 const sw={controller:first?null:workerA,addEventListener:(k,f)=>events[k]=f,register:()=>Promise.resolve({update:async()=>{}})};
 const ctx={navigator:{serviceWorker:sw,onLine:true},document,window:{addEventListener:(k,f)=>listeners[k]=f,anatomyUpdateBusy:()=>moving},location:{reload:()=>reloads++},localStorage:{getItem:()=>auto?'on':'off',setItem(){}},Date:{now:()=>now},setTimeout:(f,ms)=>{const k=++id;timers.set(k,{f,t:now+ms});return k;},clearTimeout:k=>timers.delete(k),setInterval:()=>0};
 vm.runInNewContext(source,ctx);
 function advance(ms){const end=now+ms;let count=0;for(;;){const next=[...timers].sort((a,b)=>a[1].t-b[1].t)[0];if(!next||next[1].t>end)break;if(++count>10000)throw Error('timer loop');now=next[1].t;timers.delete(next[0]);next[1].f();}now=end;}
 return {status,button,preference,advance,get reloads(){return reloads;},move:v=>moving=v,notify:()=>events.message({data:{type:'ANATOMY_UPDATED'}}),replace:()=>{sw.controller=workerB;events.controllerchange();},pointerDown:()=>listeners.pointerdown({pointerId:1}),pointerUp:()=>listeners.pointerup({pointerId:1})};
}
{const h=harness();h.notify();h.advance(5000);assert.equal(h.reloads,0);h.move(true);h.replace();h.notify();h.advance(8000);assert.equal(h.reloads,0);h.move(false);h.advance(1000);assert.equal(h.reloads,1);h.notify();h.advance(5000);assert.equal(h.reloads,1);}
{const h=harness({first:true});h.replace();h.notify();h.advance(5000);assert.equal(h.reloads,0);}
{const h=harness({auto:false});h.replace();h.advance(5000);assert.equal(h.reloads,0);h.button.onclick();h.advance(2500);assert.equal(h.reloads,1);}
{const h=harness();h.pointerDown();h.replace();h.advance(5000);assert.equal(h.reloads,0);h.pointerUp();h.advance(1999);assert.equal(h.reloads,0);h.advance(1);assert.equal(h.reloads,1);}
console.log('Update guard: 4 scenarios passed');

