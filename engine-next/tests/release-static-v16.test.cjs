const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),html=read('index.html'),sw=read('sw.js'),a=JSON.parse(read('assembly.json'));
const scripts=[...html.matchAll(/<script\b[^>]*src="\.\/([^"]+)"/g)].map(m=>m[1]),assets=[...sw.matchAll(/'\.\/([^']+)'/g)].map(m=>m[1]);
const required=[...new Set([...scripts,...assets,...a.runtimeModules.flatMap(m=>m.files),...a.groups.flatMap(m=>m.files.filter(p=>p.includes('.')))])];
for(const p of required)assert(fs.existsSync(path.join(root,p)),p);
for(const p of scripts)assert(assets.includes(p),'Offline cache missing '+p);
for(const [dep,consumer] of [['skin-core.js','face-muscles.js'],['dental-core.js','dental-engine.js'],['cartilage-core.js','articular-engine.js'],['anatomy-route-core.js','vascular-v80.js'],['anatomy-shared-engines.js','engine.js'],['muscle-core.js','engine.js'],['tendon-core.js','engine.js'],['anatomy-tissue-audit.js','engine.js']])assert(scripts.indexOf(dep)>=0&&scripts.indexOf(dep)<scripts.indexOf(consumer),dep+' order');
assert(html.includes('Anatomy Engine Next 0.2.16'));assert(sw.includes('next-anatomy-0.2.16-modular-v28'));assert.equal(a.runtimeModules.length,14);
console.log('PASS '+required.length+' referenced files, offline script coverage and module order');