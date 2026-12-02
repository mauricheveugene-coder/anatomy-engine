// Shared exact route cache, geometry packing and length diagnostics.
// Lengths are landmark polyline lengths, not measured tissue strains.
(()=>{'use strict';
function length(points){let sum=0;for(let i=1;i<points.length;i++)sum+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1],points[i][2]-points[i-1][2]);return sum;}
function create(){const states=new WeakMap();let scratch=new Float32Array(0),rebuilds=0,hits=0,allocations=0,packedBytes=0;
 function update(part,points,phase,build,reference=null){
  let s=states.get(part);if(!s){s={signature:new Float64Array(points.length*3+1),ready:false,reference:reference?length(reference):null};states.set(part,s);}
  if(s.signature.length!==points.length*3+1){s.signature=new Float64Array(points.length*3+1);s.ready=false;}
  let same=s.ready&&s.signature[s.signature.length-1]===phase,j=0;
  for(const p of points){if(p.length!==3||!p.every(Number.isFinite))throw Error('Invalid route point');for(const x of p){if(s.signature[j]!==x)same=false;j++;}}
  if(!Number.isFinite(phase))throw Error('Invalid route phase');
  if(same){hits++;return false;}
  const geometry=build();j=0;for(const p of points)for(const x of p)s.signature[j++]=x;s.signature[j]=phase;
  part.geometry=geometry;part.dirty=true;s.ready=true;rebuilds++;
  if(reference){const current=length(points);s.route={referenceMm:s.reference,currentMm:current,lengthRatio:s.reference>1e-8?current/s.reference:null};}
  return true;
 }
 function pack(mesh){const n=mesh.vertices.length*6;if(scratch.length<n){scratch=new Float32Array(n);allocations++;}for(let i=0;i<mesh.vertices.length;i++){scratch.set(mesh.vertices[i],i*6);scratch.set(mesh.normals[i],i*6+3);}packedBytes+=n*4;return scratch.subarray(0,n);}
 return {update,pack,route:part=>{const r=states.get(part)?.route;return r?{...r}:null;},stats:()=>({rebuilds,hits,allocations,scratchBytes:scratch.byteLength,packedBytes})};
}
function vascularRadius(e,t,pulse){const r=e.r0+(e.r1-e.r0)*t;return r*(1+(e.type==='artery'||e.type==='pulmonary-artery'?.035*pulse*Math.sin(Math.PI*t)**2:0));}
function nerveRadius(p,t){if(p.kind==='cord')return (5+.9*Math.exp(-Math.pow((t-.18)/.12,2))+.7*Math.exp(-Math.pow((t-.8)/.1,2)))*(1-.77*Math.pow(t,12));return p.r0+(p.r1-p.r0)*t;}
const api=Object.freeze({create,length,vascularRadius,nerveRadius});if(typeof self!=='undefined')self.AnatomyRouteCore=api;else if(typeof window!=='undefined')window.AnatomyRouteCore=api;if(typeof module!=='undefined')module.exports=api;
})();
