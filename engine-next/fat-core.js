// Experimental passive subcutaneous tissue laboratory, using the existing XPBD solver.
// No new anatomical asset or assumption of measured adipose material constants.
(()=>{'use strict';
function create({rest,tets,invMass,sdf=null,edgeCompliance=.0001,volumeCompliance=0,contactMargin=0}){
 const xpbd=typeof AnatomyXPBD!=='undefined'?AnatomyXPBD:typeof module!=='undefined'?require('./xpbd-tissue.js'):null;
 if(!xpbd)throw Error('XPBD unavailable');
 const solver=xpbd.createXPBD(rest,tets,invMass,{edgeCompliance,passiveCompliance:edgeCompliance,volumeCompliance,activeWeights:new Float64Array(invMass.length),maxShortening:0,sdf,contactMargin,surfaceSamples:sdf?2:0,sweepSamples:sdf?2:0});
 let accepted=0,rejected=0;
 function step(anchors=[],dt=1/60){const r=solver.step(dt,{anchors,iterations:24,damping:.25,maxVolumeError:.03,activation:0});if(r.ok)accepted++;else rejected++;return r;}
 return Object.freeze({step,positions:()=>solver.positions.slice(),diagnostics:()=>({...solver.diagnostics(),accepted,rejected,experimental:true})});
}
const api=Object.freeze({create});if(typeof self!=='undefined')self.AnatomyFatCore=api;else if(typeof window!=='undefined')window.AnatomyFatCore=api;if(typeof module!=='undefined')module.exports=api;
})();
