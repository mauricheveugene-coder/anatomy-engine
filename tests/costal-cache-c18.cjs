const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('sw.js','utf8'),result=vm.runInNewContext(source+'\n;({CACHE,ASSETS})',{self:{addEventListener(){}}});
assert(result.CACHE.includes('costal-preview'));for(const p of ['./costal-c18-chain.js','./costal-c18-elastic.js','./costal-c18-adapter.js'])assert(result.ASSETS.includes(p),p);
for(const p of result.ASSETS)assert(fs.existsSync(p),'missing precache asset '+p);
assert(!result.ASSETS.includes('./costal-c18-lower-refined.json'),'optional data must stay lazy');
assert(source.includes("new URL('./costal-c18-lower-refined.json',s).pathname"),'missing runtime cache condition');
console.log(JSON.stringify({cache:result.CACHE,precache:result.ASSETS.length,optionalData:'lazy'}));
