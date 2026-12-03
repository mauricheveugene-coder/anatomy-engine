const anatomyMp28eIndexedRanges=new WeakMap();
const anatomyMp28dRanges=new WeakMap();const anatomyMp28dStats={hits:0,misses:0,invalidations:0,occlusionBypasses:0};
const anatomyOrganUploadScratch=new WeakMap();
const anatomyMemoryBudgets=new WeakMap();
let anatomyMemoryOrganId=0;
// WebGL mesh preparation and shader initialization; original operations preserved.
// V155: gross external tissue appearance, not a histological or cutaway material.
// Parameters: highlight strength, highlight exponent, soft diffuse fill.
const anatomyOrganSurfaceV155=Object.freeze({
 'heart':[.15,30,.14],'right-lung':[.055,12,.20],'left-lung':[.055,12,.20],
 'liver':[.16,32,.14],'stomach':[.12,24,.18],'spleen':[.13,27,.16],
 'pancreas':[.055,14,.20],'right-kidney':[.14,30,.15],'left-kidney':[.14,30,.15],
 'right-adrenal':[.055,12,.20],'left-adrenal':[.055,12,.20],
 'gallbladder':[.13,28,.16],'bladder':[.11,22,.18],
 'right-ureter':[.085,20,.18],'left-ureter':[.085,20,.18],
 'esophagus':[.09,20,.18],'duodenum':[.12,24,.18],
 'small-intestine':[.14,28,.18],'colon':[.12,24,.18],'rectum':[.10,22,.18],
 'diaphragm':[.045,12,.20],'falciform':[.055,15,.20],
 'round-ligament':[.055,15,.20],'cystic-duct-stump':[.10,23,.18]
});
const anatomyOrganSurfaceLocationsV155=new WeakMap();
const anatomyOrganSurfaceOffV155=[0,0,0];
// V156: external-only procedural appearance. [pigment amplitude, bump slope, spatial scale].
const anatomyOrganDetailV156=Object.freeze({
 'heart':[.045,.055,1.10],'right-lung':[.085,.095,1.55],'left-lung':[.085,.095,1.55],
 'liver':[.045,.035,1.10],'stomach':[.055,.055,.95],'spleen':[.045,.045,1.25],
 'pancreas':[.075,.095,1.35],'right-kidney':[.040,.035,1.20],'left-kidney':[.040,.035,1.20],
 'right-adrenal':[.065,.070,1.40],'left-adrenal':[.065,.070,1.40],
 'gallbladder':[.035,.030,1.05],'bladder':[.045,.045,.95],
 'right-ureter':[.025,.025,1.35],'left-ureter':[.025,.025,1.35],
 'esophagus':[.040,.045,1.20],'duodenum':[.055,.055,1.15],
 'small-intestine':[.055,.055,1.15],'colon':[.055,.060,1.05],'rectum':[.045,.050,1.10],
 'diaphragm':[.045,.045,1.20],'falciform':[.035,.035,1.20],
 'round-ligament':[.035,.035,1.20],'cystic-duct-stump':[.035,.030,1.20]
});
const anatomyOrganDetailFallbackV156=[.035,.035,1.0];
const anatomyOrganDetailLocationsV156=new WeakMap();
// V159 hepatic surface: [tissue family, wet coat strength, pigmentation amplitude].
// Same indexed geometry, pose, draw calls, and vertex attributes; no external texture.
const anatomyHepaticMaterialV159=Object.freeze({
 liver:[1,.72,.16],gallbladder:[2,.62,.12],
 falciform:[3,.28,.08],'round-ligament':[3,.24,.065],'hepatic-falciform-v164':[3.1,.19,.035],'hepatic-round-v164':[3.2,.18,.035],'cystic-duct-stump':[2,.42,.085]
});
const anatomyHepaticLocationsV159=new WeakMap();
const anatomyHepaticFrameLocationsV160=new WeakMap();
const anatomyHepaticIdentityV160=[1,0,0,0,1,0,0,0,1];
function hepaticLocalFrameV160(frame){
 if(!frame||frame.length!==4||!frame.every(v=>v?.now?.length===3&&v.now.every(Number.isFinite)))return null;
 const o=frame[0].now,a=frame.slice(1).map(v=>v.now.map((x,k)=>x-o[k]));
 const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],dot=(u,v)=>u.reduce((s,x,k)=>s+x*v[k],0);
 const b=[cross(a[1],a[2]),cross(a[2],a[0]),cross(a[0],a[1])],det=dot(a[0],b[0]);
 if(!Number.isFinite(det)||Math.abs(det)<.01)return null;
 return {origin:o.slice(),basis:b.flatMap(v=>v.map(x=>x/det))};
}
const anatomyCameraViews=new WeakMap(),anatomyGeometryBounds=new WeakMap(),anatomyMeshChunks=new WeakMap(),anatomyChunkTrees=new WeakMap();
const AnatomyRenderer=Object.freeze({
 // Shared synchronous upload scratch: bufferData copies the view before returning.
 // One allocation per context, not per anatomical mesh or layer.
 uploadOrganPacked(gl,mesh){const n=mesh.vertices.length*6;let q=anatomyOrganUploadScratch.get(gl);if(!q){q={data:new Float32Array(0),allocations:0,uploads:0,bytes:0};anatomyOrganUploadScratch.set(gl,q);}let out;if(n>1048576){out=new Float32Array(n);q.allocations++;}else{if(q.data.length<n){q.data=new Float32Array(Math.min(1048576,Math.max(n,Math.ceil(q.data.length*1.5),1024)));q.allocations++;}out=q.data.subarray(0,n);}for(let i=0;i<mesh.vertices.length;i++){out.set(mesh.vertices[i],i*6);out.set(mesh.normals[i],i*6+3);}gl.bufferData(gl.ARRAY_BUFFER,out,gl.DYNAMIC_DRAW);q.uploads++;q.bytes+=out.byteLength;},
 // Hidden system GPU buffers are disposable; CPU geometry and audit state remain intact.
 organLayerResidency(gl,parts,visible,schedule=setTimeout,unschedule=clearTimeout){const manager=this.layerMemoryManager(schedule,unschedule,8000);let releasedBuffers=0;const resident=()=>parts.some(p=>p.vbo||p.ebo);const bytesNow=()=>parts.reduce((n,p)=>n+(p.vbo?(p.geometry?.vertices.length||0)*24:0)+(p.ebo?(p.geometry?.tri.length||0)*2:0),0);const release=()=>{if(visible()||gl.isContextLost?.())return 0;let bytes=0;for(const p of parts){if(p.vbo){gl.deleteBuffer(p.vbo);p.vbo=null;bytes+=(p.geometry?.vertices.length||0)*24;releasedBuffers++;}if(p.ebo){gl.deleteBuffer(p.ebo);p.ebo=null;bytes+=(p.geometry?.tri.length||0)*2;releasedBuffers++;}p.dirty=true;}return bytes;};this.memoryBudget(gl).register('organs:gpu:'+(++anatomyMemoryOrganId),{bytes:bytesNow,visible,release});return {observe(){manager.observe('layer',visible,resident,release);},stats:()=>({...manager.stats(),releasedBuffers,residentBuffers:parts.reduce((n,p)=>n+Number(!!p.vbo)+Number(!!p.ebo),0)})};},
 clearOrganUploadScratch(gl){const q=anatomyOrganUploadScratch.get(gl);if(!q)return 0;const bytes=q.data.byteLength;q.data=new Float32Array(0);return bytes;},
 organUploadStats(gl){const q=anatomyOrganUploadScratch.get(gl);return q?{allocations:q.allocations,uploads:q.uploads,bytes:q.bytes,scratchBytes:q.data.byteLength}:null;},
 beginCameraCull(gl,view,enabled=true){anatomyCameraViews.set(gl,{view,enabled,checked:0,rejected:0,rejectedTriangles:0,chunkChecks:0,chunkRejectedTriangles:0,chunkTreeNodes:0,chunkTreeAccepted:0,indexedCacheHits:0,indexedCacheMisses:0,deferredMeshes:0,deferredTriangles:0});},
 cameraCullStats(gl){const s=anatomyCameraViews.get(gl);return s?{enabled:s.enabled,checked:s.checked,rejected:s.rejected,rejectedTriangles:s.rejectedTriangles,chunkChecks:s.chunkChecks,chunkRejectedTriangles:s.chunkRejectedTriangles,chunkTreeNodes:s.chunkTreeNodes,chunkTreeAccepted:s.chunkTreeAccepted,indexedCacheHits:s.indexedCacheHits,indexedCacheMisses:s.indexedCacheMisses,deferredMeshes:s.deferredMeshes,deferredTriangles:s.deferredTriangles,organUpload:this.organUploadStats(gl),occlusion:s.occlusion?{sampled:s.occlusion.sampled,coveredTiles:s.occlusion.covered,cpuMs:s.occlusion.cpuMs,tests:s.occlusion.tests,rejectedTriangles:s.occlusion.rejectedTriangles}:null}:null;},
 packedBounds(data,stride=6,first=0,count=data.length/stride-first){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];if(!data||count<=0)return null;for(let i=first*stride,end=(first+count)*stride;i<end;i+=stride)for(let k=0;k<3;k++){const x=data[i+k];if(!Number.isFinite(x))return null;if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}return {lo,hi};},
 // Indexed bone ranges are conservative and preserve original triangle order and winding.
 // Partial indexed meshes: compute ranges lazily, cache only while posed geometry is current.
 // A balanced contiguous-range hierarchy keeps the original index order and material boundaries.
 // The tree is owned by the immutable posed chunk array, so old pose data can be collected.
 // Lightweight opt-in CPU stage profiler. No GPU synchronization or retained frame objects.
 // Exact rest-contact targets; bounded per-mesh LRU, no posed geometry is cached.
 restContactTargetCache(maxBytes=4*1024*1024){const entries=new Map();let bytes=0,hits=0,misses=0,evictions=0;function get(mesh,field,build){const payload=field.d,fit=mesh.fit,verts=mesh.v;let found=null;for(const [key,e] of entries){if(e.mesh===mesh&&e.field===field&&e.payload===payload&&e.fit===fit&&e.verts===verts){found=key;break;}}if(found){const e=entries.get(found);entries.delete(found);entries.set(found,e);hits++;return e.values;}misses++;const values=build();if(values.byteLength>maxBytes)return values;while(bytes+values.byteLength>maxBytes&&entries.size){const key=entries.keys().next().value;bytes-=entries.get(key).values.byteLength;entries.delete(key);evictions++;}entries.set({}, {mesh,field,payload,fit,verts,values});bytes+=values.byteLength;return values;}return {get,stats:()=>({bytes,hits,misses,evictions,entries:entries.size,maxBytes}),clear(){entries.clear();bytes=0;}};},
// MP41: rank exclusive layer CPU samples, without pretending these are GPU times or FPS.
 layerCostReport(work,frameBudgetMs=null){const layers=Object.entries(work).filter(([name,s])=>name.startsWith('layer:')&&Number.isFinite(s.meanMs)&&s.samples>0).map(([name,s])=>({name:name.slice(6),samples:s.samples,meanMs:s.meanMs,p95Ms:s.p95Ms,maxMs:s.maxMs,totalMs:s.totalMs,calls:s.calls})).sort((a,b)=>b.meanMs-a.meanMs||a.name.localeCompare(b.name));return {layers,heaviest:layers[0]?.name||null,frameBudgetMs:Number.isFinite(frameBudgetMs)&&frameBudgetMs>0?frameBudgetMs:null,scope:'exclusive CPU layer draw including geometry preparation and GL submission; not GPU or display FPS'};},
 // MP44: prove that every attachment in a two-frame elastic region still matches its packed geometry.
 packedFrameDependenciesMatch(meshes,cache){if(!cache?.data||!cache.meshes||!cache.keys||cache.meshes.length!==meshes.length)return false;for(let i=0;i<meshes.length;i++){const m=meshes[i],key=cache.keys[i];if(cache.meshes[i]!==m||!key||cache.lengths?.[i]!==m.tri.length*6||!m.frames)return false;let j=0;for(const frame of m.frames){for(const a of frame){if(!a.now||a.now.length!==3)return false;for(let k=0;k<3;k++){const x=a.now[k];if(!Number.isFinite(x)||!Object.is(x,key[j++]))return false;}}}if(j!==key.length)return false;}return true;},
 stageProfiler(clock=()=>performance.now(),capacity=120){const frames=[];let active=null,stamp=0;function begin(){active={};stamp=clock();}function mark(name){if(!active)return;const now=clock();active[name]=(active[name]||0)+Math.max(0,now-stamp);stamp=now;}function end(){if(!active)return;mark('finish');const total=Object.values(active).reduce((a,b)=>a+b,0);frames.push({...active,total});if(frames.length>capacity)frames.shift();active=null;}function stats(){const sorted=frames.map(f=>f.total).sort((a,b)=>a-b),stages={};for(const f of frames)for(const [k,v] of Object.entries(f))if(k!=='total')stages[k]=(stages[k]||0)+v;for(const k of Object.keys(stages))stages[k]/=frames.length;return {samples:frames.length,meanMs:sorted.length?sorted.reduce((a,b)=>a+b,0)/sorted.length:null,p95Ms:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,stagesMs:stages};}return {begin,mark,end,stats,clear(){frames.length=0;active=null;}};},
 cameraChunkTree(chunks){if(!chunks.length)return null;let root=anatomyChunkTrees.get(chunks);if(root)return root;const build=(start,end)=>{if(end-start===1){const c=chunks[start];return {first:c.first,count:c.count,bounds:c.bounds,left:null,right:null};}const mid=(start+end)>>1,left=build(start,mid),right=build(mid,end);let bounds=null;if(left.bounds&&right.bounds)bounds={lo:left.bounds.lo.map((v,k)=>Math.min(v,right.bounds.lo[k])),hi:left.bounds.hi.map((v,k)=>Math.max(v,right.bounds.hi[k]))};return {first:left.first,count:left.count+right.count,bounds,left,right};};root=build(0,chunks.length);anatomyChunkTrees.set(chunks,root);return root;},
 traverseCameraChunks(chunks,view){const ranges=[],p=view.projection||this.projection(view);let submitted=0,hidden=0,checked=0,nodes=0,accepted=0;const add=q=>{submitted+=q.count;const last=ranges[ranges.length-1];if(last&&last.first+last.count===q.first)last.count+=q.count;else ranges.push({first:q.first,count:q.count});};const visit=q=>{if(!q)return;nodes++;const leaf=!q.left;if(leaf)checked++;if(q.bounds){const b=this.projectBounds(q.bounds,view);if(!b.visible||this.cameraOccluded(q.bounds,view,q.count/3)){hidden+=q.count;return;}if(!view.cameraOcclusion&&Number.isFinite(b.minX)&&b.minX>=-2&&b.maxX<=p.w+2&&b.minY>=-2&&b.maxY<=p.h+2){if(!leaf)accepted++;add(q);return;}}if(leaf){add(q);return;}visit(q.left);visit(q.right);};visit(this.cameraChunkTree(chunks));return {ranges,submitted,hidden,checked,nodes,accepted};},
 cameraIndexedRanges(gl,bounds,first,count,getChunks){const all=()=>count?[{first,count}]:[],s=anatomyCameraViews.get(gl);if(!s?.enabled||!bounds||count<=384)return all();const p=s.view.projection||this.projection(s.view),b=this.projectBounds(bounds,s.view);if(!Number.isFinite(b.minX)||(!s.view.cameraOcclusion&&b.minX>=-2&&b.maxX<=p.w+2&&b.minY>=-2&&b.maxY<=p.h+2))return all();const chunks=getChunks();if(!chunks)return all();const result=this.traverseCameraChunks(chunks,s.view);s.chunkChecks+=result.checked;s.chunkTreeNodes+=result.nodes;s.chunkTreeAccepted+=result.accepted;s.chunkRejectedTriangles+=result.hidden/3;return result.ranges;},
 geometryRanges(gl,mesh){const s=anatomyCameraViews.get(gl),bounds=anatomyGeometryBounds.get(mesh),count=mesh.tri.length;if(!s?.enabled||!bounds||count<=384||s.view.cameraOcclusion)return this.geometryRangesUncached(gl,mesh);const p=s.view.projection||this.projection(s.view),key=[...p.x,...p.y,p.ox,p.oy,p.w,p.h],entry=anatomyMp28eIndexedRanges.get(mesh);if(entry&&entry.bounds===bounds&&entry.tri===mesh.tri&&entry.count===count&&entry.vertices===mesh.vertices&&key.every((v,i)=>Object.is(v,entry.key[i]))){s.indexedCacheHits++;s.chunkRejectedTriangles+=entry.rejected;return entry.ranges;}const before=s.chunkRejectedTriangles,ranges=this.geometryRangesUncached(gl,mesh);anatomyMp28eIndexedRanges.set(mesh,{bounds,tri:mesh.tri,vertices:mesh.vertices,count,key,ranges,rejected:s.chunkRejectedTriangles-before});s.indexedCacheMisses++;return ranges;},
 geometryRangesUncached(gl,mesh){const count=mesh.tri.length;return this.cameraIndexedRanges(gl,anatomyGeometryBounds.get(mesh),0,count,()=>{let chunks=anatomyMeshChunks.get(mesh);if(chunks)return chunks;chunks=[];for(let first=0;first<count;first+=384){const n=Math.min(384,count-first),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let valid=true;for(let j=first;j<first+n;j++){const v=mesh.vertices[mesh.tri[j]];for(let k=0;k<3;k++){const x=v?.[k];if(!Number.isFinite(x)){valid=false;break;}if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}if(!valid)break;}chunks.push({first,count:n,bounds:valid?{lo,hi}:null});}anatomyMeshChunks.set(mesh,chunks);return chunks;});},
 drawGeometryRanges(gl,mesh){let calls=0;for(const q of this.geometryRanges(gl,mesh)){gl.drawElements(gl.TRIANGLES,q.count,gl.UNSIGNED_SHORT,q.first*2);calls++;}return calls;},
 indexedCameraChunks(data,indices,first,count,base=0,triangles=128){const chunks=[],step=triangles*3;for(let start=first;start<first+count;start+=step){const n=Math.min(step,first+count-start);chunks.push({first:start,count:n,bounds:this.indexedBounds(data,indices,start,n,base)});}return chunks;},
 cameraBoneRanges(cache,id,pose,indices,bone,bounds,projected,view,enabled=true,materialize=null){const first=bone[4],count=bone[5],all=()=>({ranges:count?[{first,count}]:[],submitted:count,hidden:0,checked:0,reused:false});if(!enabled||!bounds||count<384||!projected||!Number.isFinite(projected.minX))return all();const p=view.projection||this.projection(view);if(projected.minX>=-2&&projected.maxX<=p.w+2&&projected.minY>=-2&&projected.maxY<=p.h+2)return all();let entry=cache.get(id),reused=entry?.bounds===bounds;if(!reused){if(materialize)materialize();entry={bounds,chunks:this.indexedCameraChunks(pose,indices,first,count,bone[6])};cache.set(id,entry);}const result=this.traverseCameraChunks(entry.chunks,view);return {...result,reused};},
 indexedBounds(data,indices,first,count,base=0,stride=6){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];if(!data||!indices||count<=0)return null;for(let j=first;j<first+count;j++){const i=(indices[j]+base)*stride;for(let k=0;k<3;k++){const x=data[i+k];if(!Number.isFinite(x))return null;if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}}return {lo,hi};},
 transformBounds(bounds,frame){if(!bounds)return null;const lo=frame[0].slice(),hi=frame[0].slice();for(let j=0;j<3;j++)for(let k=0;k<3;k++){const a=frame[j+1][k]*bounds.lo[j],b=frame[j+1][k]*bounds.hi[j];lo[k]+=Math.min(a,b);hi[k]+=Math.max(a,b);}return {lo,hi};},
 // Occluders must be actual submitted opaque triangles. Partial grids are valid;
 // uncovered tiles always fail open. No GPU readback or approximate depth proxy.
 buildCameraOcclusion(pose,indices,bones,submitted,view,{maxTriangles=900,maxMs=2.5,clock=()=>performance.now()}={}){const start=clock(),grid=this.occlusionGrid(view.w,view.h,8),p=view.projection||this.projection(view),z=this.depthProjection(view),dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;let sampled=0,covered=0;const candidates=submitted.filter(q=>q.count>=3).sort((a,b)=>b.area-a.area);for(const q of candidates){if(sampled>=maxTriangles||clock()-start>=maxMs)break;const step=Math.max(1,Math.ceil(q.count/3/150))*3;const point=j=>{const off=(bones[q.id][6]+indices[j])*6,x=pose[off],y=pose[off+1],zz=pose[off+2];return [p.ox+dot(p.x,x,y,zz),p.oy+dot(p.y,x,y,zz),z.offset+dot(z.axis,x,y,zz)];};for(let j=q.first;j<q.first+q.count&&sampled<maxTriangles;j+=step){if(clock()-start>=maxMs)break;this.rasterOccluder(grid,point(j),point(j+1),point(j+2));sampled++;}}for(const d of grid.depth)if(Number.isFinite(d))covered++;return {grid,z,sampled,covered,cpuMs:clock()-start,tests:0,rejectedTriangles:0};},
 attachCameraOcclusion(gl,view,coverage){const s=anatomyCameraViews.get(gl);if(!s?.enabled||!coverage?.covered)return false;const state={...coverage,tests:0,rejectedTriangles:0};s.occlusion=state;view.cameraOcclusion=state;return true;},
 cameraOccluded(bounds,view,triangles=0){const o=view?.cameraOcclusion;if(!o||!bounds)return false;const projected=this.projectBounds(bounds,view);if(!projected.visible)return false;o.tests++;if(!this.fullyOccluded(o.grid,projected,this.minDepth(bounds,o.z)))return false;o.rejectedTriangles+=triangles;return true;},
 // Pre-build culling is strictly frustum-only. Pose keys stay independent of camera state.
 deferTube(gl,part,key,points,radius,segments,sides,boundsFor,build){const s=anatomyCameraViews.get(gl);if(key===part.key)part.deferredGeometry=null;if(!s?.enabled||typeof boundsFor!=='function')return false;if(!part.cameraTube||part.cameraTube.key!==key){part.cameraTube={key,bounds:boundsFor(points,radius,segments),build};}const b=part.cameraTube.bounds;if(!b||this.projectBounds(b,s.view).visible){part.deferredGeometry=null;return false;}if(key!==part.key){part.deferredGeometry=()=>{part.geometry=build();part.key=key;part.dirty=true;part.deferredGeometry=null;};s.deferredMeshes++;s.deferredTriangles+=2*(segments+1)*sides;}return true;},
 cameraVisible(gl,bounds,triangles=0){const s=anatomyCameraViews.get(gl);if(!s?.enabled||!bounds)return true;s.checked++;if(this.projectBounds(bounds,s.view).visible&&!this.cameraOccluded(bounds,s.view,triangles))return true;s.rejected++;s.rejectedTriangles+=triangles;return false;},
 geometryVisible(gl,mesh){const s=anatomyCameraViews.get(gl);if(!s?.enabled||!mesh?.vertices)return true;let bounds=anatomyGeometryBounds.get(mesh);if(bounds===undefined){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let valid=mesh.vertices.length>0;for(const p of mesh.vertices){for(let k=0;k<3;k++){const x=p[k];if(!Number.isFinite(x)){valid=false;break;}if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}if(!valid)break;}bounds=valid?{lo,hi}:null;anatomyGeometryBounds.set(mesh,bounds);}return this.cameraVisible(gl,bounds,(mesh.tri?.length||0)/3);},
 intersectDrawRanges(runs,ranges){const out=[];let j=0;for(const r of runs){const end=r.first+r.count;while(j<ranges.length&&ranges[j].first+ranges[j].count<=r.first)j++;for(let k=j;k<ranges.length&&ranges[k].first<end;k++){const q=ranges[k],first=Math.max(r.first,q.first),last=Math.min(end,q.first+q.count);if(last>first)out.push({...r,first,count:last-first});}}return out;},
organDetailProfile(id){return (anatomyOrganDetailV156[id]||anatomyOrganDetailFallbackV156).slice();},
hepaticLocalFrame(frame){return hepaticLocalFrameV160(frame);},
hepaticMaterialProfile(id){return (anatomyHepaticMaterialV159[id]||anatomyOrganSurfaceOffV155).slice();},
organSurfaceProfile(id){return (anatomyOrganSurfaceV155[id]||[.08,20,.18]).slice();},
drawOrganSurface(gl,id,draw,frame=null){const loc=anatomyOrganSurfaceLocationsV155.get(gl),detail=anatomyOrganDetailLocationsV156.get(gl),hepatic=anatomyHepaticLocationsV159.get(gl),fl=anatomyHepaticFrameLocationsV160.get(gl),profile=anatomyHepaticMaterialV159[id];if(loc==null)return draw();try{gl.uniform3fv(loc,anatomyOrganSurfaceV155[id]||[.08,20,.18]);if(detail!=null)gl.uniform3fv(detail,anatomyOrganDetailV156[id]||anatomyOrganDetailFallbackV156);if(hepatic!=null)gl.uniform3fv(hepatic,profile||anatomyOrganSurfaceOffV155);if(profile&&fl){const f=hepaticLocalFrameV160(frame);if(fl.enabled!=null)gl.uniform1f(fl.enabled,f?1:0);if(fl.origin!=null)gl.uniform3fv(fl.origin,f?f.origin:anatomyOrganSurfaceOffV155);if(fl.basis!=null)gl.uniformMatrix3fv(fl.basis,false,f?f.basis:anatomyHepaticIdentityV160);}return draw();}finally{if(profile&&fl?.enabled!=null)gl.uniform1f(fl.enabled,0);if(hepatic!=null)gl.uniform3fv(hepatic,anatomyOrganSurfaceOffV155);if(detail!=null)gl.uniform3fv(detail,anatomyOrganSurfaceOffV155);gl.uniform3fv(loc,anatomyOrganSurfaceOffV155);}},

// Avoid iterable conversion and a JS callback for every byte of a large mesh.
// MP33: pose frames are registered eagerly, grid payloads are decoded only on access.
 lazySdfFields(rows,anchor,decode=x=>this.decodeBase64(x),lazy=true){const stats={fields:rows.length,decoded:0,decodedBytes:0};const fields=rows.map(([id,o,n,data])=>{const f={id,o,n,frame:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(id,p))};const read=()=>{const d=new Int16Array(decode(data).buffer);Object.defineProperty(f,'d',{value:d,writable:true,enumerable:true,configurable:true});stats.decoded++;stats.decodedBytes+=d.byteLength;return d;};Object.defineProperty(f,'d',{get:read,enumerable:true,configurable:true});if(!lazy)read();return f;});return {fields,stats:()=>({...stats,pending:stats.fields-stats.decoded})};},
decodeBase64(s){if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(s);const binary=atob(s),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes;},
// Bound simultaneous response parsing, preserve source order and atomic caller commit.
async loadJsonBatch(urls,{fetcher=fetch,limit=2,yieldTask=()=>new Promise(r=>setTimeout(r,0))}={}){if(!Number.isInteger(limit)||limit<1)throw Error('Invalid load limit');const values=new Array(urls.length);let next=0,failure=null;async function worker(){while(!failure&&next<urls.length){const i=next++;try{const response=await fetcher(urls[i]);if(!response.ok)throw Error('Articular data '+response.status);values[i]=await response.json();await yieldTask();}catch(e){failure=e;}}}await Promise.all(Array.from({length:Math.min(limit,urls.length)},()=>worker()));if(failure)throw failure;return values;},
// C20: conservative posed AABB culling; shader projection exactly matches createProgram.
bonePoseBounds(vertices,bones,i){const b=bones[i],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],end=i+1<bones.length?bones[i+1][6]*6:vertices.length;for(let p=b[6]*6;p<end;p+=6)for(let k=0;k<3;k++){const x=vertices[p+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}return {lo,hi};},
 posedBounds(vertices,bones){return bones.map((_,i)=>this.bonePoseBounds(vertices,bones,i));},
 // The union includes bones returning to rest, not only the current motion.
 skeletonPosePlan(bones,length,previous,current){if(!previous)return {ids:null,ranges:null,bytes:length*4};const ids=[],ranges=[];let total=0;for(let i=0;i<bones.length;i++){if(!previous[i]&&!current[i])continue;ids.push(i);const start=bones[i][6]*6,end=i+1<bones.length?bones[i+1][6]*6:length;if(end<=start)continue;total+=end-start;const last=ranges[ranges.length-1];if(last&&last.end===start)last.end=end;else ranges.push({start,end});}if(total>length*.65||ranges.length>32)return {ids,ranges:null,bytes:length*4};return {ids,ranges,bytes:total*4};},
 refitPoseBounds(vertices,bones,previous,ids){if(!previous||ids===null)return this.posedBounds(vertices,bones);if(!ids.length)return previous;const next=previous.slice();for(const id of ids)next[id]=this.bonePoseBounds(vertices,bones,id);return next;},
projection(view){const {a,pitch,roll,f,s,w,h,mag,panX,panY}=view,ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),k=f*s*mag;const X=[ca,sa,0],Y=[sa*sp,-ca*sp,cp],bx=100*sa,by=-782.895*cp-100*ca*sp;return {x:X.map((v,i)=>k*(v*cr-Y[i]*sr)),y:X.map((v,i)=>-k*(v*sr+Y[i]*cr)),ox:w/2+panX+k*(bx*cr-by*sr),oy:h/2+panY+.44*mag*h-k*(bx*sr+by*cr+853.375),w,h};},
projectBounds(bounds,view){const p=view.projection||this.projection(view),{lo,hi}=bounds;let minX=p.ox,maxX=p.ox,minY=p.oy,maxY=p.oy;for(let i=0;i<3;i++){const a=p.x[i]*lo[i],b=p.x[i]*hi[i],c=p.y[i]*lo[i],d=p.y[i]*hi[i];minX+=Math.min(a,b);maxX+=Math.max(a,b);minY+=Math.min(c,d);maxY+=Math.max(c,d);}if(![minX,maxX,minY,maxY].every(Number.isFinite))return {visible:true,pixelSpan:Infinity};return {visible:maxX>=-2&&minX<=p.w+2&&maxY>=-2&&minY<=p.h+2,pixelSpan:Math.max(maxX-minX,maxY-minY),minX,maxX,minY,maxY};},
// Compare final post-contact Float32 positions; unchanged faces retain exact normals.
 musclePackedMatches(pos,faces,out,off){if(off<0||off+faces.length*6>out.length)return false;for(let i=0;i<faces.length;i++,off+=6){const q=faces[i]*3;if(!Object.is(out[off],pos[q])||!Object.is(out[off+1],pos[q+1])||!Object.is(out[off+2],pos[q+2]))return false;}return true;},
 packMuscleTriangles(pos,faces,out,off){for(let i=0;i<faces.length;i+=3){const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;for(let k=0;k<3;k++){const q=faces[i+k]*3;out[off++]=pos[q];out[off++]=pos[q+1];out[off++]=pos[q+2];out[off++]=nx;out[off++]=ny;out[off++]=nz;}}return off;},
 tendonVertexMask(points,del){const out=new Float32Array(points.length/4);for(let i=0;i<out.length;i++){const w=Math.max(0,Math.min(1,points[i*4+3])),d=Math.min(w,1-w),width=del?(w<.5?.009:.075):.23,t=Math.max(0,Math.min(1,(width-d)/(width-(del?.001:.055))));out[i]=t*t*t*(10+t*(-15+6*t));}return out;},
 resolutionScale(mag){return mag<1.10?.75:mag<1.6?.875:1;},
// Keep render-target dimensions stable near pinch-zoom thresholds.
adaptiveZoomState(){return {band:null,switches:0};},
adaptiveZoomScale(state,mag){if(!Number.isFinite(mag))return [.75,.875,1][state.band??0];const old=state.band;let band=old;if(band===null)band=mag<1.10?0:mag<1.6?1:2;else{while(band<2&&mag>=[1.14,1.66][band])band++;while(band>0&&mag<[1.06,1.54][band-1])band--;}if(old!==null&&old!==band)state.switches++;state.band=band;return [.75,.875,1][band];},
// Mobile drawing-buffer budget. Keep mesh LOD and overlay independent.
// Graphics profiles are independent of anatomy and use viewport class, not model identification.
 graphicsProfile(mode='auto',device={}){const mobile=!!device.touch&&Math.min(device.width||Infinity,device.height||Infinity)<=600,iphoneClass=mobile&&Math.min(device.width,device.height)===393&&Math.max(device.width,device.height)===852&&device.dpr>=3&&/iPhone/.test(device.ua||'');const profiles={economy:{active:420000,zoom:600000,idle:850000,dpr:1.75},balanced:{active:650000,zoom:900000,idle:1400000,dpr:2},iphone15pro:{active:650000,zoom:900000,idle:1500000,dpr:2.5},high:{active:1000000,zoom:1400000,idle:2200000,dpr:3}};const id=Object.hasOwn(profiles,mode)?mode:iphoneClass?'iphone15pro':'balanced';return {id,mode:Object.hasOwn(profiles,mode)?mode:'auto',mobile,...profiles[id]};},
 // Session-local calibration: only continuous camera motion is sampled.
 graphicsCalibration(){return {factor:1,last:null,ema:0,cadence:0,samples:0,slow:0,fast:0,changes:0,changedAt:-Infinity};},
 calibrateGraphics(state,now,cpuMs,continuous){if(!continuous||!Number.isFinite(now)||!Number.isFinite(cpuMs)||cpuMs<0){state.last=null;state.samples=state.slow=state.fast=0;return state.factor;}const dt=state.last===null?0:now-state.last;state.last=now;if(dt<4||dt>100){state.samples=state.slow=state.fast=0;return state.factor;}state.ema=state.samples?state.ema*.85+cpuMs*.15:cpuMs;state.cadence=state.samples?state.cadence*.85+dt*.15:dt;state.samples++;if(state.samples<12)return state.factor;if(state.ema>14){state.slow++;state.fast=0;}else if(state.ema<7&&state.cadence<19){state.fast++;state.slow=0;}else{state.slow=state.fast=0;}let next=state.factor;if(state.slow>=12&&now-state.changedAt>=1000)next=Math.max(.65,Math.round((state.factor-.10)*100)/100);else if(state.fast>=90&&now-state.changedAt>=3000)next=Math.min(1.2,Math.round((state.factor+.05)*100)/100);if(next!==state.factor){state.factor=next;state.changes++;state.changedAt=now;state.slow=state.fast=0;}return state.factor;},
 // MP32: sustained performance pressure, not a temperature measurement.
 sustainedLoadState(){return {level:0,last:null,cap:null,cpu:0,cadence:0,slowMs:0,fastMs:0,changes:0,changedAt:-Infinity,samples:0};},
 sustainedLoadUpdate(state,now,cpuMs,cap=60){
  if(!Number.isFinite(now)||!Number.isFinite(cpuMs)||cpuMs<0||!Number.isFinite(cap)||cap<=0){state.last=null;state.slowMs=state.fastMs=state.samples=0;return state.level;}
  if(state.cap!==cap){state.cap=cap;state.last=null;state.slowMs=state.fastMs=state.samples=0;}
  const dt=state.last===null?0:now-state.last;state.last=now;const interval=1000/cap;
  if(dt<4||dt>Math.max(100,interval*3)){state.slowMs=state.fastMs=state.samples=0;return state.level;}
  const a=state.samples?Math.min(1,dt/500):1;state.cpu+=(cpuMs-state.cpu)*a;state.cadence+=(dt-state.cadence)*a;state.samples++;
  const slow=state.cpu>interval*.84||state.cadence>interval*1.25,fast=state.cpu<Math.min(9,interval*.45)&&state.cadence<interval*1.10;
  state.slowMs=slow?state.slowMs+dt:0;state.fastMs=fast?state.fastMs+dt:0;
  let next=state.level;if(state.slowMs>=3000&&now-state.changedAt>=4000)next=Math.min(2,state.level+1);else if(state.fastMs>=12000&&now-state.changedAt>=12000)next=Math.max(0,state.level-1);
  if(next!==state.level){state.level=next;state.changes++;state.changedAt=now;state.slowMs=state.fastMs=0;state.samples=0;}
  return state.level;
 },
 sustainedLoadProfile(base,calibrated,state){const factor=[1,.80,.65][state.level]||1;if(!state.level)return calibrated;return {...calibrated,active:Math.min(calibrated.active,Math.round(base.active*factor)),zoom:Math.min(calibrated.zoom,Math.round(base.zoom*factor)),idle:Math.min(calibrated.idle,Math.round(base.idle*factor))};},
 calibratedProfile(profile,state){return {...profile,active:Math.round(profile.active*state.factor),zoom:Math.round(profile.zoom*state.factor),idle:profile.idle};},
 profilePixelQuality(w,h,d,quality,zoomQuality,idle,profile){if(![w,h,d,quality,zoomQuality].every(Number.isFinite)||w<=0||h<=0||d<=0)return quality;const budget=idle?profile.idle:zoomQuality>=1?profile.zoom:profile.active;return Math.min(quality,Math.sqrt(budget/(w*h*d*d)));},
 mobilePixelQuality(w,h,d,quality,zoomQuality,idle=false){if(idle||![w,h,d,quality,zoomQuality].every(Number.isFinite)||w<=0||h<=0||d<=0)return quality;const budget=zoomQuality>=1?900000:650000;return Math.min(quality,Math.max(.55,Math.sqrt(budget/(w*h*d*d))));},
// One deferred refinement; stale callbacks cannot redraw after another interaction.
// Delayed eviction of derived layer resources only; never evict anatomical inputs.
 // Latest-state render scheduler; no continuous loop when the scene is clean.
 frameScheduler(request,cancel,draw,limit,blocked){let token=null,dirty=false,last=-Infinity,next=-Infinity,previousFps=null,epoch=0;const stats={requests:0,draws:0,coalesced:0,skippedVsync:0,canceled:0};function reset(){last=next=-Infinity;previousFps=null;}function queue(){if(token!==null||!dirty)return;const id=epoch;token=request(now=>{if(id!==epoch)return;token=null;if(blocked()){dirty=false;reset();return;}if(!dirty)return;const fps=limit(),interval=fps>0?1000/fps:0;if(fps!==previousFps||now-last>Math.max(100,interval*3)){next=now;previousFps=fps;}if(interval&&now<next-.75){stats.skippedVsync++;queue();return;}dirty=false;last=now;if(interval){next+=interval;if(next<=now-.75)next=now+interval;}else next=now;stats.draws++;draw(now);if(dirty)queue();});}return {invalidate(){stats.requests++;if(blocked())return;if(dirty)stats.coalesced++;dirty=true;queue();},stop(){epoch++;if(token!==null){cancel(token);stats.canceled++;}token=null;dirty=false;reset();},pending:()=>dirty||token!==null,stats:()=>({...stats,pending:dirty||token!==null})};},
 // MP45a: soft shared budget for measured derived resources; never evict visible or protected state.
 memoryBudget(gl){let budget=anatomyMemoryBudgets.get(gl);if(budget)return budget;
 const entries=new Map();let limit=64*1024*1024,graceMs=0,emergencyRatio=1,checks=0,releases=0,releasedBytes=0,peakBytes=0,errors=0,emergencyReleases=0;
 const valid=n=>Number.isFinite(n)&&n>=0?n:0;
 const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
 function observe(now=clock()){for(const e of entries.values()){if(!e.release)continue;if(e.visible())e.hiddenAt=null;else if(e.hiddenAt===null)e.hiddenAt=now;}}
 function sample(now=clock()){return [...entries].map(([key,e])=>({key,bytes:valid(e.bytes()),protected:!e.release||e.visible(),warmUntil:e.hiddenAt===null?now+graceMs:e.hiddenAt+graceMs}));}
 function snapshot(rows,now=clock()){rows=rows||sample(now);const total=rows.reduce((n,r)=>n+r.bytes,0),protectedBytes=rows.reduce((n,r)=>n+(r.protected?r.bytes:0),0),warm=rows.filter(r=>!r.protected&&r.bytes>0&&r.warmUntil>now);return {scope:'tracked derived CPU/GPU bytes and regional SDF; not process RSS',limitBytes:limit,emergencyLimitBytes:limit*emergencyRatio,graceMs,totalBytes:total,protectedBytes,warmBytes:warm.reduce((n,r)=>n+r.bytes,0),overBudgetBytes:Math.max(0,total-limit),nextCheckMs:total>limit&&warm.length?Math.max(1,Math.ceil(Math.min(...warm.map(r=>r.warmUntil))-now)):null,peakBytes,checks,releases,releasedBytes,errors,emergencyReleases,resources:rows.map(({warmUntil,...r})=>({...r,warm:!r.protected&&warmUntil>now}))};}
 budget={register(key,entry){if(entries.has(key))throw Error('Duplicate memory resource '+key);entries.set(key,{...entry,hiddenAt:null});},setLimit(n){if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid memory budget');limit=n;},setPolicy({graceMs:delay=0,emergencyRatio:ratio=1}={}){if(!Number.isFinite(delay)||delay<0||!Number.isFinite(ratio)||ratio<1)throw Error('Invalid memory policy');graceMs=delay;emergencyRatio=ratio;},observe,stats:()=>snapshot(),enforce(now=clock()){checks++;observe(now);let rows=sample(now),total=rows.reduce((n,r)=>n+r.bytes,0);peakBytes=Math.max(peakBytes,total);if(total<=limit||gl.isContextLost?.())return snapshot(rows,now);
 const eligible=rows.filter(r=>!r.protected&&r.bytes>0).sort((a,b)=>b.bytes-a.bytes);
 function reclaim(r,emergency){const e=entries.get(r.key);if(e.visible())return;try{const before=valid(e.bytes());e.release();const after=valid(e.bytes()),freed=Math.max(0,before-after);if(freed){releases++;releasedBytes+=freed;if(emergency)emergencyReleases++;}total+=after-before;}catch(error){errors++;}}
 for(const r of eligible){if(total<=limit)break;if(r.warmUntil<=now)reclaim(r,false);}
 for(const r of eligible){if(total<=limit*emergencyRatio)break;if(r.warmUntil>now)reclaim(r,true);}
 return snapshot(sample(now),now);}};anatomyMemoryBudgets.set(gl,budget);return budget;},
 layerMemoryManager(schedule,unschedule,delay=8000){const timers=new Map();let releases=0,releasedBytes=0,cancels=0;function cancel(key){const q=timers.get(key);if(!q)return;timers.delete(key);unschedule(q.timer);cancels++;}function observe(key,visible,resident,release){if(visible()||!resident()){cancel(key);return;}if(timers.has(key))return;const q={timer:null};timers.set(key,q);q.timer=schedule(()=>{if(timers.get(key)!==q)return;timers.delete(key);if(visible()||!resident())return;const bytes=release();if(bytes>0){releases++;releasedBytes+=bytes;}},delay);}return {observe,cancel,stats:()=>({pending:[...timers.keys()],releases,releasedBytes,cancels})};},
 idleRefinement(schedule,unschedule,refine,delay=450){let timer=null,revision=0;function cancel(){revision++;if(timer!==null){unschedule(timer);timer=null;}}function arm(needed){cancel();if(!needed)return;const id=revision;timer=schedule(()=>{if(id!==revision)return;timer=null;revision++;refine();},delay);}return {arm,cancel,pending:()=>timer!==null};},
// On-demand renderer: measure only consecutive active frames, never idle gaps.
adaptiveState(){return {factor:1,last:0,ema:0,slow:0,fast:0,changedAt:-Infinity,samples:0};},
updateAdaptive(state,now,targetFps=60){const dt=state.last?now-state.last:0;state.last=now;if(dt<5||dt>200){state.ema=0;state.slow=state.fast=state.samples=0;return state.factor;}state.ema=state.samples?state.ema*.85+dt*.15:dt;state.samples++;if(state.samples<8)return state.factor;const cadence=60/Math.max(1,targetFps);if(state.ema>23*cadence){state.slow++;state.fast=0;}else if(state.ema<18.5*cadence){state.fast++;state.slow=0;}else{state.slow=state.fast=0;}if(state.slow>=10&&now-state.changedAt>=700){state.factor=Math.max(.70,Math.round((state.factor-.10)*100)/100);state.changedAt=now;state.slow=state.fast=0;}else if(state.fast>=45&&now-state.changedAt>=1400){state.factor=Math.min(1,Math.round((state.factor+.05)*100)/100);state.changedAt=now;state.slow=state.fast=0;}return state.factor;},
// LOD data is tied to exact source coordinates/indices. Invalid data fails closed to LOD0.
lodFingerprint(raw,ix){let h=2166136261;for(const s of [raw,ix])for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16);},
loadBoneLods(gl,data,raw,ix,bones,vertexCount,ext){if(data?.format!=='anatomy-bone-lod-v1'||data.fingerprint!==this.lodFingerprint(raw,ix)||data.boneCount!==bones.length||data.entries?.length!==bones.length)throw Error('LOD source mismatch');const out=bones.map((b,i)=>{const entry=data.entries[i],n=(i+1<bones.length?bones[i+1][6]:vertexCount)-b[6];if(entry.id!==i||entry.originalCount!==b[5]||entry.levels?.length!==3)throw Error('LOD metadata');return entry.levels.map(l=>{if(!l)return null;if(!Number.isFinite(l.errorMm)||l.errorMm<0||l.errorMm>12||!Number.isInteger(l.count)||l.count%3||l.count<12||l.count>=b[5])throw Error('LOD dimensions');const arr=new Uint16Array(this.decodeBase64(l.indices).buffer);if(arr.length!==l.count||arr.some(x=>x>=n))throw Error('LOD indices');return {errorMm:l.errorMm,count:l.count,arr};});});const buffers=[];for(let level=0;level<3;level++){let offset=0;const len=out.reduce((s,e)=>s+(e[level]?.count||0),0),all=ext?new Uint32Array(len):new Uint16Array(len);out.forEach((levels,i)=>{const l=levels[level];if(!l)return;l.offset=offset;if(ext){for(let j=0;j<l.count;j++)all[offset+j]=l.arr[j]+bones[i][6];}else all.set(l.arr,offset);offset+=l.count;delete l.arr;});const buffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,all,gl.STATIC_DRAW);buffers.push(buffer);}return {entries:out,buffers};},
// MP31: error measured in actual framebuffer pixels, not nominal DPR.
 boneLodPixelScale(f,s,mag,w,h,cw,ch){if(![f,s,mag,w,h,cw,ch].every(Number.isFinite)||w<=0||h<=0||cw<=0||ch<=0)return Infinity;return Math.abs(f*s*mag)*Math.max(cw/w,ch/h);},
 chooseBoneLodAdaptive(levels,pixelsPerMm,span,mag,selected,previous=0){if(!levels||selected||!Number.isFinite(pixelsPerMm)||pixelsPerMm<0||!Number.isFinite(span)||!Number.isFinite(mag)||mag>=2.5||span>=180)return 0;let best=0,bestCount=Infinity;for(let i=0;i<levels.length;i++){const l=levels[i];if(!l||!Number.isFinite(l.errorMm)||l.errorMm<0||!Number.isFinite(l.count))continue;const limit=previous===i+1?.80:.65;if(l.errorMm*pixelsPerMm<=limit&&l.count<bestCount){best=i+1;bestCount=l.count;}}return best;},
 chooseBoneLod(levels,pixelsPerMm,span,mag,selected,previous=0){if(!levels||selected||mag>=2.5||span>=180)return 0;const limit=previous>0?0.80:0.65;let best=0,bestCount=Infinity;for(let i=0;i<levels.length;i++){const l=levels[i];if(l&&l.errorMm*pixelsPerMm<=limit&&l.count<bestCount){best=i+1;bestCount=l.count;}}return best;},
// Partial buffer writes use float offsets, not vertices or bytes. The ranges
// must be sorted, disjoint and aligned to the packed triangle stride.
uploadPlan(length,previousLength,ranges){if(!Array.isArray(ranges)||length!==previousLength)return null;const merged=[];let total=0,last=0;for(const range of ranges){const {start,end}=range;if(!Number.isInteger(start)||!Number.isInteger(end)||start<last||start>=end||end>length||start%18||end%18)return null;total+=end-start;const prior=merged[merged.length-1];if(prior&&prior.end===start)prior.end=end;else merged.push({start,end});last=end;}return total>length*.60||merged.length>32?null:merged;},
uploadPacked(gl,data,previousLength,ranges){const plan=this.uploadPlan(data.length,previousLength,ranges);if(plan===null){gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);return {bytes:data.byteLength,calls:1,full:true};}let bytes=0;for(const {start,end} of plan){const part=data.subarray(start,end);gl.bufferSubData(gl.ARRAY_BUFFER,start*data.BYTES_PER_ELEMENT,part);bytes+=part.byteLength;}return {bytes,calls:plan.length,full:false,plan};},
// Conservative contiguous triangle clusters for dynamic render buffers.
refitLeaf(data,c){const {lo,hi}=c;lo.fill(Infinity);hi.fill(-Infinity);c.finite=true;for(let i=c.first*6;i<(c.first+c.count)*6;i+=6)for(let k=0;k<3;k++){const x=data[i+k];if(!Number.isFinite(x)){c.finite=false;continue;}if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x;}},
refitGroup(clusters,g){const {lo,hi}=g;lo.fill(Infinity);hi.fill(-Infinity);g.finite=true;for(let i=g.start;i<g.end;i++){const c=clusters[i];g.finite=g.finite&&c.finite;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],c.lo[k]);hi[k]=Math.max(hi[k],c.hi[k]);}}},
triangleClusters(data,trianglesPerCluster=256){const n=data.length/6;if(!Number.isInteger(n)||n%3)throw Error('Packed triangle buffer');if(!Number.isInteger(trianglesPerCluster)||trianglesPerCluster<1)throw Error('Cluster size');const result=[],step=trianglesPerCluster*3;for(let first=0;first<n;first+=step){const c={first,count:Math.min(step,n-first),lo:[0,0,0],hi:[0,0,0],finite:true};this.refitLeaf(data,c);result.push(c);}const groups=[];for(let start=0;start<result.length;start+=8){const end=Math.min(start+8,result.length),last=result[end-1],g={start,end,first:result[start].first,count:last.first+last.count-result[start].first,lo:[0,0,0],hi:[0,0,0],finite:true};this.refitGroup(result,g);groups.push(g);}result.groups=groups;result.floatLength=data.length;result.clusterFloats=step*6;return result;},
// Keep the hierarchy topology fixed while data layout is unchanged. Refit
// every touched leaf, including partially modified and nonfinite triangles.
updateTriangleClusters(data,previous,plan=null){if(!previous||previous.floatLength!==data.length||!previous.groups||!previous.clusterFloats){const clusters=this.triangleClusters(data);return {clusters,leaves:clusters.length,groups:clusters.groups.length,reused:false};}
const valid=plan!==null?this.uploadPlan(data.length,previous.floatLength,plan):null;
let leaves=0,groups=0,lastLeaf=-1,lastGroup=-1;
const update=i=>{if(i<=lastLeaf)return;this.refitLeaf(data,previous[i]);lastLeaf=i;leaves++;};
const updateGroup=i=>{if(i<=lastGroup)return;this.refitGroup(previous,previous.groups[i]);lastGroup=i;groups++;};
if(valid===null){for(let i=0;i<previous.length;i++)update(i);for(let i=0;i<previous.groups.length;i++)updateGroup(i);}
else{for(const {start,end} of valid){const first=Math.floor(start/previous.clusterFloats),last=Math.floor((end-1)/previous.clusterFloats);for(let i=first;i<=last;i++)update(i);}for(const {start,end} of valid){const first=Math.floor(start/previous.clusterFloats/8),last=Math.floor((end-1)/previous.clusterFloats/8);for(let i=first;i<=last;i++)updateGroup(i);}}
if((leaves||groups)&&anatomyMp28dRanges.delete(previous))anatomyMp28dStats.invalidations++;return {clusters:previous,leaves,groups,reused:true};},
visibleTriangleRangesCached(clusters,view){if(view.cameraOcclusion){anatomyMp28dStats.occlusionBypasses++;return this.visibleTriangleRanges(clusters,view);}const p=view.projection||this.projection(view),key=[...p.x,...p.y,p.ox,p.oy,p.w,p.h],entry=anatomyMp28dRanges.get(clusters);if(entry&&key.every((v,i)=>Object.is(v,entry.key[i]))){anatomyMp28dStats.hits++;return entry.value;}const value=this.visibleTriangleRanges(clusters,view);anatomyMp28dRanges.set(clusters,{key,value});anatomyMp28dStats.misses++;return value;},
triangleVisibilityCacheStats(){return {...anatomyMp28dStats};},
visibleTriangleRanges(clusters,view){const ranges=[];let submitted=0,hidden=0;const p=view.projection||this.projection(view),v={projection:p};const add=(first,count)=>{submitted+=count;const prev=ranges[ranges.length-1];if(prev&&prev.first+prev.count===first)prev.count+=count;else ranges.push({first,count});};const leaf=c=>{if(c.finite&&(!this.projectBounds(c,v).visible||this.cameraOccluded(c,view,c.count/3)))hidden+=c.count;else add(c.first,c.count);};if(!clusters.groups){for(const c of clusters)leaf(c);return {ranges,submitted,hidden};}for(const g of clusters.groups){if(g.finite){const b=this.projectBounds(g,v);if(!b.visible||this.cameraOccluded(g,view,g.count/3)){hidden+=g.count;continue;}if(!view.cameraOcclusion&&b.minX>=-1&&b.maxX<=p.w+1&&b.minY>=-1&&b.maxY<=p.h+1){add(g.first,g.count);continue;}}for(let i=g.start;i<g.end;i++)leaf(clusters[i]);}return {ranges,submitted,hidden};},
// Experimental conservative occlusion: a tile is trusted only if one real
// rendered triangle covers its entire area plus a pixel margin. No AABB occluders.
occlusionGrid(w,h,tile=8){const cols=Math.ceil(w/tile),rows=Math.ceil(h/tile),depth=new Float64Array(cols*rows);depth.fill(Infinity);return {w,h,tile,cols,rows,depth};},
depthProjection(view){const ca=Math.cos(view.a),sa=Math.sin(view.a),cp=Math.cos(view.pitch),sp=Math.sin(view.pitch),k=view.f/2200;return {axis:[-sa*cp*k,ca*cp*k,sp*k],offset:(100*ca*cp-782.895*sp)*k};},
minDepth(bounds,z){let d=z.offset;for(let i=0;i<3;i++)d+=Math.min(z.axis[i]*bounds.lo[i],z.axis[i]*bounds.hi[i]);return d;},
rasterOccluder(grid,A,B,C){if(![...A,...B,...C].every(Number.isFinite)||[A,B,C].some(p=>p[2]<-1||p[2]>1))return 0;const {tile,cols,rows,depth}=grid;const edge=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]),area=edge(A,B,C[0],C[1]);if(Math.abs(area)<1e-6)return 0;const sign=Math.sign(area),edges=[[A,B],[B,C],[C,A]].map(([a,b])=>({a,b,margin:Math.hypot(b[0]-a[0],b[1]-a[1])}));const loX=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0])/tile)),hiX=Math.min(cols-1,Math.floor(Math.max(A[0],B[0],C[0])/tile)),loY=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1])/tile)),hiY=Math.min(rows-1,Math.floor(Math.max(A[1],B[1],C[1])/tile)),z=Math.max(A[2],B[2],C[2]);let written=0;for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){const i=y*cols+x;if(z>=depth[i])continue;const x0=x*tile,y0=y*tile,x1=Math.min(grid.w,x0+tile),y1=Math.min(grid.h,y0+tile);if(edges.every(({a,b,margin})=>Math.min(sign*edge(a,b,x0,y0),sign*edge(a,b,x1,y0),sign*edge(a,b,x0,y1),sign*edge(a,b,x1,y1))>margin)){depth[i]=z;written++;}}return written;},
fullyOccluded(grid,bounds,nearestDepth){if(!Number.isFinite(nearestDepth))return false;const {tile,cols,rows,depth}=grid;const l=Math.max(0,Math.floor((bounds.minX-2)/tile)),r=Math.min(cols-1,Math.floor((bounds.maxX+2)/tile)),t=Math.max(0,Math.floor((bounds.minY-2)/tile)),b=Math.min(rows-1,Math.floor((bounds.maxY+2)/tile));if(l>r||t>b)return false;for(let y=t;y<=b;y++)for(let x=l;x<=r;x++)if(!(depth[y*cols+x]+.0001<nearestDepth))return false;return true;},
boneOcclusion(pose,bones,indices,bounds,projected,levels,view,selected){const result={hidden:[],tested:0,occluderTriangles:0,coveredTiles:0,cpuMs:0};const start=performance.now();if(view.mag<2||view.w<=0||view.h<=0)return result;const grid=this.occlusionGrid(view.w,view.h),p=view.projection||this.projection(view),z=this.depthProjection(view),dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;const candidates=projected.map((q,i)=>({i,area:Math.max(0,Math.min(view.w,q.maxX)-Math.max(0,q.minX))*Math.max(0,Math.min(view.h,q.maxY)-Math.max(0,q.minY)),depth:this.minDepth(bounds[i],z)})).filter(({i,area})=>projected[i].visible&&area>0&&levels[i]===0&&i!==selected).sort((a,b)=>b.area-a.area);const occluders=new Set();for(const {i} of candidates.slice(0,6)){occluders.add(i);const b=bones[i],stride=Math.max(1,Math.ceil(b[5]/3/1500))*3;const point=j=>{const off=(b[6]+indices[j])*6,x=pose[off],y=pose[off+1],zz=pose[off+2];return [p.ox+dot(p.x,x,y,zz),p.oy+dot(p.y,x,y,zz),z.offset+dot(z.axis,x,y,zz)];};for(let j=b[4];j<b[4]+b[5];j+=stride){this.rasterOccluder(grid,point(j),point(j+1),point(j+2));result.occluderTriangles++;}}result.coveredTiles=grid.depth.reduce((n,x)=>n+Number.isFinite(x),0);for(let i=0;i<bones.length;i++){if(!projected[i].visible||i===selected||occluders.has(i))continue;result.tested++;if(this.fullyOccluded(grid,projected[i],this.minDepth(bounds[i],z)))result.hidden.push(i);}result.cpuMs=performance.now()-start;return result;},
prepareMesh(gl,raw,ix,bones){const bytes=this.decodeBase64(raw),packed=new Int16Array(bytes.buffer),indices=new Uint16Array(this.decodeBase64(ix).buffer);const ext=gl.getExtension('OES_element_index_uint'),globalIndices=ext?new Uint32Array(indices.length):null;const v=new Float32Array(packed.length*2);for(let i=0;i<packed.length/3;i++){for(let j=0;j<3;j++)v[i*6+j]=packed[i*3+j]/10;}for(const b of bones){for(let i=b[4];i<b[4]+b[5];i+=3){const ia=indices[i]+b[6],ib=indices[i+1]+b[6],ic=indices[i+2]+b[6];if(ext){globalIndices[i]=ia;globalIndices[i+1]=ib;globalIndices[i+2]=ic;}const A=ia*6,B=ib*6,C=ic*6;let ax=v[B]-v[A],ay=v[B+1]-v[A+1],az=v[B+2]-v[A+2],bx=v[C]-v[A],by=v[C+1]-v[A+1],bz=v[C+2]-v[A+2];const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;v[A+3]+=nx;v[A+4]+=ny;v[A+5]+=nz;v[B+3]+=nx;v[B+4]+=ny;v[B+5]+=nz;v[C+3]+=nx;v[C+4]+=ny;v[C+5]+=nz;}}for(let i=0;i<v.length;i+=6){let L=Math.hypot(v[i+3],v[i+4],v[i+5])||1;for(let j=3;j<6;j++)v[i+j]/=L;}return {ext,globalIndices,v,indices};},
rigidPackedLocal(rest,norm){if(rest.length!==norm.length||rest.length%3)throw Error('Rigid mesh layout');const out=new Float32Array(rest.length*2);for(let i=0,j=0;i<rest.length;i+=3,j+=6){out[j]=rest[i];out[j+1]=rest[i+1];out[j+2]=rest[i+2];out[j+3]=norm[i];out[j+4]=norm[i+1];out[j+5]=norm[i+2];}return out;},
rigidFrameMatrix(f,out=new Float32Array(16)){for(let j=0;j<3;j++){for(let k=0;k<3;k++)out[j*4+k]=f[j+1][k];out[j*4+3]=0;}for(let k=0;k<3;k++)out[12+k]=f[0][k];out[15]=1;return out;},
rigidVertexSource(src,palette=0){const prefix='void main(){',i=src.indexOf(prefix);if(i<0)throw Error('Rigid vertex shader entry missing');const body=src.slice(i+prefix.length).replace(/\bpos\b/g,'P').replace(/\bnorm\b/g,'N');const declarations=palette?'attribute float boneSlot;uniform bool bonePaletteEnabled;uniform mat4 bonePalette['+palette+'];':'';const branch=palette?'if(bonePaletteEnabled){mat4 M=bonePalette[int(boneSlot+0.5)];P=(M*vec4(pos,1.0)).xyz;N=(M*vec4(norm,0.0)).xyz;}else ':'';return src.slice(0,i)+declarations+'uniform bool rigidEnabled;uniform bool rigidNormalize;uniform mat4 rigidMatrix;void main(){vec3 P=pos,N=norm;'+branch+'if(rigidEnabled){P=(rigidMatrix*vec4(pos,1.0)).xyz;N=(rigidMatrix*vec4(norm,0.0)).xyz;float nl=length(N);if(rigidNormalize&&nl>0.0)N/=nl;}'+body;},
// MP82: same projection and lighting, no soft-tissue varyings or material branches.
boneVertexSource(){return `attribute vec3 pos,norm;uniform vec2 rot,scale,tilt,twist;uniform float factor;uniform vec3 camera;varying float light;void main(){float x=pos.x*rot.x+(pos.y+100.0)*rot.y;float z=-pos.x*rot.y+(pos.y+100.0)*rot.x;float y=pos.z-782.895;vec3 q=vec3(x,y*tilt.x-z*tilt.y,y*tilt.y+z*tilt.x);q.xy=vec2(q.x*twist.x-q.y*twist.y,q.x*twist.y+q.y*twist.x);gl_Position=vec4(q.x*factor*scale.x*camera.x+camera.y,(-0.88+(q.y+853.375)*factor*scale.y)*camera.x+camera.z,q.z*factor/2200.0,1.0);vec3 n=vec3(norm.x*rot.x+norm.y*rot.y,norm.z,-norm.x*rot.y+norm.y*rot.x);n.yz=vec2(n.y*tilt.x-n.z*tilt.y,n.y*tilt.y+n.z*tilt.x);n.xy=vec2(n.x*twist.x-n.y*twist.y,n.x*twist.y+n.y*twist.x);light=0.55+0.45*abs(dot(n,normalize(vec3(-0.3,0.5,-1.0))));}`;},
// MP84 experimental: compact bone-only path always transforms rigid vertices.
 boneDirectVertexSource(src,palette=0){const prefix='void main(){',i=src.indexOf(prefix);if(i<0)throw Error('Bone vertex shader entry missing');const body=src.slice(i+prefix.length).replace(/\bpos\b/g,'P').replace(/\bnorm\b/g,'N');const declaration=palette?'attribute float boneSlot;uniform mat4 bonePalette['+palette+'];':'uniform mat4 rigidMatrix;';const matrix=palette?'bonePalette[int(boneSlot+0.5)]':'rigidMatrix';return src.slice(0,i)+declaration+'void main(){mat4 M='+matrix+';vec3 P=(M*vec4(pos,1.0)).xyz;vec3 N=(M*vec4(norm,0.0)).xyz;'+body;},
 createBoneProgram(gl,palette=0,locations={},direct=false){const p=gl.createProgram(),shaders=[];try{for(const [type,src] of [[gl.VERTEX_SHADER,direct?this.boneDirectVertexSource(this.boneVertexSource(),palette):this.rigidVertexSource(this.boneVertexSource(),palette)],[gl.FRAGMENT_SHADER,'precision mediump float;uniform vec3 tint;varying float light;void main(){gl_FragColor=vec4(tint*light,1.0);}']]){const sh=gl.createShader(type);if(!sh)throw Error('Bone shader allocation failed');shaders.push(sh);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);}for(const [name,loc] of Object.entries(locations))if(loc>=0)gl.bindAttribLocation(p,loc,name);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}catch(e){if(p)gl.deleteProgram(p);throw e;}finally{for(const sh of shaders)gl.deleteShader(sh);}},
createProgram(gl,rigid=false,palette=0){function shader(t,s){let x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}const p=gl.createProgram();const vertexSource=`attribute vec3 pos,norm;attribute float tendonMask;attribute vec3 fibreCoord;varying mediump vec3 fibreShade;varying float tendonShade;uniform vec2 rot,scale,tilt,twist;uniform float factor;uniform vec3 camera;uniform float hepaticEnabled;uniform vec3 hepaticOrigin;uniform mediump mat3 hepaticBasis;varying float light;varying mediump vec3 organNormal;varying mediump vec4 organPoint;varying mediump vec3 organRotC,organRotS;void main(){fibreShade=fibreCoord;tendonShade=tendonMask;float x=pos.x*rot.x+(pos.y+100.0)*rot.y;float z=-pos.x*rot.y+(pos.y+100.0)*rot.x;float y=pos.z-782.895; vec3 q=vec3(x,y*tilt.x-z*tilt.y,y*tilt.y+z*tilt.x); q.xy=vec2(q.x*twist.x-q.y*twist.y,q.x*twist.y+q.y*twist.x); gl_Position=vec4(q.x*factor*scale.x*camera.x+camera.y,(-0.88+(q.y+853.375)*factor*scale.y)*camera.x+camera.z,q.z*factor/2200.0,1.0);vec3 n=vec3(norm.x*rot.x+norm.y*rot.y,norm.z,-norm.x*rot.y+norm.y*rot.x);n.yz=vec2(n.y*tilt.x-n.z*tilt.y,n.y*tilt.y+n.z*tilt.x);n.xy=vec2(n.x*twist.x-n.y*twist.y,n.x*twist.y+n.y*twist.x);organNormal=n;vec3 hp=pos-hepaticOrigin;organPoint=vec4((hepaticEnabled>0.5?vec3(dot(hp,hepaticBasis[0]),dot(hp,hepaticBasis[1]),dot(hp,hepaticBasis[2])):pos)*0.05,camera.x);organRotC=vec3(rot.x,tilt.x,twist.x);organRotS=vec3(rot.y,tilt.y,twist.y);light=0.55+0.45*abs(dot(n,normalize(vec3(-0.3,0.5,-1.0))));}`;gl.attachShader(p,shader(gl.VERTEX_SHADER,rigid?this.rigidVertexSource(vertexSource,palette):vertexSource));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,`precision mediump float;uniform vec3 tint;uniform vec3 organSurface;uniform vec3 organDetail;uniform vec3 organHepatic;uniform mediump mat3 hepaticBasis;varying mediump vec3 organNormal;varying mediump vec4 organPoint;varying mediump vec3 organRotC,organRotS;varying float light;varying float tendonShade;varying mediump vec3 fibreShade;uniform float fibreStrength;uniform float ligamentMaterial;uniform float ligamentStrain;
 // Bounded 3D value noise; analytic gradient avoids extra samples and periodic bands.
 float hepaticHash(vec3 c){
#ifdef GL_FRAGMENT_PRECISION_HIGH
 highp vec3 p=fract(c*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);
#else
 // Keep products small enough for a genuine 16-bit fragment implementation.
 vec3 p=fract(c*vec3(.1031,.1030,.0973));p=fract(p*2.7+dot(p,p.yzx+1.91));return fract((p.x+p.y)*p.z*3.1);
#endif
 }
 vec4 hepaticNoise(vec3 x){
 vec3 i=floor(x),f=fract(x),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
 float a=hepaticHash(i),b=hepaticHash(i+vec3(1,0,0)),c=hepaticHash(i+vec3(0,1,0)),d=hepaticHash(i+vec3(1,1,0));
 float e=hepaticHash(i+vec3(0,0,1)),g=hepaticHash(i+vec3(1,0,1)),h=hepaticHash(i+vec3(0,1,1)),j=hepaticHash(i+vec3(1,1,1));
 float l=mix(a,b,u.x),m=mix(c,d,u.x),n=mix(e,g,u.x),o=mix(h,j,u.x);
 float z0=mix(l,m,u.y),z1=mix(n,o,u.y);
 return vec4(mix(z0,z1,u.z),du.x*mix(mix(b-a,d-c,u.y),mix(g-e,j-h,u.y),u.z),du.y*mix(m-l,o-n,u.z),du.z*(z1-z0));
 }
 vec3 hepaticViewGrad(vec3 v){vec3 g=hepaticBasis*v;g=vec3(g.x*organRotC.x+g.y*organRotS.x,g.z,-g.x*organRotS.x+g.y*organRotC.x);g.yz=vec2(g.y*organRotC.y-g.z*organRotS.y,g.y*organRotS.y+g.z*organRotC.y);g.xy=vec2(g.x*organRotC.z-g.y*organRotS.z,g.x*organRotS.z+g.y*organRotC.z);return g;}
void main(){if(organSurface.x>0.0){vec3 n=organNormal*inversesqrt(max(dot(organNormal,organNormal),0.0001));// Smooth, band-limited procedural colour and analytic normal perturbation.
vec3 q=organPoint.xyz*organDetail.z;
vec3 d1=vec3(.83,.46,.31),d2=vec3(-.41,.76,.53),d3=vec3(.32,-.57,.76);
float a1=dot(q,d1),a2=dot(q,d2)*1.61+1.7,a3=dot(q,d3)*2.37+3.1;
float grain=.52*sin(a1)+.30*sin(a2)+.18*sin(a3);
float detailFade=smoothstep(1.0,2.4,organPoint.w);
vec3 grad=.52*cos(a1)*d1+.483*cos(a2)*d2+.4266*cos(a3)*d3;
vec3 g=vec3(grad.x*organRotC.x+grad.y*organRotS.x,grad.z,-grad.x*organRotS.x+grad.y*organRotC.x);
g.yz=vec2(g.y*organRotC.y-g.z*organRotS.y,g.y*organRotS.y+g.z*organRotC.y);
g.xy=vec2(g.x*organRotC.z-g.y*organRotS.z,g.x*organRotS.z+g.y*organRotC.z);
n=normalize(n-organDetail.y*detailFade*(g-n*dot(n,g)));
vec3 tissue=tint*(1.0+organDetail.x*grain*mix(.45,1.0,detailFade));
if(organHepatic.x>3.5&&organHepatic.x<7.5){
 float legacyFamily=organHepatic.x-4.;
 // Low-frequency mottling + band-limited capsule microfolds, never displace geometry.
 vec3 p=organPoint.xyz;
 float broad=sin(dot(p,vec3(.69,.31,.48))+.67*sin(dot(p,vec3(-.25,.84,.42))));
 float patch=sin(dot(p,vec3(1.71,-.92,.74))+1.1*broad)*sin(dot(p,vec3(.34,1.32,-1.12)));
 float pigment=.63*broad+.37*patch;
 float wet=organHepatic.y;
 float fade=smoothstep(1.15,2.7,organPoint.w);
 vec3 microA=vec3(5.3,2.8,-1.9),microB=vec3(-2.2,4.7,3.8);
 float phaseA=dot(p,microA),phaseB=dot(p,microB);
 vec3 microGrad=.11*cos(phaseA)*sin(phaseB)*microA+.11*sin(phaseA)*cos(phaseB)*microB;
 vec3 mg=vec3(microGrad.x*organRotC.x+microGrad.y*organRotS.x,microGrad.z,-microGrad.x*organRotS.x+microGrad.y*organRotC.x);
 mg.yz=vec2(mg.y*organRotC.y-mg.z*organRotS.y,mg.y*organRotS.y+mg.z*organRotC.y);
 mg.xy=vec2(mg.x*organRotC.z-mg.y*organRotS.z,mg.x*organRotS.z+mg.y*organRotC.z);
 n=normalize(n-.10*fade*(mg-n*dot(n,mg)));
 vec3 base=tint;
 if(legacyFamily<1.5)base=mix(tint,vec3(.57,.225,.17),.68);
 else if(legacyFamily<2.5)base=mix(tint,vec3(.37,.40,.16),.45);
 else base=mix(tint,vec3(.73,.55,.44),.35);
 vec3 chroma=legacyFamily<1.5?vec3(1.0,.62,.48):vec3(.70,1.0,.58);
 tissue=base*(vec3(1.0)+organHepatic.z*pigment*chroma);
 vec3 view=vec3(0.,0.,-1.),keyH=normalize(vec3(-.45,.65,-1.)),fillH=normalize(vec3(.78,.28,-.48));
 float ndv=max(dot(n,view),0.),ndl=max(dot(n,keyH),0.),ndf=max(dot(n,fillH),0.);
 float nh=max(dot(n,normalize(keyH+view)),0.),nf=max(dot(n,normalize(fillH+view)),0.);
 float fres=pow(1.-ndv,4.);
 float broadSpec=pow(nh,13.)*.095+pow(nf,20.)*.045;
 float coat=wet*(.21*pow(nh,60.)+.09*pow(nf,42.));
 float diffuseH=.34+.60*ndl+.16*ndf;
 vec3 edge=base*(.10*fres);
 gl_FragColor=vec4(clamp(tissue*diffuseH+edge+(broadSpec+coat)*vec3(1.,.94,.88),0.,1.),1.);
 return;
}

if(organHepatic.x>0.5){
 // V162.1: energy-aware capsule shading and smooth tissue normals; +8 pins V161.1.
 float family=organHepatic.x>11.5?organHepatic.x-12.:(organHepatic.x>7.5?organHepatic.x-8.:organHepatic.x);
 bool liverV162=organHepatic.x<1.5||(organHepatic.x>12.5&&organHepatic.x<13.5);
 bool liverV1622=organHepatic.x<1.5;
 vec3 p=organPoint.xyz;
 vec4 low=hepaticNoise(p*.72+vec3(7.1,3.8,11.3));
 vec4 mid=hepaticNoise(p*2.35+vec3(15.7,1.9,8.2));
 float fade=smoothstep(1.35,2.7,organPoint.w);
 float closeFade=smoothstep(2.0,4.0,organPoint.w);
 vec4 fine=vec4(.5,0.,0.,0.);
 vec4 tiny=vec4(.5,0.,0.,0.);
 if(fade>.01)fine=hepaticNoise(p*10.0+vec3(3.2,12.4,6.8));
 if(closeFade>.01)tiny=hepaticNoise(p*24.0+vec3(8.7,4.2,16.9));
 float wet=organHepatic.y;
 float pigment=(low.x-.5)*.47+(mid.x-.5)*.17+(fine.x-.5)*.035*fade;
 // The liver capsule must not inherit generic organ striping or coarse microfolds.
 if(liverV162)n=organNormal*inversesqrt(max(dot(organNormal,organNormal),0.0001));
 vec3 gradient=hepaticViewGrad(liverV162?(mid.yzw*.009+fine.yzw*.012*fade+tiny.yzw*.005*closeFade):(mid.yzw*.012+fine.yzw*.031*fade+tiny.yzw*.018*closeFade));
 if(liverV1622)gradient=hepaticViewGrad(mid.yzw*.007+fine.yzw*.006*fade+tiny.yzw*.002*closeFade);
 n=normalize(n-(gradient-n*dot(n,gradient)));
 vec3 base=tint;
 if(family<1.5){
  base=mix(vec3(.34,.075,.058),vec3(.59,.205,.135),clamp(.5+pigment*.88,0.,1.));
  base=mix(base,vec3(.36,.075,.065),clamp((.26-mid.x)*.46,0.,.11));
  // V162.2: smooth, warm red-brown parenchyma under a thin wet capsule.
  if(liverV1622)base=mix(vec3(.325,.083,.068),vec3(.535,.184,.128),clamp(.5+(low.x-.5)*.49+(mid.x-.5)*.10,0.,1.));
 }else if(family<2.5)base=mix(vec3(.25,.29,.075),vec3(.47,.49,.21),clamp(.5+pigment*.7,0.,1.));
 else base=mix(vec3(.59,.40,.32),vec3(.82,.66,.55),clamp(.5+pigment*.65,0.,1.));
 if(organHepatic.x>3.05&&organHepatic.x<3.5)base=mix(vec3(.48,.35,.30),vec3(.72,.58,.52),clamp(.5+(low.x-.5)*.24,0.,1.));
 // Keep broad tissue colour; reduce artificial fine pigment on the smooth liver capsule.
 base*=1.+organHepatic.z*(fine.x-.5)*fade*(liverV1622?.12:(liverV162?.25:1.));
 vec3 view=vec3(0.,0.,-1.),keyH=normalize(vec3(-.50,.65,-.88)),fillH=normalize(vec3(.76,.15,-.66)),rimH=normalize(vec3(.15,.80,.52));
 float ndv=max(dot(n,view),0.),ndl=max(dot(n,keyH),0.),ndf=max(dot(n,fillH),0.);
 float nh=max(dot(n,normalize(keyH+view)),0.),nf=max(dot(n,normalize(fillH+view)),0.);
 float fres=.04+.96*pow(1.-ndv,5.);
 // Liver roughness is driven by medium-scale tissue; microdetail contribution fades continuously.
 float rough=mix(0.20,0.36,clamp(liverV162?mix(mid.x,fine.x,.12*fade):.55*mid.x+.45*fine.x,0.,1.));
 float exponent=mix(165.,48.,rough*2.3);
 float broadSpec=pow(nh,19.)*.050+pow(nf,25.)*.024;
 float coat=wet*(.48*pow(nh,exponent)+.19*pow(nf,exponent*.80));
 if(liverV162){
  // Suppress specular energy on unlit surfaces and at grazing view angles.
  float visK=smoothstep(0.,.14,ndl)*smoothstep(0.,.10,ndv),visF=smoothstep(0.,.14,ndf)*smoothstep(0.,.10,ndv);
  broadSpec=pow(nh,19.)*.050*visK+pow(nf,25.)*.024*visF;
  coat=wet*(.48*pow(nh,exponent)*visK+.19*pow(nf,exponent*.80)*visF);
  if(liverV1622){
   // Broaden and lower the capsule highlight without adding light energy.
   broadSpec=.038*pow(nh,15.)*visK+.018*pow(nf,20.)*visF;
   coat=wet*(.32*pow(nh,exponent*.72)*visK+.13*pow(nf,exponent*.60)*visF);
  }
 }
 float diffuseH=.39+.56*ndl+.16*ndf;
 vec3 rim=base*(.10*max(dot(n,rimH),0.)+.055*fres);
 if(liverV1622)rim=base*(.078*max(dot(n,rimH),0.)+.036*fres);
 vec3 lightTint=liverV1622?vec3(1.,.91,.84):vec3(1.,.94,.88);
 // The wet interface reflects part of incident light instead of adding white sheen
 // on top of an unchanged diffuse layer. Apply to the liver only, at every view angle.
 float transmitted=liverV162?1.-wet*(.04+.28*pow(1.-ndv,5.)):1.;
 float edgeCoat=liverV162?wet*fres*.035*max(ndl,ndf):wet*fres*.035;
 gl_FragColor=vec4(clamp(base*diffuseH*transmitted+rim+(broadSpec+coat+edgeCoat)*lightTint,0.,1.),1.);
 return;
}

vec3 key=normalize(vec3(-0.3,0.5,-1.0));vec3 fill=normalize(vec3(0.65,0.15,-0.55));vec3 halfKey=normalize(key+vec3(0.0,0.0,-1.0));float diffuse=0.48+0.46*max(dot(n,key),0.0)+organSurface.z*max(dot(n,fill),0.0);float spec=organSurface.x*pow(max(dot(n,halfKey),0.0),organSurface.y);gl_FragColor=vec4(clamp(tissue*diffuse+spec*vec3(1.0,0.94,0.89),0.0,1.0),1.0);return;}float stripe=0.5+0.25*sin(6.2831853*fibreShade.x)+0.25*sin(6.2831853*fibreShade.y);if(ligamentMaterial>0.5&&fibreStrength>0.0){float primary=0.5+0.5*sin(6.2831853*fibreShade.x);float secondary=0.5+0.5*sin(6.2831853*fibreShade.y);float taut=clamp(ligamentStrain,0.0,1.0);stripe=mix(0.52*primary*primary+0.48*secondary,0.90*primary*primary+0.10*secondary,taut);}float shade=1.0-fibreStrength*fibreShade.z*stripe*(1.0-tendonShade);vec3 base=mix(tint,vec3(.96,.95,.90),tendonShade);if(ligamentMaterial>0.5){base=mix(base,vec3(.98,.965,.925),clamp(ligamentStrain*fibreStrength*fibreShade.z*0.28,0.0,0.08));}gl_FragColor=vec4(base*light*shade,1.0);}`));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);anatomyOrganSurfaceLocationsV155.set(gl,gl.getUniformLocation(p,'organSurface'));anatomyOrganDetailLocationsV156.set(gl,gl.getUniformLocation(p,'organDetail'));anatomyHepaticLocationsV159.set(gl,gl.getUniformLocation(p,'organHepatic'));anatomyHepaticFrameLocationsV160.set(gl,{enabled:gl.getUniformLocation(p,'hepaticEnabled'),origin:gl.getUniformLocation(p,'hepaticOrigin'),basis:gl.getUniformLocation(p,'hepaticBasis')});return p;}
});
