const assert=require('node:assert/strict');
const groups={assembly:['skeletal','layer','jointLayer','cartilageLayer','organLayer'],tools:['resetView','opacityBtn','collisionLayer','updateCheck'],filter:['sel','muscleSelect','cartilageSelect']};
async function openPanel(page,name){const toggle=page.locator('#'+name+'Toggle'),panel=page.locator('#'+name+'Panel');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await panel.waitFor({state:'visible'});assert.equal(await panel.getAttribute('aria-hidden'),'false');assert.equal(await panel.evaluate(el=>el.inert),false);}
async function expose(page,id){const group=Object.keys(groups).find(k=>groups[k].includes(id));if(group)await openPanel(page,group);}
async function clickControl(page,id){await expose(page,id);await page.locator('#'+id).click();}
async function selectControl(page,id,value){await expose(page,id);await page.locator('#'+id).selectOption(value);}
module.exports={openPanel,clickControl,selectControl};