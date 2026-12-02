const assert=require('node:assert/strict'),fs=require('node:fs');const R=new Function(fs.readFileSync(require('node:path').join(__dirname,'../renderer.js'),'utf8')+'\nreturn AnatomyRenderer;')();
let legacy=0,stable=0,frames=0;
for(const threshold of [1.1,1.6]){
 const state=R.adaptiveZoomState();let prior;
 for(let i=0;i<240;i++){const mag=threshold+(i%2?.005:-.005),q=R.resolutionScale(mag);if(prior!==undefined&&q!==prior)legacy++;prior=q;R.adaptiveZoomScale(state,mag);frames++;}
 stable+=state.switches;
}
assert.equal(stable,0);assert.equal(legacy,478);
const s=R.adaptiveZoomState();for(const [mag,expected] of [[.65,.75],[1.13,.75],[1.14,.875],[1.07,.875],[1.05,.75],[2,1],[1.55,1],[1.53,.875],[.65,.75]])assert.equal(R.adaptiveZoomScale(s,mag),expected);
assert.equal(R.adaptiveZoomScale(s,NaN),.75);
console.log('MAIN_STABLE_ZOOM '+JSON.stringify({frames,legacySwitches:legacy,stableSwitches:stable,largeZoomTransitions:true}));

let cases=0;for(const width of [320,393,430,852])for(const height of [260,500,700,844])for(const d of [1,2])for(const q of [.55,.75,.875,1])for(const z of [.75,1]){const v=R.mobilePixelQuality(width,height,d,q,z);assert(v<=q&&v>=Math.min(q,.55));assert.equal(R.mobilePixelQuality(width,height,d,q,z,true),q);const budget=z>=1?900000:650000;if(v>.5500001)assert(width*height*d*d*v*v<=budget+1e-6);cases++;}
const callbacks=[];let refinements=0;const idle=R.idleRefinement(fn=>{callbacks.push(fn);return callbacks.length-1;},()=>{},()=>refinements++);idle.arm(true);idle.arm(true);callbacks[0]();assert.equal(refinements,0);callbacks[1]();assert.equal(refinements,1);idle.arm(true);idle.cancel();callbacks[2]();assert.equal(refinements,1);assert.equal(idle.pending(),false);idle.arm(false);assert.equal(callbacks.length,3);
const q=R.mobilePixelQuality(393,700,2,1,1);console.log('MAIN_MOBILE_BUDGET '+JSON.stringify({cases,exampleBefore:393*700*4,exampleAfter:Math.round(393*700*4*q*q),idleRefinement:true,staleCanceled:true}));
