const {createSculptBridge}=require('../studio/sculpt-engine-bridge.js');
const {smartRelax}=require('../studio/smart-relax.js');
function tests(createSculptBridge,smartRelax){
 const v=[[.4,.2,1],[0,0,-1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0]],f=[0,2,3,0,3,4,0,4,5,0,5,2,1,3,2,1,4,3,1,5,4,1,2,5];
 const mesh=(id,kind,shift)=>({id,kind,revision:'r1',vertices:v.map(p=>[p[0]+shift,p[1],p[2]]),tri:f.slice()});
 const snapshot={units:'mm',space:'world',poseId:'rest',revision:'scene1',meshes:[mesh('bone','skeleton',0),mesh('lig','ligament',10),mesh('muscle','muscle',20),mesh('tendon','tendon',30),mesh('cart','cartilage',40),mesh('organ','organ',50)],attachments:[{owner:'lig',target:'bone',vertices:[1],ownerVertices:[1]}],contacts:[{a:'cart',b:'bone',kind:'articular'}]};
 const clone=x=>JSON.parse(JSON.stringify(x));let n=0;const eq=(x,label)=>{if(!x)throw Error(label);n++;};
 const b=createSculptBridge(snapshot,{smartRelax}),original=JSON.stringify(snapshot),p=b.propose('bone',{protectRings:0,maxVolumeChangeFraction:.02,passes:8});
 eq(p.ok,'safe proposal');eq(p.pinnedVertices.includes(1),'ligament pin');eq(p.affectedEngines.includes('ligament')&&p.affectedEngines.includes('cartilage'),'dependent engines');
 const c=b.prepareCommit(p,snapshot);eq(c.ok&&c.requiresEngineReview,'staged patch');eq(JSON.stringify(c.vertices[1])===JSON.stringify(v[1]),'pin exact');eq(JSON.stringify(snapshot)===original,'snapshot immutable');
 const stale=clone(snapshot);stale.meshes[2].revision='r2';eq(b.prepareCommit(p,stale).reason==='stale-snapshot','engine revision');stale.meshes[2].revision='r1';stale.poseId='flexed';eq(b.prepareCommit(p,stale).reason==='stale-snapshot','pose revision');
 const moved=clone(snapshot);moved.meshes[2].vertices[0][0]+=.01;eq(b.prepareCommit(p,moved).reason==='stale-snapshot','changed geometry even without revision');
 eq(b.prepareCommit({...p},snapshot).reason==='unknown-proposal','foreign patch rejected');
 const coll=clone(snapshot);coll.meshes[4].vertices=v.map(x=>x.slice());eq(!createSculptBridge(coll,{smartRelax}).propose('bone').ok,'articular declaration does not bypass collision');
 let bad=false;try{createSculptBridge({...snapshot,units:'m'},{smartRelax});}catch(e){bad=true;}eq(bad,'units');
 bad=false;try{createSculptBridge({...snapshot,attachments:[{owner:'lig',target:'bone',vertices:[999]}]},{smartRelax});}catch(e){bad=true;}eq(bad,'bad anchor');
 c.vertices[0][0]=999;eq(b.prepareCommit(p,snapshot).vertices[0][0]!==999,'patch copy');
 const lp=b.propose('lig',{protectRings:0,maxVolumeChangeFraction:.02,passes:8});eq(lp.ok&&lp.pinnedVertices.includes(1),'owner end pinned');
 p.target='organ';eq(b.prepareCommit(p,snapshot).target==='bone','proposal metadata tamper cannot redirect patch');
 return {assertions:n,engines:snapshot.meshes.length,affected:p.affectedEngines,maxMoveMm:p.report.maxMoveMm};
}
console.log(JSON.stringify(tests(createSculptBridge,smartRelax)));
