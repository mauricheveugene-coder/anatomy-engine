// Native Sculpt adapters 0.1.0; renderer local indices, xyz+normal stride, world mm.
function boneSnapshot(bones,v,indices,id,revision){
 if(!Number.isInteger(id)||id<0||id>=bones.length||!revision||!v||v.length%6||!indices)throw Error('Invalid bone snapshot input');
 const b=bones[id],start=b[6],end=bones[id+1]?.[6]??v.length/6,first=b[4],count=b[5];
 if(![start,end,first,count].every(Number.isSafeInteger)||start<0||end<=start||end>v.length/6||first<0||count<=0||count%3||first+count>indices.length)throw Error('Invalid bone ranges');
 const vertices=Array.from({length:end-start},(_,i)=>Array.from(v.slice((start+i)*6,(start+i)*6+3))),tri=Array.from(indices.slice(first,first+count));
 if(!vertices.every(p=>p.every(Number.isFinite))||!tri.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length))throw Error('Invalid bone geometry');
 return {id:'bone:'+id,kind:'skeleton',revision,vertices,tri,boneId:id,name:b[0]};
}
function ligamentBonePins(bone,bands,{maxDistanceMm=.001}={}){
 if(!Number.isFinite(maxDistanceMm)||maxDistanceMm<0||maxDistanceMm>.1||!Array.isArray(bands))throw Error('Invalid anchor input');
 const pins=new Set(),unresolved=[],matched=[];
 for(const band of bands){
 if(!Array.isArray(band.bones)||band.bones.length!==2)throw Error('Invalid ligament bones');
 for(const [j,key] of ['A','B'].entries()){
 if(band.bones[j]!==bone.boneId)continue;
 if(key==='B'&&(band.softTissueEndpoint||Number.isFinite(band.cartilageWeight))){unresolved.push({id:band.id,endpoint:key,reason:'soft-tissue-endpoint'});continue;}
 const p=band[key]?.now;
 if(!p||p.length!==3||!Array.from(p).every(Number.isFinite)){unresolved.push({id:band.id,endpoint:key,reason:'missing-anchor'});continue;}
 let nearest=Infinity,ids=[];for(let i=0;i<bone.vertices.length;i++){const q=bone.vertices[i],d=Math.hypot(...q.map((x,k)=>x-p[k]));if(d<nearest)nearest=d;if(d<=maxDistanceMm)ids.push(i);}
 if(!ids.length){unresolved.push({id:band.id,endpoint:key,reason:'anchor-not-on-vertex',distanceMm:nearest});continue;}
 for(const i of ids)pins.add(i);matched.push({id:band.id,endpoint:key,vertices:ids,distanceMm:nearest});
 }}
 return {complete:unresolved.length===0,pins:[...pins].sort((a,b)=>a-b),matched,unresolved};
}
function sdfInvalidationPlan(manifest,boneId){
 if(!Number.isInteger(boneId)||boneId<0||!manifest?.regions)throw Error('Invalid SDF manifest');
 const regions=[];for(const [key,r] of Object.entries(manifest.regions)){if(!Array.isArray(r.ids)||!r.ids.every(Number.isInteger))throw Error('Invalid SDF region');if(r.ids.includes(boneId))regions.push(key);}
 return {boneId,regions,regionalCoverage:regions.length>0,requiresFieldRebuild:true,requiresLegacyFieldAudit:true,cacheClearAloneSufficient:false};
}
function createBoneReview({bone,bands,manifest}){
 const anchors=ligamentBonePins(bone,bands),plan=sdfInvalidationPlan(manifest,bone.boneId);
 function skeleton(c){if(c.target!==bone.id)return {ok:false,reason:'wrong-target'};const p=c.patch;if(!p||p.vertices.length!==bone.vertices.length||p.tri.length!==bone.tri.length||p.tri.some((x,i)=>x!==bone.tri[i])||!p.vertices.every(x=>x.length===3&&x.every(Number.isFinite)))return {ok:false,reason:'topology-changed'};return {ok:true,sourceRevision:c.sourceRevision,poseId:c.poseId};}
 function ligament(c){if(c.target!==bone.id||!anchors.complete)return {ok:false,reason:'unresolved-attachments'};if(anchors.pins.some(i=>!c.patch.vertices[i]||c.patch.vertices[i].some((x,k)=>x!==bone.vertices[i][k])))return {ok:false,reason:'attachment-moved'};return {ok:true,sourceRevision:c.sourceRevision,poseId:c.poseId};}
 // Old field data cannot authorize geometry edits; a future candidate-specific
 // field generator and validator must replace this conservative gate.
 function sdf(){return {ok:false,reason:'candidate-field-rebuild-required',plan};}
 return {anchors,plan,reviewers:{skeleton,ligament,sdf}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview};else globalThis.AnatomySculptNative={boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview};
