// Shared protocol; no duplicated geometry algorithms.
function createSculptWorkerProtocol(F,G,R,A,S){
 let session=null,attachment=null,attachmentTri=null,attachmentCount=0;
 return function dispatch(type,payload={}){
   if(type==="sdf-preview"){if(!S)throw Error("SDF module unavailable");return S.rebuildSdfPreview(payload.mesh,F,G,payload.options);}
   if(type==="attachment-init"){
    attachment?.dispose();attachment=null;attachmentTri=null;attachmentCount=0;
    if(!A)throw Error("Attachment module unavailable");
    const result=A.createAttachmentSession(payload.bone,payload.pins,payload.options);
    if(!result.ok)return result;
    attachment=result;attachmentTri=payload.bone.tri.slice();attachmentCount=payload.bone.vertices.length;return {ok:true,revision:result.revision,protectedVertices:result.protectedVertices};
   }
   if(type==="attachment-preview"){if(!attachment)return {ok:false,reason:"not-initialized"};return attachment.preview(payload);}
   if(type==="attachment-preview-sparse"){if(!attachment)return {ok:false,reason:"not-initialized"};return attachment.previewSparse(payload);}
   if(type==="attachment-preview-packed"){
    if(!attachment)return {ok:false,reason:"not-initialized"};
    const xyz=payload.xyz;
    if(payload.sourceRevision!==attachment.revision||!(xyz instanceof Float64Array)||xyz.length!==attachmentCount*3)return {ok:false,reason:"invalid-patch"};
    const vertices=Array.from({length:attachmentCount},(_,i)=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]]);
    const result=attachment.preview({sourceRevision:payload.sourceRevision,vertices,tri:attachmentTri});
    if(!result.ok)return result;
    const out=new Float64Array(attachmentCount*3);for(let i=0;i<attachmentCount;i++)out.set(result.vertices[i],i*3);
    return {ok:true,previewOnly:true,sourceRevision:result.sourceRevision,xyz:out};
   }
   if(type==="attachment-dispose"){attachment?.dispose();attachment=null;attachmentTri=null;attachmentCount=0;return {ok:true};}
   if(type==="init"){session=null;const fit=F.createSurfaceFit(payload.reference,payload.referenceTri||payload.tri);const candidate=G.createSculptSession(fit,payload.vertices,payload.tri,payload.options);const baseline=fit.compare(payload.vertices,payload.tri);session=candidate;return {vertices:session.vertices,baseline};}
   if(type==="step"){if(!session)throw Error("Worker session is not initialized");const report=session.step(payload.maxMove??.1);return {report,vertices:report.ok?session.vertices:null};}
   if(type==="batch"){const job=payload.job;const fit=F.createSurfaceFit(job.reference,job.referenceTri||job.tri);return G.runSculptBatch([{...job,fit}],payload.settings)[0];}
   if(type==="remesh"){if(!R)throw Error("Remesh module unavailable");return R.smartRemesh(payload.vertices,payload.tri,payload.options);}
   throw Error("Unknown worker command");
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSculptWorkerProtocol};else globalThis.AnatomySculptProtocol={createSculptWorkerProtocol};
