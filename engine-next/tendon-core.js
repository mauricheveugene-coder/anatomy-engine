(()=>{'use strict';
function adaptiveTendon({del,bic,shoulderFlex,shoulderAbduction,elbowFlex},tp){
 const shoulder=Math.min(1,Math.hypot(shoulderFlex,shoulderAbduction)/180),elbow=Math.min(1,Math.abs(elbowFlex)/140);
 if(del){const f=tp.fraction,proximal=.009,distal=f-proximal,kA=48,kB=62;return {proximal,distal,kA,kB,k:f/(proximal/kA+distal/kB),maxA:.035,maxB:.03};}if(bic){const f=tp.fraction,proximal=f*.55,distal=f-proximal,kA=65,kB=75;return {proximal,distal,kA,kB,k:f/(proximal/kA+distal/kB),maxA:.035,maxB:.03};}
 const f=tp.fraction, proximal=f*(bic?.55:.5),distal=f-proximal;
 const kA=tp.k*(bic?.55:1)/(1+.65*shoulder),kB=tp.k*(bic?.48:1)/(1+.65*elbow);
 return {proximal,distal,kA,kB,k: f/(proximal/kA+distal/kB),maxA:bic?.16:.10,maxB:bic?.18:.10};
}

function independentTendon(A,B,H,map,phys){return (p,u)=>{const a=phys.proximalFraction,b=1-phys.distalFraction;if(u>=a&&u<=b)return null;const t=Math.max(0,Math.min(1,u<a?u/a:(1-u)/(1-b))),q=t*t*(3-2*t),C=map(u<a?A:B,p),D=map(H,p);return C.map((x,k)=>x+(D[k]-x)*q);};}
const api=Object.freeze({adaptiveTendon,independentTendon});if(typeof self!=='undefined')self.AnatomyTendonCore=api;else if(typeof window!=='undefined')window.AnatomyTendonCore=api;if(typeof module!=='undefined')module.exports=api;
})();
