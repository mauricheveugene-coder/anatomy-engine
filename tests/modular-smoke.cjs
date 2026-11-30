const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const modules=['joint-math.js','muscle-math.js','colliders.js','ik.js','geometry.js','renderer.js','muscle-groups.js'];
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
const ctx=vm.createContext({});
for(const file of [...modules,'engine.js','update.js','sw.js','hybrid.mjs','v6.js','tendon-worker.js']){
 const code=fs.readFileSync(file,'utf8');
 if(!file.endsWith('.mjs'))new vm.Script(code,{filename:file});
 if(modules.includes(file)){assert(html.indexOf('src="./'+file+'"')>=0);assert(html.indexOf('src="./'+file+'"')<html.indexOf('src="./engine.js"'));assert(sw.includes("'./"+file+"'"));vm.runInContext(code,ctx);}
}
const check=(expr,expected)=>assert.equal(vm.runInContext(expr,ctx),expected,expr);
check('boundedAngle(200,0,180)',180);
check('shoulderFlexMax(90)',56);
check('shoulderFlexMax(180)',56);
check('v6StepScalar(1,2,100,.1,0,1).w',0);
check('JSON.stringify(AnatomyGeometry.cross([1,0,0],[0,1,0]))','[0,0,1]');
check('JSON.stringify(AnatomyGeometry.rotate([1,2,3],[0,0,0,1]))','[1,2,3]');
const ikResult=vm.runInContext('ikSolve2([],8,16)',ctx);
assert.equal(ikResult.length,2);
for(const [i,expected] of [10,20].entries()) assert(Number.isFinite(ikResult[i]) && Math.abs(ikResult[i]-expected)<1e-12, 'IK floating-point tolerance');
check('ikSolve3([], [4,8,12])[2][3]',3);
check('elasticCoordinate(0,{})',0);
check('elasticCoordinate(1,{})',1);
check('meshVolume([0,0,0,1,0,0,0,1,0,0,0,1],[0,2,1,0,1,3,0,3,2,1,2,3])',1/6);
check('sdfSample({o:[0,0,0],n:[2,2,2],d:Array(8).fill(16)},1,1,1)',2);
check('typeof AnatomyRenderer.createProgram','function');
check('JSON.stringify(AnatomyMuscleGroups.describe(AnatomyMuscleGroups.create([{name:"a",k:0,del:true},{name:"b",k:0,del:true},{name:"c",k:6,del:true}])).map(g=>g.segments.length))','[2,1]');
check('JSON.stringify(sdfWorldBounds({o:[0,0,0],n:[2,3,4],contactOrigin:[10,20,30],contactAxes:[[0,1,0],[-1,0,0],[0,0,1]]}))','[[5.99,10.01],[19.99,22.01],[29.99,36.01]]');
check('sdfContainsWorld({worldBounds:[[0,2],[0,2],[0,2]]},1,1,1)',true);
check('sdfContainsWorld({worldBounds:[[0,2],[0,2],[0,2]]},3,1,1)',false);
console.log('Modular smoke tests passed');
