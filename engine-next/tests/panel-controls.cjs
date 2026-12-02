const assert=require('node:assert/strict');
const groups={assembly:['skeletal','layer','jointLayer','cartilageLayer','organLayer','nerveLayer'],tools:['resetView','opacityBtn','collisionLayer','updateCheck'],filter:['sel','muscleSelect','cartilageSelect','filterReset']};
async function openPanel(page,name){const toggle=page.locator('#'+name+'Toggle'),panel=page.locator('#'+name+'Panel');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.waitFor({state:'visible'});assert.equal(await panel.getAttribute('aria-hidden'),'false');assert.equal(await panel.evaluate(el=>el.inert),false);}
async function expose(page,id){const group=Object.keys(groups).find(k=>groups[k].includes(id));if(group)await openPanel(page,group);}
async function clickControl(page,id){await expose(page,id);await page.locator('#'+id).click();}
async function openGroup(page,kind){await openPanel(page,'filter');const list=page.locator('#filterList-'+kind),details=list.locator('..');if(!(await details.evaluate(el=>el.open)))await details.locator('summary').click();await list.waitFor({state:'visible'});return list;}
async function selectControl(page,id,value){const kind={sel:'bone',muscleSelect:'muscle',cartilageSelect:'cartilage'}[id];if(!kind){await expose(page,id);return page.locator('#'+id).selectOption(value);}
 const list=await openGroup(page,kind),all=value==='all'||value==='-1',desired=all?[]:[String(value)];
 if(!all){const input=list.locator('input[value="'+value+'"]');assert.equal(await input.count(),1);await input.check();}
 for(const v of await list.locator('input:checked').evaluateAll(a=>a.map(x=>x.value)))if(!desired.includes(v))await list.locator('input[value="'+v+'"]').uncheck();
 const state=await page.evaluate(k=>window.anatomyStructureSelection()[k].map(String),kind);assert.deepEqual(state,desired);
 const layer={muscle:'layer',cartilage:'cartilageLayer'}[kind];if(layer&&await page.locator('#'+layer).getAttribute('aria-pressed')!=='true')await clickControl(page,layer);
}
module.exports={openPanel,openGroup,clickControl,selectControl};