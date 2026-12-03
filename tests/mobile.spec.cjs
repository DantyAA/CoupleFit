const {test,expect}=require('@playwright/test');

// All local tests use an explicit signed-out SDK fixture; no real account or network calls.
// The cloud preview test overrides this route with a synthetic authenticated member.
const sdkUrl='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.0/+esm';
const sdkFixture=(signedIn=false)=>`
export function createClient(){
 const user={id:'00000000-0000-4000-8000-000000000001'};
 window.cfMockRpcCalls=[];
 window.cfMockRpcArgs=[];
 window.cfSdkFixtureLoaded=true;
 window.cfMockIdentity=${signedIn?'user':'null'};
 return {auth:{onAuthStateChange:callback=>{window.cfMockAuthChange=(event,next)=>{window.cfMockIdentity=next;callback(event,next?{user:next}:null)};return {data:{subscription:{unsubscribe(){}}}}},getUser:async()=>{if(window.cfMockAuthWait)await window.cfMockAuthWait;return {data:{user:window.cfMockIdentity}}},signOut:async()=>{if(window.cfMockSignOutWait)await window.cfMockSignOutWait;return {error:null}}},
 from(name){if(name==='cf_members')return {select:()=>({eq:()=>({maybeSingle:async()=>{if(window.cfMockMemberWait)await window.cfMockMemberWait;return {data:{role:'男方'}}}})})};
 if(name==='cf_records')return {select:()=>({order:async()=>{if(window.cfMockRecordsWait)await window.cfMockRecordsWait;return {data:window.cfMockRecords||[],error:null}}})};
 throw Error('unexpected fixture table '+name)},
 rpc:async(name,args)=>{window.cfMockRpcCalls.push(name);window.cfMockRpcArgs.push(args);if(name==='cf_home_snapshot_bound')return window.cfMockHome||{error:{code:'PGRST202'}};if(name.startsWith('cf_couple_')||name==='cf_create_couple_bound'||name==='cf_create_couple_invite_bound'||name==='cf_join_couple_bound'){if(!window.cfMockCouple)return {error:{code:'PGRST202'}};if(args.p_expected_actor!==user.id)return {error:{code:'42501'}};const state=window.cfMockCouple;if(name==='cf_couple_status_bound')return {data:{actorId:user.id,...state}};if(name==='cf_create_couple_bound'){state.coupleId='00000000-0000-4000-8000-000000000002';state.slot=1;return {data:{actorId:user.id,coupleId:state.coupleId}}}if(name==='cf_create_couple_invite_bound')return {data:{actorId:user.id,coupleId:state.coupleId,invite:'a'.repeat(64)}};if(name==='cf_join_couple_bound'){state.coupleId='00000000-0000-4000-8000-000000000002';state.slot=2;state.paired=true;return {data:{actorId:user.id,coupleId:state.coupleId}}}}if(['cf_redeem_care_keepsake_bound','cf_claim_pet_credit_bound','cf_claim_care_milestones_bound'].includes(name)&&args.p_expected_actor!==user.id)return {error:{code:'42501'}};if(name==='cf_redeem_care_keepsake_bound'){const s=window.cfMockSnapshot.data.snapshot,p=s.pets.find(p=>p.species===args.p_species);if(!p)return {error:{code:'42501'}};if(p.keepsake)return {data:{actor_id:user.id,result:{inserted:false,species:p.species,keepsake:true}}};if(s.care.tokens<1)return {error:{code:'22023'}};s.care.tokens--;s.care.spent++;s.care.keepsakes.push(p.species);p.keepsake=true;if(window.cfMockKeepsakeLostResponse)return {error:{code:'network'}};return {data:{actor_id:user.id,result:{inserted:true,species:p.species,keepsake:true}}}}if(name==='cf_spend_game_resource_bound'){
 const s=window.cfMockSnapshot.data.snapshot,p=s.pets.find(p=>p.species===args.p_species),item=args.p_item;
 if(args.p_expected_actor!==user.id||!p||!['scarf','trip'].includes(item)||args.p_day!==s.server_day)return {error:{code:'22023'}};
 const cost=item==='scarf'?3:2;
 if(s.coins<cost||(item==='scarf'?(p.scarf||p.xp<10):(p.trip_day===s.server_day||p.xp<30)))return {error:{code:'22023'}};
 const spend={request_id:args.p_request,user_id:user.id,species:p.species,item,day:args.p_day,coins:cost,food:0};
 (window.cfMockSpends||=[]).push(spend);s.coins-=cost;if(item==='scarf')p.scarf=true;else p.trip_day=s.server_day;
 if(window.cfMockSpendRefreshFail)window.cfMockSnapshot={error:{code:'network'}};
 if(window.cfMockSpendLost)return {error:{code:'network'}};
 return {data:{actor_id:user.id,result:{inserted:true,spend}}};
 }if(name==='cf_save_current_stage_goal'){
 const g=window.cfMockSnapshot.data.snapshot.stage_goal;
 if(args.p_stage!==g.stage_start||args.p_version!==g.version)return {error:{code:'40001'}};
 if(!g.version||g.mode!==args.p_mode||g.target!==args.p_target){g.version++;g.mode=args.p_mode;g.target=args.p_target;}
 if(window.cfMockStageLost)return {error:{code:'network'}};
 return {data:{...g,user_id:user.id}};

 }if(name==='cf_stage_review_preview'){
 const p=window.cfMockReview;if(!p||p.report.stage_start!==args.p_start)return {error:{code:'22023'}};
 return {data:structuredClone(p)};
 }if(name==='cf_confirm_stage_review'){
 const p=window.cfMockReview;
 if(!p||p.report.stage_start!==args.p_start)return {error:{code:'22023'}};
 if(p.revision!==args.p_revision||JSON.stringify(p.report)!==JSON.stringify(args.p_report))return {error:{code:'40001'}};
 let new_tokens=0;
 if(!p.awarded&&(p.report.met||(args.p_action==='recover'&&p.report.rest_days>0))){p.awarded=true;new_tokens=1;window.cfMockSnapshot.data.snapshot.care.tokens++;window.cfMockSnapshot.data.snapshot.care.earned++;}
 if(!p.revision||p.action!==args.p_action){p.revision++;p.action=args.p_action;}
 if(window.cfMockReviewLost)return {error:{code:'network'}};
 return {data:{new_tokens,review:{user_id:user.id,stage_start:args.p_start,action:p.action,revision:p.revision}}};
 }if(name==='cf_claim_pet_credit_bound'){
 const s=window.cfMockSnapshot.data.snapshot;
 if(args.p_day!==s.server_day||window.cfMockCreditReject)return {error:{code:'22023'}};
 const slot=['movement','rest'].includes(args.p_kind)?'activity':args.p_kind;
 const old=(window.cfMockCredits||={})[slot];
 if(old)return {data:{actor_id:user.id,result:{inserted:false,...old}}};
 const p=s.pets.find(p=>p.species===args.p_species);
 if(!p)return {error:{code:'42501'}};
 const event={user_id:user.id,day:s.server_day,slot,kind:args.p_kind,coins:1,food:['meal','measurement'].includes(args.p_kind)?1:0,xp:args.p_kind==='measurement'?5:2};
 const assignment={user_id:user.id,day:s.server_day,slot,species:p.species};
 window.cfMockCredits[slot]={event,assignment};
 s.coins+=event.coins;s.food+=event.food;p.xp+=event.xp;p.level=1+Math.floor(p.xp/30);p.life_stage=p.xp>=180?'companion':p.xp>=90?'mature':p.xp>=30?'growing':'young';p.skills=['basic_care',...(p.xp>=30?['travel']:[]),...(p.xp>=90?['story_collection']:[])];
 if(window.cfMockCreditLost)return {error:{code:'network'}};
 return {data:{actor_id:user.id,result:{inserted:true,event,assignment}}};
 }if(name==='cf_claim_care_milestones_bound'){
 const s=window.cfMockSnapshot.data.snapshot, tiers=Math.floor(s.care.care_days/7);
 const n=tiers-(window.cfMockClaimedTiers||0);window.cfMockClaimedTiers=tiers;s.care.tokens+=n;s.care.earned+=n;
 if(window.cfMockCareLost)return {error:{code:'network'}};
 return {data:{actor_id:user.id,result:{care_days:s.care.care_days,new_tokens:n,earned_tiers:tiers}}};
 }if(name==='cf_adopt_game_pet_bound'){if(window.cfMockWaitAdopt)await window.cfMockWaitAdopt;if(window.cfMockAdoptError)return {error:{code:'network'}};if(args.p_expected_actor!==user.id)return {error:{code:'42501'}};const pets=window.cfMockSnapshot.data.snapshot.pets;let pet=pets.find(p=>p.species===args.p_species);if(!pet){pet={species:args.p_species,display_name:null,profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false};pets.push(pet)}return {data:{actor_id:user.id,pet:{...pet,user_id:user.id}}}}if(name==='cf_rename_game_pet_bound'){
 if(window.cfMockWaitRename)await window.cfMockWaitRename;
 if(window.cfMockRenameError)return {error:{code:'network'}};
 if(args.p_expected_actor!==user.id)return {error:{code:'42501'}};
 const pet=window.cfMockSnapshot.data.snapshot.pets.find(p=>p.species===args.p_species);
 if(!pet)return {error:{code:'42501'}};
 if(pet.display_name!==args.p_name){if(pet.profile_revision!==args.p_revision)return {error:{code:'40001'}};pet.display_name=args.p_name;pet.profile_revision++}
 return {data:{actor_id:user.id,pet:{species:pet.species,display_name:pet.display_name,profile_revision:pet.profile_revision}}};
 }return structuredClone(window.cfMockSnapshot||{error:{code:'PGRST202'}})}
 };
}
`;
async function mockSdk(page,signedIn=false){
 await page.route(sdkUrl,r=>r.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:sdkFixture(signedIn)}));
}
test.beforeEach(async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await mockSdk(page);
});
test('signed-out SDK fixture loads even after reload without contacting a real account',async({page})=>{
 await page.goto('/');
 await expect.poll(()=>page.evaluate(()=>window.cfSdkFixtureLoaded===true)).toBe(true);
 await expect(page.locator('#mode')).toHaveText('本机模式 · 记录仅保存在本机，未同步');
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.cfSdkFixtureLoaded===true)).toBe(true);
 await expect(page.locator('#mode')).toHaveText('本机模式 · 记录仅保存在本机，未同步');
});

test('mobile navigation and multi-image local check-in',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await expect(page.locator('[data-page=home]').first()).toBeVisible();
 await page.locator('[data-tab=check]').click();
 await expect(page.locator('#form')).toBeVisible();
 await page.locator('#weight').fill('160');
 await page.locator('#fat').fill('25');
 await page.locator('#photos').setInputFiles([{name:'test1.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')},{name:'test2.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')}]);
 await expect(page.locator('#preview img')).toHaveCount(2);
 await expect(page.locator('#photoCount')).toContainText('2 张截图');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toContainText('已保存');
 await page.locator('[data-tab=history]').click();
 await expect(page.locator('#history')).toContainText('160斤');
 await expect(page.locator('#history img')).toHaveCount(2);
 await page.reload();
 await page.locator('[data-tab=history]').click();
 await expect(page.locator('#history')).toContainText('160斤');
 await expect(page.locator('#history img')).toHaveCount(2);
 await page.locator('[data-tab=trend]').click();
 await expect(page.locator('#trend')).toContainText('160.0 斤');
 await expect(page.locator('#trend svg circle')).toHaveCount(1);
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend')).toContainText('25.0 %');
 await page.locator('[data-tab=race]').click();
 await expect(page.locator('#schedule')).toContainText('2026-12-02');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('[data-tab=home]').click();
 await page.screenshot({path:test.info().outputPath('home.png'),fullPage:true});
});

test('local numeric records, independent trend series and all screen widths',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 async function save(who,date,weight,fat){
  await page.locator('#who').selectOption(who);
  await page.locator('#date').fill(date);
  await page.locator('#weight').fill(weight);
  await page.locator('#fat').fill(fat);
  await page.locator('#form button').click();
  await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
  await expect.poll(async()=>await page.evaluate(({date,who,weight})=>window.cfLocal.getRecords().some(r=>r.date===date&&r.who===who&&Number(r.weight)===Number(weight)),{date,who,weight})).toBeTruthy();
 }
 await save('男方','2026-11-01','160','25');
 await save('男方','2026-11-04','159.5','');
 await save('女方','2026-11-02','120','30');
 await page.locator('[data-tab=trend]').click();
 await expect(page.locator('#trend svg')).toHaveCount(2);
 await expect(page.locator('#trend circle')).toHaveCount(3);
 await expect(page.locator('#trend polyline')).toHaveCount(1);
 await expect(page.locator('#trend')).toContainText('159.5 斤');
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend circle')).toHaveCount(2);
 await expect(page.locator('#trend polyline')).toHaveCount(0);
 for(const tab of ['home','check','trend','race','history']){
  await page.locator('[data-tab='+tab+']').click();
  await expect(page.locator('[data-tab='+tab+']')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-page='+tab+']').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:test.info().outputPath(tab+'.png'),fullPage:true});
 }
});
test('couple interactions persist and remain independent of weight',async({page})=>{await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('/');await page.locator('[data-destination=couple]').click();await expect(page.locator('#loveCount')).toContainText('0');await page.locator('#hug').click();await expect(page.locator('#loveCount')).toContainText('1');const before=await page.locator('#loveNote').textContent();await page.locator('#nextNote').click();await expect(page.locator('#loveNote')).not.toHaveText(before);await page.locator('[data-mood=疲惫]').click();await expect(page.locator('#moodReply')).toContainText('休息');await page.locator('#wishInput').fill('一起看电影');await page.locator('#wishForm button').click();await expect(page.locator('#wishes')).toContainText('一起看电影');await page.reload();await page.locator('[data-destination=couple]').click();await expect(page.locator('#loveCount')).toContainText('1');await expect(page.locator('#wishes')).toContainText('一起看电影');await page.locator('#wishes input').check();await expect(page.locator('#wishes input')).toBeChecked();await page.locator('#wishes button').click();await expect(page.locator('#wishes')).toBeEmpty();});
test('health reward gate and dedicated game screens',async({page})=>{await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('/');await page.locator('[data-destination=stars]').click();await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');await page.locator('[data-tab=home]').click();await page.locator('[data-destination=stars]').click();await expect(page.locator('#gachaDraw')).toBeEnabled();await page.locator('#gachaDraw').click();await expect(page.locator('#gachaResult')).toBeVisible();await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=home]').click();await page.locator('[data-destination=garden]').click();await expect(page.locator('#petCard')).toBeVisible();await page.locator('#petFeed').click();await expect(page.locator('#petMessage')).toContainText('好吃');});

test('independent pet experience, free care and auditable health-gated outfit',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 const garden=async()=>{await page.locator('[data-tab=home]').click();await page.locator('[data-destination=garden]').click()};
 await garden();
 await expect(page.locator('#petXp')).toHaveText('经验 0');
 await page.locator('#petFeed').click();await page.locator('#petCare').click();await page.locator('#petPlay').click();
 await expect(page.locator('#petXp')).toHaveText('经验 0');
 await expect(page.locator('#petFood')).toHaveText('零食 3');
 await page.locator('#petWardrobe').click();await expect(page.locator('#petMessage')).toContainText('需要10经验');
 const day=await page.locator('#date').inputValue();
 async function save(who,date,weight,unwell=false){
  await page.locator('[data-tab=check]').click();
  await page.locator('#who').selectOption(who);await page.locator('#date').fill(date);await page.locator('#weight').fill(weight);await page.locator('#unwell').setChecked(unwell);
  await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')).claimed.length)).toBeGreaterThan(0);
 }
 await save('男方','2026-10-01','160');
 await save('女方','2026-10-01','120',true);
 await save('男方','2026-10-02','162');
 await garden();await expect(page.locator('#petXp')).toHaveText('经验 15');await expect(page.locator('#petCoins')).toHaveText('星星 3');
 await page.locator('#petWardrobe').click();await expect(page.locator('#petScarf')).toBeVisible();await expect(page.locator('#petCoins')).toHaveText('星星 0');
 await page.locator('#petWardrobe').click();await expect(page.locator('#petScarf')).toBeHidden();await expect(page.locator('#petCoins')).toHaveText('星星 0');
 await page.locator('#petCard details').first().locator('summary').click();await page.locator('#adoptGrid button').filter({hasText:'小猫'}).click();
 await expect(page.locator('#petXp')).toHaveText('经验 0');
 await save('女方','2026-10-02','121');await garden();await expect(page.locator('#petXp')).toHaveText('经验 5');
 await page.locator('#petCard details').first().evaluate(el=>{el.open=true});await page.locator('#petSwitch').selectOption('1f430');await expect(page.locator('#petXp')).toHaveText('经验 15');
 await page.reload();await garden();await expect(page.locator('#petXp')).toHaveText('经验 15');await expect(page.locator('#petCoins')).toHaveText('星星 1');
 await page.locator('[data-tab=check]').click();await page.locator('#who').selectOption('男方');await page.locator('#date').fill('2026-10-01');await page.locator('#weight').fill('159');
 page.once('dialog',d=>d.accept());await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存到本机，尚未同步云端');
 await garden();await expect(page.locator('#petXp')).toHaveText('经验 15');await expect(page.locator('#petCoins')).toHaveText('星星 1');
 await expect(page.locator('#petLedger li')).toHaveCount(5);
 await page.screenshot({path:test.info().outputPath('garden-growth.png'),fullPage:true});
});
test('legacy pet balances and active experience survive migration',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.addInitScript(()=>{if(!localStorage.getItem('cf-love-pet')){localStorage.setItem('cf-love-pet',JSON.stringify({name:'旧宠',food:0,xp:35,coins:4,claimed:['男方|2026-10-01'],decor:true}));localStorage.setItem('cf-love-zoo',JSON.stringify({active:'1f431',owned:{'1f430':{name:'兔兔'},'1f431':{name:'旧宠'}},outfits:{'1f431':true},journal:['旧记录']}));}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#petTitle')).toHaveText('旧宠 · Lv.2');await expect(page.locator('#petXp')).toHaveText('经验 35');await expect(page.locator('#petCoins')).toHaveText('星星 4');await expect(page.locator('#petScarf')).toBeVisible();
 await page.locator('#petFeed').click();await expect(page.locator('#petMessage')).toContainText('好吃');await expect(page.locator('#petFood')).toHaveText('零食 0');
 await page.locator('#petCare').click();await expect(page.locator('#petCoins')).toHaveText('星星 4');
 await page.reload();await page.locator('[data-destination=garden]').click();await expect(page.locator('#petXp')).toHaveText('经验 35');await expect(page.locator('#petJournal')).toContainText('旧记录');
});


test('daily health habits give equal rest rewards and persist without weight records',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await expect(page.locator('#habitSummary')).toContainText('0/3');
 await page.locator('[data-habit=meal]').click();
 await page.locator('[data-habit=rest]').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await expect(page.locator('[data-habit=rest]')).toBeDisabled();
 await page.locator('[data-habit=sleep]').click();
 await expect(page.locator('#habitSummary')).toContainText('3/3');
 await page.locator('#who').selectOption('女方');
 await expect(page.locator('#habitSummary')).toContainText('0/3');
 await page.locator('[data-habit=movement]').click();
 await expect(page.locator('[data-habit=rest]')).toBeDisabled();
 await page.locator('[data-tab=home]').click();
 await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#petXp')).toHaveText('经验 8');
 await expect(page.locator('#petCoins')).toHaveText('星星 4');
 await expect(page.locator('#petFood')).toHaveText('零食 4');
 await expect(page.locator('#petLedger li')).toHaveCount(4);
 const snapshot=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(Object.keys(snapshot.habits)).toHaveLength(4);
 expect(snapshot.ledger.filter(e=>e.key.includes('|activity')).map(e=>[e.coins,e.food,e.xp])).toEqual([[1,0,2],[1,0,2]]);
 await page.locator('[data-tab=home]').click();
 await page.locator('[data-destination=stars]').click();
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 await page.reload();
 await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await expect(page.locator('#habitSummary')).toContainText('3/3');
 await expect(page.locator('[data-habit=meal]')).toBeDisabled();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await expect(page.locator('[data-habit=sleep]')).toBeDisabled();
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
 await page.screenshot({path:test.info().outputPath('health-habits.png'),fullPage:true});
});


test('14-day independent health review is robust and never issues trend rewards',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.waitForFunction(()=>typeof assessHealthTrend==='function'&&typeof window.cfSetTrend==='function');
 const result=await page.evaluate(()=>{
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  const end=Date.parse(today+'T00:00:00Z');
  const rows=Array.from({length:14},(_,i)=>({who:'男方',date:new Date(end-(13-i)*86400000).toISOString().slice(0,10),weight:i<7?160:159,fat:i===7?70:i<7?25:24.5,muscle:30,water:50,sleep:7}));
  const other=rows.slice(7).map(r=>({...r,who:'女方',weight:120,fat:30,period:true}));
  const all=[...rows,...other];const male=assessHealthTrend(all,'男方',today),female=assessHealthTrend(all,'女方',today);
  const duplicate=assessHealthTrend([...all,rows[0]],'男方',today),missing=assessHealthTrend(rows.map(r=>({...r,muscle:''})),'男方',today);
  window.cfSetTrend(all);
  const before=JSON.parse(localStorage.getItem('cf-love-pet-v2'));
  window.cfSetTrend(all);
  const after=JSON.parse(localStorage.getItem('cf-love-pet-v2'));
  return {male,female,duplicate,missing,same:JSON.stringify(before)===JSON.stringify(after)};
 });
 expect(result.male.review).toBe(true);
 expect(result.male.metrics.fat.delta).toBe(-.5);
 expect(result.male.metrics.muscle.delta).toBe(0);
 expect(result.female.review).toBe(false);
 expect(result.female.excluded).toBe(7);
 expect(result.duplicate.duplicates).toBe(1);
 expect(result.duplicate.review).toBe(false);
 expect(result.missing.review).toBe(false);
 expect(result.same).toBe(true);
 await page.locator('[data-tab=trend]').click();
 await expect(page.locator('#healthReview')).toContainText('男方 · 14天复核');
 await expect(page.locator('#healthReview')).toContainText('女方 · 14天复核');
 await expect(page.locator('#healthReview')).toContainText('特殊状态 7 日');
 for(const [metric,expected] of [['muscle','30.0 kg'],['water','50.0 %'],['sleep','7.0 小时']]){
  await page.locator('[data-metric='+metric+']').click();
  await expect(page.locator('#trend')).toContainText(expected);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 }
 await page.screenshot({path:test.info().outputPath('health-review.png'),fullPage:true});
});


test('individual care arrangements and cumulative milestones unlock a permanent keepsake without weight loss',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await page.locator('#careMode').selectOption('recovery');await page.locator('#saveCareMode').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await page.locator('[data-habit=rest]').click();await page.locator('[data-habit=meal]').click();
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 1 个健康日');
 await page.locator('#who').selectOption('女方');
 await expect(page.locator('#careMode')).toHaveValue('balance');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await page.locator('#unwell').check();await expect(page.locator('[data-habit=movement]')).toBeDisabled();await expect(page.locator('[data-habit=rest]')).toBeEnabled();await page.locator('#unwell').uncheck();
 await page.evaluate(()=>{
  const today=petDay(), end=Date.parse(today+'T00:00:00Z');
  const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'));
  for(let i=1;i<=6;i++){
   const day=new Date(end-i*3*86400000).toISOString().slice(0,10);
   for(const kind of ['meal','rest'])applyHealthHabit(s,healthHabitEvent('男方',day,kind,day));
  }
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=check]').click();await page.locator('#who').selectOption('男方');
 await expect(page.locator('#careMode')).toHaveValue('recovery');
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 7 个健康日');
 await page.locator('#claimCareMilestone').click();await expect(page.locator('#claimCareMilestone')).toBeDisabled();
 await page.locator('[data-tab=home]').click();await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#petKeepsakeStatus')).toContainText('纪念星徽 1');await page.locator('#petKeepsake').click();
 await expect(page.locator('#petKeepsakeStatus')).toContainText('纪念星徽 0');await expect(page.locator('#petKeepsake')).toBeDisabled();
 await page.reload();await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#petKeepsakeStatus')).toContainText('已收藏成长纪念挂饰');
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(state.claimed.filter(k=>k.startsWith('care-milestone|'))).toHaveLength(1);
 expect(state.ledger.filter(e=>e.tokens).map(e=>e.tokens)).toEqual([1,-1]);
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
});

test('individual fixed-stage review rewards adherence or recovery, never weight change',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');await page.locator('#stageTarget').fill('2');
 await page.locator('#saveStageGoal').click();
 await expect(page.locator('#stageGoalFeedback')).toContainText('已保存');
 await expect(page.locator('#saveStageReview')).toBeDisabled();
 await page.locator('[data-habit=rest]').click();
 await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await page.locator('#who').selectOption('男方');
 await expect(page.locator('#stageTarget')).toHaveValue('2');
 await page.locator('[data-habit=rest]').click();
 await page.locator('#who').selectOption('女方');await page.locator('[data-habit=rest]').click();
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await page.locator('#who').selectOption('男方');
 await expect(page.locator('#stagePeriod')).toHaveValue('2026-12-02');
 await expect(page.locator('#stageSummary')).toContainText('健康日 2/2');
 await expect(page.locator('#stageTrend')).toContainText('体测不足');
 await page.locator('#saveStageReview').click();await expect(page.locator('#stageSummary')).toContainText('已领取星徽');
 await page.locator('#saveStageReview').click();
 await page.locator('#who').selectOption('女方');await expect(page.locator('#stageSummary')).toContainText('健康日 1/7');
 await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageSummary')).not.toContainText('已领取星徽');
 await page.locator('#stageAction').selectOption('recover');await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageSummary')).toContainText('已领取星徽');
 await page.reload();await page.locator('[data-tab=check]').click();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(state.careTokens).toBe(2);
 expect(state.ledger.filter(e=>e.key.startsWith('stage-review|')).map(e=>e.tokens)).toEqual([1,1]);
 expect(Object.keys(state.stageReviews)).toHaveLength(2);
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
 await page.screenshot({path:test.info().outputPath('stage-review.png'),fullPage:true});
});

test('cloud game preview is read-only, scoped and fails closed without touching local resources',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await mockSdk(page,true);
 await page.goto('/');
 await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('尚未部署');
 await expect(page.locator('#cloudPetData')).toBeHidden();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:42,food:7,care:{care_days:7,tokens:3,earned:4,spent:1,keepsakes:['1f430']},pets:[{species:'1f430',display_name:'合成宠物',profile_revision:1,xp:90,level:4,life_stage:'mature',skills:['basic_care','travel','story_collection'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:true,keepsake:true}]}}}});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 42 · 零食 7 · 星徽 3');
 await expect(page.locator('#cloudPetList')).toContainText('合成宠物 · Lv.4 · 90 XP · 成熟期');
 await expect(page.locator('#petCoins')).not.toContainText('42');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.evaluate(()=>{window.cfMockSnapshot.data.actor_id='00000000-0000-4000-8000-000000000002'});
 await page.locator('#cloudPetRefresh').click();await expect(page.locator('#cloudPetStatus')).toContainText('版本不兼容');await expect(page.locator('#cloudPetData')).toBeHidden();
 await page.evaluate(()=>{window.cfMockSnapshot.data.actor_id='00000000-0000-4000-8000-000000000001';window.cfMockSnapshot.data.snapshot.coins=-1});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('版本不兼容');
 await expect(page.locator('#cloudPetData')).toBeHidden();
 await expect(page.locator('#cloudPetWallet')).toBeEmpty();
 await page.evaluate(()=>{window.cfMockSnapshot={error:{code:'network'}}});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('未将错误当作零余额');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(Array(5).fill('cf_game_snapshot_bound'));
 expect(await page.evaluate(()=>window.cfMockRpcArgs)).toEqual(Array(5).fill({p_expected_actor:'00000000-0000-4000-8000-000000000001'}));
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-preview.png'),fullPage:true});
});


test('bound cloud free adoption is explicit and keeps local resources independent',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{care_days:0,tokens:0,earned:0,spent:0,keepsakes:[]},pets:[]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();await expect(page.locator('#cloudAdoptForm')).toBeVisible();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#cloudSpecies').selectOption('1f431');await page.locator('#cloudAdoptForm button').click();
 await expect(page.locator('#cloudPetList')).toContainText('猫咪 · Lv.1 · 0 XP');await expect(page.locator('#cloudSpecies option[value="1f431"]')).toHaveCount(0);await expect(page.locator('#cloudPetActionStatus')).toContainText('免费领养已确认');
 await page.evaluate(()=>{window.cfMockAdoptError=true});await page.locator('#cloudSpecies').selectOption('1f430');await page.locator('#cloudAdoptForm button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('未能确认领养结果');await expect(page.locator('#cloudPetList')).toContainText('猫咪');await expect(page.locator('#cloudSpecies option[value="1f430"]')).toHaveCount(1);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_adopt_game_pet_bound','cf_game_snapshot_bound','cf_adopt_game_pet_bound','cf_game_snapshot_bound']);
 expect(await page.evaluate(()=>window.cfMockRpcArgs[1])).toEqual({p_expected_actor:'00000000-0000-4000-8000-000000000001',p_species:'1f431'});
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 0 · 零食 0 · 星徽 0');expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
});


test('cloud adoption prevents duplicate submission while the result is pending',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockWaitAdopt=new Promise(resolve=>window.cfResolveAdopt=resolve);window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{care_days:0,tokens:0,earned:0,spent:0,keepsakes:[]},pets:[]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();await expect(page.locator('#cloudAdoptForm')).toBeVisible();
 await page.locator('#cloudAdoptForm button').click();await expect(page.locator('#cloudAdoptForm button')).toBeDisabled();
 await page.evaluate(()=>document.querySelector('#cloudAdoptForm').requestSubmit());
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_adopt_game_pet_bound').length)).toBe(1);
 await page.evaluate(()=>window.cfResolveAdopt());await expect(page.locator('#cloudPetActionStatus')).toContainText('免费领养已确认');
});


test('late membership response cannot restore a logged-out cloud session',async({page})=>{
 await mockSdk(page,true);await page.addInitScript(()=>{window.cfMockMemberWait=new Promise(resolve=>window.cfResolveMember=resolve);window.cfMockSignOutWait=new Promise(resolve=>window.cfResolveSignOut=resolve)});
 await page.goto('/');await page.locator('#accountToggle').click();await expect(page.locator('#logout')).toBeVisible();await page.locator('#logout').click();
 await page.evaluate(()=>window.cfResolveMember());await expect(page.locator('#cloudPetStatus')).toHaveText('已退出云端档案预览。');
 await expect.poll(()=>page.evaluate(()=>window.cfMockRpcCalls.length)).toBe(0);await expect(page.locator('#cloudPetData')).toBeHidden();
 await page.evaluate(()=>window.cfResolveSignOut());
});

test('late health rows cannot repopulate the page after logout',async({page})=>{
 await mockSdk(page,true);await page.addInitScript(()=>{window.cfMockRecordsWait=new Promise(resolve=>window.cfResolveRecords=resolve);window.cfMockSignOutWait=new Promise(resolve=>window.cfResolveSignOut=resolve);window.cfMockRecords=[{day:'2026-01-01',user_id:'00000000-0000-4000-8000-000000000001',weight:150,photos:[]}]});
 await page.goto('/');await expect(page.locator('#mode')).toContainText('云端同步');await page.locator('#accountToggle').click();await page.locator('#logout').click();
 await page.evaluate(()=>window.cfResolveRecords());await expect(page.locator('#history')).toBeEmpty();await expect(page.locator('#latest')).toBeEmpty();
 await page.evaluate(()=>window.cfResolveSignOut());
});


test('shared home preview is explicit, account-bound and keeps the local farm unchanged',async({page})=>{
 await mockSdk(page,true);await page.goto('/');await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#cloudHomeRead')).toBeEnabled();const before=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
 await page.evaluate(()=>{window.cfMockHome={data:{actorId:'00000000-0000-4000-8000-000000000001',coupleId:'00000000-0000-4000-8000-000000000002',version:2,items:[{id:'00000000-0000-4000-8000-000000000003',kind:'bench',x:5,y:8},{id:'00000000-0000-4000-8000-000000000004',kind:'lantern',x:null,y:null}]}}});
 await page.locator('#cloudHomeRead').click();await expect(page.locator('#cloudHomeList')).toContainText('长椅 · 位置 6, 9');await expect(page.locator('#cloudHomeList')).toContainText('灯笼 · 已收起');await page.locator('#cloudHomePreview').screenshot({path:test.info().outputPath('shared-home-preview.png')});
 expect(await page.evaluate(()=>window.cfMockRpcArgs.at(-1))).toEqual({p_expected_actor:'00000000-0000-4000-8000-000000000001',p_expected_couple:null});
 await page.evaluate(()=>window.cfMockHome.data.actorId='00000000-0000-4000-8000-000000000005');await page.locator('#cloudHomeRead').click();await expect(page.locator('#cloudHomeList')).toBeEmpty();await expect(page.locator('#cloudHomeStatus')).toContainText('无法读取');
 expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
});


test('couple setup creates a relationship and keeps the invitation out of persistent storage',async({page})=>{
 await mockSdk(page,true);await page.addInitScript(()=>{window.cfMockCouple={coupleId:null,slot:null,paired:false}});await page.goto('/');await page.locator('[data-destination=garden]').click();
 await page.locator('#coupleRefresh').click();await expect(page.locator('#coupleStatus')).toContainText('尚未绑定');await page.locator('#coupleCreate').click();await expect(page.locator('#coupleStatus')).toContainText('等待伴侣');await page.locator('#coupleSetup').screenshot({path:test.info().outputPath('couple-setup.png')});
 page.once('dialog',d=>d.accept());await page.locator('#coupleInvite').click();await expect(page.locator('#coupleSecret')).toHaveValue('a'.repeat(64));
 const persisted=await page.evaluate(()=>JSON.stringify(localStorage));expect(persisted).not.toContain('a'.repeat(64));expect(page.url()).not.toContain('a'.repeat(64));
 await page.locator('#coupleRefresh').click();await expect(page.locator('#coupleSecret')).toHaveValue('');await expect(page.locator('#coupleSecretLabel')).toBeHidden();
});

test('couple setup joins only after an explicit valid invite',async({page})=>{
 await mockSdk(page,true);await page.addInitScript(()=>{window.cfMockCouple={coupleId:null,slot:null,paired:false}});await page.goto('/');await page.locator('[data-destination=garden]').click();await page.locator('#coupleRefresh').click();
 await page.locator('#coupleToken').fill('bad');await page.locator('#coupleJoin button').click();await expect(page.locator('#coupleStatus')).toContainText('邀请码格式无效');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.includes('cf_join_couple_bound'))).toBe(false);
 await page.locator('#coupleRefresh').click();await page.locator('#coupleToken').fill('a'.repeat(64));await page.locator('#coupleJoin button').click();await expect(page.locator('#coupleStatus')).toHaveText('双人家园已绑定。');await expect(page.locator('#coupleToken')).toHaveValue('');
 expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('a'.repeat(64));
});


test('bound cloud pet rename detects stale edits without touching local resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:4,food:1,care:{care_days:0,tokens:0,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f430',display_name:'初始名字',profile_revision:0,xp:30,level:2,life_stage:'growing',skills:['basic_care','travel'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false},{species:'1f431',display_name:'另一只',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const form=page.locator('.cloud-rename-form').first(),input=form.locator('input'),button=form.locator('button');
 await expect(input).toHaveValue('初始名字');const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await input.fill('甲'.repeat(25));await button.click();await expect(page.locator('#cloudPetActionStatus')).toContainText('1至24');
 await input.fill('新名字');await button.click();await expect(page.locator('#cloudPetActionStatus')).toContainText('云端名字已确认');await expect(input).toHaveValue('新名字');
 await expect(page.locator('.cloud-rename-form').nth(1).locator('input')).toHaveValue('另一只');
 await page.evaluate(()=>{const p=window.cfMockSnapshot.data.snapshot.pets[0];p.display_name='另一设备';p.profile_revision++});
 await input.fill('过期修改');await button.click();await expect(page.locator('#cloudPetActionStatus')).toContainText('另一设备已修改');await expect(input).toHaveValue('另一设备');
 await page.evaluate(()=>{window.cfMockRenameError=true});await input.fill('网络故障');await button.click();await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动覆盖或重试');await expect(input).toHaveValue('另一设备');
 expect(await page.evaluate(()=>window.cfMockRpcArgs.filter(x=>x?.p_revision!==undefined).map(x=>x.p_expected_actor))).toEqual(Array(3).fill('00000000-0000-4000-8000-000000000001'));
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
});

test('logout ignores a pending cloud pet rename result',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockWaitRename=new Promise(resolve=>window.cfResolveRename=resolve);window.cfMockSignOutWait=new Promise(resolve=>window.cfResolveSignOut=resolve);window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{care_days:0,tokens:0,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f431',display_name:'初始',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 await page.locator('.cloud-rename-form input').fill('团团');await page.locator('.cloud-rename-form button').click();
 await expect(page.locator('.cloud-rename-form button')).toBeDisabled();
 await page.locator('[data-destination=home]').first().click();await page.locator('#accountToggle').click();await page.locator('#logout').click();
 await page.evaluate(()=>window.cfResolveRename());
 await expect(page.locator('#cloudPetStatus')).toHaveText('已退出云端档案预览。');await expect(page.locator('#cloudPetData')).toBeHidden();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_game_snapshot_bound').length)).toBe(1);
 await page.evaluate(()=>window.cfResolveSignOut());
});

test('cloud keepsake redemption refreshes ambiguous results and never spends local resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:4,food:1,care:{care_days:0,tokens:2,earned:2,spent:0,keepsakes:[]},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false},{species:'1f431',display_name:'乙',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false},{species:'1f436',display_name:'丙',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');
 await page.locator('[data-destination=garden]').click();
 const buttons=page.locator('.cloud-keepsake');
 await expect(buttons.first()).toBeEnabled();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await buttons.first().click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('兑换已确认');
 await expect(buttons.first()).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 1');
 await page.evaluate(()=>{window.cfMockKeepsakeLostResponse=true});
 await buttons.nth(1).click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(buttons.nth(1)).toHaveText('已收藏成长纪念挂饰');
 await expect(buttons.nth(1)).toBeDisabled();
 await expect(buttons.nth(2)).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 0');
 await page.locator('#cloudPetRefresh').click();
 await expect(buttons.nth(2)).toBeDisabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_redeem_care_keepsake_bound','cf_game_snapshot_bound','cf_redeem_care_keepsake_bound','cf_game_snapshot_bound','cf_game_snapshot_bound']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-keepsake.png'),fullPage:true});
});

test('cloud health credit assigns one pet, shares movement/rest slot and reconciles milestones',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{tokens:0,care_days:7,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false},{species:'1f431',display_name:'乙',profile_revision:0,xp:0,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');
 await page.locator('[data-destination=garden]').click();
 await expect(page.locator('#cloudCreditForm')).toBeVisible();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 async function claim(kind,pet){
   await page.locator('#cloudCreditPet').selectOption(pet);
   await page.locator('#cloudCreditKind').selectOption(kind);
   await page.locator('#cloudCreditForm button').click();
 }
 await claim('rest','1f430');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('成长归属：甲');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 1 · 零食 0 · 星徽 0');
 await claim('movement','1f431');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不重复发放资源');
 await expect(page.locator('#cloudPetList li').first()).toContainText('2 XP');
 await expect(page.locator('#cloudPetList li').nth(1)).toContainText('0 XP');
 await page.evaluate(()=>{window.cfMockCreditLost=true});
 await claim('meal','1f431');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 1 · 星徽 0');
 await page.evaluate(()=>{window.cfMockCreditLost=false;window.cfMockCreditReject=true});
 await claim('measurement','1f430');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('服务端未接受');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 1 · 星徽 0');
 await page.evaluate(()=>{window.cfMockCareLost=true});
 await page.locator('#cloudClaimCare').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 1 · 星徽 1');
 await page.evaluate(()=>{window.cfMockCareLost=false});
 await page.locator('#cloudClaimCare').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('没有新的累计星徽');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 1 · 星徽 1');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-health-credit.png'),fullPage:true});
});

test('bound cloud outfit and trip reconcile a lost response without repeating a spend',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:7,food:2,care:{tokens:0,care_days:0,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:30,level:2,life_stage:'growing',skills:['basic_care','travel'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const scarf=page.locator('.cloud-buy-scarf'),trip=page.locator('.cloud-buy-trip');
 await expect(scarf).toBeEnabled();await expect(trip).toBeEnabled();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await scarf.click();await expect(scarf).toHaveText('已永久解锁围巾');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 2 · 星徽 0');
 await page.evaluate(()=>{window.cfMockSpendLost=true});await trip.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(trip).toHaveText('已记录今日旅行');await expect(trip).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 2 · 星徽 0');
 const calls=await page.evaluate(()=>({spends:window.cfMockSpends,args:window.cfMockRpcArgs.filter((_,i)=>window.cfMockRpcCalls[i]==='cf_spend_game_resource_bound')}));
 expect(calls.spends.map(x=>[x.item,x.coins,x.food])).toEqual([['scarf',3,0],['trip',2,0]]);
 expect(calls.args.every(x=>x.p_expected_actor==='00000000-0000-4000-8000-000000000001')).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
});

test('cloud purchase refresh failure clears old wallet and purchase controls',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSpendRefreshFail=true;window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:4,food:0,care:{tokens:0,care_days:0,earned:0,spent:0,keepsakes:[]},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:30,level:2,life_stage:'growing',skills:['basic_care','travel'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 await page.locator('.cloud-buy-scarf').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('无法读取云端档案');
 await expect(page.locator('#cloudPetData')).toBeHidden();
 await expect(page.locator('#cloudPetWallet')).toHaveText('');
 expect(await page.evaluate(()=>window.cfMockSpends.length)).toBe(1);
});

test('auth changes immediately clear old cloud data and revalidate the new account',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockRecords=[{day:'2026-01-01',user_id:'00000000-0000-4000-8000-000000000001',weight:150,photos:[]}];window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:7,food:0,care:{tokens:0,care_days:0,earned:0,spent:0,keepsakes:[]},pets:[]}}}});
 await page.goto('/');await expect(page.locator('#history')).toContainText('150斤');await expect(page.locator('#cloudPetWallet')).toContainText('星星 7');
 const same=await page.evaluate(()=>{window.cfMockAuthChange('TOKEN_REFRESHED',window.cfMockIdentity);return document.querySelector('#history').textContent});expect(same).toContain('150斤');
 const cleared=await page.evaluate(()=>{const id='00000000-0000-4000-8000-000000000002';window.cfMockRecords=[{day:'2026-01-02',user_id:id,weight:120,photos:[]}];window.cfMockSnapshot.data.actor_id=id;window.cfMockSnapshot.data.snapshot.coins=2;window.cfMockAuthChange('SIGNED_IN',{id});return {history:document.querySelector('#history').textContent,wallet:document.querySelector('#cloudPetWallet').textContent,mode:document.querySelector('#mode').textContent}});
 expect(cleared).toEqual({history:'',wallet:'',mode:'正在确认云端账号'});
 await expect(page.locator('#history')).toContainText('120斤');await expect(page.locator('#history')).not.toContainText('150斤');await expect(page.locator('#cloudPetWallet')).toContainText('星星 2');
 await page.evaluate(()=>window.cfMockAuthChange('SIGNED_OUT',null));await expect(page.locator('#mode')).toContainText('本机模式');await expect(page.locator('#history')).toBeEmpty();await expect(page.locator('#cloudPetWallet')).toBeEmpty();
});

test('account revalidation does not silently save a cloud submission locally',async({page})=>{
 await mockSdk(page,true);await page.goto('/');await expect(page.locator('#mode')).toContainText('云端同步');
 await page.locator('[data-tab=check]').click();await page.locator('#weight').fill('160');
 await page.evaluate(()=>{window.cfMockAuthWait=new Promise(resolve=>window.cfReleaseAuth=resolve);window.cfMockAuthChange('SIGNED_IN',{id:'00000000-0000-4000-8000-000000000002'})});
 await page.locator('#form button').click();await expect(page.locator('#status')).toContainText('正在确认云端账号');
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
 await page.evaluate(()=>{window.cfMockAuthWait=null;window.cfReleaseAuth()});
 await expect(page.locator('#mode')).toContainText('云端同步');
});

test('cloud daily status distinguishes recovery, unassigned and unknown data without changing resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-02',coins:3,food:1,care:{tokens:2,care_days:7,earned:2,spent:0,keepsakes:[]},care_available:0,daily_credits:[{slot:'activity',kind:'rest',species:'1f430'},{slot:'meal',kind:'meal',species:null}],pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:2,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const rows=page.locator('#cloudDailyCredits li');
 await expect(rows).toHaveCount(4);
 await expect(rows.nth(1)).toContainText('主动休息 / 恢复 已记录 · 成长归属：合成兔');
 await expect(rows.first()).toContainText('经验尚未分配');
 await expect(rows.nth(2)).toContainText('无需补做');
 await expect(page.locator('#cloudCareProgress')).toContainText('当前可领取 0 枚');
 await expect(page.locator('#cloudClaimCare')).toBeDisabled();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>{window.cfMockSnapshot.data.snapshot.care_available=1;window.cfMockSnapshot.data.snapshot.daily_credits.push({slot:'activity',kind:'movement',species:'1f430'})});
 await page.locator('#cloudPetRefresh').click();
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toContainText('明细暂不可用');
 await expect(page.locator('#cloudClaimCare')).toBeEnabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_game_snapshot_bound']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-daily-status.png'),fullPage:true});
});

test('cloud personal stage goal recovers ambiguous saves and protects other device edits',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-03',coins:3,food:1,care:{tokens:2,care_days:0,earned:2,spent:0,keepsakes:[]},stage_goal:{stage_start:'2026-12-02',stage_end:'2026-12-15',version:0,mode:'observe',target:7},pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:2,level:1,life_stage:'young',skills:['basic_care'],adopted_at:'2026-12-01T00:00:00Z',trip_day:null,scarf:false,keepsake:false}]}}}});
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const mode=page.locator('#cloudStageMode'),target=page.locator('#cloudStageTarget'),save=page.locator('#cloudStageForm button');
 await expect(page.locator('#cloudStageSummary')).toContainText('尚未保存个人安排');
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await mode.selectOption('recover');await target.fill('5');await save.click();
 await expect(page.locator('#cloudStageSummary')).toContainText('主动恢复 · 自主目标 5 天 · 版本 1');
 await expect(page.locator('#cloudCreditKind option[value=movement]')).toHaveJSProperty('disabled',true);
 // Native option disablement is not consistently represented by Playwright's enabled matcher.
 // Also bypass the UI deliberately to exercise the submission guard.
 await page.evaluate(()=>{const select=document.getElementById('cloudCreditKind');select.value='movement';document.getElementById('cloudCreditForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));select.value='';});
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_save_current_stage_goal','cf_game_snapshot_bound']);
 await page.evaluate(()=>{const g=window.cfMockSnapshot.data.snapshot.stage_goal;g.version++;g.mode='maintain';g.target=6});
 await target.fill('8');await save.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('另一设备的安排已变化');
 await expect(target).toHaveValue('6');
 await expect(mode).toHaveValue('maintain');
 await expect(page.locator('#cloudCreditKind option[value=movement]')).toHaveJSProperty('disabled',false);
 await page.evaluate(()=>{window.cfMockStageLost=true});
 await mode.selectOption('recover');await save.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(page.locator('#cloudStageSummary')).toContainText('版本 3');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 await page.evaluate(()=>{delete window.cfMockSnapshot.data.snapshot.stage_goal});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudStageForm')).toBeHidden();
 await expect(page.locator('#cloudStageSummary')).toContainText('暂不可用');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_save_current_stage_goal','cf_game_snapshot_bound','cf_save_current_stage_goal','cf_game_snapshot_bound','cf_save_current_stage_goal','cf_game_snapshot_bound','cf_game_snapshot_bound']);
 await page.screenshot({path:test.info().outputPath('cloud-stage-goal.png'),fullPage:true});
});

test('completed stage review is explicit, read-only until confirm and reconciles conflicts',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{actor_id:'00000000-0000-4000-8000-000000000001',snapshot:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:0,care_days:0,earned:0,spent:0,keepsakes:[]},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:0,mode:'observe',target:7},pets:[]}}};
   const absent={prior_n:0,recent_n:0,prior:null,recent:null,delta:null};
   window.cfMockReview={revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:1,met:false,trend_available:false,metrics:{weight:absent,fat:{prior_n:3,recent_n:3,prior:25,recent:24.5,delta:-.5},muscle:absent,water:absent,sleep:absent}}};
 });
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const panel=page.locator('#cloudReviewPanel'),form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus'),action=page.locator('#cloudReviewAction');
 await expect(panel).toBeVisible();await expect(form).toBeHidden();
 await expect(page.locator('#cloudReviewStage option')).toHaveCount(1);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound']);
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#cloudReviewRead').click();
 await expect(status).toContainText('有效健康日 1 / 7 天');
 await expect(status).toContainText('不作减脂结果判定');
 await expect(page.locator('#cloudReviewMetrics')).toContainText('体脂率：-0.5 个百分点');
 await expect(page.locator('#cloudReviewMetrics')).toContainText('骨骼肌量：样本不足');
 await expect(action).toHaveValue('');
 await expect(page.locator('#cloudPetWallet')).toContainText('星徽 0');
 await page.evaluate(()=>{window.cfMockReviewLost=true});
 await action.selectOption('recover');await form.locator('button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(status).toContainText('已获得阶段星徽');
 await expect(page.locator('#cloudPetWallet')).toContainText('星徽 1');
 await page.evaluate(()=>{window.cfMockReviewLost=false;window.cfMockReview.revision++;window.cfMockReview.action='consult'});
 await action.selectOption('adjust');await form.locator('button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('另一设备的决定已变化');
 await expect(status).toContainText('上次决定：咨询专业人士');
 await expect(action).toHaveValue('');
 await action.selectOption('adjust');await form.locator('button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('无新增星徽');
 await expect(status).toContainText('上次决定：调整个人安排');
 await expect(page.locator('#cloudPetWallet')).toContainText('星徽 1');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot_bound','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot_bound','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot_bound','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot_bound','cf_stage_review_preview']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-stage-review.png'),fullPage:true});
});

test('daily care judge keeps missing data pending, values rest equally and never changes wallet',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await page.locator('[data-habit=meal]').click();
 await page.locator('[data-habit=movement]').click();
 await page.locator('#who').selectOption('女方');
 await page.locator('[data-habit=meal]').click();
 await page.locator('[data-habit=rest]').click();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('[data-tab=race]').click();
 const male=page.locator('[data-daily-member="男方"]'),female=page.locator('[data-daily-member="女方"]');
 await expect(male).toContainText('待评 · 已确认 70 分证据');
 await expect(female).toContainText('待评 · 已确认 70 分证据');
 await expect(female).toContainText('主动恢复，等价确认');
 await expect(female.locator('[data-daily-observation=protected]')).toContainText('公平观察：身体波动不作胜负依据');
 await expect(male.locator('[data-daily-observation=standard]')).toContainText('单日体重变化不计分');
 await expect(male.locator('[data-daily-observation=protected]')).toHaveCount(0);
 await expect(male).toContainText('样本排除 0 日');
 await expect(female).toContainText('尚无确认，不扣分');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 await page.locator('#dailyJudgeDate').fill('2026-12-05');
 await expect(male).toContainText('已确认 0 分证据');
 await expect(female.locator('[data-daily-observation=protected]')).toContainText('公平观察：身体波动不作胜负依据');
 await page.locator('#dailyJudgeDate').fill('2026-12-04');
 await expect(female.locator('[data-daily-observation=standard]')).toContainText('单日体重变化不计分');
 await expect(female.locator('[data-daily-observation=protected]')).toHaveCount(0);
 await page.locator('#dailyJudgeDate').fill('2026-12-06');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.reload();await page.locator('[data-tab=race]').click();
 await expect(female).toContainText('已确认 70 分证据');
 await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('女方');
 await page.locator('[data-habit=sleep]').click();
 await page.locator('[data-tab=race]').click();
 await expect(female).toContainText('习惯记录评分 100/100');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('daily-care-judge.png'),fullPage:true});
});

test('local recovery protects saved stage and persisted symptoms, rest-only milestones and fair trend',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await page.locator('#stageMode').selectOption('recover');await page.locator('#saveStageGoal').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>document.querySelector('[data-habit=movement]').onclick());
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('[data-habit=rest]').click();
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 1 个健康日');
 await page.locator('#who').selectOption('女方');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await page.evaluate(async()=>{
  await putRecord({key:'女方'+petDay(),who:'女方',date:petDay(),weight:120,period:true,photos:[]});load();
 });
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await page.reload();await page.locator('[data-tab=check]').click();await page.locator('#who').selectOption('女方');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 const saved=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>document.querySelector('[data-habit=movement]').onclick());
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(saved);
 await page.locator('[data-habit=rest]').click();
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 1 个健康日');
 const result=await page.evaluate(()=>{
  const snapshot=JSON.parse(localStorage.getItem('cf-love-pet-v2'));
  for(let i=1;i<=6;i++){const day=new Date(Date.parse(petDay()+'T00:00:00Z')-i*86400000).toISOString().slice(0,10);applyHealthHabit(snapshot,healthHabitEvent('男方',day,'rest',day))}
  const days=eligibleCareDays(snapshot,'男方',petDay()),first=claimCareMilestone(snapshot,'男方',petDay()),second=claimCareMilestone(snapshot,'男方',petDay());
  const rows=['男方','女方'].flatMap(who=>['2026-12-02','2026-12-05','2026-12-06'].map(date=>({who,date,fat:25,muscle:30,weight:120,period:false})));
  const raw=JSON.stringify(rows);
  const m=dailyCareEvidence(snapshot,rows,'男方',petDay(),petDay());
  const w=dailyCareEvidence(snapshot,rows,'女方',petDay(),petDay());
  const after=dailyCareEvidence(snapshot,rows,'女方','2026-12-10','2026-12-10');
  return {days,first,second,tokens:snapshot.careTokens,maleExcluded:m.trend.excluded,femaleExcluded:w.trend.excluded,afterProtected:after.protectedDay,afterExcluded:after.trend.excluded,unchanged:JSON.stringify(rows)===raw};
 });
 expect(result).toEqual({days:7,first:true,second:false,tokens:1,maleExcluded:0,femaleExcluded:2,afterProtected:false,afterExcluded:2,unchanged:true});
 await page.locator('[data-tab=race]').click();
 await expect(page.locator('[data-daily-member="女方"]')).toContainText('公平观察或特殊状态排除 1 日');
 await page.screenshot({path:test.info().outputPath('local-recovery-fairness.png'),fullPage:true});
});

test('independent management rubric uses explicit answers, keeps uncertainty pending and never spends resources',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();
 const male=page.locator('[data-management-member="男方"]'),female=page.locator('[data-management-member="女方"]');
 const score=p=>p.locator('[data-management-score]'),field=(p,k)=>p.locator('[data-management-field='+k+']');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await expect(score(male)).toHaveText('健康管理评分待评 · 有效覆盖 0/100');
 await field(female,'nutrition').selectOption('met');
 await field(female,'activity').selectOption('met');
 await field(female,'sleep').selectOption('partial');
 await field(female,'adaptation').selectOption('review');
 await female.locator('button[type=submit]').click();
 await expect(score(female)).toHaveText('健康管理评分待评 · 有效覆盖 85/100');
 await expect(female.locator('[data-management-status]')).toContainText('待复核');
 await field(female,'adaptation').selectOption('met');
 await female.locator('button[type=submit]').click();
 await expect(score(female)).toHaveText('健康管理评分 87.5/100');
 await expect(score(male)).toContainText('待评');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 await page.locator('#dailyJudgeDate').fill('2026-12-05');
 await expect(score(female)).toContainText('0/100');
 await page.locator('#dailyJudgeDate').fill('2026-12-06');
 await expect(score(female)).toContainText('87.5/100');
 await page.reload();await page.locator('[data-tab=race]').click();
 await expect(score(female)).toContainText('87.5/100');
 await page.evaluate(()=>localStorage.setItem('cf-management-v1|女方|2026-12-06',JSON.stringify({rule:1,answers:{nutrition:'met',activity:'met',sleep:'met',adaptation:'met'}})));
 await field(female,'sleep').selectOption('notMet');
 await female.locator('button[type=submit]').click();
 await expect(female.locator('[data-management-status]')).toContainText('另一页面已更新');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-management-v1|女方|2026-12-06')).answers.sleep)).toBe('met');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('independent-management-rubric.png'),fullPage:true});
});
