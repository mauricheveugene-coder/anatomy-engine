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

function surfaceTests(fn){
 const b={revision:'r1',tri:[0,1,2],vertices:[[0,0,0],[2,0,0],[0,2,0]]},a={revision:'r1',face:0,weights:[.5,.25,.25]},p=[.5,.5,0];
 let n=0;const eq=(x,s)=>{if(!x)throw Error(s);n++};
 eq(fn(b,a,p,.001)?.vertices.join(',')==='0,1,2','whole face');
 eq(!fn(b,{...a,revision:'r0'},p,.001),'stale');
 eq(!fn(b,{...a,face:2},p,.001),'face range');
 eq(!fn(b,{...a,weights:[.5,.5,.5]},p,.001),'weight sum');
 eq(!fn(b,{...a,weights:[1,-.1,.1]},p,.001),'negative weight');
 eq(!fn(b,a,[.5,.5,.02],.001),'off surface');
 eq(!fn({...b,tri:[0,0,2]},a,p,.001),'duplicate face');
 eq(!fn({...b,vertices:[[0,0,0],[1,0,0],[2,0,0]]},a,p,.001),'degenerate');
 eq(!fn(b,a,p,NaN),'bad tolerance');
 eq(!fn(b,a,[NaN,0,0],.001),'bad point');
 return n;
}
const {surfaceAnchorPins}=require('../studio/sculpt-native-adapters.js');
console.log('surface helper assertions:',surfaceTests(surfaceAnchorPins));
const b2={id:'bone:1',boneId:1,revision:'r1',vertices:[[0,0,0],[2,0,0],[0,2,0]],tri:[0,1,2]};
const a2={id:'surface',bones:[1,0],A:{now:[.5,.5,0],surfaceAnchor:{revision:'r1',face:0,weights:[.5,.25,.25]}}};
const r2=createBoneReview({bone:b2,bands:[a2],manifest});
if(!r2.anchors.complete||r2.anchors.pins.join(',')!=='0,1,2')throw Error('surface adapter pins');
const c2={target:b2.id,sourceRevision:'r1',poseId:'rest',patch:{vertices:b2.vertices.map(p=>p.slice()),tri:b2.tri.slice()}};
if(!r2.reviewers.ligament(c2).ok)throw Error('unchanged footprint');
c2.patch.vertices[2][2]=.01;if(r2.reviewers.ligament(c2).ok)throw Error('moving any face vertex must fail');
a2.A.surfaceAnchor.revision='old';if(ligamentBonePins(b2,[a2]).complete)throw Error('stale face metadata must not fall back');
console.log('surface integration assertions: 4');
