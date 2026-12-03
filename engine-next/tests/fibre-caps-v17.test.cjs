const assert=require('node:assert/strict'),L=require('../ligament-engine.js');
for(const [seg,sides,w,d,caps,legacy] of [[12,10,6,1.5,true,false],[20,10,3.1,1.15,true,false],[12,8,1.6,1.6,false,true]]){
 const uv=L.fibreCoordinates(seg,sides,w,d,caps,legacy);assert.equal(uv.length,(seg*sides*6+(caps?sides*6:0))*3);assert(uv.every(Number.isFinite));assert(uv.some(x=>x!==0));if(caps)assert(uv.slice(-sides*18).every(x=>x===0));
}
console.log('PASS collagen cap fibre masks');