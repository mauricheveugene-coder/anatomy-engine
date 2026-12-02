// Rest skeleton / knee ligament anchor adapter 0.1.0; read-only, mm.
function createSkeletonAdapter(bones,positions,indices,{revision,poseId='rest'}={}){
 if(!Array.isArray(bones)||!bones.length||!positions||positions.length%6||!indices||typeof revision!=='string'||!revision||poseId!=='rest')throw Error('Rest skeleton data required');
 const count=positions.length/6,issuedAudits=new WeakMap();
 function range(id){
 if(!Number.isInteger(id)||id<0||id>=bones.length)throw Error('Unknown bone');
 const b=bones[id],start=b[6],end=bones[id+1]?.[6]??count,first=b[4],last=first+b[5];
 if(![start,end,first,last].every(Number.isInteger)||start<0||end>count||end<=start||first<0||last>indices.length||last<=first||(last-first)%3)throw Error('Invalid bone range');
 return {start,end,first,last};
 }
 function extract(id){
 const r=range(id),vertices=[],tri=Array.from(indices.slice(r.first,r.last));
 for(let i=r.start;i<r.end;i++){const p=Array.from(positions.slice(i*6,i*6+3));if(!p.every(Number.isFinite))throw Error('Invalid bone coordinate');vertices.push(p);}
 if(!tri.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length))throw Error('Invalid local bone index');
 return {id:'bone:'+id,boneId:id,name:bones[id][0],kind:'skeleton',revision,vertices,tri};
 }
 function mapLandmark(id,point,{maxDistanceMm=.001,tieMm=1e-8}={}){
 if(!point||point.length!==3||!Array.from(point).every(Number.isFinite)||!Number.isFinite(maxDistanceMm)||maxDistanceMm<0||!Number.isFinite(tieMm)||tieMm<0)throw Error('Invalid anchor');
 const r=range(id);let best=Infinity,localIndices=[];
 for(let i=r.start;i<r.end;i++){const d=Math.hypot(...[0,1,2].map(k=>positions[i*6+k]-point[k]));if(d<best){best=d;}}
 for(let i=r.start;i<r.end;i++){const d=Math.hypot(...[0,1,2].map(k=>positions[i*6+k]-point[k]));if(d<=best+tieMm)localIndices.push(i-r.start);}
 return {ok:best<=maxDistanceMm,boneId:id,distanceMm:best,localIndices:best<=maxDistanceMm?localIndices:[]};
 }
 function kneePins(bands){
 if(!Array.isArray(bands)||!bands.length)throw Error('Knee bands required');
 const rows=[],pinsByBone={};for(const b of bands){if(!b||!Array.isArray(b.bones)||b.bones.length!==2||!b.A?.rest||!b.B?.rest)throw Error('Invalid knee band');
 for(const [end,anchor,bone] of [['A',b.A,b.bones[0]],['B',b.B,b.bones[1]]]){const mapped=mapLandmark(bone,anchor.rest);rows.push({id:b.id,side:b.side,end,...mapped});if(mapped.ok)pinsByBone[bone]=[...new Set([...(pinsByBone[bone]||[]),...mapped.localIndices])].sort((a,b)=>a-b);}
 }
 const audit={ok:rows.every(r=>r.ok),rows,pinsByBone,sourceRevision:revision,poseId,scope:'knee-bone-endpoints-only'};
 issuedAudits.set(audit,{ok:audit.ok,pinsByBone:Object.fromEntries(Object.entries(pinsByBone).map(([k,v])=>[k,v.slice()]))});return audit;
 }
 function reviewPatch(id,patch,audit){
 const mesh=extract(id),trusted=issuedAudits.get(audit),pins=trusted?.pinsByBone?.[id];
 if(!trusted?.ok||audit.sourceRevision!==revision||audit.poseId!==poseId||!Array.isArray(pins)||!pins.length)return {ok:false,reason:'missing-current-knee-anchor-audit'};
 if(!patch||!Array.isArray(patch.vertices)||patch.vertices.length!==mesh.vertices.length||!patch.tri||patch.tri.length!==mesh.tri.length||!mesh.tri.every((x,i)=>x===patch.tri[i]))return {ok:false,reason:'topology-changed'};
 if(!patch.vertices.every(p=>p&&p.length===3&&Array.from(p).every(Number.isFinite)))return {ok:false,reason:'invalid-patch'};
 if(pins.some(i=>!mesh.vertices[i]||mesh.vertices[i].some((x,k)=>x!==patch.vertices[i][k])))return {ok:false,reason:'knee-anchor-moved'};
 const changed=mesh.vertices.some((p,i)=>p.some((x,k)=>x!==patch.vertices[i][k]));
 return {ok:true,changed,sourceRevision:revision,poseId,requiresSdfRebuild:changed,requiresDependentReview:changed,scope:'knee-anchor-preservation-only'};
 }
 return {extract,mapLandmark,kneePins,reviewPatch};
}
function sdfRebuildPlan(boneIds,{manifest,embeddedIds,sourceRevision,targetRevision}){
 if(!Array.isArray(boneIds)||!boneIds.length||!boneIds.every(i=>Number.isInteger(i)&&i>=0)||!manifest?.regions||!Array.isArray(embeddedIds)||typeof sourceRevision!=='string'||!sourceRevision||typeof targetRevision!=='string'||!targetRevision||sourceRevision===targetRevision)throw Error('Invalid SDF rebuild request');
 const rows=[...new Set(boneIds)].map(id=>({boneId:id,embedded:embeddedIds.includes(id),regions:Object.entries(manifest.regions).filter(([,r])=>r.ids.includes(id)).map(([k])=>k)}));
 return {sourceRevision,targetRevision,rows,missing:rows.filter(r=>!r.embedded&&!r.regions.length).map(r=>r.boneId),requiresRegeneration:true,cacheClearOnlySufficient:false,readyForCommit:false};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSkeletonAdapter,sdfRebuildPlan};else globalThis.AnatomySculptSkeletonAdapter={createSkeletonAdapter,sdfRebuildPlan};
