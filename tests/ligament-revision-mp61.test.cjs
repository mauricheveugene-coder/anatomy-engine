const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../engine.js'),'utf8'),start=src.indexOf('// MP61: separate geometry identity'),end=src.indexOf('const mp61GeometryKey=',start);
function verify(src,assert){
 const api=new Function(src.helper+"\nreturn {mp61GeometryIdentity,mp61GeometryMatches};")(),key=api.mp61GeometryIdentity(),a=p=>({now:p.slice(),rest:p.slice()}),band={id:'ACL',side:'left',A:a([0,0,0]),B:a([0,0,35]),axis:a([10,0,0]),bow:2,restLength:35,width:5,depth:2,attachmentFrames:[{frame:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(a),normal:[0,0,1],surfaceTriangles:[]}]};
 const job={stage:'geometry',b:band,geometryMode:'study',geometryKey:key(band,'study',40,40),pose:1,fields:1};
 const match=()=>api.mp61GeometryMatches(job,band,'study',40,40,key);
 assert(match());job.pose=9;job.fields=12;assert(match());
 band.B.now[2]++;assert(!match());band.B.now[2]--;assert(match());
 band.attachmentFrames[0].frame[1].now[0]+=1;assert(!match());band.attachmentFrames[0].frame[1].now[0]-=1;assert(match());
 band.attachmentFrames[0].surfaceTriangles=[];assert(!match());
 job.geometryKey=key(band,'study',40,40);assert(match());assert(!api.mp61GeometryMatches(job,band,'band',12,10,key));assert(!api.mp61GeometryMatches(job,{...band},'study',40,40,key));
 band.surfaceProfile={widthA:3,widthB:4};assert(!match());job.geometryKey=key(band,'study',40,40);band.surfaceProfile.widthA++;assert(!match());
}
verify({helper:src.slice(start,end)},assert);
console.log('PASS geometry revision independence and anchor/frame/profile invalidation');
