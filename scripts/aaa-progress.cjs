'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ledger=JSON.parse(fs.readFileSync(path.join(root,'AAA-TASKS.json'),'utf8'));
if(ledger.schema!==1||ledger.tasks.length!==40||new Set(ledger.tasks.map(t=>t.id)).size!==40)throw Error('Milestone schema or fixed denominator changed');
const groups=new Map(),errors=[];let done=0;
for(const t of ledger.tasks){
 if(!['implemented','open'].includes(t.status))throw Error('Invalid status: '+t.id);
 const g=groups.get(t.area)||{done:0,total:0};g.total++;groups.set(t.area,g);
 if(t.status==='implemented'){
  if(!Array.isArray(t.evidence)||!t.evidence.length){errors.push(t.id+': missing evidence');continue;}
  let valid=true;
  for(const e of t.evidence){try{if(!e.marker||!fs.readFileSync(path.join(root,e.path),'utf8').includes(e.marker))throw Error('marker missing');}catch(err){valid=false;errors.push(t.id+': '+e.path+' '+err.message);}}
  if(valid){done++;g.done++;}
 }
}
const progress=fs.readFileSync(path.join(root,'AAA-PROGRESS.md'),'utf8');
const acceptance=progress.match(/Подтверждённая готовность по этой шкале: ([\d.]+)% \((\d+)\/10/);
if(!acceptance||Number(acceptance[2])<0||Number(acceptance[2])>10||Number(acceptance[1])!==Number(acceptance[2])*10)throw Error('Invalid AAA acceptance score');
console.log(JSON.stringify({development:{implemented:done,total:40,percent:(done/40*100).toFixed(3)},aaa:{verified:Number(acceptance[2]),total:10,percent:(Number(acceptance[2])*10).toFixed(3)},areas:Object.fromEntries(groups),evidenceErrors:errors},null,2));
if(errors.length)process.exitCode=1;
