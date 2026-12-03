// MP50c: exact existing disc solver on immutable pose snapshots.
importScripts('./disc-engine.js');
let models=null;
self.onmessage=({data:m})=>{
 try{
  if(m.kind!=='solve'||!Number.isSafeInteger(m.id)||!Array.isArray(m.keys))throw Error('Disc worker request');
  if(m.models){if(!Array.isArray(m.models)||m.models.length!==m.keys.length)throw Error('Disc worker inventory');models=m.models.map(q=>({v:q.v,tri:q.tri,pos:new Float32Array(q.v.length/4*3),restVolume:0,ratio:1}));}
  if(!models||models.length!==m.keys.length)throw Error('Disc worker uninitialized');
  const results=models.map((model,i)=>{
   const key=m.keys[i];if(!Array.isArray(key)||key.length!==24||!key.every(Number.isFinite))throw Error('Disc frame');
   model.frames=Array.from({length:2},(_,j)=>Array.from({length:4},(_,k)=>({now:key.slice(j*12+k*3,j*12+k*3+3)})));
   const data=AnatomyDiscs.vertices([model]);
   return {data,pos:model.pos.slice(),ratio:model.ratio,restVolume:model.restVolume};
  });
  const transfers=results.flatMap(q=>[q.data.buffer,q.pos.buffer]);self.postMessage({id:m.id,results},transfers);
 }catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}
};
