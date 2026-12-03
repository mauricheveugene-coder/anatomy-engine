const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','update.js'),'utf8');
(async()=>{for(const auto of [true,false]){
 let attempts=0,updates=0;const status={},button={},preference={},events={};
 const sw={controller:null,addEventListener:(k,f)=>events[k]=f,register:()=>{attempts++;return attempts===1?Promise.reject(Error('offline')):Promise.resolve({update:async()=>{updates++;}});}};
 const doc={hidden:false,getElementById:k=>({updateStatus:status,updateCheck:button,autoUpdate:preference}[k]),addEventListener(){}};
 vm.runInNewContext(source,{navigator:{serviceWorker:sw,onLine:true},document:doc,window:{addEventListener(){}},location:{reload(){throw Error('unexpected reload')}},localStorage:{getItem:()=>auto?'on':'off',setItem(){}},setTimeout,clearTimeout,setInterval:()=>0});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(attempts,1);
 await button.onclick();assert.equal(attempts,2);assert.equal(updates,1);assert.equal(status.textContent,'Проверка завершена');
 }console.log('PASS update registration recovery with auto on and off');})().catch(e=>{console.error(e);process.exitCode=1;});