const fs=require('node:fs');const D=new Function(fs.readFileSync('dental-engine.js','utf8')+'\nreturn AnatomyDental;')();
const result=(function(D){const frame=()=>[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(now=>({now:now.slice()}));
const make=(parent,count)=>({frame:frame(),rest:Float32Array.from({length:count*6},(_,i)=>Math.sin(i*.23)*12),parent});
const a=make(101,90),b=make(102,60),state={groups:new Map([[101,[a]],[102,[b]]]),vertexCount:150},cache={};
let checks=0,skipped=0,computed=0,prior;
for(let i=0;i<80;i++){if(i%4===0){const t=i*.03;for(const [j,p] of b.frame.entries()){const x=j===1?1:0,y=j===2?1:0,z=j===3?1:0;p.now=[x,Math.cos(t)*y-Math.sin(t)*z+2,Math.sin(t)*y+Math.cos(t)*z];}}if(i%13===0){for(const p of a.frame)p.now[0]+=.125;}const q=D.verticesCached(state,cache),ref=D.vertices(state);if(prior&&prior!==q.packed)throw Error('allocation');prior=q.packed;if(q.packed.length!==ref.length||!q.packed.every((v,j)=>Object.is(v,ref[j])))throw Error('precision');if(q.transformed+q.reused!==state.vertexCount||q.ranges.reduce((n,r)=>n+(r.end-r.start)/6,0)!==q.transformed)throw Error('range');if(q.ranges.some(r=>r.start%18||r.end%18))throw Error('triangle alignment');checks+=ref.length;skipped+=q.reused;computed+=q.transformed;}
const reset=D.verticesCached({...state},cache);if(!reset.reset||reset.transformed!==150)throw Error('state reset');
return {frames:80,checks,skipped,computed,percent:100*skipped/(computed+skipped)};})(D);
console.log('CPU_DENTAL_CACHE '+JSON.stringify(result));
