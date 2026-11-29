// Joint math helpers extracted unchanged from engine.js.
function boundedAngle(v,lo,hi){return Math.max(lo,Math.min(hi,Number.isFinite(v)?v:0));}
function shoulderFlexMax(abduction){return abduction<=0?180:abduction<90?180-124*abduction/90:56;}
function v6StepScalar(q,w,tau,dt,lo,hi){const nextW=Math.max(-2.4,Math.min(2.4,w+dt*(tau-1.8*w)/0.12));const raw=q+dt*nextW;return {q:Math.max(lo,Math.min(hi,raw)),w:raw<lo||raw>hi?0:nextW};}
