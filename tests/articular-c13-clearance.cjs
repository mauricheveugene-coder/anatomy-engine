const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),A=require('../articular-engine.js'),C=require('../articular-contact.js');
const {sdfSample}=vm.runInNewContext(fs.readFileSync('colliders.js','utf8')+'\n;({sdfSample})');
const {meshes}=JSON.parse(fs.readFileSync('articular-c13-shells/articular-data.json','utf8'));assert.equal(meshes.length,268);
const manifest=JSON.parse(fs.readFileSync('sdf-regions/manifest.json','utf8')),fields=new Map();
for(const key of ['handLeft','handRight','footLeft','footRight']){const region=manifest.regions[key];assert(region,key);const rows=JSON.parse(fs.readFileSync('sdf-regions/'+region.file,'utf8'));assert.equal(rows.length,region.ids.length);for(const [id,o,n,b64,step=manifest.stepMm,quant=manifest.quantizationMm] of rows){const bytes=Buffer.from(b64,'base64'),d=new Int16Array(bytes.length/2);for(let i=0;i<d.length;i++)d[i]=bytes.readInt16LE(i*2);assert.equal(d.length,n.reduce((a,b)=>a*b,1));fields.set(id,{o,n,d,step,quant});}}
assert.equal(fields.size,106);

// C13.4b: classify incompatible rest geometry before changing the solver.
// Anchored base vertices cannot be moved by compressing the outer layer.
const sample=(id,p)=>{const f=fields.get(id);if(!f)return null;if(p.some((v,i)=>v<f.o[i]||v>f.o[i]+(f.n[i]-1)*f.step))return 100;return sdfSample(f,...p);};
const results=[];
for(const m of meshes){
 const n=m.baseVertexCount;let baseDepth=0,outerDepth=0,compressedDepth=0,baseInside=0,outerInside=0,compressionLimited=0;
 const distance=p=>Math.min(...m.opponents.map(id=>sample(id,p)));
 for(let i=0;i<n;i++){const a=m.v.slice(i*3,i*3+3),b=m.v.slice((i+n)*3,(i+n)*3+3);const da=distance(a),db=distance(b),dc=distance(a.map((x,k)=>x+.78*(b[k]-x)));baseDepth=Math.max(baseDepth,-da);outerDepth=Math.max(outerDepth,-db);compressedDepth=Math.max(compressedDepth,-dc);if(da<-.5)baseInside++;if(db<-.5)outerInside++;if(dc<-.5&&da>=.05)compressionLimited++;}
 results.push({id:m.id,bone:m.bone,opponents:m.opponents,baseDepth,outerDepth,compressedDepth,baseInside,outerInside,compressionLimited});
}
results.sort((a,b)=>Math.max(b.baseDepth,b.outerDepth)-Math.max(a.baseDepth,a.outerDepth));
console.log(JSON.stringify({checked:results.length,baseConflictMeshes:results.filter(x=>x.baseInside).length,outerConflictMeshes:results.filter(x=>x.outerInside).length,worst:results.slice(0,20)}));
fs.mkdirSync('c13-contact-audit',{recursive:true});fs.writeFileSync('c13-contact-audit/report.json',JSON.stringify(results,null,2));assert.equal(results.length,268);
