let F,G,P,R,A,send,subscribe;
if(typeof require==='function'&&typeof module!=='undefined'){
 const {parentPort}=require('node:worker_threads');
 F=require('./surface-fit.js');G=require('./geometry-guard.js');P=require('./sculpt-worker-protocol.js');R=require('./smart-remesh.js');A=require('./sculpt-native-adapters.js');
 send=(m,transfer=[])=>parentPort.postMessage(m,transfer);subscribe=fn=>parentPort.on('message',fn);
}else{
 importScripts('./surface-fit.js','./geometry-guard.js','./sculpt-worker-protocol.js','./smart-remesh.js','./sculpt-native-adapters.js');
 F=globalThis.AnatomySurfaceFit;G=globalThis.AnatomyGeometryGuard;P=globalThis.AnatomySculptProtocol;R=globalThis.AnatomySmartRemesh;A=globalThis.AnatomySculptNative;
 send=(m,transfer=[])=>self.postMessage(m,transfer);subscribe=fn=>self.addEventListener('message',e=>fn(e.data));
}
const dispatch=P.createSculptWorkerProtocol(F,G,R,A);
subscribe(m=>{try{const result=dispatch(m.type,m.payload);const transfer=result.ok?(m.type==='attachment-preview-packed'?[result.xyz.buffer]:m.type==='attachment-preview-sparse'?[result.indices.buffer,result.xyz.buffer]:[]):[];send({id:m.id,ok:true,result},transfer);}catch(e){send({id:m?.id,ok:false,error:String(e.message||e)});}});
