const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const api=new Function(fs.readFileSync(path.join(__dirname,'../soft-tissue-engine.js'),'utf8')+';return AnatomySoftTissue;')();
const rest=api.epiglotticLigaments(api.larynxState(0));assert.equal(rest.length,4);let cases=0,minLen=Infinity,maxLen=0,maxAnchor=0,minVol=Infinity,maxVol=0;
const volumes=rest.map(m=>api.check(m).volume);
for(let i=0;i<=100;i++)for(const state of [api.larynxState(i/100),api.swallowPhase(i/100)])for(const off of [[0,0,0],[0,-3,0],[0,-8,0]]){
 const ms=api.epiglotticLigaments(state,off);
 for(let j=0;j<ms.length;j++){const m=ms[j],q=api.check(m);assert(m.v.every(Number.isFinite));assert.deepEqual(m.tri,rest[j].tri);minLen=Math.min(minLen,m.lengthMm);maxLen=Math.max(maxLen,m.lengthMm);minVol=Math.min(minVol,q.volume/volumes[j]);maxVol=Math.max(maxVol,q.volume/volumes[j]);
  for(let k=0;k<2;k++){const p=m.v.slice(m.v.length-6+k*3,m.v.length-3+k*3);maxAnchor=Math.max(maxAnchor,Math.hypot(...p.map((x,l)=>x-m.anchors[k][l])));}
  if(j>0)assert.deepEqual(m.anchors[0],rest[j].anchors[0]); // hyoid attachment remains fixed in its bone frame
  cases++;
 }
}
assert(minLen>.5&&maxAnchor<1e-8&&minVol>.15&&maxVol<4);
console.log('PASS V23 geometry (not collision or material calibration)',{cases,minLen,maxLen,maxAnchor,minVol,maxVol});
