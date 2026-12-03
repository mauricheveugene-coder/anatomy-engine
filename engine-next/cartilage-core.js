// Experimental cartilage shell viscoelasticity; geometric strain, not clinical force.
(()=>{'use strict';
function step(state,load,dt){const {mesh:m,strain:s,pos:p}=state,n=m.baseVertexCount;dt=Math.max(0,Math.min(.1,Number(dt)||0));const fast=Math.exp(-dt/.18),slow=Math.exp(-dt/.65);let active=false,max=0;
 for(let i=0;i<n;i++){const raw=typeof load==='number'?load:load[i];const target=.22*Math.max(0,Math.min(1,Number(raw)||0));let q=target+(s[i]-target)*(target>s[i]?fast:slow);if(Math.abs(q-target)<1e-5)q=target;s[i]=q;max=Math.max(max,q);if(Math.abs(q-target)>1e-5)active=true;for(let k=0;k<3;k++){const a=i*3+k,b=(i+n)*3+k;p[a]=m.v[a];p[b]=m.v[a]+(m.v[b]-m.v[a])*(1-q);}}
 state.active=active;return {active,maxStrain:max};
}
const api=Object.freeze({step});if(typeof self!=='undefined')self.AnatomyCartilageCore=api;else if(typeof window!=='undefined')window.AnatomyCartilageCore=api;if(typeof module!=='undefined')module.exports=api;
})();
