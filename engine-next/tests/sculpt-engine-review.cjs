const {createSculptBridge}=require('../studio/sculpt-engine-bridge.js');
function reviewTests(createSculptBridge){
 const v=[[.4,.2,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],f=[0,2,3,0,3,4,0,4,5,0,5,2,1,3,2,1,4,3,1,5,4,1,2,5];
 const mesh=(id,kind,shift)=>({id,kind,revision:'r1',vertices:v.map(p=>[p[0]+shift,p[1],p[2]]),tri:f.slice()});
 const snapshot={units:'mm',space:'world',poseId:'rest',revision:'scene1',meshes:[mesh('bone','skeleton',0),mesh('lig','ligament',10),mesh('tendon','tendon',20),mesh('cart','cartilage',30),mesh('muscle','muscle',40),mesh('organ','organ',50)],attachments:[{owner:'lig',target:'bone',vertices:[1],ownerVertices:[1]},{owner:'tendon',target:'lig',vertices:[1],ownerVertices:[1]}],contacts:[{a:'cart',b:'bone',kind:'articular'}]};
 const clone=x=>JSON.parse(JSON.stringify(x));let current=clone(snapshot),n=0;const eq=(x,label)=>{if(!x)throw Error(label);n++;};
 const b=createSculptBridge(snapshot),p=b.propose('bone',{protectRings:0,maxVolumeChangeFraction:.02,passes:8});eq(p.ok,'proposal');
 const approve=c=>({ok:true,sourceRevision:c.sourceRevision,poseId:c.poseId}),kinds=['skeleton','ligament','tendon','cartilage','muscle','organ','sdf','pose'],reviewers=Object.fromEntries(kinds.map(k=>[k,approve])),read=()=>current;
 const r=b.reviewProposal(p,read,reviewers);eq(r.ok&&r.reviewedEngines.length===8,'all reviews');eq(r.affected.includes('tendon'),'transitive dependency');eq(r.requiresAtomicApply&&r.requiresCacheRebuild,'staged only');eq(JSON.stringify(current)===JSON.stringify(snapshot),'no mutation');
 const missing={...reviewers};delete missing.sdf;eq(b.reviewProposal(p,read,missing).reason==='missing-reviewers','SDF mandatory');
 eq(b.reviewProposal(p,read,{...reviewers,pose:()=>({ok:false})}).reason==='review-rejected','pose veto');
 eq(b.reviewProposal(p,read,{...reviewers,muscle:()=>{throw Error('failure')}}).reason==='review-error','exception veto');
 eq(b.reviewProposal(p,read,{...reviewers,organ:()=>({ok:true,sourceRevision:'wrong',poseId:'rest'})}).reason==='review-rejected','stale receipt');
 eq(b.reviewProposal(p,read,{...reviewers,organ:()=>Promise.resolve({ok:true})}).reason==='review-rejected','async not silently approved');
 const copy=b.reviewProposal(p,read,{...reviewers,cartilage:c=>{c.patch.vertices[0][0]=999;c.snapshot.meshes[0].vertices[0][0]=999;return approve(c);}});eq(copy.ok&&copy.patch.vertices[0][0]!==999,'reviewer copies isolated');
 const stale=b.reviewProposal(p,read,{...reviewers,ligament:c=>{current.poseId='flexed';return approve(c)}});eq(!stale.ok&&stale.reason==='stale-snapshot','changed pose mid review');current=clone(snapshot);
 p.target='organ';eq(b.reviewProposal(p,read,reviewers).target==='bone','target tampering rejected');
 eq(b.reviewProposal({...p},read,reviewers).reason==='unknown-proposal','foreign token');
 current.meshes[2].vertices[0][0]+=.001;eq(b.reviewProposal(p,read,reviewers).reason==='stale-snapshot','unversioned geometry change');
 return {assertions:n,reviewers:r.reviewedEngines,affected:r.affected};
}
console.log(JSON.stringify(reviewTests(createSculptBridge)));
