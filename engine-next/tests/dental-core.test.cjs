const assert=require('node:assert/strict'),D=require('../dental-core.js');
const frame=()=>[{now:[0,0,0]},{now:[1,0,0]},{now:[0,1,0]},{now:[0,0,1]}],upper=frame(),lower=frame(),rest=new Float32Array([1,2,3,0,0,1,2,3,4,0,1,0,3,4,5,1,0,0]);
const state={vertexCount:6,groups:new Map([[46,[{frame:upper,rest}]],[102,[{frame:lower,rest}]]])},cache=D.createCache(state),first=cache.update();
assert.deepEqual(first.ranges,[{start:0,end:18},{start:18,end:36}]);assert.deepEqual([...first.data],[...rest,...rest]);
lower.forEach(a=>a.now[2]+=5);const moved=cache.update();assert.equal(moved.data,first.data);assert.deepEqual(moved.ranges,[{start:18,end:36}]);assert.deepEqual([...moved.data.slice(0,18)],[...rest]);assert.equal(moved.data[20],8);assert.equal(moved.data[23],1);
assert.deepEqual(cache.update().ranges,[]);assert.equal(cache.stats().updates,3);
console.log('PASS dental group cache, rigid attachments, normal invariance and dirty ranges');