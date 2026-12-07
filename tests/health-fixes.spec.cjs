const {test,expect}=require('@playwright/test');
const sdk='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const fixture=`
export function createClient(){
 const id='00000000-0000-4000-8000-000000000001',day='2026-12-07';let calls=0;
 const tasks={sleep:7,meals:{breakfast:{photos:[],notes:'',skipped:true},lunch:{photos:[],notes:'',skipped:true},dinner:{photos:[],notes:'',skipped:true}},weightPhotos:[id+'/'+day+'/weight/synthetic'],activity:'合成散步',period:null};
 window.healthFixture={uploads:[],removed:[],refreshes:0,reads:0,failUser:false};
 const read=()=>({enabled:true,day,member:'男方',tasks,afterCutoff:false,todayProgress:{'男方':tasks.weightPhotos.length?3:2,'女方':1},summaries:[]});
 return {auth:{getUser:async()=>{if(window.healthFixture.failUser)return {error:{name:'TypeError'}};return {data:{user:{id}}}},getSession:async()=>({data:{session:{expires_at:0,user:{id}}}}),refreshSession:async()=>{window.healthFixture.refreshes++;return {data:{session:{expires_at:9999999999,user:{id}}}}},startAutoRefresh(){},onAuthStateChange(){},signOut:async()=>({})},
 from:name=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})}),order:async()=>({data:[]})})}),
 storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'/assets/2d/avatar-male.webp'}}),upload:async(path,file)=>{window.healthFixture.uploads.push({path,type:file.type,size:file.size});return {}},remove:async paths=>{window.healthFixture.removed.push(...paths);return {}}})},
 rpc:async(name,args)=>{if(name==='cf_daily_task_read'){window.healthFixture.reads++;return {data:read()}}if(name==='cf_daily_pair_records')return {data:[]};if(name==='cf_daily_report_history')return {data:[{day:'2026-12-06',member:'男方',status:'ready',cleanupPending:false,report:{rule:1,analysis:{summary:'合成 AI 日报',meals:[],reasons:{},uncertainties:[]},management:{score:null},fatReferee:{state:'insufficient',reason:'证据不足，不判胜'},nextDay:{meals:[{meal:'lunch',name:'合成蔬菜饭',ingredients:[{name:'胡萝卜',gramsForFour:400}],steps:'洗净煮熟'}],activity:'按状态休息',sleep:'合理睡眠',adaptation:'核对过敏'},disclaimer:'合成测试'}}]};if(name==='cf_daily_photo_remove'){tasks.weightPhotos=tasks.weightPhotos.filter(p=>p!==args.p_path);return {data:read()}}if(name==='cf_daily_photo_cleanup_list')return {data:[]};if(name==='cf_daily_task_save_v2'){tasks.sleep=args.p_sleep;tasks.meals=args.p_entries;tasks.weightPhotos=args.p_weight;return {data:read()}}return {error:{code:'PGRST202'}};
 }};
}
`;
async function open(page){await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture}));await page.clock.setFixedTime(new Date('2026-12-07T02:00:00Z'));await page.goto('/');await expect(page.locator('#taskFields')).toBeEnabled();}
test('saved check-in photos open full size, can be removed, and filled arcs remain round',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);
 await expect(page.locator('.member-meter i[data-filled]')).toHaveCount(4);
 expect(await page.locator('.member-meter i').first().evaluate(el=>getComputedStyle(el,'::after').borderTopLeftRadius)).toBe('50%');
 await page.screenshot({path:info.outputPath('round-completion-arcs.png')});
 await page.locator('nav [data-tab=check]').click();
 await page.locator('[data-kind=weight]').getByRole('button',{name:'查看已保存照片'}).click();await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();await page.getByRole('button',{name:'关闭照片'}).click();
 page.once('dialog',d=>d.accept());await page.locator('[data-kind=weight]').getByRole('button',{name:'删除照片'}).click();await expect(page.locator('#photo-count-weight')).toHaveText('已保存 0 张');await expect(page.locator('#taskProgress')).toHaveText('已保存 2/3 项必交');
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
 await page.locator('#taskPhoto-breakfast').setInputFiles(require('node:path').join(__dirname,'fixtures/synthetic-scale.heic'));await page.locator('[data-kind=breakfast] button[aria-pressed]').click();
 await page.locator('#saveDailyTasks').click();await expect(page.locator('#taskFeedback')).toContainText('已保存');expect(await page.evaluate(()=>window.healthFixture.uploads[0]?.type)).toBe('image/jpeg');
 await page.locator('nav [data-tab=history]').click();await page.locator('.daily-report summary').click();await expect(page.getByText('AI 日报 · 合成 AI 日报',{exact:true})).toBeVisible();await expect(page.getByText('四人份买菜清单 · 胡萝卜 400g',{exact:true})).toBeVisible();
});
