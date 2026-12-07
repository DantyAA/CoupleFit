const {test,expect}=require('@playwright/test');
const sdk='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const fixture=`
export function createClient(){
 const id='00000000-0000-4000-8000-000000000001',day='2026-12-07';let calls=0;
 const tasks={sleep:7,meals:{breakfast:{photos:[],notes:'',skipped:true},lunch:{photos:[],notes:'',skipped:true},dinner:{photos:[],notes:'',skipped:true}},weightPhotos:[id+'/'+day+'/weight/synthetic'],activity:'合成散步',period:null};
 window.healthFixture={uploads:[],removed:[],refreshes:0,reads:0,failUser:false,messages:[]};
 const read=()=>({enabled:true,day,member:'男方',tasks,afterCutoff:false,todayProgress:{'男方':tasks.weightPhotos.length?3:2,'女方':1},summaries:[]});
 return {auth:{getUser:async()=>{if(window.healthFixture.failUser)return {error:{name:'TypeError'}};return {data:{user:{id}}}},getSession:async()=>({data:{session:{expires_at:0,user:{id}}}}),refreshSession:async()=>{window.healthFixture.refreshes++;return {data:{session:{expires_at:9999999999,user:{id}}}}},startAutoRefresh(){},onAuthStateChange(){},signOut:async()=>({})},
 from:name=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:async()=>({data:[]})})}),
 storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'/assets/2d/avatar-male.webp'}}),upload:async(path,file)=>{window.healthFixture.uploads.push({path,type:file.type,size:file.size});return {}},remove:async paths=>{window.healthFixture.removed.push(...paths);return {}}})},
 rpc:async(name,args)=>{if(name==='cf_daily_messages_read')return {data:window.healthFixture.messages};if(name==='cf_daily_message_send'){const m=window.healthFixture.messages;if(!m.some(x=>x.id===args.p_nonce))m.push({id:args.p_nonce,body:args.p_body,replyTo:args.p_reply_to,member:'男方',mine:true,deleted:false,createdAt:'2026-12-07T02:00:00Z'});if(window.healthFixture.dropMessageResponse){window.healthFixture.dropMessageResponse=false;return {error:{code:'network'}}}return {data:args.p_nonce}}if(name==='cf_daily_message_delete'){const m=window.healthFixture.messages.find(x=>x.id===args.p_id);m.body='';m.deleted=true;return {data:true}}if(name==='cf_daily_task_read'){window.healthFixture.reads++;return {data:read()}}if(name==='cf_daily_pair_records')return window.healthFixture.failRecords?{error:{code:'network'}}:{data:[]};if(name==='cf_daily_report_history'&&window.healthFixture.failReports)return {error:{code:'network'}};if(name==='cf_daily_report_history')return {data:[{day:'2026-12-06',member:'男方',status:'ready',cleanupPending:false,report:{rule:1,analysis:{summary:'合成 AI 日报',meals:[],reasons:{},uncertainties:[]},sleep:7,period:'off',measurement:{weight:140,unit:'jin',bodyFat:25,skeletalMuscle:28,water:52,confidence:.95},management:{score:87.5,coverage:100,parts:{nutrition:{weight:30,points:30,state:'met'},activity:{weight:30,points:30,state:'met'},sleep:{weight:25,points:12.5,state:'partial'},adaptation:{weight:15,points:15,state:'met'}}},fatReferee:{state:'insufficient',reason:'证据不足，不判胜'},nextDay:{meals:[{meal:'lunch',name:'合成蔬菜饭',ingredients:[{name:'胡萝卜',gramsForFour:400}],steps:'洗净煮熟'}],activity:'按状态休息',sleep:'合理睡眠',adaptation:'核对过敏'},disclaimer:'合成测试'}}]};if(name==='cf_daily_photo_remove'){tasks.weightPhotos=tasks.weightPhotos.filter(p=>p!==args.p_path);return {data:read()}}if(name==='cf_daily_photo_cleanup_list')return {data:[]};if(name==='cf_daily_task_save_v3'||name==='cf_daily_task_save_v2'){tasks.sleepSessions=args.p_sessions??tasks.sleepSessions;tasks.sleep=args.p_sleep;tasks.period=args.p_period;tasks.meals=args.p_entries;tasks.weightPhotos=args.p_weight;return {data:read()}}return {error:{code:'PGRST202'}};
 }};
}
`;
async function open(page,source=fixture){await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:source}));await page.clock.setFixedTime(new Date('2026-12-07T02:00:00Z'));await page.goto('/');await expect(page.locator('#taskFields')).toBeEnabled();}
test('saved check-in photos open full size, can be removed, and filled arcs remain round',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);
 await expect(page.locator('.member-meter i[data-filled]')).toHaveCount(4);await expect(page.locator('#homeCheckinMembers .pair-avatar img')).toHaveCount(2);for(const avatar of await page.locator('#homeCheckinMembers .pair-avatar').all()){await expect(avatar).toBeVisible();expect((await avatar.boundingBox()).width).toBeGreaterThanOrEqual(44);}
 expect(await page.locator('.member-meter i').first().evaluate(el=>getComputedStyle(el,'::after').borderTopLeftRadius)).toBe('50%');
 await page.screenshot({path:info.outputPath('round-completion-arcs.png')});
 await page.locator('nav [data-tab=check]').click();
 await page.locator('[data-kind=weight]').getByRole('button',{name:'查看已保存照片'}).click();await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();await expect(page.locator('[data-kind=weight] .saved-photo-preview img')).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('dialog').getByRole('button',{name:'删除这张照片'}).click();await expect(page.locator('#photo-count-weight')).toHaveText('已保存 0 张');await expect(page.locator('#taskProgress')).toHaveText('已保存 2/3 项必交');
 await page.screenshot({path:info.outputPath('saved-photo-controls.png')});expect(errors).toEqual([]);
});
test('resume refreshes an expired session, recovers a transient failure and preserves an edited draft',async({page})=>{
 await open(page);await page.locator('nav [data-tab=check]').click();await page.locator('#taskActivity').fill('合成尚未提交草稿');
 await page.clock.setFixedTime(new Date('2026-12-07T02:15:00Z'));
 await page.evaluate(()=>{window.healthFixture.failUser=true;window.dispatchEvent(new Event('online'))});await expect(page.locator('#authStatus')).toContainText('暂时连接失败');await expect(page.locator('#taskActivity')).toHaveValue('合成尚未提交草稿');
 await page.clock.setFixedTime(new Date('2026-12-07T02:16:00Z'));
 await page.evaluate(()=>{window.healthFixture.failUser=false;document.dispatchEvent(new Event('visibilitychange'))});await expect(page.locator('#authStatus')).toContainText('已连接');expect(await page.evaluate(()=>window.healthFixture.refreshes)).toBeGreaterThan(0);await expect(page.locator('#taskActivity')).toHaveValue('合成尚未提交草稿');await expect(page.locator('#taskFields')).toBeEnabled();
});
test('HEIC still frame conversion is uploaded as JPEG and archived AI report remains visible',async({page})=>{
 await open(page);await page.locator('nav [data-tab=check]').click();
 // Generated from a synthetic test card, containing no private data. Chromium
 // uses the vendored decoder; WebKit may use native HEIC decoding.
 await page.locator('#taskPhoto-breakfast').setInputFiles(require('node:path').join(__dirname,'fixtures/synthetic-scale.heic'));await page.locator('[data-kind=breakfast]>summary').click();await page.locator('[data-kind=breakfast] button[aria-pressed]').click();
 await page.locator('#saveDailyTasks').click();await expect(page.locator('#taskFeedback')).toContainText('已保存');expect(await page.evaluate(()=>window.healthFixture.uploads[0]?.type)).toBe('image/jpeg');
 await page.locator('nav [data-tab=history]').click();await page.locator('.daily-report > summary').click();await page.locator('.report-overview summary').click();await expect(page.getByText('AI 日报 · 合成 AI 日报',{exact:true})).toBeVisible();await page.getByText('明日安排与买菜清单',{exact:true}).click();await page.getByText('评分依据',{exact:true}).click();await page.getByText('体测与趋势',{exact:true}).click();const shopping=page.getByRole('table',{name:'四人份买菜清单',exact:true});await expect(shopping.getByRole('row').filter({hasText:'胡萝卜'})).toContainText('400');await expect(page.getByRole('table',{name:'健康管理评分明细',exact:true})).toBeVisible();const measurements=page.getByRole('table',{name:'体测截图识别',exact:true});await expect(measurements).toBeVisible();await expect(measurements.getByRole('row').filter({hasText:'脂肪量（估算）'})).toContainText('17.5');await expect(measurements.getByRole('row').filter({hasText:'体重（统一单位）'})).toContainText('70');await expect(page.getByRole('table',{name:'前后 7 日趋势对照',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:test.info().outputPath('daily-report-tables.png'),fullPage:true});
});
test('motion is live across primary pages and respects reduced motion',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);
 await expect(page.locator('body')).toHaveAttribute('data-motion','full');
 await expect(page.locator('.motion-scene')).toHaveCount(5);
 const ambient=page.locator('.motion-atmosphere i').first();await expect(ambient).toBeAttached();
 // Wait for an observed frame change rather than assuming the CI compositor starts within 150 ms.
 const before=await ambient.evaluate(n=>getComputedStyle(n).transform);await expect.poll(()=>ambient.evaluate(n=>getComputedStyle(n).transform),{timeout:5000}).not.toBe(before);
 await page.evaluate(()=>{window.motionParticleCount=0;new MutationObserver(rs=>{for(const r of rs)for(const n of r.addedNodes)if(n.classList?.contains('motion-spark'))window.motionParticleCount++;}).observe(document.querySelector('.motion-particles'),{childList:true});});
 for(const tab of ['check','race','history','settings','home']){
  await page.locator(`nav [data-tab=${tab}]`).click();await expect(page.locator(`[data-page=${tab}] .motion-scene`)).toBeVisible();
 }
 expect(await page.evaluate(()=>window.motionParticleCount)).toBeGreaterThan(0);await expect(page.locator('.motion-spark')).toHaveCount(0,{timeout:3000});
 await page.screenshot({path:info.outputPath('animated-home.png')});
 await page.emulateMedia({reducedMotion:'reduce'});await expect(page.locator('body')).toHaveAttribute('data-motion','reduced');await expect(page.locator('.motion-atmosphere i')).toHaveCount(0);
 await page.locator('nav [data-tab=check]').click();await expect(page.locator('#taskActivity')).toBeVisible();await expect(page.locator('.motion-spark')).toHaveCount(0);expect(errors).toEqual([]);
});

test('female status defaults to off and manual selection is retained',async({page})=>{
 await open(page,fixture.replaceAll('男方','女方'));await page.locator('nav [data-tab=check]').click();
 await expect(page.locator('#taskPeriod')).toHaveValue('off');
 await page.locator('#taskPeriod').selectOption('on');await page.locator('#saveDailyTasks').tap();await expect(page.locator('#taskFeedback')).toContainText('已保存');await expect(page.locator('#taskPeriod')).toHaveValue('on');
 const states=await page.evaluate(async()=>{const {renderDailyReport}=await import('/daily-report-view.mjs');return [null,'off','on'].map(period=>{const node=renderDailyReport({member:'女方',status:'ready',report:{period}});return [...node.querySelectorAll('tr')].find(r=>r.textContent.startsWith('当前状态'))?.textContent;});});
 expect(states[0]).toContain('非生理期');expect(states[1]).toContain('非生理期');expect(states[2]).toContain('生理期中');
});

test('date-bound notes support replies, safe text, idempotent retry and own withdrawal',async({page})=>{
 await open(page);await page.evaluate(()=>window.healthFixture.messages.push({id:'partner',member:'女方',mine:false,body:'<img src=x onerror=alert(1)> 今天要好好吃饭',createdAt:'2026-12-07T01:00:00Z',deleted:false}));
 await page.locator('nav [data-tab=history]').click();await page.locator('.daily-report>summary').click();await page.getByRole('button',{name:'2026-12-06 的悄悄话'}).click();
 const sheet=page.getByRole('dialog',{name:'2026-12-06 · 悄悄话'});await expect(sheet.getByText('<img src=x onerror=alert(1)> 今天要好好吃饭',{exact:true})).toBeVisible();await expect(sheet.locator('img')).toHaveCount(0);
 await sheet.getByRole('button',{name:'回复',exact:true}).click();await sheet.getByRole('textbox').fill('合成鼓励，今晚一起散步');await page.evaluate(()=>window.healthFixture.dropMessageResponse=true);await sheet.getByRole('button',{name:'送出这句话'}).click();await expect(sheet.getByRole('status')).toContainText('文字已保留');await expect(sheet.getByRole('textbox')).toHaveValue('合成鼓励，今晚一起散步');
 await sheet.getByRole('button',{name:'送出这句话'}).click();await expect(sheet.getByRole('status')).toContainText('已送达');expect(await page.evaluate(()=>window.healthFixture.messages.length)).toBe(2);await expect(sheet.locator('blockquote')).toContainText('女方');const sendBox=await sheet.getByRole('button',{name:'送出这句话'}).boundingBox();expect(sendBox.y+sendBox.height).toBeLessThanOrEqual(page.viewportSize().height);await sheet.screenshot({path:test.info().outputPath('daily-notes.png')});const portrait=page.viewportSize();await page.setViewportSize({width:844,height:390});await sheet.getByRole('button',{name:'送出这句话'}).scrollIntoViewIfNeeded();const landscapeBox=await sheet.getByRole('button',{name:'送出这句话'}).boundingBox();expect(landscapeBox.y).toBeGreaterThanOrEqual(0);expect(landscapeBox.y+landscapeBox.height).toBeLessThanOrEqual(390);await page.setViewportSize(portrait);
 page.once('dialog',d=>d.accept());await sheet.getByRole('button',{name:'撤回',exact:true}).click();await expect(sheet.getByText('这句话已撤回',{exact:true})).toBeVisible();await expect(sheet.getByRole('button',{name:'撤回',exact:true})).toHaveCount(0);
 await sheet.getByRole('button',{name:'关闭',exact:true}).click();await page.getByRole('button',{name:'2026-12-06 的悄悄话'}).click();await expect(sheet.getByText('这句话已撤回',{exact:true})).toBeVisible();
 await sheet.getByRole('textbox').fill('合成未提交文字');await sheet.locator('li').first().evaluate(n=>window.noteBubble=n);await sheet.getByRole('button',{name:'刷新留言'}).click();await expect(sheet.getByRole('status')).toContainText('只对双方可见');await expect(sheet.getByRole('textbox')).toHaveValue('合成未提交文字');expect(await sheet.locator('li').first().evaluate(n=>window.noteBubble===n)).toBe(true);
 await page.evaluate(()=>window.cfSetDailyTaskBackend(null));await expect(sheet).not.toBeVisible();await expect(sheet.locator('li')).toHaveCount(0);
});

test('home portraits render while check-in module is unavailable',async({page})=>{
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture}));await page.route('**/daily-task-page.mjs',r=>r.abort());await page.goto('/');await expect(page.locator('#authStatus')).toContainText('已连接');
 const avatars=page.locator('#homeCheckinMembers .pair-avatar');await expect(avatars).toHaveCount(2);
 for(const image of await avatars.locator('img').all()){await expect(image).toBeVisible();await expect.poll(()=>image.evaluate(n=>n.complete&&n.naturalWidth>0)).toBe(true);}
 for(const avatar of await avatars.all()){const box=await avatar.boundingBox();expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);}
 await page.screenshot({path:test.info().outputPath('home-static-portraits.png')});
});


test('history distinguishes partial network failures from empty data and offers retry',async({page})=>{
 await open(page);await page.evaluate(()=>window.healthFixture.failRecords=true);
 await page.locator('nav [data-tab=history]').click();
 await expect(page.locator('#pairRecordStatus')).toContainText('打卡记录暂时读取失败');
 await expect(page.locator('.daily-report')).toHaveCount(1);
 const retry=page.getByRole('button',{name:'重新读取记录与日报'});await expect(retry).toBeVisible();
 await page.evaluate(()=>{window.healthFixture.failRecords=false;window.healthFixture.failReports=true;});
 await retry.click();await expect(page.locator('#pairRecordStatus')).toContainText('AI 日报暂时读取失败');
 await expect(page.locator('#pairRecordStatus')).not.toContainText('本月还没有');
 await page.evaluate(()=>window.healthFixture.failReports=false);await retry.click();
 await expect(retry).toBeHidden();await expect(page.locator('.daily-report')).toHaveCount(1);
 await page.locator('.daily-report>summary').click();
 await page.evaluate(()=>{window.healthFixture.failReports=true;window.healthFixture.failRecords=true;});
 await page.locator('nav [data-tab=history]').click();
 await expect(page.locator('#pairRecordStatus')).toContainText('记录和日报暂时读取失败');
 await expect(page.locator('.daily-report')).toHaveAttribute('open','');
 await expect(page.locator('#pairRecordResults')).not.toHaveAttribute('aria-busy');
 await page.evaluate(()=>window.cfSetDailyTaskBackend(null));
 await expect(retry).toBeHidden();await expect(page.locator('.daily-report')).toHaveCount(0);
});


test('journal flow groups a date and routes home, review and settings without duplicate conversation entries',async({page},info)=>{
 await open(page);await expect(page.locator('#homeActionLabel')).toHaveText('查看已保存记录');
 await expect(page.locator('#homeNextStep')).toContainText('三项必交已保存');
 await page.locator('[data-task-kind=sleep]').click();await expect(page.locator('#sleepStart')).toBeFocused();
 await page.locator('nav [data-tab=home]').click();
 await expect(page.locator('[data-page=home] .health-more')).toHaveCount(0);
 await page.locator('#quickJournal').click();await expect(page.locator('.journal-day')).toHaveCount(1);
 const day=page.locator('.journal-day');await expect(day.getByRole('button',{name:'2026-12-06 的悄悄话'})).toHaveCount(1);
 await day.locator('.daily-report>summary').click();await page.screenshot({path:info.outputPath('date-journal.png'),fullPage:true});
 await page.locator('nav [data-tab=race]').click();await page.getByRole('link',{name:'每日健康报告与留言'}).click();await expect(day).toBeVisible();
 await page.locator('nav [data-tab=settings]').click();await page.getByRole('button',{name:'管理账号',exact:true}).click();await expect(page.locator('#account')).toBeVisible();
 await page.locator('#accountToggle').click();await expect(page.locator('#account')).toBeHidden();
 await page.locator('[data-page=settings] .health-more>summary').click();await expect(page.getByRole('link',{name:'备餐工具',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'备餐工具',exact:true}).click();await expect(page.locator('#familyMealCard')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});


test('a shared date contains both partners, original evidence and one conversation',async({page})=>{
 await open(page);
 await page.evaluate(async()=>{
  const host=window.cfDailyTaskBackend, reports=await host.reports('2026-12');
  window.cfSetDailyTaskBackend({...host,
   reports:async()=>[reports[0],{...reports[0],member:'女方'}],
   records:async()=>[{day:'2026-12-06',member:'男方',sleep:7,meals:{}},{day:'2026-12-07',member:'女方',sleep:8,meals:{}}]
  });
 });
 await page.locator('nav [data-tab=history]').click();
 await expect(page.locator('.journal-day')).toHaveCount(2);
 await expect(page.locator('.journal-day').first()).toHaveAttribute('data-day','2026-12-07');
 const shared=page.locator('.journal-day[data-day="2026-12-06"]');
 await expect(shared.locator('.pair-record')).toHaveCount(3);
 await expect(shared.getByRole('button',{name:'2026-12-06 的悄悄话'})).toHaveCount(1);
 await expect(shared.locator('.journal-day-meta')).toContainText('男方 · 女方 / 2 份日报 · 1 份原始记录');
 await shared.getByRole('button',{name:'2026-12-06 的悄悄话'}).click();
 await expect(page.getByRole('dialog',{name:'2026-12-06 · 悄悄话'})).toBeVisible();
 await page.getByRole('button',{name:'关闭',exact:true}).click();
 await page.evaluate(()=>window.cfSetDailyTaskBackend(null));await expect(page.locator('.journal-day')).toHaveCount(0);
});
