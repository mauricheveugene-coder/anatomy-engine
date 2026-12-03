const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../ci-monitor.html'),'utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new Function(js);
const api=new Function(js.slice(0,js.indexOf("const repo="))+";return {summarize,allowedLink,validTarget,nextDelay};")();
const items=[{status:'completed',conclusion:'success'},{status:'completed',conclusion:'failure'},{status:'completed',conclusion:'skipped'},{status:'in_progress'}];
assert.deepEqual(api.summarize(items,4),{total:4,done:3,success:1,skipped:1,blocked:1,pending:1,percent:75});
assert.equal(api.summarize([],0).percent,null);assert.equal(api.summarize(items,5).percent,null);assert.equal(api.summarize(items.slice(0,3),3).percent,100);assert.equal(api.summarize([{status:'completed',conclusion:'cancelled'}],1).blocked,1);
assert(api.validTarget('sha','a'.repeat(40)));assert(!api.validTarget('sha','main'));assert(api.validTarget('run','47031768541'));assert(!api.validTarget('run','../secret'));
assert(api.allowedLink('https://github.com/mauricheveugene-coder/anatomy-engine/actions/runs/12'));assert.equal(api.allowedLink('https://evil.example/'),null);assert.equal(api.allowedLink('javascript:alert(1)'),null);assert.equal(api.nextDelay('0','1000',0),1001000);assert.equal(api.nextDelay(null,null,0),75000);
console.log('PASS CI monitor syntax, progress, failure, missing data, URL and rate-limit fixtures');