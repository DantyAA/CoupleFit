const {test,expect}=require('@playwright/test');

const sdk='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const fixture=`
export function createClient(){
 let account,member,registered,progress={'男方':0,'女方':0};
 const day='2026-12-06';
 const tasks={sleep:null,meals:{},weightPhotos:[],activity:'',period:null};
 const summaries=[{member:'男方',amount:10,missingCount:1,days:[{day:'2026-12-05',missing:['weight'],amount:10}]},{member:'女方',amount:0,missingCount:0,days:[]}];
 const read=()=>({data:{enabled:true,day,member,tasks,afterCutoff:false,todayProgress:progress,summaries}});
 return {
  auth:{
   getUser:async()=>({data:{user:account}}),
   signUp:async({options})=>{registered=options.data.requested_role;return {data:{session:null}}},
   signInWithPassword:async()=>{account={id:'fixture',user_metadata:{requested_role:registered}};return {}},
   verifyOtp:async({token})=>{
    if(token!=='123456')return {error:{code:'otp_expired'}};
    account={id:'fixture',user_metadata:{requested_role:registered}};return {};
   },
   resend:async()=>({}),
   signOut:async()=>{account=null;member=null;return {}},
  },
  from:name=>name==='cf_members'?{select:()=>({eq:()=>({maybeSingle:async()=>({data:member?{role:member}:null})})})}:
   {select:()=>({order:async()=>({data:[]})})},
  storage:{from:()=>({upload:async()=>({}),createSignedUrl:async()=>({data:{signedUrl:'/assets/2d/avatar-male.webp'}})})},
  rpc:async(name,args)=>{
   if(name==='cf_pair_member'&&args.p_code==='825193'){member=registered;return {data:member}}
   if(name==='cf_daily_task_read')return read();
   if((name==='cf_daily_task_save_v2'||name==='cf_daily_task_save_v3')){
    tasks.weightPhotos=args.p_weight;progress[member]=args.p_weight.length?1:0;return read();
   }
   if(name==='cf_daily_pair_records')return {data:[
    {day,member:'男方',sleep:7,meals:{lunch:{skipped:true,photos:[],notes:''}},weightPhotos:['left/day/weight/fixture.png']},
    {day,member:'女方',sleep:8,meals:{},weightPhotos:tasks.weightPhotos,period:'off'},
   ]};
   return {error:{code:'PGRST202'}};
  },
 };
}
`;

test('sign-in gates the app and registered partners share photo-only check-ins',async({page})=>{
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/#history');
 await expect(page.getByRole('heading',{name:'登录 假装自律'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'装过的日子'})).toBeHidden();
 await expect(page.locator('nav')).toBeHidden();

 await page.getByRole('button',{name:'注册账号'}).click();
 await page.locator('#email').fill('member@example.test');
 await page.locator('#password').fill('fixture-pass');
 await page.locator('#signupRole').selectOption('女方');
 await page.getByRole('button',{name:'注册',exact:true}).click();
 await expect(page.locator('#verifyForm')).toBeVisible();
 await page.getByRole('button',{name:'重发验证邮件'}).click();
 await expect(page.locator('#authStatus')).toContainText('已请求发送验证邮件');
 await page.locator('#emailCode').fill('111111');
 await page.getByRole('button',{name:'验证邮箱',exact:true}).click();
 await expect(page.locator('#authStatus')).toContainText('验证码已失效');
 await page.locator('#emailCode').fill('123456');
 await page.getByRole('button',{name:'验证邮箱',exact:true}).click();
 await expect(page.locator('#bindIdentity')).toHaveText('注册身份 · 女方');
 await expect(page.locator('#bindRole')).toBeHidden();
 await page.locator('#bindCode').fill('825193');
 await page.getByRole('button',{name:'提交或检查配对'}).click();

 await expect(page.getByRole('heading',{name:'装过的日子'})).toBeVisible();
 const partner=page.locator('.pair-record').filter({hasText:'男方'});
 await partner.locator('summary').click();
 await expect(partner.getByText('睡眠 · 7 小时')).toBeVisible();
 await expect(partner.getByText('午餐 · 没吃')).toBeVisible();
 await partner.getByRole('button',{name:'查看照片'}).click();
 await expect(partner.getByAltText('男方体重与体脂照片')).toBeVisible();

 await page.locator('nav [data-tab=check]').click();
 await expect(page.locator('#memberIdentity')).toHaveText('女方');
 await expect(page.locator('#memberAvatar img')).toHaveAttribute('src',/avatar-female\.webp$/);
 await expect(page.locator('#who')).toBeHidden();
 await expect(page.locator('#weight, #fat, #bodyMeasurement')).toHaveCount(3);
 await expect(page.locator('#bodyMeasurement')).toBeHidden();
 await page.locator('#taskPhoto-weight').setInputFiles({name:'scale.png',mimeType:'image/png',buffer:Buffer.from([1,2,3])});
 await page.locator('#saveDailyTasks').click();
 await expect(page.locator('#taskProgress')).toHaveText('已保存 1/3 项必交');

 await page.locator('nav [data-tab=race]').click();
 await expect(page.getByRole('heading',{name:'一起回顾'})).toBeVisible();
 await expect(page.locator('#taskMonthResults article').filter({hasText:'男方'})).toContainText('¥10');
 await expect(page.getByText('自动测评',{exact:false})).toHaveCount(0);
});

test('manual update reloads the app without clearing local data',async({page})=>{
 const signedIn=fixture.replace("let account,member,registered,progress=","let account={id:'fixture'},member='男方',registered,progress=");
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:signedIn}));
 await page.goto('/#check');
 await expect(page.locator('#taskSleep')).toBeEnabled();
 await page.locator('nav [data-tab=settings]').click();
 await page.evaluate(()=>localStorage.setItem('update-test-record','keep'));
 const reloaded=page.waitForURL(url=>url.searchParams.has('refresh'));
 await page.getByRole('button',{name:'检查更新'}).click();
 await reloaded;
 expect(new URL(page.url()).hash).toBe('#settings');
 expect(await page.evaluate(()=>localStorage.getItem('update-test-record'))).toBe('keep');
});


test('account replacement clears private drafts and ignores late daily save failures',async({page})=>{
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:fixture}));
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/#check');
 await page.getByRole('button',{name:'注册账号'}).click();
 await page.locator('#email').fill('member@example.test');
 await page.locator('#password').fill('fixture-pass');
 await page.locator('#signupRole').selectOption('女方');
 await page.getByRole('button',{name:'注册',exact:true}).click();
 await page.locator('#emailCode').fill('123456');
 await page.getByRole('button',{name:'验证邮箱',exact:true}).click();
 await page.locator('#bindCode').fill('825193');
 await page.getByRole('button',{name:'提交或检查配对'}).click();
 await expect(page.locator('#taskSleep')).toBeEnabled();
 // Use the same production backend adapter seam with synthetic accounts only.
 await page.evaluate(()=>{
  const snapshot=member=>({day:'2026-12-06',member,enabled:true,afterCutoff:false,
   tasks:{sleep:null,meals:{},weightPhotos:[],activity:'',period:null},
   summaries:[],todayProgress:{'男方':0,'女方':0}});
  window.cfTestDailyBackend=member=>({role:member,read:async()=>snapshot(member),
   records:async()=>[],save:()=>new Promise((resolve,reject)=>{window.cfRejectOldDailySave=reject})});
  window.cfSetDailyTaskBackend(window.cfTestDailyBackend('女方'));
 });
 await expect(page.locator('#taskSleep')).toBeEnabled();
 await page.locator('[data-kind=breakfast]>summary').click();await page.locator('#taskNotes-breakfast').fill('合成私密草稿');
 await page.locator('#sleepStart').fill('2026-12-05T23:00');await page.locator('#sleepEnd').fill('2026-12-06T06:00');
 await page.locator('#taskPhoto-weight').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from([1,2,3])});
 await expect(page.locator('#dailyTaskForm')).toHaveAttribute('data-dirty','true');
 await page.locator('#saveDailyTasks').tap();
 await expect(page.locator('#dailyTaskForm')).toHaveAttribute('data-save-state','saving');
 await page.evaluate(()=>window.cfSetDailyTaskBackend(null));
 await expect(page.locator('#taskNotes-breakfast')).toHaveValue('');
 await expect(page.locator('#taskSleep')).toHaveValue('');
 expect(await page.locator('#taskPhoto-weight').evaluate(el=>el.files.length)).toBe(0);
 await expect(page.locator('#dailyTaskForm')).not.toHaveAttribute('data-dirty','true');
 await expect(page.locator('#taskSleep')).toBeDisabled();
 await expect(page.locator('#taskProgress')).toHaveText('进度暂不可用');
 await page.evaluate(()=>window.cfSetDailyTaskBackend(window.cfTestDailyBackend('男方')));
 await expect(page.locator('#taskSleep')).toBeEnabled();
 await expect(page.locator('#memberIdentity')).toHaveText('男方');
 await page.evaluate(()=>window.cfRejectOldDailySave(new Error('synthetic late failure')));
 await expect(page.locator('#saveDailyTasks')).toBeEnabled();
 await expect(page.locator('#taskFeedback')).toHaveText('');
 await expect(page.locator('#dailyTaskForm')).not.toHaveAttribute('data-save-state','error');
 await expect(page.locator('#taskNotes-breakfast')).toHaveValue('');
});

test('cloud measurement refresh is read-only for local rewards and clears stale account evidence',async({page})=>{
 const custom=fixture.replace("signInWithPassword:async()=>{account={id:'fixture',user_metadata:{requested_role:registered}};return {}}",
 "signInWithPassword:async()=>{account={id:'fixture'};member='男方';return {}}")
 .replace("signOut:async()=>{account=null;member=null;return {}},",
 "signOut:async()=>{account=null;member=null;return {}}, onAuthStateChange:fn=>{window.cfFixtureSignOut=()=>{account=null;member=null;fn('SIGNED_OUT')};},")
 .replace("{select:()=>({order:async()=>({data:[]})})}",
 "{select:()=>({order:async()=>window.cfFixtureReadError?{error:{message:'fixture read failed'}}:{data:[{user_id:'fixture',day:'2026-12-06',weight:160,fat:25,muscle:30,water:55,sleep:7,photos:[]}]}})}");
 expect(custom).not.toBe(fixture);
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:custom}));
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 await expect(page.locator('#authStatus')).toHaveText('登录后查看双方打卡。');
 const local=()=>page.evaluate(()=>({wallet:localStorage.getItem('cf-love-pet-v2'),rows:structuredClone(healthRewardRows),records:structuredClone(window.cfLocal.getRecords())}));
 const before=await local();
 await page.locator('#email').fill('synthetic@example.test');
 await page.locator('#password').fill('fixture-pass');
 await page.locator('#authSubmit').click();
 await expect(page.locator('#latest')).toHaveText('云端打卡 1 条');
 await expect(page.locator('#trend')).toContainText('160');
 await expect(page.locator('#history')).toContainText('160斤');
 expect(await local()).toEqual(before);
 await page.evaluate(()=>window.cfRefreshCheckin());
 expect(await local()).toEqual(before);
 await page.evaluate(async()=>{window.cfFixtureReadError=true;await window.cfRefreshCheckin()});
 await expect(page.locator('#authStatus')).toHaveText('fixture read failed');
 await expect(page.locator('#history')).toBeEmpty();
 await expect(page.locator('#trend')).not.toContainText('160');
 expect(await local()).toEqual(before);
 await page.evaluate(async()=>{window.cfFixtureReadError=false;await window.cfRefreshCheckin()});
 await expect(page.locator('#trend')).toContainText('160');
 await page.evaluate(()=>window.cfFixtureSignOut());
 await expect(page.locator('#health-content')).toHaveAttribute('data-access','locked');
 await expect(page.locator('#history')).toBeEmpty();
 await expect(page.locator('#trend')).not.toContainText('160');
 expect(await local()).toEqual(before);
});
