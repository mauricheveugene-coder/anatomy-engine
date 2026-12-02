const assert=require('node:assert/strict');
const M=require('../muscle-core.js'),T=require('../tendon-core.js');
let count=0;
for(const role of ['anterior','middle','posterior','biceps','triceps','unknown'])
for(const flex of [-40,0,90,160])for(const length of [45,80,100,125,170])for(const activation of [0,.3,1]){
 const p=T.adaptiveTendon({del:['anterior','middle','posterior'].includes(role),bic:role==='biceps',shoulderFlex:flex,shoulderAbduction:45,elbowFlex:90},M.tendonProfile(role));
 const s=M.solve({role,restLength:100,length,activation,adaptive:p,prev:{time:950,ratio:1.04},now:1000});
 assert(Number.isFinite(s.radiusScale)&&s.radiusScale>0);
 assert(Math.abs(s.areaRatio*s.fibreAxialLength/(100*(1-M.tendonProfile(role).fraction))-1)<1e-12);
 assert(s.proximalStrain>=0&&s.proximalStrain<=p.maxA+1e-8);
 assert(s.distalStrain>=0&&s.distalStrain<=p.maxB+1e-8);
 assert(s.groups.every(g=>Number.isFinite(g.tension)&&g.tension>=0));count++;
}
const map=(v,p)=>p.map((x,k)=>x+v[k]);
const fn=T.independentTendon([1,0,0],[2,0,0],[3,0,0],map,{proximalFraction:.1,distalFraction:.2});
assert.deepEqual(fn([0,0,0],0),[1,0,0]);assert.deepEqual(fn([0,0,0],1),[2,0,0]);assert.equal(fn([0,0,0],.5),null);
console.log('PASS '+count+' muscle/tendon states, axial volume proxy, bounded strains and pinned tendon endpoints');
