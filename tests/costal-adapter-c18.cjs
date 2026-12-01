const fs=require('node:fs'),vm=require('node:vm');
const A=require('../costal-c18-adapter.js'),chain=require('../costal-c18-chain.js'),V=require('../costal-c18-elastic.js'),lower=require('../costal-c18-lower-refined.json').meshes;
const base=vm.runInNewContext(fs.readFileSync('cartilage-engine.js','utf8')+'\n;AnatomyCartilage'),original=vm.runInNewContext(fs.readFileSync('cartilage-data.js','utf8')+'\n;cartilageData');
console.log(JSON.stringify((function(A,base,chain,V,original,lower){
 const frames=[],anchor=(id,p)=>{const a={id,p,now:p.slice()};frames.push(a);return a;},state=A.create(original,lower,anchor,base,chain,V.compensateCostalVolume),report=[];
 for(const angle of [0,-10,-5,5,10,0]){
 const tr=(id,p)=>{let a=angle*Math.PI/180*((id%5)-2)/2,c=Math.cos(a),s=Math.sin(a);return [p[0],-150+(p[1]+150)*c-(p[2]-1100)*s+angle*(id%3)/10,1100+(p[1]+150)*s+(p[2]-1100)*c];};
 for(const f of frames)f.now=tr(f.id,f.p);
 const out=A.vertices(state),old=base.vertices(state.originalMeshes);
 if(!out.every(Number.isFinite)||!old.every((x,i)=>x===out[i]))throw Error('original render changed or nonfinite output');
 let maxAnchor=0,maxVolumePct=0;
 for(const n of state.nodes){const m=n.mesh,p=state.diagnostics.posed.get(m.id);if(/-7$/.test(m.id))continue;const rest=V.costalVolume(m.v.filter((_,i)=>i%4!==3),m.tri);maxVolumePct=Math.max(maxVolumePct,100*Math.abs(V.costalVolume(p,m.tri)/rest-1));for(let i=0;i<m.v.length/4;i++){const w=m.v[4*i+3],q=m.v.slice(i*4,i*4+3);if(w===0)maxAnchor=Math.max(maxAnchor,Math.hypot(...tr(m.bone,q).map((x,k)=>x-p[3*i+k])));if(w===1&&n.parent){let j=n.map[i],r=n.parent.mesh.v.slice(j*4,j*4+3),parent=state.diagnostics.posed.get(n.parent.mesh.id),a=tr(m.sternum,q),b=tr(m.sternum,r);maxAnchor=Math.max(maxAnchor,Math.hypot(...a.map((x,k)=>p[3*i+k]-parent[3*j+k]-(x-b[k]))));}}}
 if(maxAnchor>1e-8||maxVolumePct>.001)throw Error(JSON.stringify({angle,maxAnchor,maxVolumePct}));
 report.push({angle,original:state.diagnostics.original,lower:state.diagnostics.lower,triangles:state.diagnostics.triangles,maxAnchor,maxVolumePct,originalUnchanged:true});
 }return report;
})(A,base,chain,V,original,lower),null,2));
