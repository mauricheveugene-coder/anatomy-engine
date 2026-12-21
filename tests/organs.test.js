// Run with Node.js: node tests/organs.test.js
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../organ-engine.js');
const root=path.join(__dirname,'..'),parts=Array.from({length:9},(_,i)=>fs.readFileSync(path.join(root,'organ-airway-v8-'+i+'.txt'),'utf8'));
const g=A.prepare(JSON.parse(parts.join('')));assert.equal(g.nv,80446);assert.equal(g.nt,160840);assert.equal(g.parts.length,15);assert(g.rest.every(Number.isFinite));
assert.equal(g.parts.filter(p=>p.role==='tracheal-cartilage').length,13);assert(g.parts.every(p=>p.role!=='ligament'));
const bronch=JSON.parse(fs.readFileSync(path.join(root,'sculpt-bronchial-fitted-v04.json'),'utf8')),combined=A.prepareBronch(g,bronch);assert.equal(combined.nv,138766);assert.equal(combined.nt,276040);assert.equal(combined.parts.length,16);assert.equal(combined.bronchStart,80446);assert(combined.rest.every(Number.isFinite));
let draws=0,uploads=0,requests=0,restores=0;
const gl={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,DYNAMIC_DRAW:4,TRIANGLES:5,UNSIGNED_SHORT:6,createBuffer:()=>({}),bindBuffer(){},bufferData(){uploads++},bufferSubData(){uploads++},uniform3f(){},drawElements(){draws++}};
const button={attributes:{'aria-pressed':'true'},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]}};
const status={};const origin=[0,-102,1387.2],frame=[origin,...[0,1,2].map(k=>origin.map((x,i)=>x+(k===i?10:0)))].map(now=>({now:now.slice()}));
const bOrigin=[0,-105,1279.6],bronchFrame=[bOrigin,...[0,1,2].map(k=>bOrigin.map((x,i)=>x+(k===i?10:0)))].map(now=>({now:now.slice()}));
global.fetch=async p=>{requests++;return p.includes('bronchial')?{ok:true,json:async()=>bronch}:{ok:true,text:async()=>parts[Number(p.match(/-(\d+)\.txt$/)[1])]}};
(async()=>{const layer=A.create({gl,frame,bronchFrame,bindOffset(){},restore(){restores++},tint:null,render(){},button,status});await layer.load();layer.draw();assert.equal(draws,16);assert.equal(uploads,2);layer.draw();assert.equal(uploads,2);button.onclick();layer.invalidatePose();layer.draw();assert.equal(draws,32);assert.equal(uploads,2);assert.equal(button.attributes['aria-pressed'],'false');button.onclick();layer.draw();assert.equal(draws,48);assert.equal(uploads,3);assert.equal(requests,10);assert.equal(restores,3);assert.equal(button.attributes['aria-pressed'],'true');console.log('PASS organ mesh, visibility, buffer reuse and pose update');})().catch(e=>{console.error(e);process.exitCode=1;});

// Run the static thorax integration suite in isolation from the airway fetch mock.
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'thorax-v161.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'viscera-v163.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'organ-bend-v165.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'vessels-v166.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'nerves-v167.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'brain-v168.test.cjs')],{cwd:root,stdio:'inherit'});
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'regional-v169.test.cjs')],{cwd:root,stdio:'inherit'});
