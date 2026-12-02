(()=>{'use strict';
const fascicleProfiles={anterior:{angles:[15],weights:[1]},middle:{angles:[-28,-18,0,18,28],weights:[.15,.22,.26,.22,.15]},posterior:{angles:[15],weights:[1]},biceps:{angles:[8],weights:[1]},triceps:{angles:[15,22],weights:[.5,.5]}};
// Reduced-order series elastic tendon / fascicle equilibrium. Parameters are provisional.
const tendonProfiles={anterior:{fraction:.10,k:14},middle:{fraction:.11,k:15},posterior:{fraction:.10,k:14},biceps:{fraction:.32,k:13},triceps:{fraction:.30,k:14}};

function equilibrium({role,restLength,length,activation,adaptive}){
 const profile=fascicleProfiles[role]||{angles:[0],weights:[1]},tp=tendonProfiles[role]||{fraction:.2,k:22};
 const pathRatio=Math.max(.35,Math.min(2.5,length/Math.max(1e-6,restLength)));
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const evaluate=(strain,detail=false)=>{const axial=clamp((pathRatio-tp.fraction*(1+strain))/(1-tp.fraction),.35,2.5);let force=0,ratio=0,activeLength=0,passive=0;const groups=detail?[]:null;for(let i=0;i<profile.angles.length;i++){const angle=profile.angles[i];const a=angle*Math.PI/180,c=Math.cos(a),q=Math.sin(a),r=Math.hypot(axial*c,q/Math.sqrt(axial)),fl=Math.exp(-(((r-1)/.45)**2)),fp=Math.min(1.5,Math.max(0,r-1)**2*3),w=profile.weights[i],tension=activation*fl+fp;force+=w*tension*c;ratio+=w*r;activeLength+=w*fl;passive+=w*fp;if(detail)groups.push({angle,weight:w,ratio:r,activeLength:fl,passive:fp,tension});}return detail?{axial,force,ratio,activeLength,passive,groups}:force;};
 let lo=0,hi=Math.min(adaptive.maxA*adaptive.kA/adaptive.k,adaptive.maxB*adaptive.kB/adaptive.k);for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(adaptive.k*mid<evaluate(mid))lo=mid;else hi=mid;}const tendonStrain=(lo+hi)/2,sol=evaluate(tendonStrain,true),ratio=sol.ratio;
 return {pathRatio,tendonStrain,sol};
}
function solve(input,prepared=null){
 const {role,restLength,length,activation,adaptive,prev=null,now}=input;
 const tp=tendonProfiles[role]||{fraction:.2,k:22},dt=prev?Math.max(.016,(now-prev.time)/1000):0,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const {pathRatio,tendonStrain,sol:base}=prepared||equilibrium(input),sol={...base,groups:base.groups.map(g=>({...g}))},ratio=sol.ratio;
 const velocity=prev&&dt<.5?clamp((ratio-prev.ratio)/dt,-3,3):0,velocityFactor=velocity<0?1/(1-.35*velocity):1+.25*velocity/(1+velocity),effectiveActivation=clamp(activation,0,1);let tension=0;for(const g of sol.groups){g.tension=effectiveActivation*g.activeLength*velocityFactor+g.passive;tension+=g.weight*g.tension;}
 const areaRatio=1/sol.axial,state={time:now,velocity,velocityFactor,length,restLength,pathRatio,ratio,activation:effectiveActivation,activeLength:sol.activeLength,passive:sol.passive,tension,areaRatio,radiusScale:Math.sqrt(areaRatio),groups:sol.groups,tendonStrain,tendonLength:restLength*tp.fraction*(1+tendonStrain),fibreAxialLength:restLength*(1-tp.fraction)*sol.axial,proximalFraction:adaptive.proximal,distalFraction:adaptive.distal,proximalStrain:tendonStrain*adaptive.k/adaptive.kA,distalStrain:tendonStrain*adaptive.k/adaptive.kB,proximalStiffness:adaptive.kA,distalStiffness:adaptive.kB,equilibriumResidual:adaptive.k*tendonStrain-sol.force};return state;
}

function tendonProfile(role){return {...(tendonProfiles[role]||{fraction:.2,k:22})};}
function key(input){const {role,restLength,length,activation,adaptive:a}=input;return JSON.stringify([role,restLength,length,activation,a.proximal,a.distal,a.kA,a.kB,a.k,a.maxA,a.maxB]);}
function createCache(limit=128){
 if(!Number.isInteger(limit)||limit<1||limit>512)throw Error('Invalid equilibrium cache size');
 const cache=new Map();let hits=0,misses=0,evicted=0;
 function solveCached(input){const k=key(input);let eq=cache.get(k);if(eq){hits++;cache.delete(k);}else{misses++;eq=equilibrium(input);}cache.set(k,eq);if(cache.size>limit){cache.delete(cache.keys().next().value);evicted++;}return solve(input,eq);}
 return {solve:solveCached,clear(){cache.clear();},stats(){return {entries:cache.size,limit,hits,misses,evicted};}};
}
const api=Object.freeze({solve,tendonProfile,equilibrium,createCache});if(typeof self!=='undefined')self.AnatomyMuscleCore=api;else if(typeof window!=='undefined')window.AnatomyMuscleCore=api;if(typeof module!=='undefined')module.exports=api;
})();
