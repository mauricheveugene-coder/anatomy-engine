const {boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview}=require('../studio/sculpt-native-adapters.js');
const manifest=require('../sdf-regions/manifest.json');
function tests(boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview,manifest){
 const bones=[['a','a.obj',[],[],0,3,0],['b','b.obj',[],[],3,3,3]],v=new Float32Array([0,0,0,0,0,1,1,0,0,0,0,1,0,1,0,0,0,1,10,0,0,0,0,1,11,0,0,0,0,1,10,1,0,0,0,1]),indices=new Uint16Array([0,1,2,0,1,2]),b=boneSnapshot(bones,v,indices,1,'r1');
 let n=0;const eq=(x,label)=>{if(!x)throw Error(label);n++};
 eq(b.vertices[0][0]===10&&b.tri[0]===0,'real renderer layout');eq(b.id==='bone:1','stable id');
 const band={id:'ACL',bones:[1,0],A:{now:[10,0,0]},B:{now:[0,0,0]}};
 const p=ligamentBonePins(b,[band]);eq(p.complete&&p.pins[0]===0,'exact anchor');eq(!ligamentBonePins(b,[{...band,A:{now:[10.01,0,0]}}]).complete,'no speculative nearest pin');eq(!ligamentBonePins(b,[{...band,A:{rest:[10,0,0]}}]).complete,'posed anchor required');
 const q=ligamentBonePins(b,[{...band,bones:[0,1],softTissueEndpoint:true}]);eq(!q.complete,'soft endpoint unresolved');
 const plan=sdfInvalidationPlan(manifest,195);eq(plan.regions.includes('sacral'),'real manifest sacral');eq(!plan.cacheClearAloneSufficient&&plan.requiresFieldRebuild,'field regeneration required');
 const r=createBoneReview({bone:b,bands:[band],manifest}),context={target:b.id,sourceRevision:'r1',poseId:'rest',patch:{vertices:b.vertices.map(x=>x.slice()),tri:b.tri.slice()}};
 eq(r.reviewers.skeleton(context).ok&&r.reviewers.ligament(context).ok,'safe unchanged anchor');context.patch.vertices[0][0]+=.001;eq(!r.reviewers.ligament(context).ok,'moved anchor blocked');eq(!r.reviewers.sdf(context).ok,'stale SDF fail closed');context.patch.tri.reverse();eq(!r.reviewers.skeleton(context).ok,'topology blocked');
 let bad=false;try{boneSnapshot(bones,v,new Uint16Array([0,1,2,0,1,99]),1,'r1')}catch(e){bad=true}eq(bad,'bad local index');eq(v[18]===10,'source immutable');
 return {assertions:n,actualManifestRegions:Object.keys(manifest.regions).length,sacral:plan.regions};
}
console.log(JSON.stringify(tests(boneSnapshot,ligamentBonePins,sdfInvalidationPlan,createBoneReview,manifest)));
