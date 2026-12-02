// V24: exact polygonal volume compensation with fixed attachment centres.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const api=new Function(fs.readFileSync(path.join(__dirname,'../soft-tissue-engine.js'),'utf8')+';return AnatomySoftTissue;')();
const rest=api.epiglotticLigaments(api.larynxState(0)),volumes=rest.map(m=>api.check(m).volume);assert.equal(rest.length,4);
let cases=0,limited=0,minVol=Infinity,maxVol=0,maxAnchor=0,maxUncappedError=0;
for(let i=0;i<=100;i++)for(const state of [api.larynxState(i/100),api.swallowPhase(i/100)])for(const off of [[0,0,0],[0,-3,0],[0,-8,0],[1,-6,2]]){
 const ms=api.epiglotticLigaments(state,off);
 for(let j=0;j<ms.length;j++){const m=ms[j],q=api.check(m),ratio=q.volume/volumes[j];assert(m.v.every(Number.isFinite));assert.deepEqual(m.tri,rest[j].tri);minVol=Math.min(minVol,ratio);maxVol=Math.max(maxVol,ratio);if(m.volumeLimit)limited++;else maxUncappedError=Math.max(maxUncappedError,Math.abs(ratio-1));
  for(let k=0;k<2;k++)maxAnchor=Math.max(maxAnchor,Math.hypot(...m.anchors[k].map((x,l)=>x-m.v[m.v.length-6+k*3+l])));
  if(j>0)assert.deepEqual(m.anchors[0],rest[j].anchors[0]);
  cases++;
 }
}
assert.equal(cases,3232);assert(minVol>=.96&&maxVol<=1.005&&maxAnchor<1e-8&&maxUncappedError<1e-7);
console.log('PASS V24 (geometric volume, not clinical or collision validation)',{cases,limited,minVol,maxVol,maxAnchor,maxUncappedError});
