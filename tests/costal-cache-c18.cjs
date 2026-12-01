const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('sw.js','utf8'),result=vm.runInNewContext(source+'\n;({CACHE,ASSETS})',{self:{addEventListener(){}}});
assert(result.CACHE.includes('costal-preview'));for(const p of ['./costal-c18-chain.js','./costal-c18-elastic.js','./costal-c18-adapter.js'])assert(result.ASSETS.includes(p),p);
for(const p of result.ASSETS)assert(fs.existsSync(p),'missing precache asset '+p);
assert(!result.ASSETS.includes('./costal-c18-lower-refined.json'),'optional data must stay lazy');
assert(source.includes("new URL('./costal-c18-lower-refined.json',s).pathname"),'missing runtime cache condition');
console.log(JSON.stringify({cache:result.CACHE,precache:result.ASSETS.length,optionalData:'lazy'}));

// Simulated worker lifecycle regression; does not replace physical device tests.
(async()=>{
const scope='https://example.test/anatomy-engine/',resolve=x=>typeof x==='string'?new URL(x,scope).href:x.url;
const handlers={},stores=new Map([['anatomy-old',new Map()],['unrelated',new Map()]]),messages=[],calls=[];
let online=true,claimed=false,skipped=false;
const response=(url,ok=true)=>({ok,url,clone(){return response(url,ok)}});
class RequestMock{constructor(url,opts={}){this.url=String(url);this.method=opts.method||'GET';this.mode=opts.mode||'cors';}}
const caches={async open(name){if(!stores.has(name))stores.set(name,new Map());const s=stores.get(name);return {async addAll(reqs){for(const r of reqs)s.set(resolve(r),response(resolve(r)))},async match(r){return s.get(resolve(r))},async put(r,res){s.set(resolve(r),res)}}},async keys(){return [...stores.keys()]},async delete(name){return stores.delete(name)}};
const self={registration:{scope},addEventListener:(n,fn)=>handlers[n]=fn,async skipWaiting(){skipped=true},clients:{async claim(){claimed=true},async matchAll(){return [{postMessage:m=>messages.push(m)}]}}};
const network=async req=>{calls.push(req.url);if(!online)throw Error('offline');return response(req.url,!req.url.endsWith('bad.json'))};
const {CACHE,ASSETS}=vm.runInNewContext(source+'\n;({CACHE,ASSETS})',{self,caches,Request:RequestMock,fetch:network,URL});
const life=async n=>{let p;handlers[n]({waitUntil:v=>p=v});await p};
const request=async(url,mode='cors',method='GET')=>{let p;handlers.fetch({request:new RequestMock(new URL(url,scope),{mode,method}),respondWith:v=>p=v});return p?await p:null};
await life('install');assert(skipped&&stores.get(CACHE).size===ASSETS.length);
assert(!stores.get(CACHE).has(scope+'costal-c18-lower-refined.json'));
await life('activate');assert(claimed&&!stores.has('anatomy-old')&&stores.has('unrelated')&&messages[0].type==='ANATOMY_UPDATED');
let n=calls.length;assert((await request('./index.html?costalPreview=1','navigate')).url===scope+'index.html'&&calls.length===n);
for(const p of ['costal-c18-chain.js','costal-c18-elastic.js','costal-c18-adapter.js'])assert((await request(p)).ok&&calls.length===n);
assert((await request('costal-c18-lower-refined.json')).ok&&calls.length===n+1);
online=false;assert((await request('costal-c18-lower-refined.json')).ok&&calls.length===n+1);
assert(await request('https://else.test/a')===null&&await request('index.html','cors','POST')===null);
console.log(JSON.stringify({lifecycle:8,passed:8,scope:'mocked service worker'}));
})().catch(e=>{console.error(e);process.exitCode=1;});
