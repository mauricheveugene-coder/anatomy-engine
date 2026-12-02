// Shared protocol; no duplicated geometry algorithms.
function createSculptWorkerProtocol(F,G,R){
 let session=null;
 return function dispatch(type,payload={}){
   if(type==="init"){session=null;const fit=F.createSurfaceFit(payload.reference,payload.referenceTri||payload.tri);const candidate=G.createSculptSession(fit,payload.vertices,payload.tri,payload.options);const baseline=fit.compare(payload.vertices,payload.tri);session=candidate;return {vertices:session.vertices,baseline};}
   if(type==="step"){if(!session)throw Error("Worker session is not initialized");const report=session.step(payload.maxMove??.1);return {report,vertices:report.ok?session.vertices:null};}
   if(type==="batch"){const job=payload.job;const fit=F.createSurfaceFit(job.reference,job.referenceTri||job.tri);return G.runSculptBatch([{...job,fit}],payload.settings)[0];}
   if(type==="remesh"){if(!R)throw Error("Remesh module unavailable");return R.smartRemesh(payload.vertices,payload.tri,payload.options);}
   throw Error("Unknown worker command");
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSculptWorkerProtocol};else globalThis.AnatomySculptProtocol={createSculptWorkerProtocol};
