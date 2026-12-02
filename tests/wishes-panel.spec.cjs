const {test,expect}=require('@playwright/test');

async function mount(page){
 await page.route('**/__wishes-panel-test.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:16px;background:#f4f6ed"><main id="panel"></main><script type="module">
 import {createWorldStore,WORLD_SAVE_KEY} from '/game/save-store.mjs';
 import {createPetWishBook,PET_WISHES_KEY} from '/game/pet-wishes.mjs';
 import {mountWishesPanel} from '/game/wishes-panel.mjs';
 let at=1000;const map=new Map();window.blocked=false;window.quota=false;window.observerFail=false;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(window.quota&&k===PET_WISHES_KEY)throw new Error('QuotaExceeded');map.set(k,v)}};
 const world=createWorldStore({storage,now:()=>at}),book=createPetWishBook({storage,now:()=>at});
 const errors=[],changes=[],activities=[];
 const panel=mountWishesPanel(document.querySelector('#panel'),{book,getWorldRevision:()=>world.load().revision,isBlocked:()=>window.blocked,onChange:(v,c)=>{changes.push(c.action);if(window.observerFail)throw new Error('observer')},onError:(e,c)=>errors.push({code:e.code,...c}),onRequestActivity:k=>activities.push(k)});
 window.harness={book,world,map,panel,errors,changes,activities,advance:n=>at+=n,act(command){const before=world.load(),after=world.commit(command,{expectedRevision:before.revision});const packet={before,after,command};book.recordWorldCommit(packet);panel.refresh();return packet},corrupt(){map.set(PET_WISHES_KEY,'{broken');panel.refresh()},raw:()=>map.get(PET_WISHES_KEY),worldRaw:()=>map.get(WORLD_SAVE_KEY)};
 window.ready=true;
 </script></body></html>`}));
 await page.goto('/__wishes-panel-test.html');await page.waitForFunction(()=>window.ready);
}

test('wish choices, pause, actual gameplay progress, claim and review work through DOM',async({page})=>{
 await mount(page);await expect(page.getByText('本机保存 · 尚未联机')).toBeVisible();
 await page.locator('input[value="shady"]').check();await page.getByRole('button',{name:'接受这份心愿'}).click();
 await expect(page.getByRole('button',{name:'留下纪念页'})).toBeDisabled();
 await page.getByRole('button',{name:'去种植',exact:true}).click();
 expect(await page.evaluate(()=>harness.activities)).toEqual(['plant']);
 expect(await page.evaluate(()=>harness.book.load().active.events.length)).toBe(0);
 await page.evaluate(()=>harness.act({type:'pet'}));
 await page.getByRole('button',{name:'暂缓一下'}).click();
 await expect(page.getByText('已暂缓：进度一直保留，没有倒计时。')).toBeVisible();
 await page.getByRole('button',{name:'继续这个心愿'}).click();
 await page.evaluate(()=>{harness.act({type:'plant',plotId:'plot-1'});harness.advance(60000);harness.act({type:'harvest',plotId:'plot-1'});harness.act({type:'feed'});});
 await expect(page.getByRole('progressbar',{name:'种植进度'})).toHaveAttribute('value','1');
 const worldBefore=await page.evaluate(()=>harness.worldRaw());
 await page.getByRole('button',{name:'留下纪念页'}).click();
 expect(await page.evaluate(()=>harness.worldRaw())).toBe(worldBefore);
 await page.getByText('月莓野餐页',{exact:true}).click();
 await expect(page.locator('details[open]')).toContainText('树荫');
 await expect(page.locator('details[open]')).toContainText('4 条已保存的游戏互动');
 await page.evaluate(()=>harness.panel.refresh());await expect(page.locator('details[open]')).toHaveCount(1);
 expect(await page.evaluate(()=>harness.changes)).toEqual(['start','defer','resume','claim']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
});

test('pending receipts, failed saves, stale revisions and observer failures remain explicit',async({page})=>{
 await mount(page);await page.evaluate(()=>{window.blocked=true;harness.panel.refresh()});
 await expect(page.getByRole('button',{name:'接受这份心愿'})).toBeDisabled();
 await page.evaluate(()=>{window.blocked=false;harness.panel.refresh();window.quota=true});
 await page.getByRole('button',{name:'接受这份心愿'}).click();
 await expect(page.getByTestId('wish-status')).toHaveAttribute('data-error','true');
 expect(await page.evaluate(()=>harness.book.load().active)).toBeNull();
 expect(await page.evaluate(()=>harness.errors.at(-1))).toMatchObject({code:'STORAGE_WRITE',saved:false});
 await page.evaluate(()=>{window.quota=false;window.observerFail=true});
 await page.getByRole('button',{name:'接受这份心愿'}).click();
 await expect(page.getByTestId('wish-status')).toContainText('心愿已保存');
 expect(await page.evaluate(()=>harness.book.load().active.wishId)).toBe('moonberry-picnic');
 expect(await page.evaluate(()=>harness.errors.at(-1))).toMatchObject({action:'onChange',saved:true});
 await page.evaluate(()=>{window.observerFail=false;harness.book.defer()});
 await page.getByRole('button',{name:'暂缓一下'}).click();
 expect(await page.evaluate(()=>harness.errors.at(-1))).toMatchObject({code:'REVISION_CONFLICT',saved:false});
 await page.evaluate(()=>harness.panel.refresh());await expect(page.getByRole('button',{name:'继续这个心愿'})).toBeVisible();
});

test('corrupted book remains untouched after DOM retry and destroyed views are inert',async({page})=>{
 await mount(page);await page.evaluate(()=>harness.corrupt());
 await expect(page.getByRole('button',{name:'重试读取'})).toBeVisible();
 await page.getByRole('button',{name:'重试读取'}).click();
 expect(await page.evaluate(()=>harness.raw())).toBe('{broken');
 await expect(page.getByRole('button',{name:'接受这份心愿'})).toHaveCount(0);
 await page.evaluate(()=>harness.panel.destroy());await expect(page.locator('[data-wish-panel]')).toHaveCount(0);
 expect(await page.evaluate(()=>harness.panel.refresh())).toBeNull();
});
