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

function footprintTests(fn){
 const b={revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[2,0,0],[3,0,0],[2,1,0],[0,-1,0]],tri:[0,1,2,2,1,3,4,5,6,0,7,1,1,2,3,0,1,7,2,1,7,2,1,0]};
 const a={revision:'r1',face:0,footprintFaces:[0,1]};let n=0;
 const eq=(x,label)=>{if(!x)throw Error(label);n++};
 eq(fn(b,a)?.vertices.join(',')==='0,1,2,3','connected union');
 eq(fn(b,{...a,footprintFaces:[1,0]})?.faces.join(',')==='0,1','deterministic order');
 eq(fn(b,{...a,footprintFaces:[0,1,3]})?.vertices.join(',')==='0,1,2,3,7','three faces');
 eq(!fn(b,{...a,revision:'r0'}),'stale');
 eq(!fn(b,{...a,footprintFaces:[]}),'empty');
 eq(!fn(b,{...a,footprintFaces:[1]}),'missing anchor');
 eq(!fn(b,{...a,footprintFaces:[0,0]}),'duplicate face');
 eq(!fn(b,{...a,footprintFaces:[0,99]}),'invalid index');
 eq(!fn(b,{...a,footprintFaces:[0,2]}),'disconnected');
 eq(!fn(b,{...a,footprintFaces:[0,4]}),'same direction edge');
 eq(!fn(b,{...a,footprintFaces:[0,1,6]}),'non-manifold edge');
 eq(!fn(b,{...a,footprintFaces:[0,7]}),'duplicate triangle');
 eq(!fn({...b,vertices:b.vertices.map((p,i)=>i===3?[.5,.5,0]:p)},a),'degenerate');
 eq(!fn(b,{...a,footprintFaces:Array(4097).fill(0)}),'size cap');
 eq(!fn(b,{...a,footprintFaces:[0,5]}),'bad winding');
 eq(fn(b,{...a,footprintFaces:[0]})?.vertices.length===3,'single face supported');
 return n;
}
const {attachmentFootprintPins}=require('../studio/sculpt-native-adapters.js');
console.log('footprint helper assertions:',footprintTests(attachmentFootprintPins));
const b3={id:'bone:1',boneId:1,revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[2,2,0]],tri:[0,1,2,2,1,3]};
const a3={id:'footprint',bones:[1,0],A:{now:[.25,.25,0],surfaceAnchor:{revision:'r1',face:0,weights:[.5,.25,.25],footprintFaces:[0,1]}}};
const r3=createBoneReview({bone:b3,bands:[a3],manifest});
if(!r3.anchors.complete||r3.anchors.pins.join(',')!=='0,1,2,3')throw Error('footprint adapter union');
const c3={target:b3.id,sourceRevision:'r1',poseId:'rest',patch:{vertices:b3.vertices.map(p=>p.slice()),tri:b3.tri.slice()}};
c3.patch.vertices[4][2]=.01;if(!r3.reviewers.ligament(c3).ok)throw Error('outside footprint remains editable');
c3.patch.vertices[3][2]=.01;if(r3.reviewers.ligament(c3).ok)throw Error('adjacent footprint vertex blocked');
a3.A.surfaceAnchor.footprintFaces=[1];if(ligamentBonePins(b3,[a3]).complete)throw Error('invalid explicit footprint no fallback');
if(r3.reviewers.sdf(c3).ok)throw Error('SDF gate preserved');
console.log('footprint integration assertions: 5');

function proposalTests(fn){
 const b={id:'bone:1',boneId:1,revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[2,2,0],[.1,.1,.1],[.3,.1,.1],[.1,.3,.1],[0,0,1]],tri:[0,1,2,2,1,3,2,3,4,5,6,7,1,0,8]};
 const a={revision:'r1',face:0,weights:[.5,.25,.25]},p=[.25,.25,0],options={radiusMm:1.2};
 let n=0;const eq=(x,s)=>{if(!x)throw Error(s);n++};
 const r=fn(b,a,p,options);
 eq(r.ok&&r.proposalOnly&&r.anchor.footprintFaces.join(',')==='0,1','connected nearby faces only');
 eq(r.vertices.join(',')==='0,1,2,3','pins union');
 eq(fn(b,a,p,{radiusMm:.9}).anchor?.footprintFaces.join(',')==='0','smaller radius');
 eq(fn(b,a,p,{radiusMm:.1}).reason==='seed-outside-radius','seed must fit');
 eq(fn(b,a,p,{radiusMm:1.2,maxFaces:1}).reason==='footprint-budget','no partial footprint');
 eq(fn(b,{...a,revision:'old'},p,options).reason==='invalid-anchor','stale revision');
 eq(fn(b,a,[.25,.25,.01],options).reason==='invalid-anchor','anchor mismatch');
 eq(fn(b,a,p,{radiusMm:NaN}).reason==='invalid-options','invalid radius');
 eq(fn(b,a,p,{radiusMm:101}).reason==='invalid-options','max radius');
 eq(fn(b,a,p,{radiusMm:1.2,maxNormalAngleDeg:91}).reason==='invalid-options','invalid normal angle');
 eq(fn({...b,tri:[...b.tri,0,1,3]},a,p,options).reason==='non-manifold-edge','third incidence');
 eq(fn({...b,tri:[0,1,2,1,2,3]},a,p,options).reason==='inconsistent-winding','winding');
 eq(fn({...b,tri:[...b.tri,0,0,1]},a,p,options).reason==='invalid-mesh-face','degenerate face');
 eq(fn(b,a,p,{radiusMm:1.2,maxNormalAngleDeg:90}).anchor?.footprintFaces.includes(4),'explicit angle allows perpendicular face');
 eq(!r.anchor.footprintFaces.includes(3),'disconnected nearby shell excluded');
 eq(JSON.stringify(a)==='{"revision":"r1","face":0,"weights":[0.5,0.25,0.25]}','input unchanged');
 return n;
}
const {proposeAttachmentFootprint}=require('../studio/sculpt-native-adapters.js');
console.log('proposal helper assertions:',proposalTests(proposeAttachmentFootprint));
const b4={id:'bone:1',boneId:1,revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],tri:[0,1,2,2,1,3]};
const proposed4=proposeAttachmentFootprint(b4,{revision:'r1',face:0,weights:[.5,.25,.25]},[.25,.25,0],{radiusMm:1.2});
if(!proposed4.ok||!proposed4.proposalOnly)throw Error('proposal metadata');
const r4=createBoneReview({bone:b4,bands:[{id:'reviewed',bones:[1,0],A:{now:[.25,.25,0],surfaceAnchor:proposed4.anchor}}],manifest});
if(!r4.anchors.complete||r4.anchors.pins.join(',')!=='0,1,2,3')throw Error('reviewed proposal compatible');
if(r4.reviewers.sdf().ok)throw Error('proposal cannot bypass SDF');
console.log('proposal integration assertions: 3');

function transitionTests(transition,preview){
 const b={revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[2,0,0],[2,1,0],[.1,0,.1],[.2,0,.1],[.1,.1,.1]],tri:[0,1,2,2,1,3,2,3,4,5,6,7]};
 let n=0;const eq=(x,s)=>{if(!x)throw Error(s);n++};
 const opts={widthMm:2},a=transition(b,[0],opts),get=(a,i)=>a.weights?.find(x=>x.vertex===i)?.weight;
 eq(a.ok,'transition valid');eq(get(a,0)===0,'pin fixed');eq(get(a,1)===.5&&get(a,2)===.5,'smooth midpoint');eq(get(a,3)===undefined,'outer boundary');eq(get(a,5)===undefined,'separate shell');
 eq(get(transition(b,[0,3],opts),3)===0,'multiple pins');eq(get(transition(b,[0,0],opts),0)===0,'duplicate pins');
 eq(transition(b,[0],{widthMm:2,maxVisited:1}).reason==='transition-budget','budget fail closed');
 eq(!transition(b,[99],opts).ok,'bad pin');eq(!transition(b,[],opts).ok,'missing pins');eq(!transition(b,[0],{widthMm:0}).ok,'invalid width');
 eq(!transition({...b,tri:[0,0,1]},[0],opts).ok,'bad face');
 eq(!transition({...b,vertices:b.vertices.map((p,i)=>i===2?[.5,0,0]:p)},[0],opts).ok,'degenerate face');
 const patch={sourceRevision:'r1',tri:b.tri.slice(),vertices:b.vertices.map(p=>[p[0],p[1],p[2]+2])},r=preview(b,patch,[0],opts);
 eq(r.ok&&r.previewOnly,'preview only');eq(r.vertices[0][2]===0,'exact hard pin');eq(r.vertices[1][2]===1,'half displacement');eq(r.vertices[3][2]===2,'unrestricted exterior');eq(r.vertices[5][2]===patch.vertices[5][2],'disconnected unchanged by falloff');
 eq(patch.vertices[0][2]===2&&b.vertices[0][2]===0,'input untouched');eq(!preview(b,{...patch,sourceRevision:'old'},[0],opts).ok,'stale patch');eq(!preview(b,{...patch,tri:patch.tri.slice().reverse()},[0],opts).ok,'topology mismatch');
 eq(!preview(b,{...patch,vertices:patch.vertices.map((p,i)=>i===1?[NaN,0,0]:p)},[0],opts).ok,'bad displacement');
 return n;
}
const {attachmentTransition,previewAttachmentTransition}=require('../studio/sculpt-native-adapters.js');
console.log('transition assertions:',transitionTests(attachmentTransition,previewAttachmentTransition));
const b5={id:'bone:1',boneId:1,revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0]],tri:[0,1,2,2,1,3]};
const r5=createBoneReview({bone:b5,bands:[{id:'reviewed',bones:[1,0],A:{now:[.25,.25,0],surfaceAnchor:{revision:'r1',face:0,weights:[.5,.25,.25]}}}],manifest});
const p5=previewAttachmentTransition(b5,{sourceRevision:'r1',tri:b5.tri.slice(),vertices:b5.vertices.map(p=>[p[0],p[1],1])},r5.anchors.pins,{widthMm:2});
if(!p5.ok||p5.vertices[3][2]!==.5)throw Error('transition from reviewed pins');
const c5={target:b5.id,sourceRevision:'r1',poseId:'rest',patch:p5};
if(!r5.reviewers.ligament(c5).ok||!r5.reviewers.skeleton(c5).ok)throw Error('native reviewers accept protected preview');
if(r5.reviewers.sdf(c5).ok)throw Error('SDF veto retained');
console.log('transition integration assertions: 3');

function sessionTests(make){
 const b={revision:'r1',vertices:[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[3,0,0],[4,0,0],[3,1,0]],tri:[0,1,2,2,1,3,4,5,6]},opts={widthMm:2},p={sourceRevision:'r1',tri:b.tri.slice(),vertices:b.vertices.map(x=>x.slice())};
 let n=0;const eq=(x,s)=>{if(!x)throw Error(s);n++};
 const s=make(b,[0],opts);eq(s.ok,'session');
 const mild={...p,vertices:p.vertices.map(a=>[a[0],a[1],a[2]+.1])};
 const r=s.preview(mild);eq(r.ok&&r.previewOnly,'mild preview');eq(r.vertices[0][2]===0,'pin');eq(Math.abs(r.vertices[1][2]-.05)<1e-12,'attenuation');
 eq(JSON.stringify(r)===JSON.stringify(s.preview(mild)),'repeat deterministic');
 r.vertices[1][2]=99;eq(s.preview(mild).vertices[1][2]===.05,'output isolated');
 b.vertices[1][0]=99;eq(s.preview(mild).vertices[1][0]===1,'baseline isolated');
 const change=(i,x)=>({...p,vertices:p.vertices.map((a,j)=>j===i?x:a.slice())});
 eq(s.preview(change(5,[3,0,0])).reason==='face-area-limit','collapse');
 eq(s.preview(change(5,[10,0,0])).reason==='face-area-limit','area stretch');
 eq(s.preview(change(5,[2,0,0])).reason==='face-orientation-limit','flip');
 eq(s.preview(change(5,[4,3,0])).reason==='edge-length-limit','shear');
 eq(s.preview({...p,sourceRevision:'r0'}).reason==='invalid-patch','stale');
 eq(s.preview({...p,tri:p.tri.slice().reverse()}).reason==='invalid-patch','topology');
 eq(s.preview(change(5,[NaN,0,0])).reason==='invalid-patch','nan');
 eq(!make(b,[0],{...opts,minAreaRatio:2}).ok,'invalid limits');
 eq(!make(b,[0],{...opts,maxVisited:1}).ok,'budget');
 s.dispose();eq(s.preview(p).reason==='session-disposed','disposed');
 return n;
}
const {createAttachmentSession}=require('../studio/sculpt-native-adapters.js');
console.log('cached guarded session assertions:',sessionTests(createAttachmentSession));
