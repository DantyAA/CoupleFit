const {test,expect}=require('@playwright/test');

// Replace the SDK at the network boundary: exercise the real cloud.js and UI
// without credentials, production data, or writes to the live database.
test('cloud check-in unlocks the daily gift only for the signed-in member',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({
   contentType:'application/javascript',body:`
    let rows=[];
    export function createClient(){return {
     auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
     from:table=>({
      select:()=>({
       eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:rows})}),
       order:async()=>({data:rows})
      }),
      upsert:async row=>{rows=[{...row,photos:[]}];return {error:null}}
     })
    }}
   `});
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await expect.poll(()=>page.evaluate(()=>window.cfData.getRecords().length)).toBe(0);
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await page.locator('[data-tab=check]').click();
 await page.locator('#weight').fill('160');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toHaveText('云端保存成功');
 await expect(page.locator('#latest')).toContainText('云端打卡 1 条');
 await page.locator('[data-tab=home]').click();
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 // Loading local records again must not overwrite the active cloud view.
 await page.evaluate(()=>window.dispatchEvent(new Event('cf-render')));
 await expect(page.locator('#latest')).toContainText('云端打卡 1 条');
 await expect(page.locator('#trend')).toContainText('160.0 斤');
 const day=await page.locator('#date').inputValue();
 const beforePartner=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(day=>window.cfData.setCloudRecords([
  {who:'女方',date:day,weight:120,own:false}
 ]),day);
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(beforePartner);
 await page.evaluate(day=>window.cfData.setCloudRecords([
  {who:'男方',date:day,weight:160,own:true}
 ]),day);
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 await page.locator('#gachaDraw').click();
 await expect(page.locator('#gachaResult')).toBeVisible();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await page.reload();
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeDisabled();
 await expect(page.locator('#gachaStatus')).toContainText('今日礼盒已领取');
});

test('local records remain accessible and exportable while signed in',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   export function createClient(){return {
    auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:async()=>({data:[{user_id:'test-self',day:'2020-02-01',weight:150,photos:[]}]})})})
   }}
  `});
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('couplefit',1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{const tx=req.result.transaction('records','readwrite');tx.objectStore('records').put({key:'男方2020-01-01',who:'男方',date:'2020-01-01',weight:160,photos:[]});tx.oncomplete=()=>{req.result.close();resolve()};tx.onerror=()=>reject(tx.error)};
 }));
 await page.reload();
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=history]').click();
 await expect(page.locator('#history')).toContainText('150');
 await expect(page.locator('#local-records')).not.toHaveAttribute('open','');
 await page.locator('#local-records summary').click();
 await expect(page.locator('#local-records-list')).toContainText('2020-01-01 · 男方 · 160斤');
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#export-local').click();
 const download=await downloadPromise;
 const stream=await download.createReadStream();let data='';for await(const chunk of stream)data+=chunk;
 expect(JSON.parse(data)).toMatchObject([{who:'男方',date:'2020-01-01',weight:160,photos:[]}]);
 await expect(page.locator('#history')).toContainText('150');
});

test('cloud save refuses to write when fresh records cannot be read',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   let reads=0; window.cloudTestWrites=0;
   export function createClient(){return {
    auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:null,error:{message:'offline'}})}),order:async()=>({data:[]})}),upsert:async()=>{window.cloudTestWrites++;return {error:null}}})
   }}
  `});
  return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await expect.poll(()=>page.evaluate(()=>window.cfData.getRecords().length)).toBe(0);
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#notes').fill('测试记录');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toContainText('无法读取最新云端记录');
 await expect(page.locator('#weight')).toHaveValue('160');await expect(page.locator('#notes')).toHaveValue('测试记录');
 expect(await page.evaluate(()=>window.cloudTestWrites)).toBe(0);
});

test('cloud save asks before updating a record created after the page loaded',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   let reads=0;window.cloudTestWrites=0;
   export function createClient(){return {
    auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:[{user_id:'test-self',day:document.getElementById('date').value,weight:150,photos:['existing-photo']}]})}),order:async()=>({data:[]})}),upsert:async()=>{window.cloudTestWrites++;return {error:null}}})
   }}
  `});
  return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await expect.poll(()=>page.evaluate(()=>window.cfData.getRecords().length)).toBe(0);
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');
 let confirmation='';page.once('dialog',async dialog=>{confirmation=dialog.message();await dialog.dismiss()});await page.locator('#form button').click();
 await expect.poll(()=>confirmation).toContain('保留原截图');
 expect(await page.evaluate(()=>window.cloudTestWrites)).toBe(0);await expect(page.locator('#weight')).toHaveValue('160');
});

test('a refresh failure after a successful cloud write does not report the save as failed',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   let reads=0;window.cloudTestWrites=0;
   export function createClient(){return {
    auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:[]})}),order:async()=>++reads===1?{data:[]}:{data:null,error:{message:'offline'}}}),upsert:async()=>{window.cloudTestWrites++;return {error:null}}})
   }}
  `});
  return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await expect.poll(()=>page.evaluate(()=>window.cfData.getRecords().length)).toBe(0);
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();
 await expect(page.locator('#status')).toHaveText('云端保存成功，列表暂时无法刷新。');
 expect(await page.evaluate(()=>window.cloudTestWrites)).toBe(1);
});

test('an uncertain database write never deletes photos that may be referenced',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   window.cloudTest={uploads:0,removes:0,writes:0};
   export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:[]})}),order:async()=>({data:[]})}),upsert:async()=>{window.cloudTest.writes++;throw Error('connection lost')}}),
    storage:{from:()=>({upload:async()=>{window.cloudTest.uploads++;return {error:null}},remove:async()=>{window.cloudTest.removes++;return {error:null}}})}
   }}
  `});return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');
 await page.locator('#photos').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')});
 await page.locator('#form button').click();await expect(page.locator('#status')).toContainText('结果暂未确认');
 expect(await page.evaluate(()=>window.cloudTest)).toEqual({uploads:1,removes:0,writes:1});
 await expect(page.locator('#weight')).toHaveValue('160');await expect(page.locator('#photoCount')).toContainText('1');
});

test('cloud backup includes fresh records and screenshot contents',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:()=>{const rows=[{user_id:'test-self',day:'2020-01-01',weight:160,photos:['test-self/test.png']},{user_id:'test-self',day:'2019-12-31',weight:161,photos:[]}];const q={then:resolve=>resolve({data:rows}),order:()=>q,range:async start=>({data:rows.slice(start,start+1)})};return q}})}),
    storage:{from:()=>({download:async()=>({data:new Blob(['synthetic image'],{type:'image/png'}),error:null})})}
   }}
  `});return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=history]').click();const waiting=page.waitForEvent('download');await page.locator('#export').click();
 const download=await waiting;expect(download.suggestedFilename()).toBe('couplefit-cloud-backup.json');
 const stream=await download.createReadStream();let text='';for await(const chunk of stream)text+=chunk;
 const backup=JSON.parse(text);expect(backup.schemaVersion).toBe(1);expect(backup.records).toHaveLength(2);expect(backup.records[0]).toMatchObject({weight:160,photos:['test-self/test.png'],photoFiles:[{path:'test-self/test.png',dataUrl:'data:image/png;base64,c3ludGhldGljIGltYWdl'}]});
 await expect(page.locator('#cloud-export-status')).toContainText('备份已生成');
});

test('cloud backup fails visibly when a screenshot cannot be downloaded',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:()=>{const rows=[{user_id:'test-self',day:'2020-01-01',weight:160,photos:['test-self/test.png']}];const q={then:resolve=>resolve({data:rows}),order:()=>q,range:async start=>({data:start?[]:rows})};return q}})}),
    storage:{from:()=>({download:async()=>({data:null,error:{message:'not available'}})})}
   }}
  `});return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=history]').click();let downloads=0;page.on('download',()=>downloads++);
 await page.locator('#export').click();await expect(page.locator('#cloud-export-status')).toContainText('备份未生成');
 expect(downloads).toBe(0);await expect(page.locator('#export')).toBeEnabled();
});

test('duplicate same-day cloud records block the update',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   window.cloudTestWrites=0;
   export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}})},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:[{photos:[]},{photos:[]}]})}),order:async()=>({data:[]})}),upsert:async()=>{window.cloudTestWrites++;return {error:null}}})
   }}
  `});return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();
 await expect(page.locator('#status')).toContainText('当天存在多条记录');expect(await page.evaluate(()=>window.cloudTestWrites)).toBe(0);
});

test('logout during the fresh record check prevents a late cloud write',async({page})=>{
 await page.addInitScript(()=>{window.testReadWait=new Promise(resolve=>window.testResolveRead=resolve);window.testSignOutWait=new Promise(resolve=>window.testResolveSignOut=resolve);window.testWrites=0;window.testReadStarted=false});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
 export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}}),signOut:async()=>{await window.testSignOutWait;return {}}},
 from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>{window.testReadStarted=true;await window.testReadWait;window.testReadFinished=true;return {data:[]}}}),order:async()=>({data:[]})}),upsert:async()=>{window.testWrites++;return {error:null}}})}}
 `});return route.abort()});
 await page.goto('/');await expect(page.locator('#mode')).toContainText('云端同步');await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();
 await expect.poll(()=>page.evaluate(()=>window.testReadStarted)).toBe(true);await page.locator('#accountToggle').click();await page.locator('#logout').click();
 await page.evaluate(()=>window.testResolveRead());await expect.poll(()=>page.evaluate(()=>window.testReadFinished)).toBe(true);await expect.poll(()=>page.evaluate(()=>window.testWrites)).toBe(0);await expect(page.locator('#status')).not.toHaveText('云端保存成功');
 await page.evaluate(()=>window.testResolveSignOut());
});

test('a write completing after logout cannot report success on the old page',async({page})=>{
 await page.addInitScript(()=>{window.testWriteWait=new Promise(resolve=>window.testResolveWrite=resolve);window.testSignOutWait=new Promise(resolve=>window.testResolveSignOut=resolve);window.testWrites=0});
 await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
 export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:'test-self'}}}),signOut:async()=>{await window.testSignOutWait;return {}}},
 from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}}),eq:async()=>({data:[]})}),order:async()=>({data:[]})}),upsert:async()=>{window.testWrites++;await window.testWriteWait;window.testWriteFinished=true;return {error:null}}})}}
 `});return route.abort()});
 await page.goto('/');await expect(page.locator('#mode')).toContainText('云端同步');await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();
 await expect.poll(()=>page.evaluate(()=>window.testWrites)).toBe(1);await page.locator('#accountToggle').click();await page.locator('#logout').click();
 await page.evaluate(()=>window.testResolveWrite());await expect.poll(()=>page.evaluate(()=>window.testWriteFinished)).toBe(true);await expect(page.locator('#status')).not.toHaveText('云端保存成功');await expect(page.locator('#weight')).toHaveValue('160');
 await page.evaluate(()=>window.testResolveSignOut());
});

test('switching accounts during cloud backup never downloads a mixed export',async({page})=>{
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.hostname==='127.0.0.1')return route.continue();
  if(url.pathname.includes('/npm/@supabase/supabase-js@'))return route.fulfill({contentType:'application/javascript',body:`
   let owner='test-self',callback;window.switchCloudUser=()=>{owner='test-other';callback('SIGNED_IN',{user:{id:owner}})};
   window.photoWait=new Promise(resolve=>window.releasePhoto=resolve);
   export function createClient(){return {auth:{getUser:async()=>({data:{user:{id:owner}}}),onAuthStateChange:cb=>{callback=cb;return {data:{subscription:{unsubscribe(){}}}}}},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:()=>{const rows=[{user_id:owner,day:'2020-01-01',weight:160,photos:['test-self/test.png']}];const q={then:resolve=>resolve({data:rows}),order:()=>q,range:async start=>({data:start?[]:rows})};return q}})}),
    storage:{from:()=>({download:async()=>{window.photoRequested=true;await window.photoWait;return {data:new Blob(['synthetic'],{type:'image/png'}),error:null}}})}
   }}
  `});return route.abort();
 });
 await page.goto('/');await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');await page.locator('[data-tab=history]').click();
 let downloads=0;page.on('download',()=>downloads++);await page.locator('#export').click();await expect.poll(()=>page.evaluate(()=>Boolean(window.photoRequested))).toBe(true);
 await page.evaluate(()=>{window.switchCloudUser();window.releasePhoto()});await expect(page.locator('#export')).toBeEnabled();
 expect(downloads).toBe(0);await expect(page.locator('#cloud-export-status')).not.toContainText('备份已生成');
});
