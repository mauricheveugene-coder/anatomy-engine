// Airway V22 regression on the original procedural epiglottis mesh.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../soft-tissue-engine.js'),'utf8');
const api=new Function(src+';return AnatomySoftTissue;')();
const m=api.larynx().find(m=>m.id==='epiglottis'),rest=api.check(m);let cases=0,minVol=Infinity,maxVol=0,minEdge=Infinity,maxEdge=0,maxAnchor=0;
for(let i=0;i<=100;i++)for(const state of [api.larynxState(i/100),api.swallowPhase(i/100)]){
 const v=[];
 for(let j=0;j<m.v.length;j+=3){const p=m.v.slice(j,j+3),q=api.cartilagePose(m.id,p,Array.from(rest.normal.slice(j,j+3)),state);
  assert(q.p.every(Number.isFinite)&&q.n.every(Number.isFinite));assert(Math.abs(Math.hypot(...q.n)-1)<1e-8);
  if(i===0)assert(Math.hypot(...q.p.map((x,k)=>x-p[k]))<1e-8);v.push(...q.p);}
 const ratio=api.check({...m,v}).volume/rest.volume;minVol=Math.min(minVol,ratio);maxVol=Math.max(maxVol,ratio);
 const q=api.cartilagePose(m.id,[0,-15,28],[1,0,0],state).p,a=(2*state.lift+3*state.closure)*Math.PI/180,ref=[0,5-20*Math.cos(a)-16*Math.sin(a),12-20*Math.sin(a)+16*Math.cos(a)];
 maxAnchor=Math.max(maxAnchor,Math.hypot(...q.map((x,k)=>x-ref[k])));
 for(let j=0;j<m.tri.length;j+=3)for(let k=0;k<3;k++){const a=m.tri[j+k]*3,b=m.tri[j+(k+1)%3]*3,d=v=>Math.hypot(v[a]-v[b],v[a+1]-v[b+1],v[a+2]-v[b+2]),r=d(v)/d(m.v);minEdge=Math.min(minEdge,r);maxEdge=Math.max(maxEdge,r);}
 cases++;
}
assert(maxAnchor<1e-8);assert(minVol>=.9&&maxVol<=1.1);assert(minEdge>=.5&&maxEdge<=1.6);
console.log('PASS airway V22',JSON.stringify({cases,minVol,maxVol,minEdge,maxEdge,maxAnchor}));
