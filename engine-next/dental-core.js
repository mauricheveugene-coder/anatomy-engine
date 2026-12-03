// Rigid tooth geometry, shared parent frames and reusable packed render buffer.
(()=>{'use strict';
function axes(frame){const o=frame[0].now,u=frame.slice(1).map(a=>a.now.map((v,k)=>v-o[k]));return [o,u];}
function transform(frame,p,normal=false){const [o,u]=axes(frame);return [0,1,2].map(k=>(normal?0:o[k])+p[0]*u[0][k]+p[1]*u[1][k]+p[2]*u[2][k]);}
function createCache(state){
 const data=new Float32Array(state.vertexCount*6),groups=[];let off=0,updates=0,hits=0,packedFloats=0;
 for(const group of state.groups.values()){const start=off;for(const t of group)off+=t.rest.length;groups.push({group,start,end:off,signature:null});}if(off!==data.length)throw Error('Dental layout mismatch');
 function update(){const ranges=[];for(const g of groups){const [o,u]=axes(g.group[0].frame),signature=[...o,...u.flat()];if(g.signature&&signature.every((x,k)=>x===g.signature[k])){hits++;continue;}let off=g.start;
 for(const t of g.group){const a=t.rest;for(let i=0;i<a.length;i+=6){for(let k=0;k<3;k++){data[off+k]=o[k]+u[0][k]*a[i]+u[1][k]*a[i+1]+u[2][k]*a[i+2];data[off+3+k]=u[0][k]*a[i+3]+u[1][k]*a[i+4]+u[2][k]*a[i+5];}off+=6;}}
 g.signature=signature;updates++;packedFloats+=g.end-g.start;if(g.end>g.start)ranges.push({start:g.start,end:g.end});}
 return {data,ranges};}
 return {update,stats:()=>({groups:groups.length,updates,hits,packedFloats,bufferBytes:data.byteLength})};
}
const api=Object.freeze({transform,createCache});if(typeof self!=='undefined')self.AnatomyDentalCore=api;else if(typeof window!=='undefined')window.AnatomyDentalCore=api;if(typeof module!=='undefined')module.exports=api;
})();
