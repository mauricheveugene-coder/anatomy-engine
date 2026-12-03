const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=new Function(fs.readFileSync(path.join(__dirname,'..','renderer.js'),'utf8')+'\nreturn AnatomyRenderer;')();
let id=0,draws=0;const jobs=new Map(),S=R.idleRefinement(fn=>{jobs.set(++id,fn);return id;},()=>{},()=>draws++);
S.arm(true);const stale=jobs.get(1);S.arm(true);stale();assert.equal(draws,0);assert.equal(S.pending(),true);
jobs.get(2)();jobs.get(2)();assert.equal(draws,1);assert.equal(S.pending(),false);S.arm(true);S.cancel();jobs.get(3)();assert.equal(draws,1);S.arm(false);assert.equal(S.pending(),false);
let cases=0;for(const mode of ['economy','balanced','iphone15pro','high']){const p=R.graphicsProfile(mode);for(const w of [320,393,852])for(const h of [260,500,852])for(const z of [.75,1]){const a=R.profilePixelQuality(w,h,p.dpr,.75,z,false,p),b=R.profilePixelQuality(w,h,p.dpr,1,z,true,p);assert(b>=a);assert(w*h*p.dpr*p.dpr*b*b<=p.idle+1e-6);cases++;}}
console.log('IDLE_REFINEMENT '+JSON.stringify({cases,draws,staleCanceled:true,budget:true}));
