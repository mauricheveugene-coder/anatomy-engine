(()=>{const modules={},cache={};
modules["./core"]=(module,exports,require)=>{
'use strict';
// Independent reduced-order prototype. SI units; synthetic parameters only.
function equilibrium(L,p,a=0,v=0){
 const c=Math.cos(p.pennation||0), lo=p.opt*0.4, hi=L/c;
 const evalAt=f=>{const r=f/p.opt, t=Math.max(0,(L-f*c)/p.slack-1), passive=Math.max(0,r-1), active=a*Math.exp(-((r-1)**2)/0.16)*Math.max(0.1,Math.min(1.5,1+v/p.opt));return {fiber:f,tendon:L-f*c,force:p.maxForce*p.stiffness*t*t,residual:p.maxForce*(p.stiffness*t*t-c*(active+4*passive*passive)),areaRatio:1/r};};
 if(hi<lo) throw Error('path shorter than minimum fiber length');
 let l=lo,h=hi; if(evalAt(l).residual<0||evalAt(h).residual>0) throw Error('equilibrium not bracketed');
 for(let i=0;i<60;i++){let m=(l+h)/2;if(evalAt(m).residual>0)l=m;else h=m;}
 return evalAt((l+h)/2);
}
function jointTorque(q, muscles){return muscles.reduce((s,m)=>{const L=m.length(q), d=(m.length(q+1e-5)-m.length(q-1e-5))/2e-5;return s-equilibrium(L,m.profile,m.activation).force*d;},0);}
module.exports={equilibrium,jointTorque};

};
modules["./ligament_core"]=(module,exports,require)=>{
'use strict';
// SI units. Local attachment coordinates supplied by anatomical registration.
const sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function ligament(a,b,va,vb,originA,originB,p){
 if(!(p.slack>0&&p.k>0&&p.toe>0&&p.damping>=0))throw Error('invalid parameters');
 const d=sub(b,a), L=Math.hypot(...d), e=Math.max(0,L-p.slack), u=L?mul(d,1/L):[0,0,0], rate=dot(sub(vb,va),u);
 const elastic=e<p.toe?p.k*e*e/(2*p.toe):p.k*(e-p.toe/2);
 const tension=e>0?Math.max(0,elastic+p.damping*rate*Math.min(1,e/p.toe)):0;
 const fa=mul(u,tension),fb=mul(fa,-1);
 return {L,tension,fa,fb,ta:cross(sub(a,originA),fa),tb:cross(sub(b,originB),fb)};
}
module.exports={ligament};

};
modules["./cartilage_core"]=(module,exports,require)=>{
'use strict';
// Reduced-order compressive contact, SI units; parameters require calibration.
function cartilage(gap,rate,p){
 if(![gap,rate,p.thickness,p.area,p.modulus,p.damping].every(Number.isFinite)||p.thickness<=0||p.area<=0||p.modulus<=0||p.damping<0)throw Error('invalid cartilage parameters');
 const compression=Math.max(0,p.thickness-gap),strain=compression/p.thickness;
 const pressure=compression?Math.max(0,p.modulus*strain*(1+strain)+p.damping*Math.max(0,-rate)):0;
 return {compression,strain,pressure,force:pressure*p.area,overload:strain>.3};
}
module.exports={cartilage};

};
modules["./joint_contact_core"]=(module,exports,require)=>{
'use strict';
const {cartilage}=require('./cartilage_core');
const {ligament}=require('./ligament_core');
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function jointContact(A,B,bands,contacts){
 let fa=[0,0,0],fb=[0,0,0],ta=[0,0,0],tb=[0,0,0];
 function accumulate(r){fa=add(fa,r.fa);fb=add(fb,r.fb);ta=add(ta,r.ta);tb=add(tb,r.tb);}
 for(const b of bands)accumulate(ligament(b.a,b.b,b.va,b.vb,A,B,b.p));
 for(const c of contacts){const d=sub(c.b,c.a),gap=Math.hypot(...d);if(gap<1e-12)throw Error('undefined contact direction');const u=mul(d,1/gap),rate=sub(c.vb,c.va).reduce((s,v,i)=>s+v*u[i],0),r=cartilage(gap,rate,c.p),f=mul(u,r.force);accumulate({fa:mul(f,-1),fb:f,ta:cross(sub(c.a,A),mul(f,-1)),tb:cross(sub(c.b,B),f)});}
 return {fa,fb,ta,tb};
}
module.exports={jointContact};

};
modules["./joint_muscle_core"]=(module,exports,require)=>{
'use strict';
const {jointContact}=require('./joint_contact_core');
const {equilibrium}=require('./core');
const sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function jointMuscle(A,B,bands,contacts,muscles){
 const r=jointContact(A,B,bands,contacts), parts=[];
 for(const m of muscles){const d=sub(m.b,m.a),L=Math.hypot(...d);if(!L)throw Error('zero muscle path');const p=equilibrium(L,m.profile,m.activation,m.velocity||0),fa=mul(d,p.force/L),fb=mul(fa,-1),ta=cross(sub(m.a,A),fa),tb=cross(sub(m.b,B),fb);for(const [k,v] of Object.entries({fa,fb,ta,tb}))for(let i=0;i<3;i++)r[k][i]+=v[i];parts.push(p);}
 return {...r,parts};
}
module.exports={jointMuscle};

};
modules["./shoulder_ligaments"]=(module,exports,require)=>{
'use strict';
const {ligament}=require('./ligament_core');
// Illustrative local coordinates in metres, NOT registered anatomical landmarks.
const bands=[['SGHL',[.008,.012,.018],[.006,.009,.021]],['MGHL',[.014,.016,0],[.009,.014,-.008]],['IGHL anterior',[.012,.013,-.018],[.013,.009,-.025]],['IGHL posterior',[-.012,.013,-.018],[-.013,.009,-.025]],['CHL',[.018,.005,.028],[.018,.005,.014]]];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
function pose(angle,shift=[0,0,0]){const c=Math.cos(angle),s=Math.sin(angle);return bands.map(([name,a,b])=>{const origin=[0,.035,0], q=[b[0],c*b[1]-s*b[2],s*b[1]+c*b[2]], z=[0,0,0];const slack=Math.hypot(...a.map((x,i)=>x-b[i]-origin[i]))*1.05;return {name,...ligament(add(a,shift),add(add(q,origin),shift),z,z,shift,add(origin,shift),{slack,k:1000,toe:.005,damping:2})};});}
module.exports={pose,bands};

};
modules["./layer_policy"]=(module,exports,require)=>{
'use strict';
// Render scheduling only. Physics is independent of visibility.
const layers=['bone','muscle','tendon','fascia','fat','skin'];
function schedule(state){
 const covered=state.skin?.visible && state.skin?.opaque && state.skin?.completeCoverage && !state.xray && !state.cutaway;
 return Object.fromEntries(layers.map(name=>{
 const s=state[name]||{};
 const draw=!!s.visible && s.inFrustum!==false && !(covered&&name!=='skin');
 return [name,{physics:true,draw,updateVisual:draw&&(s.dirty!==false||!s.wasDrawn)}];
 }));
}
module.exports={schedule,layers};

};
function require(n){if(!cache[n]){const m={exports:{}};modules[n](m,m.exports,require);cache[n]=m.exports;}return cache[n];}window.V6={jointMuscle:require("./joint_muscle_core").jointMuscle};})();
