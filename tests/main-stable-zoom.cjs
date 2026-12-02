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
