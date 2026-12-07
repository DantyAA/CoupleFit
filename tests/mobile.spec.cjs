const {test,expect}=require('@playwright/test');

// All local tests use an explicit signed-out SDK fixture; no real account or network calls.
// The cloud preview test overrides this route with a synthetic authenticated member.
const sdkUrl='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const sdkFixture=(signedIn=false,{role='男方',sharedRecords=false}={})=>`
export function createClient(){
 const user={id:'00000000-0000-4000-8000-00000000000${role==='男方'?1:2}'};
 window.cfMockRpcCalls=[];
 window.cfSdkFixtureLoaded=true;
 return {auth:{getUser:async()=>({data:{user:${signedIn?'user':'null'}}}),signOut:async()=>({error:null})},
 from(name){if(name==='cf_members')return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:${JSON.stringify(role)}}})})})};
 if(name==='cf_records')return {
   select:()=>({order:async()=>${sharedRecords?"(await fetch('/__cf_daily_records')).json()":"({data:structuredClone(window.cfMockRecords||[]),error:null})"}}),
   upsert:async row=>{${sharedRecords?"return (await fetch('/__cf_daily_records',{method:'POST',body:JSON.stringify(row)})).json();":""}(window.cfMockRecordWrites||=[]).push(structuredClone(row));window.cfMockRecords=[structuredClone(row),...(window.cfMockRecords||[]).filter(x=>x.user_id!==row.user_id||x.day!==row.day)];return {error:null}}
 };
 throw Error('unexpected fixture table '+name)},
 storage:{from:()=>({
   upload:async path=>{(window.cfMockUploads||=[]).push(path);if(window.cfMockUploadDelay)await new Promise(resolve=>{window.cfMockUploadRelease=resolve});return {error:null}},
   remove:async()=>({error:null})
 })},
 rpc:async(name,args)=>{
 if(name==='cf_daily_task_read')return {error:{code:'PGRST202'}};
 window.cfMockRpcCalls.push(name);

 if(['cf_daily_recovery_status','cf_set_daily_recovery'].includes(name)){
   const p=window.cfMockRecovery;
   if(!p||window.cfMockRecoveryUnavailable)return {error:{code:'PGRST202'}};
   if(name==='cf_set_daily_recovery'){
     (window.cfMockRecoveryArgs||=[]).push(structuredClone(args));
     if(args.p_day!==p.server_day)return {error:{code:'22023'}};
     if(args.p_recovery!==p.recovery){
       if(args.p_revision!==p.revision)return {error:{code:'40001'}};
       p.recovery=args.p_recovery;p.revision++;
     }
     if(window.cfMockRecoveryLost)return {error:{code:'network'}};
   }
   const result={...structuredClone(p),movement_blocked:window.cfMockRecoveryBad?'false':p.recovery||p.protected};
   if(name==='cf_daily_recovery_status'&&window.cfMockRecoveryDelay)await new Promise(resolve=>{window.cfMockRecoveryRelease=resolve});
   return {data:result};
 }
 if(name==='cf_current_stage_progress'){
   if(!window.cfMockStageProgress||window.cfMockStageProgressUnavailable)return {error:{code:'PGRST202'}};
   const data=structuredClone(window.cfMockStageProgress);
   if(window.cfMockStageProgressDelay)await new Promise(resolve=>{window.cfMockStageProgressRelease=resolve});
   return {data};
 }
 if(name==='cf_competition_confirmation_coverage'){
   if(window.cfMockCoverageUnavailable||!window.cfMockCoverage)return {error:{code:'PGRST202'}};
   const data=structuredClone(window.cfMockCoverage);
   if(window.cfMockCoverageDelay)await new Promise(resolve=>{window.cfMockCoverageRelease=resolve});
   return {data};
 }
 if(name==='cf_resource_history_v2'){
   const h=window.cfMockHistoryV2?.[args.p_end];
   if(window.cfMockHistoryV2Error)return {error:{code:window.cfMockHistoryV2Error}};
   if(!h)return {error:{code:'PGRST202'}};
   const result=structuredClone(h);
   if(window.cfMockHistoryV2Delayed===args.p_end)await new Promise(resolve=>{window.cfMockHistoryV2Release=resolve});
   return {data:result};
 }
 if(name==='cf_resource_history'){
   const h=window.cfMockHistory?.[args.p_end];
   if(window.cfMockHistoryUnavailable||!h)return {error:{code:'PGRST202'}};
   const result=structuredClone(h);
   if(window.cfMockHistoryDelayed===args.p_end)await new Promise(resolve=>{window.cfMockHistoryRelease=resolve});
   return {data:result};
 }
 if(['cf_wish_collection','cf_claim_wish_choice'].includes(name)){
   const w=window.cfMockWishes;
   if(!w)return {error:{code:'PGRST202'}};
   if(name==='cf_claim_wish_choice'){
     const c=w.claims.find(c=>c.earned_day===args.p_earned_day);
     if(c&&c.species!==args.p_species)return {error:{code:'40001'}};
     if(!c){
       if(!w.available_days.includes(args.p_earned_day))return {error:{code:'22023'}};
       w.available_days=w.available_days.filter(d=>d!==args.p_earned_day);
       w.claims.push({earned_day:args.p_earned_day,species:args.p_species});
     }
     if(window.cfMockWishLost)return {error:{code:'network'}};
   }
   if(window.cfMockWishBad==='species-array')return {data:{...structuredClone(w),available_days:[],claims:[{earned_day:'2026-12-03',species:['1f430']}]}};
   if(window.cfMockWishBad)return {data:{...structuredClone(w),available_days:['2026-12-31']}};
   return {data:structuredClone(w)};
 }
 if(['cf_pet_skills','cf_set_pet_skill'].includes(name)){
   const pet=window.cfMockSnapshot.data.pets.find(p=>p.species===args.p_species);
   if(!pet)return {error:{code:'42501'}};
   if(!window.cfMockSkills)return {error:{code:'PGRST202'}};
   const s=window.cfMockSkills[pet.species]||={rule_version:1,species:pet.species,xp:pet.xp,revision:0,signature_skill:null,unlocked:[['greeting',30],['starlight',90],['story',180]].filter(k=>pet.xp>=k[1]).map(k=>k[0])};
   if(name==='cf_set_pet_skill'){
     if(args.p_skill!==null&&!s.unlocked.includes(args.p_skill))return {error:{code:'22023'}};
     if(s.signature_skill!==args.p_skill){
       if(s.revision!==args.p_revision)return {error:{code:'40001'}};
       s.signature_skill=args.p_skill;s.revision++;
     }
     if(window.cfMockSkillLost)return {error:{code:'network'}};
   }
   if(window.cfMockSkillBad)return {data:{...structuredClone(s),unlocked:['story']}};
   return {data:structuredClone(s)};
 }
 if(['cf_pet_companionship','cf_record_pet_memory','cf_set_pet_favorite'].includes(name)){
   const s=window.cfMockSnapshot.data;
   if(!s.pets.some(p=>p.species===args.p_species))return {error:{code:'42501'}};
   if(!window.cfMockCompanions)return {error:{code:'PGRST202'}};
   const c=window.cfMockCompanions[args.p_species]||={species:args.p_species,server_day:s.server_day,favorite:null,favorite_revision:0,memories:{}};
   if(name==='cf_record_pet_memory'){
     if(args.p_day!==c.server_day)return {error:{code:'22023'}};
     const m=c.memories[args.p_action]||={first:args.p_day,last:args.p_day};m.last=args.p_day;
     if(window.cfMockCompanionLost)return {error:{code:'network'}};
   }
   if(name==='cf_set_pet_favorite'&&c.favorite!==args.p_favorite){
     if(c.favorite_revision!==args.p_revision)return {error:{code:'40001'}};
     c.favorite=args.p_favorite;c.favorite_revision++;
   }
   if(window.cfMockCompanionBad)return {data:{...structuredClone(c),species:'wrong'}};
   return {data:structuredClone(c)};
 }
 if(name==='cf_adopt_game_pet'){if(window.cfMockAdoptError)return {error:{code:'network'}};const pets=window.cfMockSnapshot.data.pets;let pet=pets.find(p=>p.species===args.p_species);if(!pet){pet={species:args.p_species,display_name:null,profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false};pets.push(pet)}return {data:pet}}if(name==='cf_rename_game_pet'){const pet=window.cfMockSnapshot.data.pets.find(p=>p.species===args.p_species);if(window.cfMockRenameError)return {error:{code:'network'}};if(!pet)return {error:{code:'42501'}};if(pet.display_name!==args.p_name){if(pet.profile_revision!==args.p_revision)return {error:{code:'40001'}};pet.display_name=args.p_name;pet.profile_revision++}return {data:{species:pet.species,display_name:pet.display_name,profile_revision:pet.profile_revision}}}if(name==='cf_redeem_care_keepsake'){const s=window.cfMockSnapshot.data,p=s.pets.find(p=>p.species===args.p_species);if(!p)return {error:{code:'42501'}};if(p.keepsake)return {data:{inserted:false,species:p.species,keepsake:true}};if(s.care.tokens<1)return {error:{code:'22023'}};s.care.tokens--;p.keepsake=true;if(window.cfMockKeepsakeLostResponse)return {error:{code:'network'}};return {data:{inserted:true,species:p.species,keepsake:true}}}if(name==='cf_spend_game_resource'){
 const s=window.cfMockSnapshot.data,p=s.pets.find(p=>p.species===args.p_species),item=args.p_item;
 if(!p||!['scarf','trip'].includes(item)||args.p_day!==s.server_day)return {error:{code:'22023'}};
 const cost=item==='scarf'?3:2;
 if(s.coins<cost||(item==='scarf'?(p.scarf||p.xp<10):(p.trip_day===s.server_day||p.xp<30)))return {error:{code:'22023'}};
 const spend={request_id:args.p_request,user_id:user.id,species:p.species,item,day:args.p_day,coins:cost,food:0};
 (window.cfMockSpends||=[]).push(spend);s.coins-=cost;
 if(item==='scarf')p.scarf=true;else p.trip_day=s.server_day;
 if(window.cfMockSpendLost)return {error:{code:'network'}};
 return {data:{inserted:true,spend}};
 }if(name==='cf_save_current_stage_goal'){
 const g=window.cfMockSnapshot.data.stage_goal;
 if(args.p_stage!==g.stage_start||args.p_version!==g.version)return {error:{code:'40001'}};
 if(!g.version||g.mode!==args.p_mode||g.target!==args.p_target){g.version++;g.mode=args.p_mode;g.target=args.p_target;}
 if(window.cfMockStageLost)return {error:{code:'network'}};
 return {data:{...g,user_id:user.id}};

 }if(name==='cf_stage_review_history'){
 const h=window.cfMockStageArchive?.[args.p_start];
 if(!h||window.cfMockStageArchiveUnavailable)return {error:{code:'PGRST202'}};
 const data=structuredClone(h);
 if(window.cfMockStageArchiveDelay)await new Promise(resolve=>{window.cfMockStageArchiveRelease=resolve});
 return {data};
 }if(name==='cf_stage_review_preview'){
 const p=window.cfMockReview;if(!p||p.report.stage_start!==args.p_start)return {error:{code:'22023'}};
 return {data:structuredClone(p)};
 }if(name==='cf_confirm_stage_review'){
 const p=window.cfMockReview;
 if(!p||p.report.stage_start!==args.p_start)return {error:{code:'22023'}};
 if(p.revision!==args.p_revision||JSON.stringify(p.report)!==JSON.stringify(args.p_report))return {error:{code:'40001'}};
 let new_tokens=0;
 if(!p.awarded&&(p.report.met||(args.p_action==='recover'&&p.report.rest_days>0))){p.awarded=true;new_tokens=1;window.cfMockSnapshot.data.care.tokens++;}
 if(!p.revision||p.action!==args.p_action){p.revision++;p.action=args.p_action;}
 if(window.cfMockReviewLost)return {error:{code:'network'}};
 return {data:{new_tokens,review:{user_id:user.id,stage_start:args.p_start,action:p.action,revision:p.revision}}};
 }if(name==='cf_management_confirmation_preview'||name==='cf_set_management_confirmation'){
 const p=window.cfMockConfirmations?.[args.p_day]||{day:args.p_day,version:0,pair_key:null,scores:null,own_confirmed:false,partner_confirmed:false,both_confirmed:false};
 if(window.cfMockConfirmationUnavailable)return {error:{code:'PGRST202'}};
 if(name==='cf_set_management_confirmation'){
 (window.cfMockConfirmationArgs||=[]).push(structuredClone(args));
 if(args.p_version!==p.version||args.p_pair_key!==null&&JSON.stringify(args.p_pair_key)!==JSON.stringify(p.pair_key))return {error:{code:'40001'}};
 p.version++;p.own_confirmed=args.p_pair_key!==null;p.both_confirmed=p.own_confirmed&&p.partner_confirmed;
 if(window.cfMockConfirmationLost)return {error:{code:'network'}};
 }
 return {data:structuredClone(p)};
 }if(name==='cf_management_share_preview'||name==='cf_set_management_share'){
 const day=args.p_day,rows=(window.cfMockShares||={}),row=window.cfMockManagement?.[day],partner=window.cfMockPartnerId===undefined?'00000000-0000-4000-8000-000000000002':window.cfMockPartnerId;
 if(window.cfMockShareUnavailable)return {error:{code:'PGRST202'}};
 let consent=rows[day]||{version:0,recipient:null,revision:null};
 if(name==='cf_set_management_share'){
 (window.cfMockShareArgs||=[]).push(structuredClone(args));
 if(args.p_consent_version!==consent.version||args.p_evidence_revision!==null&&(args.p_recipient!==partner||row?.revision!==args.p_evidence_revision))return {error:{code:'40001'}};
 consent=rows[day]={version:consent.version+1,recipient:args.p_recipient,revision:args.p_evidence_revision};
 if(window.cfMockShareLost)return {error:{code:'network'}};
 }
 return {data:{day,consent_version:consent.version,partner_available:!!partner,partner_id:partner,
 own_shared_revision:partner&&consent.recipient===partner&&consent.revision===row?.revision?consent.revision:null,
 partner_score:partner?(window.cfMockPartnerScore||null):null}};
 }if(name==='cf_management_preview'||name==='cf_save_management_evidence'){
 const day=args.p_day,rows=(window.cfMockManagement||={});
 if(window.cfMockManagementUnavailable)return {error:{code:'PGRST202'}};
 let row=rows[day]||{revision:0,answers:{}};
 if(name==='cf_save_management_evidence'){
 const same=Object.keys(row.answers).length===Object.keys(args.p_answers).length&&Object.entries(args.p_answers).every(([k,v])=>row.answers[k]===v);
 if(!same||!row.revision){if(row.revision!==args.p_revision)return {error:{code:'40001'}};row=rows[day]={revision:row.revision+1,answers:structuredClone(args.p_answers)};}
 if(window.cfMockManagementLost)return {error:{code:'network'}};
 }
 const parts={};let coverage=0,total=0,needs_review=false;
 for(const [k,weight] of Object.entries({nutrition:30,activity:30,sleep:25,adaptation:15})){
 const state=row.answers[k]||null,points=state==='met'?weight:state==='partial'?weight/2:state==='notMet'?0:null;
 if(points!==null){coverage+=weight;total+=points;}if(state==='review')needs_review=true;
 parts[k]={weight,state,points};
 }
 return {data:{day,revision:row.revision,answers:structuredClone(row.answers),report:{rule:1,coverage,score:window.cfMockManagementMalformed?999:coverage===100?total:null,needs_review,parts}}};
 }if(name==='cf_claim_pet_credit'){
 const s=window.cfMockSnapshot.data;
 if(args.p_day!==s.server_day||window.cfMockCreditReject)return {error:{code:'22023'}};
 const slot=['movement','rest'].includes(args.p_kind)?'activity':args.p_kind;
 const key=s.server_day+':'+slot;
 const old=(window.cfMockCredits||={})[key];
 if(old)return {data:{inserted:false,...old}};
 if(args.p_kind==='measurement'&&window.cfMockMeasurementInvalid)return {error:{code:'22023',message:'confirmed cloud measurement required'}};
 const p=s.pets.find(p=>p.species===args.p_species);
 if(!p)return {error:{code:'42501'}};
 if(args.p_kind==='movement'&&(window.cfMockRecovery?.recovery||window.cfMockRecovery?.protected))return {error:{code:'22023'}};
 const event={user_id:user.id,day:s.server_day,slot,kind:args.p_kind};
 const assignment={user_id:user.id,day:s.server_day,slot,species:p.species};
 window.cfMockCredits[key]={event,assignment};
 s.coins++;if(['meal','measurement'].includes(args.p_kind))s.food++;p.xp+=args.p_kind==='measurement'?5:2;
 if(window.cfMockCreditLost)return {error:{code:'network'}};
 return {data:{inserted:true,event,assignment}};
 }if(name==='cf_claim_care_milestones'){
 const s=window.cfMockSnapshot.data, tiers=Math.floor(s.care.care_days/7);
 const n=tiers-(window.cfMockClaimedTiers||0);window.cfMockClaimedTiers=tiers;s.care.tokens+=n;
 if(window.cfMockCareLost)return {error:{code:'network'}};
 return {data:{care_days:s.care.care_days,new_tokens:n,earned_tiers:tiers}};
 }if(name!=='cf_game_snapshot')throw Error('unexpected RPC '+name);return structuredClone(window.cfMockSnapshot||{error:{code:'PGRST202'}})}
 };
}
`;
async function mockSdk(page,signedIn=false,options){
 await page.route(sdkUrl,r=>r.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:sdkFixture(signedIn,options)}));
}
test.beforeEach(async({page})=>{
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await mockSdk(page);
});
test('signed-out SDK fixture loads even after reload without contacting a real account',async({page})=>{
 await page.goto('/');
 await expect.poll(()=>page.evaluate(()=>window.cfSdkFixtureLoaded===true)).toBe(true);
 await expect(page.locator('#mode')).toHaveText('本地试用模式');
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>window.cfSdkFixtureLoaded===true)).toBe(true);
 await expect(page.locator('#mode')).toHaveText('本地试用模式');
});

test('daily photo and sleep tasks save independently and 23:00 counts every missing item',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T14:59:00Z'));
 await page.goto('/');
 await page.locator('nav [data-tab=check]').click();
 await expect(page.locator('#taskFields')).toBeEnabled();
 await expect(page.locator('#photos')).toBeHidden();
 await expect(page.locator('#habitCard')).toBeHidden();
 const sleepDay=await page.evaluate(()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10));await page.locator('#sleepStart').fill(sleepDay+'T00:00');await page.locator('#sleepEnd').fill(sleepDay+'T07:30');
 await page.locator('#taskNotes-breakfast').fill('燕麦');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
 for(const key of ['breakfast','dinner'])
  await page.locator('#taskPhoto-'+key).setInputFiles({name:key+'.png',mimeType:'image/png',buffer:png});
 const lunchSkip=page.getByRole('button',{name:'午餐没吃'});
 await lunchSkip.click();
 await expect(lunchSkip).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#taskPhoto-lunch')).toBeHidden();
 await lunchSkip.click();
 await expect(page.locator('#taskPhoto-lunch')).toBeVisible();
 await lunchSkip.click();
 await page.locator('#saveDailyTasks').click();
 await expect(page.locator('#taskProgress')).toContainText('2/3');
 await page.locator('nav [data-tab=home]').click();
 await expect(page.locator('#homeCheckinMembers li').filter({hasText:'男方'})).toContainText('2 / 3 项');
 await page.getByRole('link',{name:'填写打卡'}).click();
 await expect(lunchSkip).toHaveAttribute('aria-pressed','true');
 await selectRecordMember(page,'女方');
 await expect(page.locator('#taskProgress')).toContainText('0/3');
 await expect(page.locator('#cycleTask')).toBeVisible();
 await page.locator('#taskPeriod').selectOption('on');
 await page.locator('#taskPhoto-weight').setInputFiles({name:'scale.png',mimeType:'image/png',buffer:png});
 await page.locator('#saveDailyTasks').click();
 await expect(page.locator('#taskProgress')).toContainText('1/3');
 await page.clock.setFixedTime(new Date('2026-12-06T15:00:00Z'));
 await page.locator('nav [data-tab=race]').click();
 await expect(page.locator('#taskMonthResults').getByText('缺交 1 项 · ¥10')).toBeVisible();
 await expect(page.locator('#taskMonthResults').getByText('缺交 2 项 · ¥20')).toBeVisible();
 await page.locator('#taskMonthResults article').filter({hasText:'女方'}).getByText('按日查看').click();
 await expect(page.locator('#taskMonthResults').getByText('三餐照片（缺早餐、午餐、晚餐）',{exact:false})).toBeVisible();
 await page.locator('nav [data-tab=check]').click();
 await openBodyMeasurement(page);
 await expect(page.locator('#photos')).toBeVisible();
});

test('two independent daily check-ins open each member assessment for the selected day',async({page,browser})=>{
 const otherContext=await browser.newContext({serviceWorkers:'block',baseURL:test.info().project.use.baseURL,viewport:page.viewportSize()});
 const other=await otherContext.newPage();
 const records=new Map();
 try{
  for(const [index,tab] of [page,other].entries()){
   const role=index?'女方':'男方',owner='00000000-0000-4000-8000-00000000000'+(index+1);
   await tab.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
   await mockSdk(tab,true,{role,sharedRecords:true});
   await tab.route('**/__cf_daily_records',async r=>{
    if(r.request().method()==='GET')return r.fulfill({json:{data:[...records.values()] }});
    const row=r.request().postDataJSON();
    if(row.user_id!==owner)return r.fulfill({json:{error:{message:'Wrong account'}}});
    records.set(owner+row.day,row);
    await r.fulfill({json:{error:null}});
   });
   await tab.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
   await tab.goto('/');
   await tab.locator('[data-tab=check]').click();await openBodyMeasurement(tab);
   await expect(tab.locator('#who')).toBeDisabled();
   await expect(tab.locator('#who')).toHaveValue(role);
   await tab.locator('#date').fill('2026-12-05');
   await tab.locator('#weight').fill(index?'120':'160');
   await tab.locator('#form button').click();
   await expect(tab.locator('#status')).toHaveText('云端保存成功');
   await expect(tab.getByText(role+'：已打卡',{exact:false}).first()).toBeVisible();
  }
  expect(records.size).toBe(2);
  await page.getByRole('button',{name:'刷新双方打卡'}).click();
  for(const tab of [page,other]){
   await expect(tab.getByText('云端体测 · 男方：已打卡 · 女方：已打卡')).toBeVisible();
   await tab.getByRole('button',{name:'查看自动测评'}).click();
   await openLegacyAssessment(tab);
   await tab.locator('#cloudManagementDay').fill('2026-12-05');
   await tab.locator('#cloudManagementRead').click();
   await expect(tab.locator('#cloudManagementDay')).toHaveValue('2026-12-05');
   await expect(tab.locator('#cloudManagementForm')).toBeVisible();
   for(const key of ['nutrition','activity','sleep','adaptation'])
    await tab.locator('[data-cloud-management-field='+key+']').selectOption('met');
   await tab.locator('#cloudManagementForm button[type=submit]').click();
   await expect(tab.locator('#cloudManagementScore')).toContainText('100/100');
  }
 }finally{await otherContext.close()}
});

test('mobile navigation and multi-image local check-in',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await expect(page.locator('[data-page=home]').first()).toBeVisible();
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 await expect(page.locator('#form')).toBeVisible();
 await page.locator('#weight').fill('160');
 await page.locator('#fat').fill('25');
 await openMeasurementDetails(page);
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
 await openTrend(page);
 await expect(page.locator('#trend')).toContainText('160.0 斤');
 await expect(page.locator('#trend svg circle')).toHaveCount(1);
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend')).toContainText('25.0 %');
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(page.locator('#schedule')).toContainText('2026-12-02');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.locator('[data-tab=home]').click();
 await page.screenshot({path:test.info().outputPath('home.png'),fullPage:true});
});

test('local numeric records, independent trend series and all screen widths',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 async function save(who,date,weight,fat){
  await selectRecordMember(page,who);
  await page.locator('#date').fill(date);
  await page.locator('#weight').fill(weight);
  await page.locator('#fat').fill(fat);
  await page.locator('#form button').click();
  await expect(page.locator('#status')).toHaveText('已保存');
  await expect.poll(async()=>await page.evaluate(({date,who,weight})=>window.cfLocal.getRecords().some(r=>r.date===date&&r.who===who&&Number(r.weight)===Number(weight)),{date,who,weight})).toBeTruthy();
 }
 await save('男方','2026-11-01','160','25');
 await save('男方','2026-11-04','159.5','');
 await save('女方','2026-11-02','120','30');
 await openTrend(page);
 await expect(page.locator('#trend svg')).toHaveCount(2);
 await expect(page.locator('#trend circle')).toHaveCount(3);
 await expect(page.locator('#trend polyline')).toHaveCount(1);
 await expect(page.locator('#trend')).toContainText('159.5 斤');
 await page.locator('[data-metric=fat]').click();
 await expect(page.locator('#trend circle')).toHaveCount(2);
 await expect(page.locator('#trend polyline')).toHaveCount(0);
 for(const tab of ['home','check','trend','race','history']){
  if(tab==='trend')await openTrend(page);else await page.locator('[data-tab='+tab+']').click();
  await expect(page.locator('nav [data-tab='+(tab==='trend'?'history':tab)+']')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-page='+tab+']').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:test.info().outputPath(tab+'.png'),fullPage:true});
 }
});
test('couple interactions persist and remain independent of weight',async({page})=>{await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('/');await openTool(page,'couple');await expect(page.locator('#loveCount')).toContainText('0');await page.locator('#hug').click();await expect(page.locator('#loveCount')).toContainText('1');const before=await page.locator('#loveNote').textContent();await page.locator('#nextNote').click();await expect(page.locator('#loveNote')).not.toHaveText(before);await page.locator('[data-mood=疲惫]').click();await expect(page.locator('#moodReply')).toContainText('休息');await page.locator('#wishInput').fill('一起看电影');await page.locator('#wishForm button').click();await expect(page.locator('#wishes')).toContainText('一起看电影');await page.reload();await openTool(page,'couple');await expect(page.locator('#loveCount')).toContainText('1');await expect(page.locator('#wishes')).toContainText('一起看电影');await page.locator('#wishes input').check();await expect(page.locator('#wishes input')).toBeChecked();await page.locator('#wishes button').click();await expect(page.locator('#wishes')).toBeEmpty();});
test('health reward gate and dedicated game screens',async({page})=>{await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());await page.goto('/');await openTool(page,'stars');await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await page.locator('#weight').fill('160');await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存');await page.locator('[data-tab=home]').click();await openTool(page,'stars');await expect(page.locator('#gachaDraw')).toBeEnabled();await page.locator('#gachaDraw').click();await expect(page.locator('#gachaResult')).toBeVisible();await expect(page.locator('#gachaDraw')).toBeDisabled();await page.locator('[data-tab=home]').click();await openTool(page,'garden');await expect(page.locator('#petCard')).toBeVisible();await page.locator('#petFeed').click();await expect(page.locator('#petMessage')).toContainText('好吃');});

test('independent pet experience, free care and auditable health-gated outfit',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 const garden=async()=>{await page.locator('[data-tab=home]').click();await openTool(page,'garden')};
 await garden();
 await expect(page.locator('#petXp')).toHaveText('经验 0');
 await page.locator('#petFeed').click();await page.locator('#petCare').click();await page.locator('#petPlay').click();
 await expect(page.locator('#petXp')).toHaveText('经验 0');
 await expect(page.locator('#petFood')).toHaveText('零食 3');
 await page.locator('#petWardrobe').click();await expect(page.locator('#petMessage')).toContainText('需要10经验');
 const day=await page.locator('#date').inputValue();
 async function save(who,date,weight,unwell=false){
  await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 await openMeasurementDetails(page);
  await selectRecordMember(page,who);await page.locator('#date').fill(date);await page.locator('#weight').fill(weight);await page.locator('#unwell').setChecked(unwell);
  await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存');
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
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await selectRecordMember(page,'男方');await page.locator('#date').fill('2026-10-01');await page.locator('#weight').fill('159');
 page.once('dialog',d=>d.accept());await page.locator('#form button').click();await expect(page.locator('#status')).toHaveText('已保存');
 await garden();await expect(page.locator('#petXp')).toHaveText('经验 15');await expect(page.locator('#petCoins')).toHaveText('星星 1');
 await expect(page.locator('#petLedger li')).toHaveCount(5);
 await page.screenshot({path:test.info().outputPath('garden-growth.png'),fullPage:true});
});
test('legacy pet balances and active experience survive migration',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.addInitScript(()=>{if(!localStorage.getItem('cf-love-pet')){localStorage.setItem('cf-love-pet',JSON.stringify({name:'旧宠',food:0,xp:35,coins:4,claimed:['男方|2026-10-01'],decor:true}));localStorage.setItem('cf-love-zoo',JSON.stringify({active:'1f431',owned:{'1f430':{name:'兔兔'},'1f431':{name:'旧宠'}},outfits:{'1f431':true},journal:['旧记录']}));}});
 await page.goto('/');await openTool(page,'garden');
 await expect(page.locator('#petTitle')).toHaveText('旧宠 · Lv.2');await expect(page.locator('#petXp')).toHaveText('经验 35');await expect(page.locator('#petCoins')).toHaveText('星星 4');await expect(page.locator('#petScarf')).toBeVisible();
 await page.locator('#petFeed').click();await expect(page.locator('#petMessage')).toContainText('好吃');await expect(page.locator('#petFood')).toHaveText('零食 0');
 await page.locator('#petCare').click();await expect(page.locator('#petCoins')).toHaveText('星星 4');
 await page.reload();await openTool(page,'garden');await expect(page.locator('#petXp')).toHaveText('经验 35');await expect(page.locator('#petJournal')).toContainText('旧记录');
});


test('daily health habits give equal rest rewards and persist without weight records',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 await selectRecordMember(page,'男方');
 await openPriorHabits(page);await expect(page.locator('#habitSummary')).toContainText('0/3');
 await openPriorHabits(page);await page.locator('[data-habit=meal]').click();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await expect(page.locator('[data-habit=rest]')).toBeDisabled();
 await page.locator('[data-habit=sleep]').click();
 await expect(page.locator('#habitSummary')).toContainText('3/3');
 await selectRecordMember(page,'女方');
 await openPriorHabits(page);await expect(page.locator('#habitSummary')).toContainText('0/3');
 await page.locator('[data-habit=movement]').click();
 await expect(page.locator('[data-habit=rest]')).toBeDisabled();
 await page.locator('[data-tab=home]').click();
 await openTool(page,'garden');
 await expect(page.locator('#petXp')).toHaveText('经验 8');
 await expect(page.locator('#petCoins')).toHaveText('星星 4');
 await expect(page.locator('#petFood')).toHaveText('零食 4');
 await expect(page.locator('#petLedger li')).toHaveCount(4);
 const snapshot=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(Object.keys(snapshot.habits)).toHaveLength(4);
 expect(snapshot.ledger.filter(e=>e.key.includes('|activity')).map(e=>[e.coins,e.food,e.xp])).toEqual([[1,0,2],[1,0,2]]);
 await page.locator('[data-tab=home]').click();
 await openTool(page,'stars');
 await expect(page.locator('#gachaDraw')).toBeEnabled();
 await page.reload();
 await page.locator('[data-tab=check]').click();
 await selectRecordMember(page,'男方');
 await openPriorHabits(page);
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
 await openTrend(page);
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
 await page.goto('/');await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await openHabitSettings(page);
 await selectRecordMember(page,'男方');
 await page.locator('#careMode').selectOption('recovery');await page.locator('#saveCareMode').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();await openPriorHabits(page);await page.locator('[data-habit=meal]').click();
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 1 个健康日');
 await selectRecordMember(page,'女方');
 await expect(page.locator('#careMode')).toHaveValue('balance');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await openMeasurementDetails(page);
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
 await page.reload();await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('#careMode')).toHaveValue('recovery');
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 7 个健康日');
 await page.locator('#claimCareMilestone').click();await expect(page.locator('#claimCareMilestone')).toBeDisabled();
 await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await expect(page.locator('#petKeepsakeStatus')).toContainText('纪念星徽 1');await page.locator('#petKeepsake').click();
 await expect(page.locator('#petKeepsakeStatus')).toContainText('纪念星徽 0');await expect(page.locator('#petKeepsake')).toBeDisabled();
 await page.reload();await openTool(page,'garden');
 await expect(page.locator('#petKeepsakeStatus')).toContainText('已收藏成长纪念挂饰');
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(state.claimed.filter(k=>k.startsWith('care-milestone|'))).toHaveLength(1);
 expect(state.ledger.filter(e=>e.tokens).map(e=>e.tokens)).toEqual([1,-1]);
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
});

test('individual fixed-stage review rewards adherence or recovery, never weight change',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);
 await selectRecordMember(page,'男方');await page.locator('#stageTarget').fill('2');
 await page.locator('#saveStageGoal').click();
 await expect(page.locator('#stageGoalFeedback')).toContainText('已保存');
 await expect(page.locator('#saveStageReview')).toBeDisabled();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('#stageTarget')).toHaveValue('2');
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await selectRecordMember(page,'女方');await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('#stagePeriod')).toHaveValue('2026-12-02');
 await expect(page.locator('#stageSummary')).toContainText('健康日 2/2');
 await expect(page.locator('#stageTrend')).toContainText('体测不足');
 await page.locator('#saveStageReview').click();await expect(page.locator('#stageSummary')).toContainText('已领取星徽');
 await page.locator('#saveStageReview').click();
 await selectRecordMember(page,'女方');await expect(page.locator('#stageSummary')).toContainText('健康日 1/7');
 await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageSummary')).not.toContainText('已领取星徽');
 await page.locator('#stageAction').selectOption('recover');await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageSummary')).toContainText('已领取星徽');
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(state.careTokens).toBe(2);
 expect(state.ledger.filter(e=>e.key.startsWith('stage-review|')).map(e=>e.tokens)).toEqual([1,1]);
 expect(Object.keys(state.stageReviews)).toHaveLength(2);
 expect(await page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(0);
 await page.screenshot({path:test.info().outputPath('stage-review.png'),fullPage:true});
});

test('current individual stage progress is read-only, counts rest equally and resets at stage boundary',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);
 await selectRecordMember(page,'男方');
 await page.locator('#stageTarget').fill('1');await page.locator('#saveStageGoal').click();
 await expect(page.locator('#stageProgress')).toContainText('健康日 0/1');
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await expect(page.locator('#stageProgress')).toContainText('健康日 1/1 · 恢复 1 日');
 await expect(page.locator('#saveStageReview')).toBeDisabled();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await selectRecordMember(page,'女方');
 await expect(page.locator('#stageProgress')).toContainText('健康日 0/7');
 await selectRecordMember(page,'男方');
 await expect(page.locator('#stageProgress')).toContainText('已达到自选习惯目标');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('#stageProgress')).toContainText('健康日 0/7');
 await expect(page.locator('#stageSummary')).toContainText('健康日 1/1');
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(state.claimed.filter(k=>k.startsWith('stage-review|'))).toHaveLength(0);
 await page.screenshot({path:test.info().outputPath('current-stage-progress.png'),fullPage:true});
});

test('cloud game preview is read-only, scoped and fails closed without touching local resources',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await mockSdk(page,true);
 await page.goto('/');
 await openTool(page,'garden');
 await expect(page.locator('#cloudPetStatus')).toContainText('尚未部署');
 await expect(page.locator('#cloudPetData')).toBeHidden();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:42,food:7,care:{tokens:3},pets:[{species:'1f430',display_name:'合成宠物',profile_revision:0,xp:90,level:4,life_stage:'mature',scarf:true,keepsake:true}]}}});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 42 · 零食 7 · 星徽 3');
 await expect(page.locator('#cloudPetList')).toContainText('合成宠物 · Lv.4 · 90 XP · 成熟期');
 await expect(page.locator('#petCoins')).not.toContainText('42');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.evaluate(()=>{window.cfMockSnapshot.data.coins=-1});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('版本不兼容');
 await expect(page.locator('#cloudPetData')).toBeHidden();
 await expect(page.locator('#cloudPetWallet')).toBeEmpty();
 await page.evaluate(()=>{window.cfMockSnapshot={error:{code:'network'}}});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudPetStatus')).toContainText('未将错误当作零余额');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(Array(4).fill('cf_game_snapshot'));
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-preview.png'),fullPage:true});
});


test('cloud free adoption is explicit and never writes local resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{tokens:0},pets:[]}}});
 await page.goto('/');
 await openTool(page,'garden');
 await expect(page.locator('#cloudAdoptForm')).toBeVisible();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#cloudSpecies').selectOption('1f431');
 await page.locator('#cloudAdoptForm button').click();
 await expect(page.locator('#cloudPetList')).toContainText('猫咪 · Lv.1 · 0 XP');
 await expect(page.locator('#cloudSpecies option[value="1f431"]')).toHaveCount(0);
 await expect(page.locator('#cloudPetActionStatus')).toContainText('免费领养已确认');
 await page.evaluate(()=>{window.cfMockAdoptError=true});
 await page.locator('#cloudSpecies').selectOption('1f430');
 await page.locator('#cloudAdoptForm button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('未能确认领养结果');
 await expect(page.locator('#cloudPetList')).toContainText('猫咪');
 await expect(page.locator('#cloudSpecies option[value="1f430"]')).toHaveCount(1);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_adopt_game_pet','cf_game_snapshot','cf_adopt_game_pet','cf_game_snapshot']);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 0 · 零食 0 · 星徽 0');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-adoption.png'),fullPage:true});
});

test('cloud pet rename uses revision checks and never overwrites a conflicting device edit',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:4,food:1,care:{tokens:2},pets:[{species:'1f430',display_name:'初始名字',profile_revision:0,xp:30,level:2,life_stage:'growing',scarf:false,keepsake:false},{species:'1f431',display_name:'另一只',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}}});
 await page.goto('/');
 await openTool(page,'garden');
 const form=page.locator('.cloud-rename-form').first(), input=form.locator('input'), button=form.locator('button');
 await expect(input).toHaveValue('初始名字');
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await input.fill('甲'.repeat(25));await button.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('1至24');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await input.fill('新名字');await button.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('云端名字已确认');
 await expect(input).toHaveValue('新名字');
 await expect(page.locator('.cloud-rename-form').nth(1).locator('input')).toHaveValue('另一只');
 await page.evaluate(()=>{const p=window.cfMockSnapshot.data.pets[0];p.display_name='另一设备';p.profile_revision++});
 await input.fill('过期修改');await button.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('另一设备已修改');
 await expect(input).toHaveValue('另一设备');
 await page.evaluate(()=>{window.cfMockRenameError=true});
 await input.fill('网络故障');await button.click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动覆盖或重试');
 await expect(input).toHaveValue('另一设备');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_rename_game_pet','cf_game_snapshot','cf_rename_game_pet','cf_game_snapshot','cf_rename_game_pet','cf_game_snapshot']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-rename.png'),fullPage:true});
});

test('cloud keepsake redemption refreshes ambiguous results and never spends local resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:4,food:1,care:{tokens:2},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false},{species:'1f431',display_name:'乙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false},{species:'1f436',display_name:'丙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}}});
 await page.goto('/');
 await openTool(page,'garden');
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
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_redeem_care_keepsake','cf_game_snapshot','cf_redeem_care_keepsake','cf_game_snapshot','cf_game_snapshot']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-keepsake.png'),fullPage:true});
});

test('cloud health credit assigns one pet, shares movement/rest slot and reconciles milestones',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:0,food:0,care:{tokens:0,care_days:7},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false},{species:'1f431',display_name:'乙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}}});
 await page.goto('/');
 await openTool(page,'garden');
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

test('cloud outfit and trip costs use server state and reconcile lost responses',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:7,food:2,care:{tokens:0},pets:[{species:'1f430',display_name:'甲',profile_revision:0,xp:30,level:2,life_stage:'growing',scarf:false,keepsake:false,trip_day:null},{species:'1f431',display_name:'乙',profile_revision:0,xp:10,level:1,life_stage:'young',scarf:false,keepsake:false,trip_day:null},{species:'1f436',display_name:'丙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false,trip_day:null}]}}});
 await page.goto('/');await openTool(page,'garden');
 const scarf=page.locator('.cloud-buy-scarf'),trip=page.locator('.cloud-buy-trip');
 await expect(scarf.nth(2)).toBeDisabled();await expect(trip.nth(1)).toBeDisabled();
 await expect(scarf.first()).toBeEnabled();await expect(trip.first()).toBeEnabled();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await scarf.first().click();
 await expect(scarf.first()).toHaveText('已永久解锁围巾');
 await expect(scarf.first()).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 2 · 星徽 0');
 await page.evaluate(()=>{window.cfMockSpendLost=true});
 await trip.first().click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('不会自动重试');
 await expect(trip.first()).toHaveText('已记录今日旅行');
 await expect(trip.first()).toBeDisabled();
 await expect(scarf.nth(1)).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 2 · 星徽 0');
 await page.locator('#cloudPetRefresh').click();
 await expect(trip.first()).toBeDisabled();await expect(scarf.first()).toBeDisabled();
 const spends=await page.evaluate(()=>window.cfMockSpends);
 expect(spends.map(x=>[x.item,x.coins,x.food])).toEqual([['scarf',3,0],['trip',2,0]]);
 expect(new Set(spends.map(x=>x.request_id)).size).toBe(2);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_spend_game_resource','cf_game_snapshot','cf_spend_game_resource','cf_game_snapshot','cf_game_snapshot']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-outfit-trip.png'),fullPage:true});
});

test('cloud daily status distinguishes recovery, unassigned and unknown data without changing resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-02',coins:3,food:1,care:{tokens:2,care_days:7},care_available:0,daily_credits:[{slot:'activity',kind:'rest',species:'1f430'},{slot:'meal',kind:'meal',species:null}],pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:2,level:1,life_stage:'young',scarf:false,keepsake:false}]}}});
 await page.goto('/');await openTool(page,'garden');
 const rows=page.locator('#cloudDailyCredits li');
 await expect(rows).toHaveCount(4);
 await expect(rows.nth(1)).toContainText('主动休息 / 恢复 已记录 · 成长归属：合成兔');
 await expect(rows.first()).toContainText('经验尚未分配');
 await expect(rows.nth(2)).toContainText('无需补做');
 await expect(page.locator('#cloudCareProgress')).toContainText('当前可领取 0 枚');
 await expect(page.locator('#cloudClaimCare')).toBeDisabled();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>{window.cfMockSnapshot.data.care_available=1;window.cfMockSnapshot.data.daily_credits.push({slot:'activity',kind:'movement',species:'1f430'})});
 await page.locator('#cloudPetRefresh').click();
 await expect(rows).toHaveCount(1);
 await expect(rows.first()).toContainText('明细暂不可用');
 await expect(page.locator('#cloudClaimCare')).toBeEnabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_game_snapshot']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 await page.screenshot({path:test.info().outputPath('cloud-daily-status.png'),fullPage:true});
});

test('cloud personal stage goal recovers ambiguous saves and protects other device edits',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-03',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-02',stage_end:'2026-12-15',version:0,mode:'observe',target:7},pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:2,level:1,life_stage:'young',scarf:false,keepsake:false}]}}});
 await page.goto('/');await openTool(page,'garden');
 const mode=page.locator('#cloudStageMode'),target=page.locator('#cloudStageTarget'),save=page.locator('#cloudStageForm button');
 await expect(page.locator('#cloudStageSummary')).toContainText('尚未保存个人安排');
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await mode.selectOption('recover');await target.fill('5');await save.click();
 await expect(page.locator('#cloudStageSummary')).toContainText('主动恢复 · 自主目标 5 天 · 版本 1');
 await expect(page.locator('#cloudCreditKind option[value=movement]')).toHaveJSProperty('disabled',true);
 // Native option disablement is not consistently represented by Playwright's enabled matcher.
 // Also bypass the UI deliberately to exercise the submission guard.
 await page.evaluate(()=>{const select=document.getElementById('cloudCreditKind');select.value='movement';document.getElementById('cloudCreditForm').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));select.value='';});
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_save_current_stage_goal','cf_game_snapshot']);
 await page.evaluate(()=>{const g=window.cfMockSnapshot.data.stage_goal;g.version++;g.mode='maintain';g.target=6});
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
 await page.evaluate(()=>{delete window.cfMockSnapshot.data.stage_goal});
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudStageForm')).toBeHidden();
 await expect(page.locator('#cloudStageSummary')).toContainText('暂不可用');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_save_current_stage_goal','cf_game_snapshot','cf_save_current_stage_goal','cf_game_snapshot','cf_save_current_stage_goal','cf_game_snapshot','cf_game_snapshot']);
 await page.screenshot({path:test.info().outputPath('cloud-stage-goal.png'),fullPage:true});
});

test('completed stage review is explicit, read-only until confirm and reconciles conflicts',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:0},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:0,mode:'observe',target:7},pets:[]}};
   const absent={prior_n:0,recent_n:0,prior:null,recent:null,delta:null};
   window.cfMockReview={revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:1,met:false,trend_available:false,metrics:{weight:absent,fat:{prior_n:3,recent_n:3,prior:25,recent:24.5,delta:-.5},muscle:absent,water:absent,sleep:absent}}};
 });
 await page.goto('/');await openTool(page,'garden');
 const panel=page.locator('#cloudReviewPanel'),form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus'),action=page.locator('#cloudReviewAction');
 await expect(panel).toBeVisible();await expect(form).toBeHidden();
 await expect(page.locator('#cloudReviewStage option')).toHaveCount(1);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#cloudReviewRead').click();
 await expect(status).toContainText('有效健康日 1 / 7 天');
 await expect(status).toContainText('不作减脂结果判定');
 await expect(page.locator('#cloudReviewMetrics')).toContainText('体脂率：-0.5 个百分点');
 await expect(page.locator('#cloudReviewMetrics')).toContainText('骨骼肌量：样本不足');
 await expect(page.locator('#cloudReviewMetrics')).toContainText('旧版报告未提供同日联合样本质量');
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
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot','cf_stage_review_preview','cf_confirm_stage_review','cf_game_snapshot','cf_stage_review_preview']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-stage-review.png'),fullPage:true});
});

test('cloud stage joint quality is explicit, validated and never creates rewards by reading',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:0},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:0,mode:'observe',target:7},pets:[]}};
   window.cfMockReview=(()=>{const metric=(prior,recent)=>({prior_n:4,recent_n:4,prior,recent,delta:recent-prior});const joint=(prior,recent)=>({prior,recent,delta:recent-prior});
return {revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:0,met:false,trend_available:false,metrics:{weight:metric(160,158),fat:metric(25,24),muscle:metric(32,31.5),water:metric(50,50),sleep:metric(7,7)},joint:{rule_version:1,prior_n:3,recent_n:4,inconsistent:1,ready:true,metrics:{weight:joint(160,158),fat:joint(25,24),muscle:joint(32,31.5),fatMass:joint(20,18.96)}}}};})();
 });
 await page.goto('/');await openTool(page,'garden');
 const form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus'),list=page.locator('#cloudReviewMetrics'),read=page.locator('#cloudReviewRead');
 await expect(read).toBeVisible();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await read.click();await expect(form).toBeVisible();
 await expect(list).toContainText('前7天 3 日 / 后7天 4 日 · 身体成分不一致 1 日');
 await expect(list).toContainText('联合观察 · 估算脂肪量：20.0 → 19.0');
 await expect(list).toContainText('不等同肌肉流失');
 await expect(status).toContainText('不作减脂结果判定');
 await page.screenshot({path:test.info().outputPath('cloud-stage-joint.png'),fullPage:true});
 await page.evaluate(()=>{window.cfMockReview.report.joint.metrics.fatMass.delta=7});
 await read.click();await expect(form).toBeHidden();await expect(status).toContainText('暂不可用');await expect(list).toBeEmpty();
 await page.evaluate(()=>{const r=window.cfMockReview.report;r.joint={rule_version:1,prior_n:2,recent_n:4,inconsistent:1,ready:false,metrics:{}}});
 await read.click();await expect(form).toBeVisible();await expect(list).toContainText('无需额外称重');
 await page.evaluate(()=>{window.cfMockReview.report.trend_available=true});
 await read.click();await expect(form).toBeHidden();await expect(status).toContainText('暂不可用');
 await page.evaluate(()=>{const r=window.cfMockReview.report;r.trend_available=false;r.joint=null});
 await read.click();await expect(form).toBeHidden();await expect(status).toContainText('暂不可用');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 0');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot',...Array(5).fill('cf_stage_review_preview')]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('daily care judge keeps missing data pending, values rest equally and never changes wallet',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 await page.locator('[data-tab=check]').click();
 await selectRecordMember(page,'男方');
 await openPriorHabits(page);await page.locator('[data-habit=meal]').click();
 await page.locator('[data-habit=movement]').click();
 await selectRecordMember(page,'女方');
 await openPriorHabits(page);await page.locator('[data-habit=meal]').click();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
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
 await page.reload();await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(female).toContainText('已确认 70 分证据');
 await page.locator('[data-tab=check]').click();
 await selectRecordMember(page,'女方');
 await page.locator('[data-habit=sleep]').click();
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(female).toContainText('习惯记录评分 100/100');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('daily-care-judge.png'),fullPage:true});
});

test('local recovery protects saved stage and persisted symptoms, rest-only milestones and fair trend',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);
 await selectRecordMember(page,'男方');
 await page.locator('#stageMode').selectOption('recover');await page.locator('#saveStageGoal').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>document.querySelector('[data-habit=movement]').onclick());
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await expect(page.locator('#careMilestoneStatus')).toContainText('累计 1 个健康日');
 await selectRecordMember(page,'女方');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await page.evaluate(async()=>{
  await putRecord({key:'女方'+petDay(),who:'女方',date:petDay(),weight:120,period:true,photos:[]});load();
 });
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'女方');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 const saved=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>document.querySelector('[data-habit=movement]').onclick());
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(saved);
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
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
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(page.locator('[data-daily-member="女方"]')).toContainText('公平观察或特殊状态排除 1 日');
 await page.screenshot({path:test.info().outputPath('local-recovery-fairness.png'),fullPage:true});
});

test('voluntary daily recovery is independent, persists and never grants extra resources',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await openHabitSettings(page);
 await selectRecordMember(page,'男方');
 const wallet=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'))||pet;return {coins:s.coins,food:s.food,xp:s.owned[s.active].xp,ledger:s.ledger,claimed:s.claimed,plans:s.plans||{}}});
 const initial=await wallet();
 await page.locator('#dailySafetyRest').click();
 await expect(page.locator('#dailySafetyStatus')).toContainText('今日优先恢复');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await page.evaluate(()=>document.querySelector('[data-habit=movement]').onclick());
 expect(await wallet()).toEqual(initial);
 await page.reload();await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await selectRecordMember(page,'女方');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await page.locator('[data-habit=movement]').click();
 const female=await wallet();expect(female.coins-initial.coins).toBe(1);expect(female.xp-initial.xp).toBe(2);
 await selectRecordMember(page,'男方');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 const male=await wallet();expect(male.coins-female.coins).toBe(1);expect(male.xp-female.xp).toBe(2);
 await page.locator('#dailySafetyResume').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 expect(await wallet()).toEqual(male);
 await page.clock.setFixedTime(new Date('2026-12-05T12:00:00Z'));
 await page.reload();await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(page.locator('[data-habit=movement]')).toBeEnabled();
 await page.locator('#dailySafetyRest').click();
 await openMeasurementDetails(page);
 await page.locator('#unwell').check();
 await page.locator('#dailySafetyResume').click();
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await expect(page.locator('#dailySafetyStatus')).toContainText('仍需保留恢复保护');
 expect(await wallet()).toEqual(male);
 await page.screenshot({path:test.info().outputPath('daily-safety-recovery.png'),fullPage:true});
});

test('independent management rubric uses explicit answers, keeps uncertainty pending and never spends resources',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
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
 await page.reload();await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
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

test('paired body composition requires same-day complete samples and never decides prizes',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const today='2026-12-15',who='男方';
  const dates=['02','03','04','09','10','11'].map(d=>'2026-12-'+d);
  const rows=dates.map((date,i)=>({who,date,weight:i<3?160:158,fat:i<3?25:24,muscle:i<3?32:31.5}));
  const original=JSON.stringify(rows),good=assessHealthTrend(rows,who,today);
  const missing=rows.map((r,i)=>i===0?{...r,muscle:null}:r);
  const mismatched=assessHealthTrend(missing,who,today);
  const duplicate=assessHealthTrend([...rows,rows[0]],who,today);
  const flagged=assessHealthTrend(rows.map((r,i)=>i===0?{...r,unwell:true}:r),who,today);
  const other=assessHealthTrend(rows,'女方',today);
  const female=dailyCareEvidence(JSON.parse(localStorage.getItem('cf-love-pet-v2')),rows.map(r=>({...r,who:'女方'})),'女方',today,today);
  return {good:good.paired,missing:mismatched.paired,duplicate:duplicate.paired,flagged:flagged.paired,other:other.paired,female:female.trend.paired,unchanged:JSON.stringify(rows)===original};
 });
 expect(result.good.ready).toBe(true);
 expect(result.good.metrics.fatMass.prior).toBe(20);
 expect(result.good.metrics.fatMass.recent).toBeCloseTo(18.96);
 expect(result.good.metrics.muscle.delta).toBe(-0.5);
 for(const key of ['missing','duplicate','flagged','other','female'])expect(result[key].ready).toBe(false);
 expect(result.unchanged).toBe(true);
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(page.locator('[data-daily-member="男方"] [data-paired-composition]')).toContainText('联合样本不足');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('paired-composition-review.png'),fullPage:true});
});


test('competition evidence respects fixed windows, missing records and protected days without ranking',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const complete={rule:1,answers:{nutrition:'met',activity:'met',sleep:'met',adaptation:'met'}};
  const set=(who,day,value)=>localStorage.setItem('cf-management-v1|'+who+'|'+day,JSON.stringify(value));
  set('男方','2026-12-02',complete);
  set('男方','2026-12-03',{rule:1,answers:{sleep:'partial'}});
  localStorage.setItem('cf-management-v1|男方|2026-12-04','invalid');
  set('女方','2026-12-05',{rule:1,answers:{adaptation:'review'}});
  set('男方','2026-12-09',complete);
  set('女方','2026-12-09',complete);
  set('女方','2026-12-29',complete);
  set('女方','2026-12-30',complete);
  const snapshot=localStorage.getItem('cf-love-pet-v2');
  const early=raceEvidence('2026-12-06'),late=raceEvidence('2026-12-30');
  return {early,late,snapshot,unchanged:localStorage.getItem('cf-love-pet-v2')===snapshot,before:raceEvidence('2026-12-01')};
 });
 expect(result.before).toEqual([]);
 expect(result.early.map(x=>[x.elapsed,x.started,x.ended])).toEqual([[5,true,false],[0,false,false],[0,false,false],[0,false,false],[5,true,false]]);
 expect(result.early.slice(1,4).every(x=>x.members.every(m=>m.days.length===0&&m.counts.missing===0))).toBe(true);
 expect(result.early[0].members[0].counts).toEqual({complete:1,partial:1,missing:2,review:0,unavailable:1});
 expect(result.early[0].members[1].counts.review).toBe(1);
 expect(result.early[0].pair.counts).toEqual({both:0,one:1,neither:4,protected:2,protectedBoth:0});
 expect(result.early.slice(1,4).every(x=>x.pair.days.length===0&&Object.values(x.pair.counts).every(n=>n===0))).toBe(true);
 expect(result.early[0].pair.days.find(x=>x.day==='2026-12-05')).toEqual({day:'2026-12-05',state:'neither',protectedDay:true});
 expect(result.early[0].members[1].days.find(x=>x.day==='2026-12-05')).toMatchObject({state:'review',score:null,protectedDay:true});
 expect(result.late.map(x=>[x.id,x.start,x.end,x.elapsed,x.ended,x.base])).toEqual([
  ['small-1','2026-12-02','2026-12-08',7,true,300],
  ['small-2','2026-12-09','2026-12-15',7,true,300],
  ['small-3','2026-12-16','2026-12-22',7,true,300],
  ['small-4','2026-12-23','2026-12-29',7,true,300],
  ['grand','2026-12-02','2026-12-29',28,true,700]
 ]);
 expect(result.late.slice(0,4).flatMap(x=>x.members[0].days.map(d=>d.day))).toEqual(result.late[4].members[0].days.map(d=>d.day));
 expect(result.late.slice(0,4).map(x=>x.members[1].counts.complete)).toEqual([0,1,0,1]);
 expect(result.late[4].members[1].counts.complete).toBe(2);
 expect(result.late[4].pair.counts).toEqual({both:1,one:2,neither:25,protected:5,protectedBoth:1});
 expect(result.late[1].pair.counts).toEqual({both:1,one:0,neither:6,protected:1,protectedBoth:1});
 expect(result.late[2].pair.counts).toEqual({both:0,one:0,neither:7,protected:0,protectedBoth:0});
 expect(result.late.slice(0,4).flatMap(x=>x.pair.days)).toEqual(result.late[4].pair.days);
 expect(result.late[1].members[1].days[0]).toMatchObject({day:'2026-12-09',score:100,protectedDay:true});
 expect(result.late[1].members[1].days[1]).toMatchObject({day:'2026-12-10',score:null,protectedDay:false});
 expect(result.unchanged).toBe(true);
 await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 const small=page.locator('[data-race-round="small-1"]'),second=page.locator('[data-race-round="small-2"]'),large=page.locator('[data-race-round="grand"]');
 await expect(page.locator('[data-race-evidence="7"]')).toHaveCount(4);
 await page.locator('#dailyJudgeDate').fill('2026-12-06');
 await expect(small).toContainText('5/7 日');
 await expect(large).toContainText('5/28 日');
 await expect(second).toContainText('尚未开始');
 await expect(second).toContainText('不计缺失');
 await expect(second.locator('[data-race-evidence-member]')).toHaveCount(0);
 await expect(second.locator('[data-race-pair-coverage]')).toHaveCount(0);
 const earlyPair=small.locator('[data-race-pair-coverage]');
 await expect(earlyPair).toContainText('同日双方完整 0 · 仅一方完整 1 · 双方均未形成完整评分 4');
 await expect(earlyPair).toContainText('不要求补打卡');
 const female=small.locator('[data-race-evidence-member="女方"]');
 await female.locator('summary').click();
 await expect(female.locator('[data-race-evidence-day="2026-12-05"]')).toContainText('待复核 · 约定公平观察');
 await expect(female.locator('[data-race-evidence-day="2026-12-09"]')).toHaveCount(0);
 await expect(small.locator('[data-race-evidence-member="男方"]')).toContainText('不可读取 1');
 await page.locator('#dailyJudgeDate').fill('2026-12-09');
 await expect(second).toContainText('1/7 日');
 const secondFemale=second.locator('[data-race-evidence-member="女方"]');
 await secondFemale.locator('summary').click();
 await expect(secondFemale.locator('[data-race-evidence-day="2026-12-09"]')).toContainText('100/100 · 约定公平观察');
 await expect(secondFemale.locator('[data-race-evidence-day="2026-12-10"]')).toHaveCount(0);
 const secondPair=second.locator('[data-race-pair-coverage]');
 await expect(secondPair).toContainText('同日双方完整 1 · 仅一方完整 0 · 双方均未形成完整评分 0');
 await expect(secondPair).toContainText('公平观察 1 日，其中同日双方完整 1 日');
 await secondPair.locator('summary').click();
 await expect(secondPair.locator('[data-race-pair-day="2026-12-09"]')).toContainText('双方完整 · 约定公平观察');
 await expect(secondPair.locator('[data-race-pair-day="2026-12-10"]')).toHaveCount(0);
 await page.locator('#dailyJudgeDate').fill('2026-12-30');
 await expect(small).toContainText('7/7 日');
 await expect(large).toContainText('28/28 日');
 for(const id of ['small-2','small-3','small-4'])await expect(page.locator('[data-race-round="'+id+'"]')).toContainText('7/7 日');
 await expect(second).toContainText('基础奖金 ¥300 · 尚未结算');
 await expect(large).toContainText('基础奖金 ¥700 · 尚未结算');
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 await expect(large).toContainText('不排名');
 await expect(large.locator('[data-race-pair-coverage]')).toContainText('同日双方完整 1 · 仅一方完整 2 · 双方均未形成完整评分 25');
 await expect(large.locator('[data-race-pair-coverage]')).toContainText('不是双方授权或确认');
 await expect(large.locator('[data-race-pair-day="2026-12-30"]')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(result.snapshot);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('competition-evidence-windows.png'),fullPage:true});
});

test('private cloud management evidence is explicit, versioned and isolated from local scores and wallets',async({page})=>{
 await mockSdk(page,true);
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 await expect(page.locator('#cloudManagementControls')).toBeVisible();
 await expect(page.locator('#cloudManagementForm')).toBeHidden();
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const calls=()=>page.evaluate(()=>window.cfMockRpcCalls.filter(n=>n.includes('management')));
 expect(await calls()).toEqual([]);
 const field=k=>page.locator('[data-cloud-management-field='+k+']');
 const read=page.locator('#cloudManagementRead'),save=page.locator('#cloudManagementForm button[type=submit]');
 const status=page.locator('#cloudManagementStatus'),score=page.locator('#cloudManagementScore');
 await read.click();await expect(score).toContainText('0/100');
 for(const k of ['nutrition','activity','adaptation'])await field(k).selectOption('met');
 await field('sleep').selectOption('review');await save.click();
 await expect(score).toContainText('75/100');await expect(status).toContainText('版本 1');
 await field('sleep').selectOption('partial');await save.click();
 await expect(score).toHaveText('云端健康管理评分 87.5/100');await expect(status).toContainText('版本 2');
 await save.click();await expect(status).toContainText('版本 2');
 await page.evaluate(()=>{const row=window.cfMockManagement['2026-12-06'];row.revision++;row.answers.sleep='met';});
 await field('sleep').selectOption('notMet');await save.click();
 await expect(status).toContainText('另一设备已更新');await expect(score).toContainText('100/100');await expect(field('sleep')).toHaveValue('met');
 await page.evaluate(()=>{window.cfMockManagementLost=true;});
 await field('sleep').selectOption('partial');await save.click();
 await expect(status).toContainText('不会自动重试');await expect(score).toContainText('87.5/100');
 expect(await page.evaluate(()=>window.cfMockManagement['2026-12-06'].revision)).toBe(4);
 await page.locator('#cloudManagementDay').fill('2026-12-05');
 await expect(page.locator('#cloudManagementForm')).toBeHidden();
 await read.click();await expect(score).toContainText('0/100');
 await page.evaluate(()=>{window.cfMockManagementMalformed=true;});
 await read.click();await expect(status).toContainText('暂不可用');await expect(page.locator('#cloudManagementForm')).toBeHidden();
 await page.evaluate(()=>{window.cfMockManagementMalformed=false;window.cfMockManagementUnavailable=true;});
 await read.click();await expect(status).toContainText('尚未部署');
 expect(await calls()).toEqual(['cf_management_preview','cf_save_management_evidence','cf_save_management_evidence','cf_save_management_evidence','cf_save_management_evidence','cf_management_preview','cf_save_management_evidence','cf_management_preview','cf_management_preview','cf_management_preview','cf_management_preview']);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('cf-management-v1|')))).toEqual([]);
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 await page.evaluate(()=>{window.cfMockManagementUnavailable=false;});
 await page.locator('#cloudManagementDay').fill('2026-12-06');await read.click();
 await expect(score).toContainText('87.5/100');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-management-evidence.png'),fullPage:true});
});


test('daily score consent requires an explicit read, saved revision and recipient; revocation and conflicts do not reward or retry',async({page})=>{
 await mockSdk(page,true);
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 const read=page.locator('#cloudShareRead'),grant=page.locator('#cloudShareGrant'),revoke=page.locator('#cloudShareRevoke');
 const status=page.locator('#cloudShareStatus'),details=page.locator('#cloudShareDetails'),partner=page.locator('#cloudSharePartner');
 const field=k=>page.locator('[data-cloud-management-field='+k+']');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const calls=()=>page.evaluate(()=>window.cfMockRpcCalls.filter(n=>n.includes('share')));
 await expect(read).toBeEnabled();expect(await calls()).toEqual([]);
 await read.click();await expect(details).toBeVisible();await expect(grant).toBeDisabled();await expect(partner).toContainText('暂无对方授权');
 await page.locator('#cloudManagementRead').click();
 for(const k of ['nutrition','activity','sleep','adaptation'])await field(k).selectOption('met');
 await page.locator('#cloudManagementForm button[type=submit]').click();
 await expect(page.locator('#cloudManagementStatus')).toContainText('版本 1');
 await expect(details).toBeHidden();await read.click();await expect(grant).toBeEnabled();
 await field('sleep').selectOption('partial');await expect(grant).toBeDisabled();
 await field('sleep').selectOption('met');await expect(grant).toBeEnabled();
 await grant.click();await expect(status).toContainText('已授权共享');await expect(grant).toBeDisabled();
 expect(await page.evaluate(()=>window.cfMockShareArgs[0])).toEqual({p_day:'2026-12-06',p_consent_version:0,p_evidence_revision:1,p_recipient:'00000000-0000-4000-8000-000000000002'});
 await page.evaluate(()=>{window.cfMockPartnerScore={rule:1,revision:2,score:87.5};});
 await read.click();await expect(partner).toContainText('87.5/100');
 await revoke.click();await expect(status).toContainText('已撤回');await expect(page.locator('#cloudShareOwn')).toContainText('无有效共享');
 await page.evaluate(()=>{window.cfMockPartnerId='00000000-0000-4000-8000-000000000003';});
 await grant.click();await expect(status).toContainText('绑定账号已变化');await expect(partner).toContainText('00000003');
 await page.evaluate(()=>{window.cfMockShareLost=true;});
 await grant.click();await expect(status).toContainText('不会自动重试');await expect(page.locator('#cloudShareOwn')).toContainText('已共享评价版本 1');
 expect(await page.evaluate(()=>window.cfMockShareArgs.length)).toBe(4);
 await page.locator('#cloudManagementDay').fill('2026-12-05');await expect(details).toBeHidden();
 await page.evaluate(()=>{window.cfMockPartnerScore={rule:1,revision:2,score:999};});
 await read.click();await expect(status).toContainText('暂不可用');await expect(details).toBeHidden();
 await page.evaluate(()=>{window.cfMockPartnerScore=null;window.cfMockShareUnavailable=true;});
 await read.click();await expect(status).toContainText('尚未部署');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('cf-management-v1|')))).toEqual([]);
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 await page.evaluate(()=>{window.cfMockShareUnavailable=false;window.cfMockPartnerScore={rule:1,revision:2,score:87.5};});
 await read.click();await expect(partner).toContainText('87.5/100');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('daily-score-consent.png'),fullPage:true});
});


test('mutual evidence confirmation displays exact revisions, is explicit and recovers from conflicts without retry',async({page})=>{
 await mockSdk(page,true);
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 const day='2026-12-06',own='00000000-0000-4000-8000-000000000001',partner='00000000-0000-4000-8000-000000000002';
 const read=page.locator('#cloudConfirmationRead'),accept=page.locator('#cloudConfirmationAccept'),revoke=page.locator('#cloudConfirmationRevoke');
 const details=page.locator('#cloudConfirmationDetails'),status=page.locator('#cloudConfirmationStatus'),result=page.locator('#cloudConfirmationResult');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const key={day,rule:1,members:{[own]:{revision:1,consent_version:2},[partner]:{revision:3,consent_version:4}}};
 await expect(read).toBeEnabled();expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(n=>n.includes('confirmation')))).toEqual([]);
 await read.click();await expect(status).toContainText('暂无可确认报告');await expect(details).toBeHidden();
 await page.evaluate(({day,key,own,partner})=>{window.cfMockConfirmations={[day]:{day,version:0,pair_key:key,scores:{[own]:100,[partner]:87.5},own_confirmed:false,partner_confirmed:true,both_confirmed:false}}},{day,key,own,partner});
 await read.click();await expect(accept).toBeEnabled();await expect(revoke).toBeDisabled();
 await expect(page.locator('#cloudConfirmationPartner')).toContainText('87.5/100 · 评价版本 3 · 授权版本 4 · 已确认');
 await accept.click();await expect(result).toContainText('双方已确认同一版本');await expect(accept).toBeDisabled();await expect(revoke).toBeEnabled();
 expect(await page.evaluate(()=>window.cfMockConfirmationArgs[0])).toEqual({p_day:day,p_version:0,p_pair_key:key});
 await revoke.click();await expect(status).toContainText('已撤回');await expect(result).toContainText('尚未完成');
 await page.evaluate(({day,partner})=>{const p=window.cfMockConfirmations[day];p.pair_key.members[partner].revision++;p.partner_confirmed=false;},{day,partner});
 await accept.click();await expect(status).toContainText('版本已变化');await expect(page.locator('#cloudConfirmationPartner')).toContainText('评价版本 4');
 await page.evaluate(()=>{window.cfMockConfirmationLost=true;});
 await accept.click();await expect(status).toContainText('不会自动重试');await expect(revoke).toBeEnabled();
 expect(await page.evaluate(()=>window.cfMockConfirmationArgs.length)).toBe(4);
 await page.locator('#cloudShareRead').click();await expect(details).toBeHidden();
 await page.locator('#cloudManagementDay').fill('2026-12-05');await expect(details).toBeHidden();
 await read.click();await expect(status).toContainText('暂无可确认报告');
 await page.locator('#cloudManagementDay').fill(day);
 await page.evaluate(({day,partner})=>{window.cfMockConfirmations[day].scores[partner]=999;},{day,partner});
 await read.click();await expect(status).toContainText('暂不可用');await expect(details).toBeHidden();
 await page.evaluate(()=>{window.cfMockConfirmationUnavailable=true;});
 await read.click();await expect(status).toContainText('尚未部署');
 await page.evaluate(({day,partner})=>{window.cfMockConfirmationUnavailable=false;window.cfMockConfirmations[day].scores[partner]=87.5;},{day,partner});
 await read.click();await expect(details).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('mutual-evidence-confirmation.png'),fullPage:true});
});

test('stage review uses paired composition, retains evidence and never rewards body change',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const result=await page.evaluate(()=>{
  const who='男方',start='2026-12-02',today='2026-12-16';
  const days=['02','03','04','09','10','11'].map(d=>'2026-12-'+d);
  const rows=days.map((date,i)=>({who,date,weight:i<3?160:158,fat:i<3?25:24,muscle:i<3?32:31.5}));
  const clone=x=>JSON.parse(JSON.stringify(x));
  const storedBefore=localStorage.getItem('cf-love-pet-v2');
  // A fresh installation has an in-memory migrated snapshot before its first write.
  const base=clone(readLove('pet-v2',null)||pet);
  const initial=clone(base);
  const restApplied=applyHealthHabit(base,healthHabitEvent(who,start,'rest',start));
  const disjoint=['02','03','04','05','06','07','09','10','11','12','13','14'].map((d,i)=>({who,date:'2026-12-'+d,weight:160,fat:i%6<3?25:null,muscle:i%6>=3?32:null}));
  const variants=[rows,disjoint,[...rows,{...rows[0],date:'2026-12-05',unwell:true}],rows.map(r=>({...r,muscle:32})),rows.map(r=>({...r,who:'女方'}))];
  const outcomes=variants.map(v=>{
   const state=clone(base),original=JSON.stringify(v),report=assessStage(state,v,who,start,today);
   const before=state.careTokens||0;
   saveStageReview(state,v,who,start,'recover',today);
   const saved=clone(state.stageReviews[report.key]);
   const repeat=saveStageReview(state,v,who,start,'recover',today);
   return {status:report.composition.status,oldReady:report.trend.review,saved:saved.composition,delta:state.careTokens-before,repeat,unchanged:JSON.stringify(v)===original};
  });
  const state=clone(base);saveStageReview(state,rows,who,start,'recover',today);
  const prior=clone(state.stageReviews['stage-review|'+who+'|'+start]);
  const after=assessStage(state,disjoint,who,start,today);
  // Re-reading a changed data set cannot retroactively alter a saved review or grant.
  const retained=JSON.stringify(prior)===JSON.stringify(after.saved);
  // Populate the visible stage view without mutating the real test storage or invoking rewards.
  healthRewardRows=rows;drawStage();
  return {outcomes,retained,latest:after.composition.status,restApplied,initialOwned:!!initial.owned[initial.active],storageUnchanged:localStorage.getItem('cf-love-pet-v2')===storedBefore,liveUnchanged:JSON.stringify(readLove('pet-v2',null)||pet)===JSON.stringify(initial)};
 });
 expect(result.restApplied).toBe(true);expect(result.initialOwned).toBe(true);
 expect(result.storageUnchanged).toBe(true);expect(result.liveUnchanged).toBe(true);
 expect(result.outcomes.map(x=>x.status)).toEqual(['muscle-review','insufficient','excluded','observe','insufficient']);
 expect(result.outcomes[1].oldReady).toBe(true);
 for(const x of result.outcomes){expect(x.delta).toBe(1);expect(x.repeat).toBe(false);expect(x.unchanged).toBe(true);expect(x.saved.status).toBe(x.status)}
 expect(result.retained).toBe(true);expect(result.latest).toBe('insufficient');
 await expect(page.locator('#stageTrend')).toContainText('骨骼肌读数下降');
 await expect(page.locator('#stageTrend')).toContainText('体测变化不影响星徽');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('stage-composition-review.png'),fullPage:true});
 // Persist a review via the actual UI, without qualifying health days or recovery.
 await page.locator('#stageAction').selectOption('continue');
 await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageTrend')).toContainText('当时联合样本：前7天 3 日 / 后7天 3 日');
 const savedRaw=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const savedSnapshot=JSON.parse(savedRaw);
 expect(savedSnapshot.careTokens||0).toBe(0);
 expect(savedSnapshot.stageReviews['stage-review|男方|2026-12-02'].composition.status).toBe('muscle-review');
 // A later observation with no measurements must not rewrite the saved evidence.
 await page.evaluate(()=>{healthRewardRows=[];drawStage();});
 await expect(page.locator('#stageTrend')).toContainText('同日联合样本：前7天 0 日 / 后7天 0 日');
 await expect(page.locator('#stageTrend')).toContainText('当时联合样本：前7天 3 日 / 后7天 3 日');
 await expect(page.locator('#stageTrend')).toContainText('已保存复核的证据状态：骨骼肌读数下降');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(savedRaw);
 await page.screenshot({path:test.info().outputPath('stage-current-vs-saved.png'),fullPage:true});
});

test('free star card choice and random share one persisted health slot',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
 await page.goto('/');await openTool(page,'stars');
 await expect(page.locator('#gachaChoose')).toBeDisabled();
 await page.locator('[data-tab=check]').click();await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 const wallet=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('[data-tab=home]').click();await openTool(page,'stars');
 await page.locator('#gachaChoice').selectOption('1f98a');
 await page.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cf-love-cards')throw Error('synthetic write failure');return old.call(this,k,v)};window.restoreCardStorage=()=>{Storage.prototype.setItem=old}});
 await page.locator('#gachaChoose').click();await expect(page.locator('#gachaStatus')).toContainText('保存失败');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-cards'))).toBeNull();
 await page.evaluate(()=>window.restoreCardStorage());
 await page.locator('#gachaChoose').click();await expect(page.locator('#gachaName')).toHaveText('狐狸纪念卡');
 await expect(page.locator('#gachaDraw')).toBeDisabled();await expect(page.locator('#gachaChoose')).toBeDisabled();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-cards')));
 expect(stored.counts).toEqual({'1f98a':1});expect(Object.values(stored.claims)).toEqual([{code:'1f98a',mode:'choose'}]);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(wallet);
 await page.reload();await openTool(page,'stars');await expect(page.locator('#gachaChoose')).toBeDisabled();await expect(page.locator('#gachaName')).toHaveText('狐狸纪念卡');
 await page.screenshot({path:test.info().outputPath('star-card-choice.png'),fullPage:true});
 const checks=await page.evaluate(()=>{
  const day='2026-12-03',legacy={day:'2026-12-02',counts:{'1f430':2},last:'1f430'};
  const first=nextCardClaim(legacy,day,true,'random','',()=>0);
  return [first.counts['1f430']===3,legacy.counts['1f430']===2,nextCardClaim(first,day,true,'choose','1f98a')===null,nextCardClaim(legacy,day,false,'choose','1f98a')===null,nextCardClaim(legacy,day,true,'choose','bad')===null,nextCardClaim(legacy,day,true,'random','',()=>1)===null,...[true,[], '0x10','',Infinity,-1,601].map(weight=>!measurementRewardEligible({who:'男方',date:day,weight},day)),measurementRewardEligible({who:'男方',date:day,weight:'160.5',unwell:true},day)];
 });
 expect(checks.every(Boolean)).toBe(true);
});


test('pet memories and chosen favorites are independent and never increase health growth',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
 await page.goto('/');await openTool(page,'garden');
 await page.locator('#petMemoryPanel summary').click();
 const baseline=await page.evaluate(()=>JSON.parse(JSON.stringify(readLove('pet-v2',null)||pet)));
 const first=baseline.active;
 await page.locator('#petFavorite').selectOption('hug');
 await page.locator('#petHug').click();
 await expect(page.locator('#petMemory')).toContainText('抱抱 · 首次 2026-12-03 · 最近 2026-12-03');
 const initial=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#petHug').click();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(initial);
 await page.locator('#petFeed').click();await page.locator('#petPlay').click();await page.locator('#petCare').click();await page.locator('#petBath').click();await page.locator('#petPat').click();
 const one=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(one.owned[first].xp).toBe(baseline.owned[first].xp);
 expect(one.coins).toBe(baseline.coins);expect(one.food).toBe(baseline.food);expect(one.ledger).toEqual(baseline.ledger);expect(one.claimed).toEqual(baseline.claimed);
 expect(Object.keys(one.owned[first].memories).sort()).toEqual(['bath','care','feed','hug','pat','play']);
 await page.locator('#adoptGrid').evaluate(el=>el.closest('details').open=true);
 const other=first==='1f431'?'1f430':'1f431',name=other==='1f431'?'小猫':'小兔';
 await page.locator('#adoptGrid button').filter({hasText:name}).click();
 await expect(page.locator('#petFavorite')).toHaveValue('');
 await expect(page.locator('#petMemory')).toContainText('还没有保存陪伴记忆');
 await page.locator('#petFavorite').selectOption('play');await page.locator('#petPlay').click();
 await page.locator('#petSwitch').selectOption(first);
 await expect(page.locator('#petFavorite')).toHaveValue('hug');
 await page.clock.setFixedTime(new Date('2026-12-07T12:00:00Z'));
 await page.locator('#petHug').click();
 await expect(page.locator('#petMemory')).toContainText('抱抱 · 首次 2026-12-03 · 最近 2026-12-07');
 await page.reload();await openTool(page,'garden');
 await page.locator('#petMemoryPanel summary').click();
 await expect(page.locator('#petFavorite')).toHaveValue('hug');
 await expect(page.locator('#petMemory')).toContainText('最近 2026-12-07');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(saved.owned[first].xp).toBe(baseline.owned[first].xp);expect(saved.owned[other].favorite).toBe('play');expect(Object.keys(saved.owned[other].memories)).toEqual(['play']);
 expect(saved.coins).toBe(baseline.coins);expect(saved.food).toBe(baseline.food);expect(saved.ledger).toEqual(baseline.ledger);
 expect(await page.evaluate(()=>[0,29,30,89,90,179,180].map(x=>petGrowthStage(x).label))).toEqual(['幼年期','幼年期','成长期','成长期','成熟期','成熟期','陪伴期']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('pet-independent-memories.png'),fullPage:true});
});


test('cloud companion memory is explicit, per pet, versioned and resource neutral',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-03',coins:4,food:1,care:{tokens:2},pets:[
     {species:'1f430',display_name:'合成甲',profile_revision:0,xp:30,level:2,life_stage:'growing',scarf:false,keepsake:false},
     {species:'1f431',display_name:'合成乙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}};
 });
 await page.goto('/');
 await openTool(page,'garden');
 const a=page.locator('.cloud-companion').first(),b=page.locator('.cloud-companion').nth(1);
 await expect(a.locator('.cloud-companion-read')).toBeEnabled();
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}));
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await a.locator('.cloud-companion-read').click();
 await expect(a.locator('.cloud-companion-status')).toContainText('尚未部署');
 await expect(a.locator('.cloud-companion-action')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockCompanions={};window.cfMockCompanionBad=true});
 await a.locator('.cloud-companion-read').click();
 await expect(a.locator('.cloud-companion-status')).toContainText('读取失败');
 await expect(a.locator('.cloud-companion-action')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockCompanionBad=false});
 await a.locator('.cloud-companion-read').click();
 await expect(a.locator('.cloud-companion-action')).toHaveCount(6);
 for(const action of ['feed','play','pat','hug','bath','care']){
   await a.locator('[data-action="'+action+'"]').click();
   await expect(a.locator('.cloud-companion-status')).toContainText('云端陪伴已确认');
 }
 await a.locator('[data-action=hug]').click();
 await expect(a.locator('.cloud-companion-status')).toContainText('云端陪伴已确认');
 expect(await page.evaluate(()=>Object.keys(window.cfMockCompanions['1f430'].memories).length)).toBe(6);
 await a.locator('select').selectOption('hug');await a.locator('form button').click();
 await expect(a.locator('select')).toHaveValue('hug');
 await page.evaluate(()=>{const c=window.cfMockCompanions['1f430'];c.favorite='play';c.favorite_revision++});
 await a.locator('select').selectOption('bath');await a.locator('form button').click();
 await expect(a.locator('.cloud-companion-status')).toContainText('另一设备已修改');
 await expect(a.locator('select')).toHaveValue('play');
 await a.locator('select').selectOption('');await a.locator('form button').click();
 await expect(a.locator('.cloud-companion-status')).toContainText('云端陪伴已确认');
 await expect(a.locator('select')).toHaveValue('');
 await b.locator('.cloud-companion-read').click();
 await expect(b.locator('.cloud-companion-content')).toContainText('暂无云端记忆');
 await page.evaluate(()=>{window.cfMockCompanionLost=true});
 await b.locator('[data-action=hug]').click();
 await expect(b.locator('.cloud-companion-status')).toContainText('不会自动重试');
 await expect(b.locator('.cloud-companion-content')).toContainText('首次 2026-12-03');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.slice(-2))).toEqual(['cf_record_pet_memory','cf_pet_companionship']);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 await page.screenshot({path:test.info().outputPath('cloud-companionship.png'),fullPage:true});
});


test('cloud wish choices preserve earned days, confirm idempotently and isolate local resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-03',coins:4,food:1,care:{tokens:2},pets:[]}};
 });
 await page.goto('/');
 await openTool(page,'garden');
 const read=page.locator('#cloudWishRead'),status=page.locator('#cloudWishStatus'),content=page.locator('#cloudWishContent');
 await expect(read).toBeEnabled();
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}));
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await read.click();
 await expect(status).toContainText('尚未部署');
 await expect(page.locator('#cloudWishForm')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockWishes={server_day:'2026-12-03',rule:'daily_health_choice_v1',available_days:['2026-12-01','2026-12-02','2026-12-03'],claims:[]};window.cfMockWishBad=true});
 await read.click();
 await expect(status).toContainText('读取失败');
 await expect(page.locator('#cloudWishForm')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockWishBad='species-array'});
 await read.click();
 await expect(status).toContainText('读取失败');
 await expect(page.locator('#cloudWishClaims')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockWishBad=false});
 await read.click();
 await expect(content).toContainText('可领取 3 张');
 const claim=async(day,species)=>{
   await page.locator('#cloudWishDay').selectOption(day);
   await page.locator('#cloudWishSpecies').selectOption(species);
   await page.locator('#cloudWishForm button').click();
 };
 await claim('2026-12-01','1f430');
 await expect(status).toContainText('已确认收藏');
 await expect(page.locator('#cloudWishClaims')).toContainText('2026-12-01 · 兔兔');
 await expect(content).toContainText('可领取 2 张');
 await page.evaluate(()=>{const w=window.cfMockWishes;w.available_days=w.available_days.filter(d=>d!=='2026-12-02');w.claims.push({earned_day:'2026-12-02',species:'1f431'})});
 await claim('2026-12-02','1f430');
 await expect(status).toContainText('另一设备领取');
 await expect(page.locator('#cloudWishClaims')).toContainText('2026-12-02 · 猫咪');
 await expect(content).toContainText('可领取 1 张');
 await page.evaluate(()=>{window.cfMockWishLost=true});
 await claim('2026-12-03','1f436');
 await expect(status).toContainText('不会自动重试');
 await expect(status).toContainText('已确认收藏');
 await expect(page.locator('#cloudWishClaims')).toContainText('2026-12-03 · 小狗');
 await expect(page.locator('#cloudWishForm')).toHaveCount(0);
 await expect(content).toContainText('可领取 0 张 · 已收藏 3 张');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.slice(-2))).toEqual(['cf_claim_wish_choice','cf_wish_collection']);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 await page.locator('#cloudPetRefresh').click();
 await expect(page.locator('#cloudWishRead')).toBeEnabled();
 await expect(page.locator('#cloudWishClaims')).toHaveCount(0);
 await read.click();
 await expect(content).toContainText('已收藏 3 张');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-wish-choice.png'),fullPage:true});
});

test('cloud resource history is read-only, window-bound and rejects stale or malformed data',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-03',coins:4,food:1,care:{tokens:2},pets:[]}};
 });
 await page.goto('/');
 await openTool(page,'garden');
 const read=page.locator('#cloudHistoryRead'),status=page.locator('#cloudHistoryStatus'),content=page.locator('#cloudHistoryContent'),end=page.locator('#cloudHistoryEnd');
 await expect(read).toBeEnabled();await expect(end).toHaveValue('2026-12-03');
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}));
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await read.click();await expect(status).toContainText('尚未部署');await expect(content).toBeEmpty();
 await page.evaluate(()=>{
   const h={schema_version:1,server_day:'2026-12-03',start_day:'2026-11-20',end_day:'2026-12-03',
     credits:[{day:'2026-12-03',slot:'activity',kind:'rest',coins:1,food:0,xp:2,species:'1f430',stage_start:'2026-12-02',goal_version:1},
       {day:'2026-12-02',slot:'meal',kind:'meal',coins:1,food:1,xp:2,species:null,stage_start:null,goal_version:null}],
     spends:[{day:'2026-12-03',species:'1f430',item:'treat',coins:0,food:1,request_id:'20000000-0000-4000-8000-000000000001'}]};
   window.cfMockHistory={'2026-12-03':h,'2026-11-19':{...h,start_day:'2026-11-06',end_day:'2026-11-19',credits:[],spends:[]}};
 });
 await read.click();await expect(status).toContainText('已读取本人');
 await expect(page.locator('#cloudHistoryLegacy')).toContainText('不代表没有记录');
 await expect(page.locator('#cloudHistoryCredits li')).toHaveCount(2);
 await expect(page.locator('#cloudHistoryCredits')).toContainText('主动休息 / 恢复');
 await expect(page.locator('#cloudHistoryCredits')).toContainText('经验归属：兔兔');
 await expect(page.locator('#cloudHistoryCredits')).toContainText('版本 1');
 await expect(page.locator('#cloudHistoryCredits')).toContainText('经验尚未分配');
 await expect(page.locator('#cloudHistorySpends')).toContainText('20000000-0000-4000-8000-000000000001');
 await expect(content).toContainText('2026-11-20 至 2026-12-03');
 const daily=page.locator('#cloudHistoryDaily');
 await daily.locator('summary').click();
 await expect(daily.locator('#cloudHistoryDailyRows li')).toHaveCount(14);
 const recent=daily.locator('[data-day="2026-12-03"]'),previous=daily.locator('[data-day="2026-12-02"]'),empty=daily.locator('[data-day="2026-11-20"]');
 await expect(recent.locator('[data-slot=activity]')).toContainText('主动休息 / 恢复 · 已入账');
 await expect(recent).toContainText('收入：+1 星星 / +0 零食 / +2 XP');
 await expect(previous.locator('[data-slot=activity]')).toContainText('未见入账');
 await expect(previous).toContainText('收入：+1 星星 / +1 零食 / +2 XP');
 await expect(previous.locator('[data-detail=xp]')).toHaveText('经验归属：已分配 0 XP / 未分配 2 XP');
 await expect(previous.locator('[data-species]')).toHaveCount(0);
 await expect(recent.locator('[data-detail=xp]')).toHaveText('经验归属：已分配 2 XP / 未分配 0 XP');
 await expect(recent.locator('[data-species="1f430"]')).toHaveText('兔兔：+2 XP');
 await expect(recent.locator('[data-detail=expense]')).toHaveText('道具支出：−0 星星 / −1 零食 · 1 笔');
 await expect(empty.locator('[data-detail=expense]')).toHaveText('道具支出：−0 星星 / −0 零食 · 0 笔');
 await expect(empty).toContainText('0/4 类已入账');
 await expect(daily).toContainText('不代表未完成健康行为');
 await daily.screenshot({path:test.info().outputPath('cloud-health-daily-ledger.png')});
 await daily.locator('summary').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-resource-history.png'),fullPage:true});
 // A malformed duplicate is not a zero balance or a valid empty ledger.
 await page.evaluate(()=>{const h=window.cfMockHistory['2026-12-03'];h.credits.push(h.credits[0]);});
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 await page.evaluate(()=>{window.cfMockHistory['2026-12-03'].credits.pop();});
 // Unique purchase rules are independent of the request UUID. Treats remain repeatable.
 await page.evaluate(()=>{
   const h=window.cfMockHistory['2026-12-03'];
   const p=(n,item,day='2026-12-03',species='1f430')=>({day,species,item,coins:{scarf:3,trip:2,treat:0}[item],food:item==='treat'?1:0,request_id:'20000000-0000-4000-8000-'+String(n).padStart(12,'0')});
   window.cfMockSpendOriginal=h.spends.slice();
   h.spends=[p(2,'scarf'),p(3,'scarf','2026-12-02')];
 });
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 await page.evaluate(()=>{
   const h=window.cfMockHistory['2026-12-03'];
   h.spends=h.spends.map(p=>({...p,item:'trip',coins:2,day:'2026-12-03'}));
 });
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 await page.evaluate(()=>{
   const h=window.cfMockHistory['2026-12-03'];
   h.spends[1].day='2026-12-02';
   h.spends.push({...h.spends[0],species:'1f431',request_id:'20000000-0000-4000-8000-000000000004'},...window.cfMockSpendOriginal,{...window.cfMockSpendOriginal[0],request_id:'20000000-0000-4000-8000-000000000005'});
 });
 await read.click();await expect(status).toContainText('已读取本人');
 await expect(page.locator('#cloudHistorySpends li')).toHaveCount(5);
 await page.locator('#cloudHistoryDaily summary').click();
 await expect(page.locator('#cloudHistoryDailyRows [data-day="2026-12-03"] [data-detail=expense]')).toHaveText('道具支出：−4 星星 / −2 零食 · 4 笔');
 await page.evaluate(()=>{window.cfMockHistory['2026-12-03'].spends=window.cfMockSpendOriginal;window.cfMockHistoryDelayed='2026-12-03';});
 await read.click();await expect.poll(()=>page.evaluate(()=>typeof window.cfMockHistoryRelease)).toBe('function');
 await end.fill('2026-11-19');await expect(content).toBeEmpty();
 await read.click();await expect(content).toContainText('2026-11-06 至 2026-11-19');
 await expect(content).toContainText('此区间暂无记录');
 await page.evaluate(()=>window.cfMockHistoryRelease());
 await expect(content).toContainText('2026-11-06 至 2026-11-19');
 await expect(page.locator('#cloudHistoryCredits')).toHaveCount(0);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(x=>['cf_game_snapshot','cf_resource_history','cf_resource_history_v2'].includes(x)))).toBe(true);
 await page.locator('#cloudPetRefresh').click();
 await expect(end).toHaveValue('2026-12-03');await expect(content).toBeEmpty();
});

test('cloud collection history v2 shows original sources and fails closed without changing resources',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-28',coins:4,food:1,care:{tokens:2},pets:[]}};
   const h={schema_version:2,server_day:'2026-12-28',start_day:'2026-12-15',end_day:'2026-12-28',credits:[],spends:[],
     collection_events:[
       {day:'2026-12-28',kind:'wish_selection',source_key:'2026-12-02',earned_day:'2026-12-02',species:'1f430',tokens:0},
       {day:'2026-12-27',kind:'keepsake_redemption',source_key:'1f430',species:'1f430',tokens:-1},
       {day:'2026-12-26',kind:'stage_award',source_key:'2026-12-02',stage_start:'2026-12-02',tokens:1},
       {day:'2026-12-25',kind:'care_award',source_key:'2',tier:2,tokens:1}]};
   window.cfMockHistoryV2={'2026-12-28':h,'2026-12-14':{...h,start_day:'2026-12-01',end_day:'2026-12-14',collection_events:[]}};
 });
 await page.goto('/');
 await openTool(page,'garden');
 const read=page.locator('#cloudHistoryRead'),status=page.locator('#cloudHistoryStatus'),content=page.locator('#cloudHistoryContent'),end=page.locator('#cloudHistoryEnd'),rows=page.locator('#cloudHistoryCollections');
 await expect(end).toHaveValue('2026-12-28');
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}));
 await read.click();await expect(status).toContainText('已读取本人云端');
 await expect(rows.locator('li')).toHaveCount(4);
 await expect(rows).toContainText('健康资格日 2026-12-02');
 await expect(rows).toContainText('−1 星徽');
 await expect(rows).toContainText('阶段 2026-12-02');
 await expect(rows).toContainText('第 2 档');
 await expect(page.locator('#cloudHistoryLegacy')).toHaveCount(0);
 await page.locator('#cloudHistoryDaily summary').click();
 await expect(page.locator('#cloudHistoryDailyRows li')).toHaveCount(14);
 await expect(page.locator('#cloudHistoryDailyRows [data-day="2026-12-28"]')).toContainText('收入：+0 星星 / +0 零食 / +0 XP');
 await page.locator('#cloudHistoryDaily summary').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-collection-history-v2.png'),fullPage:true});
 await page.evaluate(()=>{const h=window.cfMockHistoryV2['2026-12-28'];h.collection_events.push(h.collection_events[0]);});
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 await page.evaluate(()=>{const h=window.cfMockHistoryV2['2026-12-28'];h.collection_events.pop();h.collection_events[0].tokens=1;});
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 await page.evaluate(()=>{window.cfMockHistoryV2['2026-12-28'].collection_events[0].tokens=0;window.cfMockHistoryV2Error='42501';});
 await read.click();await expect(status).toContainText('读取失败');await expect(content).toBeEmpty();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.includes('cf_resource_history'))).toBe(false);
 await page.evaluate(()=>{window.cfMockHistoryV2Error=null;window.cfMockHistoryV2Delayed='2026-12-28';});
 await read.click();await expect.poll(()=>page.evaluate(()=>typeof window.cfMockHistoryV2Release)).toBe('function');
 await end.fill('2026-12-14');await read.click();await expect(content).toContainText('2026-12-01 至 2026-12-14');
 await page.evaluate(()=>window.cfMockHistoryV2Release());
 await expect(content).toContainText('2026-12-01 至 2026-12-14');await expect(rows).toHaveCount(0);
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(x=>['cf_game_snapshot','cf_resource_history_v2'].includes(x)))).toBe(true);
});

test('composition observation rejects invalid numbers and incompatible mass without penalizing recovery',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const who='男方',start='2026-12-02',today='2026-12-16';
  const rows=['02','03','04','05','09','10','11','12'].map(d=>({who,date:'2026-12-'+d,weight:160,fat:25,muscle:32}));
  const bad=rows.map((r,i)=>i===1?{...r,muscle:75}:r);
  const invalid=rows.map((r,i)=>i<2?{...r,fat:i===0?'0x19':true}:r);
  const original=JSON.stringify(bad);
  const snapshot=structuredClone(readLove('pet-v2',null)||pet);
  applyHealthHabit(snapshot,healthHabitEvent(who,start,'rest',start));
  const before=snapshot.careTokens||0;
  const report=assessStage(snapshot,bad,who,start,today);
  saveStageReview(snapshot,bad,who,start,'recover',today);
  const saved=snapshot.stageReviews[report.key].composition;
  const repeat=saveStageReview(snapshot,bad,who,start,'recover',today);
  // Isolate the observation view from the reward-bearing ingestion callback.
  trendRows=[...bad,{who,date:'2026-12-15',weight:'0x20'},{who,date:'2026-12-16',weight:[160]},{who,date:'2026-12-17',weight:170},{who,date:'2026-11-31',weight:180}];
  drawTrend();drawHealthReview();
  return {good:assessHealthTrend(rows,who,'2026-12-15').paired,
   bad:report.composition,invalid:assessHealthTrend(invalid,who,'2026-12-15').paired,
   saved,delta:(snapshot.careTokens||0)-before,repeat,unchanged:JSON.stringify(bad)===original};
 });
 expect(result.good.ready).toBe(true);
 expect(result.bad.status).toBe('excluded');
 expect(result.bad.inconsistent).toBe(1);
 expect(result.bad.priorN).toBe(3);
 expect(result.invalid.ready).toBe(false);
 expect(result.saved.rule).toBe(2);
 expect(result.saved.inconsistent).toBe(1);
 expect(result.delta).toBe(1);
 expect(result.repeat).toBe(false);
 expect(result.unchanged).toBe(true);
 await openTrend(page);
 await expect(page.locator('#trend .trend-panel').first()).toContainText('8 次记录');
 await expect(page.locator('#healthReview')).toContainText('联合读数存在单位或录入不一致 1 日');
 await expect(page.locator('#healthReview')).toContainText('原始记录保留');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('composition-quality.png'),fullPage:true});
});

test('cloud daily recovery is explicit, revisioned and preserves independent safety protection',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-04',coins:0,food:0,care:{tokens:0},pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}};
   window.cfMockRecovery={server_day:'2026-12-04',revision:0,recovery:false,protected:false};
 });
 await page.goto('/');await openTool(page,'garden');
 const status=page.locator('#cloudRecoveryStatus'),read=page.locator('#cloudRecoveryRead'),rest=page.locator('#cloudRecoveryRest'),resume=page.locator('#cloudRecoveryResume'),movement=page.locator('#cloudCreditKind option[value=movement]');
 await expect(read).toBeEnabled();await expect(rest).toBeDisabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 const local=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await read.click();await expect(rest).toBeEnabled();await rest.click();
 await expect(status).toContainText('今日优先恢复');await expect(movement).toHaveJSProperty('disabled',true);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 0 · 零食 0 · 星徽 0');
 // Direct submit must also reject movement, not just disable the option.
 expect(await page.evaluate(()=>{const kind=document.querySelector('#cloudCreditKind');kind.value='movement';const attempted=kind.value;document.querySelector('#cloudCreditForm').dispatchEvent(new Event('submit',{cancelable:true}));return attempted;})).toBe('movement');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('当前运动记录已暂停');
 await expect(page.locator('#cloudCreditKind')).toHaveValue('');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_claim_pet_credit'))).toHaveLength(0);
 await page.locator('#cloudCreditKind').selectOption('rest');await page.locator('#cloudCreditForm button').click();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 1 · 零食 0 · 星徽 0');await expect(resume).toBeEnabled();await expect(movement).toHaveJSProperty('disabled',true);
 await page.evaluate(()=>{window.cfMockRecovery.revision++;window.cfMockRecovery.protected=true});
 await resume.click();await expect(status).toContainText('另一设备已更新');await expect(resume).toBeEnabled();
 await page.evaluate(()=>{window.cfMockRecoveryLost=true});
 await resume.click();await expect(status).toContainText('不会自动重试');await expect(status).toContainText('独立保护仍生效');await expect(movement).toHaveJSProperty('disabled',true);await expect(resume).toBeDisabled();
 expect(await page.evaluate(()=>window.cfMockRecoveryArgs)).toEqual([
   {p_day:'2026-12-04',p_revision:0,p_recovery:true},
   {p_day:'2026-12-04',p_revision:1,p_recovery:false},
   {p_day:'2026-12-04',p_revision:2,p_recovery:false}
 ]);
 await page.evaluate(()=>{window.cfMockRecoveryBad=true});await read.click();await expect(status).toContainText('状态未知');await expect(rest).toBeDisabled();await expect(movement).toHaveJSProperty('disabled',true);
 expect(await page.evaluate(()=>{const kind=document.querySelector('#cloudCreditKind');kind.value='movement';const attempted=kind.value;document.querySelector('#cloudCreditForm').dispatchEvent(new Event('submit',{cancelable:true}));return attempted;})).toBe('movement');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('当前运动记录已暂停');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_claim_pet_credit'))).toHaveLength(1);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 1 · 零食 0 · 星徽 0');
 await page.evaluate(()=>{window.cfMockRecoveryBad=false;window.cfMockRecoveryUnavailable=true});await read.click();await expect(status).toContainText('尚未部署');await expect(movement).toHaveJSProperty('disabled',true);
 await page.evaluate(()=>{window.cfMockRecoveryUnavailable=false;window.cfMockSnapshot.data.server_day='2026-12-05';window.cfMockRecovery={server_day:'2026-12-05',revision:0,recovery:false,protected:false}});
 await page.evaluate(()=>{window.cfMockRecoveryDelay=true});
 await page.locator('#cloudPetRefresh').click();
 await expect.poll(()=>page.evaluate(()=>typeof window.cfMockRecoveryRelease)).toBe('function');
 await expect(read).toBeDisabled();await expect(rest).toBeDisabled();await expect(page.locator('#cloudPetRefresh')).toBeDisabled();
 await page.evaluate(()=>{window.cfMockRecoveryDelay=false;window.cfMockRecoveryRelease()});
 await expect(status).toContainText('2026-12-05');await expect(rest).toBeEnabled();await expect(movement).toHaveJSProperty('disabled',false);
 // A remote device can change protection after the current screen has enabled movement.
 await page.evaluate(()=>{window.cfMockRecovery.recovery=true;window.cfMockRecovery.revision=1});
 await page.locator('#cloudCreditKind').selectOption('movement');
 await page.locator('#cloudCreditForm button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('最新云端恢复状态需核对');
 await expect(status).toContainText('今日优先恢复');await expect(movement).toHaveJSProperty('disabled',true);
 await expect(read).toBeEnabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_claim_pet_credit'))).toHaveLength(1);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 1 · 零食 0 · 星徽 0');
 // A failed preflight must also fail closed, even if the previously read state was safe.
 await page.evaluate(()=>{window.cfMockRecovery.recovery=false;window.cfMockRecovery.revision=2});
 await read.click();await expect(movement).toHaveJSProperty('disabled',false);
 await page.evaluate(()=>{window.cfMockRecoveryBad=true});
 await page.locator('#cloudCreditKind').selectOption('movement');
 await page.locator('#cloudCreditForm button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('最新云端恢复状态需核对');
 await expect(read).toBeEnabled();await expect(movement).toHaveJSProperty('disabled',true);
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_claim_pet_credit'))).toHaveLength(1);
 await page.evaluate(()=>{window.cfMockRecoveryBad=false});
 await read.click();await expect(movement).toHaveJSProperty('disabled',false);
 // A valid current read still allows the intended movement claim.
 await page.locator('#cloudCreditKind').selectOption('movement');
 await page.locator('#cloudCreditForm button').click();
 await expect(page.locator('#cloudPetActionStatus')).toContainText('云端健康记录已确认');
 await expect(read).toBeEnabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(x=>x==='cf_claim_pet_credit'))).toHaveLength(2);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 2 · 零食 0 · 星徽 0');
 expect(await page.evaluate(()=>{const calls=window.cfMockRpcCalls,i=calls.lastIndexOf('cf_claim_pet_credit');return calls[i-1]})).toBe('cf_daily_recovery_status');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(local);
 await page.screenshot({path:test.info().outputPath('cloud-daily-recovery.png'),fullPage:true});
});


test('cloud competition coverage validates five windows, live consent snapshots and stale reads',async({page})=>{
 await mockSdk(page,true);
 await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 const read=page.locator('#cloudCoverageRead'),status=page.locator('#cloudCoverageStatus'),details=page.locator('#cloudCoverageDetails');
 await expect(read).toBeEnabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(n=>n==='cf_competition_confirmation_coverage'))).toEqual([]);
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await read.click();await expect(status).toContainText('尚未部署');await expect(details).toBeHidden();
 await page.evaluate(()=>{
   const as_of='2026-12-10',ranges=[[2,8],[9,15],[16,22],[23,29],[2,29]];
   const date=d=>'2026-12-'+String(d).padStart(2,'0');
   window.cfMockCoverage={rule:1,as_of,windows:ranges.map(([start,end],i)=>{
     const days=[];
     for(let d=start;d<=Math.min(end,10);d++)days.push({day:date(d),both_confirmed:d===5||d===9,fair_observation:d>=5&&d<=9});
     return {id:i+1,start_day:date(start),end_day:date(end),observed_days:days.length,both_confirmed_days:days.filter(d=>d.both_confirmed).length,fair_observation_days:days.filter(d=>d.fair_observation).length,fair_both_confirmed_days:days.filter(d=>d.fair_observation&&d.both_confirmed).length,days};
   })};
   window.cfMockCoverageOriginal=structuredClone(window.cfMockCoverage);
 });
 await read.click();await expect(details).toBeVisible();await expect(status).toContainText('2026-12-10');
 const windows=details.locator('details');
 await expect(windows).toHaveCount(5);
 await windows.nth(0).locator('summary').click();
 await expect(windows.nth(0)).toContainText('双方有效确认 1 日 / 已到 7 日');
 await expect(windows.nth(0)).toContainText('公平观察：双方有效确认 1 日 / 已到 4 日');
 await expect(windows.nth(0)).toContainText('2026-12-05 · 双方有效确认 · 公平观察');
 await expect(windows.nth(1)).toContainText('双方有效确认 1 日 / 已到 2 日');
 await expect(windows.nth(2)).toContainText('尚未开始');await expect(windows.nth(3)).toContainText('尚未开始');
 await expect(windows.nth(4)).toContainText('双方有效确认 2 日 / 已到 9 日');
 await expect(windows.nth(4)).toContainText('公平观察：双方有效确认 2 日 / 已到 5 日');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-competition-coverage.png'),fullPage:true});
 // A daily confirmation read invalidates the old aggregate; a new read reflects revocation.
 await page.locator('#cloudConfirmationRead').click();await expect(details).toBeHidden();
 await page.evaluate(()=>{
   for(const w of window.cfMockCoverage.windows){const d=w.days.find(x=>x.day==='2026-12-05');if(d){d.both_confirmed=false;w.both_confirmed_days--;w.fair_both_confirmed_days--;}}
 });
 await read.click();await expect(windows.nth(4)).toContainText('双方有效确认 1 日 / 已到 9 日');
 // Each malformed response must clear the old display, not silently convert to zero.
 for(const kind of ['count','duplicate','fair','crossWindow','future','boolean']){
   await page.evaluate(kind=>{
     const p=structuredClone(window.cfMockCoverageOriginal),w=p.windows[0];
     if(kind==='count')w.both_confirmed_days=99;
     if(kind==='duplicate')w.days[1].day=w.days[0].day;
     if(kind==='fair')w.days[0].fair_observation=true;
     if(kind==='crossWindow'){w.days[3].both_confirmed=false;w.both_confirmed_days--;w.fair_both_confirmed_days--;}
     if(kind==='future')p.as_of='2026-12-09';
     if(kind==='boolean')w.days[3].both_confirmed='true';
     window.cfMockCoverage=p;
   },kind);
   await read.click();await expect(status).toContainText('暂不可用');await expect(details).toBeHidden();
 }
 await page.evaluate(()=>{window.cfMockCoverage=structuredClone(window.cfMockCoverageOriginal);window.cfMockCoverageDelay=true;});
 await read.click();await expect(status).toContainText('正在读取');
 await expect.poll(()=>page.evaluate(()=>typeof window.cfMockCoverageRelease)).toBe('function');
 await page.evaluate(()=>{
   const date=document.getElementById('cloudManagementDay');date.value='2026-12-09';date.dispatchEvent(new Event('input',{bubbles:true}));
   window.cfMockCoverageRelease();window.cfMockCoverageDelay=false;
 });
 await expect(read).toBeEnabled();await expect(details).toBeHidden();
 await read.click();await expect(details).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await expect(page.locator('#dailyJudgeVerdict')).toContainText('综合胜负待评');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.filter(n=>n==='cf_set_management_confirmation'||n==='cf_save_management_evidence'))).toEqual([]);
});


test('local measurement writes reject invalid dates and units even if form constraints are bypassed',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#mode')).toHaveText('本地试用模式');
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 const day=await page.locator('#date').inputValue();
 const submit=()=>page.locator('#form').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#weight').fill('160');
 await page.locator('#date').fill('9999-12-31');await submit();
 await expect(page.locator('#status')).toContainText('不可保存未来日期');
 await page.locator('#date').fill(day);
 await openMeasurementDetails(page);
 await page.locator('#muscle').fill('301');await submit();
 await expect(page.locator('#status')).toContainText('骨骼肌');
 expect(await page.evaluate(()=>window.cfLocal.getRecords())).toEqual([]);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('#muscle').fill('');
 await page.locator('#sleep').fill('0');
 await page.locator('#form button').click();
 await expect(page.locator('#status')).toHaveText('已保存');
 await expect.poll(()=>page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(1);
 expect(await page.evaluate(()=>window.cfLocal.getRecords()[0].sleep)).toBe('0');
 await page.reload();await expect.poll(()=>page.evaluate(()=>window.cfLocal.getRecords().length)).toBe(1);
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 await page.screenshot({path:test.info().outputPath('measurement-validation-local.png'),fullPage:true});
});

test('cloud measurement validation precedes uploads and saves the confirmed input snapshot',async({page})=>{
 await mockSdk(page,true);await page.goto('/');
 await expect(page.locator('#mode')).toHaveText('云端同步 · 男方');
 await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);
 const day=await page.locator('#date').inputValue();
 const submit=()=>page.locator('#form').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 await page.locator('#weight').fill('160');
 await openMeasurementDetails(page);
 await page.locator('#photos').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64')});
 await page.locator('#date').fill('9999-12-31');await submit();
 await expect(page.locator('#status')).toContainText('不可保存未来日期');
 await page.locator('#date').fill(day);await page.locator('#muscle').fill('301');await submit();
 await expect(page.locator('#status')).toContainText('骨骼肌');
 expect(await page.evaluate(()=>[window.cfMockUploads||[],window.cfMockRecordWrites||[]])).toEqual([[],[]]);
 await page.locator('#muscle').fill('32');await page.locator('#sleep').fill('0');await page.locator('#notes').fill('synthetic original');
 await page.evaluate(()=>{window.cfMockUploadDelay=true});
 await page.locator('#form button').click();
 await expect.poll(()=>page.evaluate(()=>typeof window.cfMockUploadRelease==='function')).toBe(true);
 await expect(page.locator('#photos')).toBeDisabled();
 await page.locator('#weight').fill('170');await page.locator('#notes').fill('synthetic edited during upload');
 await page.evaluate(()=>window.cfMockUploadRelease());
 await expect(page.locator('#status')).toHaveText('云端保存成功');
 const writes=await page.evaluate(()=>window.cfMockRecordWrites);
 expect(writes).toHaveLength(1);
 expect(writes[0]).toMatchObject({user_id:'00000000-0000-4000-8000-000000000001',day,weight:160,muscle:32,sleep:0,fat:null,notes:'synthetic original'});
 expect(writes[0].photos).toHaveLength(1);
 expect(writes[0].photos[0]).toContain('/'+day+'/');
 expect(await page.evaluate(()=>window.cfLocal.getRecords())).toEqual([]);
 await expect(page.locator('#photos')).toBeEnabled();
 await page.locator('[data-tab=history]').click();await expect(page.locator('#history')).toContainText('160斤');
 await page.screenshot({path:test.info().outputPath('measurement-validation-cloud.png'),fullPage:true});
});


test('legacy local measurement first credit uses full input quality without clawback',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const today=petDay(), base={who:'男方',date:today,weight:'160',fat:'25',muscle:'30',water:'50',sleep:'0',unwell:true};
  const snapshot=()=>JSON.parse(JSON.stringify(readLove('pet-v2',null)||pet));
  const before=snapshot();
  const invalid=[{...base,fat:76},{...base,muscle:'0x20'},{...base,water:101},{...base,sleep:-1},{...base,weight:0.5},{...base,weight:true}];
  const eligible=invalid.map(row=>measurementRewardEligible(row,today));
  healthRewardRows=invalid;petReward(invalid);
  const rejected=snapshot(), deniedWish=!eligibleStarDay();
  const corrected={...base,fat:'',muscle:null,water:undefined};
  healthRewardRows=[corrected];petReward(healthRewardRows);
  const earned=snapshot(), earnedWish=eligibleStarDay();
  healthRewardRows=[{...base,fat:76}];petReward(healthRewardRows);
  const edited=snapshot(), preservedWish=eligibleStarDay();
  healthRewardRows=[corrected];petReward(healthRewardRows);
  return {eligible,deniedWish,earnedWish,preservedWish,rejectedUnchanged:JSON.stringify(before)===JSON.stringify(rejected),editedUnchanged:JSON.stringify(earned)===JSON.stringify(edited),replayUnchanged:JSON.stringify(earned)===JSON.stringify(snapshot()),coins:earned.coins-before.coins,food:earned.food-before.food,xp:earned.owned[earned.active].xp-before.owned[before.active].xp,ledger:earned.ledger.length-before.ledger.length,claims:earned.claimed.filter(k=>k==='男方|'+today).length};
 });
 expect(result).toEqual({eligible:[false,false,false,false,false,false],deniedWish:true,earnedWish:true,preservedWish:true,rejectedUnchanged:true,editedUnchanged:true,replayUnchanged:true,coins:1,food:1,xp:5,ledger:1,claims:1});
 await openTool(page,'garden');
 await page.screenshot({path:test.info().outputPath('local-measurement-guard.png'),fullPage:true});
});

test('cloud invalid legacy measurement explains optional correction and preserves independent recovery',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
  window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-04',coins:0,food:0,care:{tokens:0,care_days:0},pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}};
  window.cfMockMeasurementInvalid=true;
 });
 await page.goto('/');await openTool(page,'garden');
 const status=page.locator('#cloudPetActionStatus'),wallet=page.locator('#cloudPetWallet');
 const local=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const claim=async kind=>{await page.locator('#cloudCreditKind').selectOption(kind);await page.locator('#cloudCreditForm button').click();};
 await claim('measurement');
 await expect(status).toContainText('不必补称');await expect(status).toContainText('恢复任务');
 await expect(wallet).toHaveText('星星 0 · 零食 0 · 星徽 0');
 await expect(page.locator('#cloudPetList li').first()).toContainText('0 XP');
 await page.screenshot({path:test.info().outputPath('cloud-measurement-quality.png'),fullPage:true});
 await claim('rest');await expect(wallet).toHaveText('星星 1 · 零食 0 · 星徽 0');
 await page.evaluate(()=>{window.cfMockMeasurementInvalid=false});
 await claim('measurement');await expect(wallet).toHaveText('星星 2 · 零食 1 · 星徽 0');
 await expect(page.locator('#cloudPetList li').first()).toContainText('7 XP');
 await page.evaluate(()=>{window.cfMockMeasurementInvalid=true});
 await claim('measurement');await expect(status).toContainText('不重复发放资源');
 await expect(wallet).toHaveText('星星 2 · 零食 1 · 星徽 0');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(local);
});


test('cloud current stage progress is private read-only and rejects mismatched goal or day',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-04',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-02',stage_end:'2026-12-15',version:1,mode:'observe',target:2},pets:[]}};
   window.cfMockStageProgress={rule_version:1,server_day:'2026-12-04',stage:{stage_start:'2026-12-02',stage_end:'2026-12-15',elapsed_days:3,goal_mode:'observe',goal_target:2,goal_version:1,care_days:2,rest_days:1,met:true}};
 });
 await page.goto('/');await openTool(page,'garden');
 const read=page.locator('#cloudStageProgressRead'),status=page.locator('#cloudStageProgressStatus'),refresh=page.locator('#cloudPetRefresh');
 await expect(read).toBeEnabled();await expect(status).toContainText('尚未读取');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await read.click();await expect(status).toContainText('健康日 2/2 · 恢复 1 日');
 await expect(status).toContainText('可按需要休息');
 await expect(page.locator('#cloudStageProgressPanel')).toContainText('不提前发星徽');
 await page.evaluate(()=>{window.cfMockStageProgress.stage.rest_days=3});
 await read.click();await expect(status).toContainText('不视为零进度');await expect(status).not.toContainText('健康日 2/2');
 await page.evaluate(()=>{window.cfMockStageProgress.stage.rest_days=1;window.cfMockStageProgress.stage.goal_version=2});
 await read.click();await expect(status).toContainText('安排已变化');
 await page.evaluate(()=>{window.cfMockStageProgressUnavailable=true});
 await read.click();await expect(status).toContainText('尚未部署');
 await page.evaluate(()=>{window.cfMockStageProgressUnavailable=false;window.cfMockStageProgress.stage.goal_version=1;window.cfMockStageProgressDelay=true});
 await read.click();await expect(status).toContainText('正在读取');await expect(refresh).toBeDisabled();await expect(read).toBeDisabled();
 await expect(page.locator('#cloudStageForm button')).toBeDisabled();
 await page.waitForFunction(()=>typeof window.cfMockStageProgressRelease==='function');
 await page.evaluate(()=>{window.cfMockStageProgressDelay=false;window.cfMockStageProgressRelease()});
 await expect(status).toContainText('健康日 2/2');await expect(refresh).toBeEnabled();
 await page.evaluate(()=>{
   const s=window.cfMockSnapshot.data;s.server_day='2026-12-16';s.stage_goal={stage_start:'2026-12-16',stage_end:'2026-12-29',version:0,mode:'observe',target:7};
 });
 await refresh.click();await expect(status).toContainText('尚未读取');
 await read.click();await expect(status).toContainText('不视为零进度');
 await page.evaluate(()=>{window.cfMockStageProgress={rule_version:1,server_day:'2026-12-16',stage:{stage_start:'2026-12-16',stage_end:'2026-12-29',elapsed_days:1,goal_mode:'observe',goal_target:7,goal_version:0,care_days:0,rest_days:0,met:false}}});
 await read.click();await expect(status).toContainText('健康日 0/7 · 恢复 0 日');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(x=>['cf_game_snapshot','cf_current_stage_progress'].includes(x)))).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-current-stage-progress.png'),fullPage:true});
});


test('descriptive composition ranges and matched water readings are observational only',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const who='男方',today='2026-12-15',rows=[2,3,4,9,10,11].map((d,i)=>({who,date:'2026-12-'+String(d).padStart(2,'0'),weight:160,fat:[24,25,26,23,24,25][i],muscle:[31,32,33,30,31,32][i],water:[50,51,52,49,50,51][i]}));
  const original=JSON.stringify(rows),stored=localStorage.getItem('cf-love-pet-v2');
  const report=assessHealthTrend(rows,who,today);
  const missing=assessHealthTrend(rows.map((r,i)=>i===0?{...r,water:null}:r),who,today).paired;
  const separate=assessHealthTrend(rows.map((r,i)=>({...r,muscle:i<3?32:30})),who,today).paired;
  const extra=assessHealthTrend([...rows.map((r,i)=>i===0?{...r,water:null}:r),{who,date:'2026-12-05',water:65}],who,today).paired;
  const invalid=assessHealthTrend(rows.map((r,i)=>i===0?{...r,water:true}:r),who,today).paired;
  const panel=document.createElement('article');panel.id='synthetic-spread-review';
  appendPairedComposition(panel,report);document.querySelector('main').append(panel);
  return {paired:report.paired,missing,separate,extra,invalid,other:assessHealthTrend(rows,'女方',today).paired,insufficient:pairedSpreadSummary(assessHealthTrend(rows.slice(1),who,today).paired),unchanged:original===JSON.stringify(rows)&&localStorage.getItem('cf-love-pet-v2')===stored};
 });
 expect(result.paired.spread.muscle).toEqual({prior:{min:31,max:33},recent:{min:30,max:32},overlap:true});
 expect(result.paired.spread.fatMass.overlap).toBe(true);
 expect(result.paired.water).toEqual({priorN:3,recentN:3,prior:51,recent:50});
 expect(result.missing.water).toEqual({priorN:2,recentN:3,prior:null,recent:null});
 expect(result.extra.water).toEqual(result.missing.water);
 expect(result.invalid.water).toEqual(result.missing.water);
 expect(result.separate.spread.muscle.overlap).toBe(false);
 expect(result.other.ready).toBe(false);
 expect(result.insufficient).toBe('');
 expect(result.unchanged).toBe(true);
 await expect(page.locator('#synthetic-spread-review')).toContainText('范围重叠');
 await expect(page.locator('#synthetic-spread-review')).toContainText('51.00% → 50.00%');
 await expect(page.locator('#synthetic-spread-review')).toContainText('不要为缩小波动而限制饮水或补称');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('composition-spread-observation.png'),fullPage:true});
});


test('cloud composition ranges validate optional evidence without modifying rewards or records',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:0},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:0,mode:'observe',target:7},pets:[]}};
   const joint=(prior,recent)=>({prior,recent,delta:recent-prior});
   const metric=(prior,recent)=>({prior_n:3,recent_n:3,...joint(prior,recent)});
   const range=(a,b,c,d,overlap)=>({prior:{min:a,max:b},recent:{min:c,max:d},overlap});
   window.cfMockReview={revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:0,met:false,trend_available:true,metrics:{weight:metric(160,158),fat:metric(25,24),muscle:metric(32,31),water:metric(51,50),sleep:metric(7,7)},joint:{rule_version:1,prior_n:3,recent_n:3,inconsistent:0,ready:true,metrics:{weight:joint(160,158),fat:joint(25,24),muscle:joint(32,31),fatMass:joint(20,18.96)},spread:{fatMass:range(19,21,18,20,true),muscle:range(32,33,30,31,false)},water:{prior_n:3,recent_n:3,prior:51,recent:50}}}};
   window.cfSpreadOriginal=JSON.stringify(window.cfMockReview);
 });
 await page.goto('/');await openTool(page,'garden');
 const form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus'),list=page.locator('#cloudReviewMetrics'),read=page.locator('#cloudReviewRead');
 const localBefore=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await read.click();await expect(form).toBeVisible();
 await expect(list).toContainText('估算脂肪量观察范围：前7天 19.00–21.00 kg / 后7天 18.00–20.00 kg');
 await expect(list).toContainText('范围重叠，难以区分变化');
 await expect(list).toContainText('范围未重叠，仍不能证明真实变化');
 await expect(list).toContainText('51.00% → 50.00%');
 await expect(list).toContainText('不要为缩小波动而限制饮水或补称');
 await page.screenshot({path:test.info().outputPath('cloud-composition-spread.png'),fullPage:true});
 for(const fault of ['overlap','median','bounds','count','null','partial','unready','numericString']){
   await page.evaluate(fault=>{
     window.cfMockReview=JSON.parse(window.cfSpreadOriginal);const r=window.cfMockReview.report,j=r.joint;
     if(fault==='overlap')j.spread.fatMass.overlap=false;
     if(fault==='median')j.spread.fatMass.prior.min=20.5;
     if(fault==='bounds')j.spread.muscle.recent.min=0;
     if(fault==='count')j.water.prior_n=4;
     if(fault==='null')j.water.prior=null;
     if(fault==='partial')delete j.spread;
     if(fault==='unready'){j.prior_n=2;j.ready=false;j.metrics={};r.trend_available=false;}
     if(fault==='numericString')j.spread.fatMass.prior.min='19';
   },fault);
   await read.click();await expect(form).toBeHidden();await expect(status).toContainText('暂不可用');await expect(list).toBeEmpty();
 }
 await page.evaluate(()=>{window.cfMockReview=JSON.parse(window.cfSpreadOriginal);window.cfMockReview.report.joint.water={prior_n:2,recent_n:3,prior:null,recent:null}});
 await read.click();await expect(form).toBeVisible();
 await expect(list).toContainText('同日水分：前7天 2 日 / 后7天 3 日 · 样本不足');
 await page.evaluate(()=>{const j=window.cfMockReview.report.joint;delete j.spread;delete j.water});
 await read.click();await expect(form).toBeVisible();
 await expect(list).toContainText('旧版联合报告未提供观察范围及同日水分覆盖');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 0');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(localBefore);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot',...Array(11).fill('cf_stage_review_preview')]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('saved local stage review retains numerical evidence until explicit re-review',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await page.evaluate(()=>{
  const who='男方';
  healthRewardRows=['02','03','04','09','10','11'].map((d,i)=>({who,date:'2026-12-'+d,weight:160,fat:i<3?25:24,muscle:i<3?32:31,water:i<3?51:50}));
  drawStage();
 });
 await page.locator('#saveStageReview').click();
 const key='stage-review|男方|2026-12-02';
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const old=JSON.parse(before);
 expect(old.stageReviews[key].observations.metrics.fatMass.prior).toBe(20);
 expect(old.stageReviews[key].observations.metrics.fatMass.recent).toBeCloseTo(19.2,8);
 expect(old.stageReviews[key].observations.metrics.fatMass.delta).toBeCloseTo(-0.8,8);
 expect(old.stageReviews[key].observations.water).toEqual({priorN:3,recentN:3,prior:51,recent:50});
 await expect(page.locator('#stageTrend')).toContainText('当时估算脂肪量 20.00 → 19.20 kg');
 await page.evaluate(()=>{healthRewardRows=healthRewardRows.map((r,i)=>i>=3?{...r,fat:23,water:49}:r);drawStage()});
 await expect(page.locator('#stageTrend')).toContainText('估算脂肪量 20.00 → 18.40 kg');
 await expect(page.locator('#stageTrend')).toContainText('当时估算脂肪量 20.00 → 19.20 kg');
 await expect(page.locator('#stageTrend')).toContainText('当前观察与当时数值不同');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.screenshot({path:test.info().outputPath('stage-saved-numeric-evidence.png'),fullPage:true});
 await page.locator('#saveStageReview').click();
 const changed=JSON.parse(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2')));
 expect(changed.stageReviews[key].observations.metrics.fatMass.recent).toBeCloseTo(18.4,8);
 expect(changed.stageReviews[key].observations.water.recent).toBe(49);
 for(const field of ['coins','food','careTokens','claimed','ledger','owned'])expect(changed[field]).toEqual(old[field]);
 await expect(page.locator('#stageTrend')).not.toContainText('当前观察与当时数值不同');
 // Legacy evidence cannot be backfilled from current measurements.
 await page.evaluate(key=>{const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'));delete s.stageReviews[key].observations;localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));drawStage()},key);
 const legacy=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await expect(page.locator('#stageTrend')).toContainText('旧复核未保存具体观察数值，不用当前数据回填');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(legacy);
 await selectRecordMember(page,'女方');
 await expect(page.locator('#stageTrend')).not.toContainText('当时估算脂肪量');
 await expect(page.locator('#stageTrend')).not.toContainText('旧复核未保存具体观察数值');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('explicit stage review version history preserves legacy and avoids duplicate rewards',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const key='stage-review|男方|2026-12-02';
 await page.evaluate(key=>{
  const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'))||pet;
  s.stageReviews={...s.stageReviews,[key]:{action:'continue',day:'2026-12-16',goalMode:'observe',target:7,careDays:0,restDays:0}};
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
  const who='男方';
  healthRewardRows=['02','03','04','09','10','11'].map((d,i)=>({who,date:'2026-12-'+d,weight:160,fat:i<3?25:24,muscle:i<3?32:31,water:i<3?51:50}));
  drawStage();
 },key);
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 const history=page.locator('#stageHistory'),items=page.locator('#stageHistoryList li');
 const legacy=await read();await expect(history).toBeVisible();
 await history.locator('summary').click();await expect(items).toHaveCount(1);await expect(items.first()).toContainText('旧复核未保存具体观察数值');
 expect(await read()).toEqual(legacy);
 await page.locator('#saveStageReview').click();
 let after=await read();expect(after.stageReviewHistory[key]).toHaveLength(2);
 expect(after.stageReviewHistory[key][0]).toEqual(legacy.stageReviews[key]);
 expect(after.stageReviewHistory[key][1]).toEqual(after.stageReviews[key]);
 await page.locator('#saveStageReview').click();expect(await read()).toEqual(after);
 await page.evaluate(()=>{healthRewardRows=healthRewardRows.map((r,i)=>i>=3?{...r,fat:23,water:49}:r);drawStage()});
 expect(await read()).toEqual(after);
 await page.locator('#stageAction').selectOption('adjust');await page.locator('#saveStageReview').click();
 const changed=await read();expect(changed.stageReviewHistory[key]).toHaveLength(3);
 expect(changed.stageReviewHistory[key].slice(0,2)).toEqual(after.stageReviewHistory[key]);
 expect(changed.stageReviewHistory[key][2].observations.metrics.fatMass.recent).toBeCloseTo(18.4,8);
 for(const field of ['coins','food','careTokens','claimed','ledger','owned'])expect(changed[field]).toEqual(legacy[field]);
 await history.locator('summary').click();await expect(items).toHaveCount(3);
 await expect(items.nth(0)).toContainText('版本 3');await expect(items.nth(0)).toContainText('18.40 kg');
 await expect(items.nth(1)).toContainText('19.20 kg');await expect(items.nth(2)).toContainText('旧复核未保存具体观察数值');
 await page.screenshot({path:test.info().outputPath('stage-review-version-history.png'),fullPage:true});
 await selectRecordMember(page,'女方');await expect(history).toBeHidden();await expect(items).toHaveCount(0);
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await history.locator('summary').click();await expect(items).toHaveCount(3);expect(await read()).toEqual(changed);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('cloud stage review archive is explicit, validates versions and never writes rewards',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-30',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-30',stage_end:'2027-01-12',version:0,mode:'observe',target:7},pets:[]}};
   const metric=(prior,recent)=>({prior_n:3,recent_n:3,prior,recent,delta:recent-prior});
   const stage='2026-12-02',report={rule_version:1,stage_start:stage,stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:0,met:false,trend_available:false,metrics:{weight:metric(160,158),fat:metric(25,24),muscle:metric(32,31),water:metric(51,50),sleep:metric(7,7)}};
   const h={stage_start:stage,latest_revision:3,earliest_revision:2,history_complete:false,versions:[{revision:2,action:'continue',awarded:false,reviewed_at:'2026-12-16T08:00:00+00:00',report},{revision:3,action:'recover',awarded:true,reviewed_at:'2026-12-17T08:00:00+00:00',report:{...report,metrics:{...report.metrics,fat:metric(25,23)}}}]};
   window.cfMockStageArchive={[stage]:h,'2026-12-16':{stage_start:'2026-12-16',latest_revision:0,earliest_revision:null,history_complete:true,versions:[]}};
   window.cfArchiveOriginal=JSON.stringify(h);
 });
 await page.goto('/');await openTool(page,'garden');
 const select=page.locator('#cloudReviewStage'),read=page.locator('#cloudStageArchiveRead'),status=page.locator('#cloudStageArchiveStatus'),list=page.locator('#cloudStageArchiveList'),refresh=page.locator('#cloudPetRefresh');
 await expect(read).toBeVisible();await expect(status).toContainText('尚未读取');
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 const local=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await select.selectOption('2026-12-02');await read.click();
 await expect(status).toContainText('早期版本未归档');await expect(list.locator('li')).toHaveCount(2);
 await expect(list.locator('summary').first()).toContainText('版本 3');await list.locator('summary').first().click();
 await expect(list.locator('li').first()).toContainText('25.00 → 23.00');await expect(list.locator('li').first()).toContainText('当时已获得阶段星徽');
 await expect(list.locator('li').first()).toContainText('旧报告无同日联合观察');
 await list.locator('summary').nth(1).click();await expect(list.locator('li').nth(1)).toContainText('25.00 → 24.00');
 await page.screenshot({path:test.info().outputPath('cloud-stage-review-history.png'),fullPage:true});
 for(const fault of ['stage','revision','complete','order','date','report','metricRange','metricDelta','award']){
   await page.evaluate(fault=>{
     const h=JSON.parse(window.cfArchiveOriginal);window.cfMockStageArchive['2026-12-02']=h;
     if(fault==='stage')h.stage_start='2026-12-16';
     if(fault==='revision')h.latest_revision=4;
     if(fault==='complete')h.history_complete=true;
     if(fault==='order')h.versions.reverse();
     if(fault==='date')h.versions[0].reviewed_at='invalid';
     if(fault==='report')h.versions[0].report.metrics.fat.prior_n=8;
     if(fault==='metricRange')Object.assign(h.versions[0].report.metrics.water,{prior:0,recent:50,delta:50});
     if(fault==='metricDelta')h.versions[0].report.metrics.fat.delta=1;
     if(fault==='award'){h.versions[0].awarded=true;h.versions[1].awarded=false;}
   },fault);
   await read.click();await expect(status).toContainText('不视为空历史');await expect(list).toBeEmpty();
 }
 await page.evaluate(()=>{window.cfMockStageArchive['2026-12-02']=JSON.parse(window.cfArchiveOriginal);window.cfMockStageArchiveDelay=true});
 await read.click();await expect(status).toContainText('正在读取');await expect(refresh).toBeDisabled();await expect(select).toBeDisabled();
 await page.waitForFunction(()=>typeof window.cfMockStageArchiveRelease==='function');
 await page.evaluate(()=>{window.cfMockStageArchiveDelay=false;window.cfMockStageArchiveRelease()});
 await expect(status).toContainText('已读取 2 个版本');await expect(select).toBeEnabled();
 await select.selectOption('2026-12-16');await expect(list).toBeEmpty();await expect(status).toContainText('尚未读取');
 await read.click();await expect(status).toContainText('本人尚无已确认复核');
 await page.evaluate(()=>{window.cfMockStageArchiveUnavailable=true});await read.click();await expect(status).toContainText('尚未部署');await expect(list).toBeEmpty();
 await refresh.click();await expect(status).toContainText('尚未读取');await expect(list).toBeEmpty();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(local);
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(x=>['cf_game_snapshot','cf_stage_review_history'].includes(x)))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('next stage direction draft is conservative, personal and never auto saves or grants rewards',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const result=await page.evaluate(()=>{
  const m=(prior,recent)=>({prior,recent,delta:recent-prior}),range=(a,b,c,d,overlap)=>({prior:{min:a,max:b},recent:{min:c,max:d},overlap});
  const report={goal:{mode:'observe'},met:true,composition:{excluded:0,duplicates:0,inconsistent:0},trend:{paired:{ready:true,priorN:3,recentN:3,metrics:{muscle:m(32,32),fatMass:m(20,18)},spread:{muscle:range(31,33,31,33,true),fatMass:range(19,21,17,18.5,false)},water:{priorN:3,recentN:3,prior:51,recent:50}}}};
  const decide=(fn,recovery=false)=>{const copy=JSON.parse(JSON.stringify(report));fn(copy);return stageNextPlan(copy,recovery).mode};
  return [decide(()=>{}),decide(r=>r.goal.mode='maintain'),decide(r=>r.goal.mode='recover'),decide(r=>r.saved={action:'consult'}),decide(r=>r.saved={action:'recover'}),decide(r=>r.composition.excluded=1),decide(r=>r.composition.duplicates=1),decide(r=>r.composition.inconsistent=1),decide(r=>r.trend.paired.ready=false),decide(r=>r.trend.paired.water.prior=null),decide(r=>r.trend.paired.metrics.muscle.delta=-0.1),decide(r=>r.met=false),decide(r=>r.saved={action:'adjust'}),decide(()=>{},true),stageNextPlan(null),decide(r=>delete r.trend.paired.spread),decide(r=>{r.trend.paired.metrics.fatMass=m(20,22);r.trend.paired.spread.fatMass=range(19,21,21.5,23,false)}),decide(r=>r.trend.paired.spread.fatMass.overlap=true),stageNextPlan(report,false,'recover').mode];
 });
 expect(result).toEqual(['observe','maintain','recover','maintain','recover','maintain','maintain','maintain','maintain','maintain','maintain','maintain','maintain','recover',null,'maintain','maintain','maintain','recover']);
 const period=page.locator('#stagePeriod'),draft=page.locator('#stageDraftText'),apply=page.locator('#stageDraftApply'),mode=page.locator('#stageMode'),target=page.locator('#stageTarget');
 await period.selectOption('2026-12-02');await expect(apply).toBeDisabled();
 await period.selectOption('2026-12-16');await expect(apply).toBeEnabled();await expect(draft).toContainText('健康维持');await expect(draft).toContainText('不要求补称');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await target.fill('5');await apply.click();await expect(mode).toHaveValue('maintain');await expect(target).toHaveValue('5');await expect(page.locator('#stageGoalFeedback')).toContainText('需主动保存');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await selectRecordMember(page,'女方');await expect(mode).toHaveValue('observe');await expect(target).toHaveValue('7');
 await page.locator('#dailySafetyRest').click();await expect(draft).toContainText('休息与恢复');
 const rested=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await apply.click();await expect(mode).toHaveValue('recover');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(rested);
 await page.locator('#saveStageGoal').click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(saved.stageGoals['女方|2026-12-30'].mode).toBe('recover');expect(saved.stageGoals['男方|2026-12-30']).toBeUndefined();
 const old=JSON.parse(rested);
 for(const field of ['coins','food','careTokens','claimed','ledger','owned'])expect(saved[field]).toEqual(old[field]);
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();await expect(page.locator('[data-habit=rest]')).toBeEnabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('stage-next-plan-draft.png'),fullPage:true});
});


test('cloud next stage draft uses only recent validated own report and never saves or grants rewards',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-30',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-30',stage_end:'2027-01-12',version:1,mode:'observe',target:7},pets:[]}};
   const m=(prior,recent)=>({prior,recent,delta:recent-prior}),metric=(prior,recent)=>({...m(prior,recent),prior_n:3,recent_n:3}),range=(a,b,c,d,overlap)=>({prior:{min:a,max:b},recent:{min:c,max:d},overlap});
   window.cfMockReview={revision:1,action:'continue',awarded:true,report:{rule_version:1,stage_start:'2026-12-16',stage_end:'2026-12-29',goal_mode:'observe',goal_version:1,goal_target:7,care_days:7,rest_days:2,special_days:0,met:true,trend_available:true,metrics:{weight:metric(160,158),fat:metric(25,24),muscle:metric(32,32),water:metric(51,50),sleep:metric(7,7)},joint:{rule_version:1,prior_n:3,recent_n:3,inconsistent:0,ready:true,metrics:{weight:m(160,158),fat:m(25,24),muscle:m(32,32),fatMass:m(20,18.96)},spread:{fatMass:range(19,21,18,20,true),muscle:range(31,33,31,33,true)},water:{prior_n:3,recent_n:3,prior:51,recent:50}}}};
   window.cfMockRecovery={server_day:'2026-12-30',revision:0,recovery:false,protected:false};
 });
 await page.goto('/');await openTool(page,'garden');
 const panel=page.locator('#cloudStageDraftPanel'),draft=page.locator('#cloudStageDraftText'),apply=page.locator('#cloudStageDraftApply'),stage=page.locator('#cloudReviewStage'),read=page.locator('#cloudReviewRead'),mode=page.locator('#cloudStageMode'),target=page.locator('#cloudStageTarget');
 await expect(read).toBeVisible();await expect(panel).toBeHidden();await expect(apply).toBeDisabled();
 const local=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2')),before=await page.evaluate(()=>JSON.stringify(window.cfMockSnapshot));
 await read.click();await expect(draft).toContainText('今日恢复状态尚未核对');await expect(apply).toBeEnabled();
 await expect(page.locator('#cloudStageEvidenceText')).toContainText('观察范围重叠');
 await expect(page.locator('#cloudStageEvidenceText')).toContainText('不是医学安全认证');
 await target.fill('5');await apply.click();await expect(mode).toHaveValue('maintain');await expect(target).toHaveValue('5');
 await expect(page.locator('#cloudPetActionStatus')).toContainText('需本人主动保存');
 await page.locator('#cloudRecoveryRead').click();await expect(draft).toContainText('可继续观察');await apply.click();await expect(mode).toHaveValue('observe');
 await page.evaluate(()=>{window.cfMockRecovery.protected=true});await page.locator('#cloudRecoveryRead').click();
 await expect(draft).toContainText('优先恢复');await apply.click();await expect(mode).toHaveValue('recover');
 await page.evaluate(()=>{window.cfMockRecovery.protected=false;window.cfOriginalDraftReview=JSON.stringify(window.cfMockReview);const j=window.cfMockReview.report.joint;j.metrics.fatMass={prior:20,recent:22,delta:2};j.spread.fatMass={prior:{min:19,max:21},recent:{min:21.5,max:23},overlap:false}});
 await page.locator('#cloudRecoveryRead').click();await read.click();await expect(draft).toContainText('阶段读数需要复核');await apply.click();await expect(mode).toHaveValue('maintain');
 await expect(page.locator('#cloudStageEvidenceText')).toContainText('后段读数范围高于前段');
 await page.screenshot({path:test.info().outputPath('cloud-next-stage-draft.png'),fullPage:true});
 await page.evaluate(()=>{window.cfMockReview=JSON.parse(window.cfOriginalDraftReview);delete window.cfMockReview.report.joint.spread;delete window.cfMockReview.report.joint.water});
 await read.click();await expect(draft).toContainText('证据不足');await apply.click();await expect(mode).toHaveValue('maintain');
 await page.evaluate(()=>{window.cfMockReview=JSON.parse(window.cfOriginalDraftReview)});
 await stage.selectOption('2026-12-02');await expect(panel).toBeHidden();await expect(apply).toBeDisabled();
 await expect(page.locator('#cloudStageEvidencePanel')).toBeHidden();await expect(page.locator('#cloudStageEvidenceText')).toBeEmpty();
 await stage.selectOption('2026-12-16');await expect(panel).toBeHidden();
 await page.evaluate(()=>{window.cfMockReview.report.joint.metrics.muscle.delta=8});
 await read.click();await expect(page.locator('#cloudReviewStatus')).toContainText('暂不可用');await expect(panel).toBeHidden();await expect(page.locator('#cloudStageEvidencePanel')).toBeHidden();
 expect(await page.evaluate(()=>JSON.stringify(window.cfMockSnapshot))).toBe(before);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(local);
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(n=>['cf_game_snapshot','cf_stage_review_preview','cf_daily_recovery_status'].includes(n)))).toBe(true);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('shared stage evidence distinguishes personal direction and uncertain composition without rewards',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const outcomes=await page.evaluate(()=>{
  const m=(prior,recent)=>({prior,recent,delta:recent-prior}),r=(a,b,c,d,overlap)=>({prior:{min:a,max:b},recent:{min:c,max:d},overlap});
  const input={mode:'observe',met:true,quality:true,paired:{ready:true,priorN:3,recentN:3,metrics:{fatMass:m(20,18),muscle:m(32,32)},spread:{fatMass:r(19.5,20.5,17.5,18.5,false),muscle:r(31,33,31,33,true)},water:{priorN:3,recentN:3,prior:51,recent:50}}};
  const decide=f=>{const v=JSON.parse(JSON.stringify(input));f(v);const before=JSON.stringify(v),result=stageEvidenceAssessment(v);if(JSON.stringify(v)!==before)throw Error('mutated input');return result};
  return [
    decide(()=>{}),decide(v=>v.quality=false),decide(v=>v.paired.ready=false),decide(v=>delete v.paired.spread),decide(v=>v.paired.water.prior=null),
    decide(v=>{v.paired.metrics.muscle=m(32,31)}),decide(v=>{v.paired.spread.fatMass=r(18,21,17,20,true)}),
    decide(v=>{v.paired.metrics.fatMass=m(20,22);v.paired.spread.fatMass=r(19,21,21.5,23,false)}),
    decide(v=>{v.paired.spread.fatMass.overlap=true}),decide(v=>v.mode='recover'),decide(v=>{v.mode='maintain';v.met=false}),decide(v=>v.mode='invalid')
  ];
 });
 expect(outcomes.map(x=>x?.state||null)).toEqual(["direction","review","insufficient","insufficient","insufficient","review","uncertain","review","insufficient","direction","direction",null]);
 expect(outcomes[0].text).toContain('仍不能证明真实减脂或肌肉保护');
 expect(outcomes[9].text).toContain('此方向不要求体重或体脂下降');
 expect(outcomes[10].text).toContain('不必补打卡');
 expect(await page.evaluate(()=>stageNextPlan({goal:{mode:'observe'},met:true,composition:{excluded:0,duplicates:0,inconsistent:0},trend:{paired:{ready:true,metrics:{muscle:{delta:0}},water:{priorN:3,recentN:3,prior:51,recent:50}}}},false,'maintain').mode)).toBe('maintain');
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'))||pet;
  s.stageGoals={...s.stageGoals,'男方|2026-12-30':{mode:'maintain',target:5,version:1},'女方|2026-12-16':{mode:'recover',target:7,version:1}};
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
  healthRewardRows=['16','17','18','23','24','25'].map((d,i)=>({who:'男方',date:'2026-12-'+d,weight:160,fat:i<3?25:23,muscle:32,water:51}));
  drawStage();
 });
 await page.locator('#stagePeriod').selectOption('2026-12-16');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await expect(page.locator('#stageEvidenceText')).toContainText('后段读数范围低于前段');
 await expect(page.locator('#stageEvidenceText')).toContainText('不是医学安全认证');
 await expect(page.locator('#stageDraftText')).toContainText('健康维持');
 await page.screenshot({path:test.info().outputPath('stage-evidence-assessment.png'),fullPage:true});
 await selectRecordMember(page,'女方');
 await expect(page.locator('#stageEvidenceText')).toContainText('此方向不要求体重或体脂下降');
 await expect(page.locator('#stageEvidenceText')).toContainText('无需额外称重');
 await page.locator('#stagePeriod').selectOption('2026-12-02');
 await expect(page.locator('#stageEvidenceText')).not.toContainText('休息与恢复');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('stage habit evidence distinguishes categories, excludes invalid events and preserves review snapshots',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('cf-love-pet-v2'))||pet;
  s.habits={};s.claimed=[];s.stageGoals={};s.stageReviews={};s.stageReviewHistory={};
  const add=(who,day,kind,claimed=true)=>{const e=healthHabitEvent(who,day,kind,day);s.habits[e.key]=e;if(claimed)s.claimed.push(e.key)};
  add('男方','2026-12-02','meal');add('男方','2026-12-02','movement');add('男方','2026-12-03','rest');add('男方','2026-12-04','sleep');
  add('男方','2026-12-05','meal',false);add('男方','2026-12-17','meal');add('男方','2026-12-16','rest');
  add('女方','2026-12-03','meal');add('女方','2026-12-03','sleep');add('男方','2026-12-01','sleep');
  s.habits.fake={who:'男方',day:'2026-12-05',kind:'rest',slot:'activity'};s.claimed.push('fake');
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));drawStage();
 });
 const current=page.locator('#stageHabitEvidenceCurrent'),completed=page.locator('#stageHabitEvidenceCompleted');
 await expect(current).toContainText('已记录 1 日：均衡饮食 0 日 · 计划内活动 0 日 · 主动恢复 1 日');
 await expect(completed).toContainText('已记录 3 日：均衡饮食 1 日 · 计划内活动 1 日 · 主动恢复 1 日 · 睡眠照护 1 日');
 await expect(page.locator('#stageSummary')).toContainText('健康日 2/7');
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 await page.locator('#saveStageReview').click();
 const key='stage-review|男方|2026-12-02';
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(saved.stageReviews[key].habitEvidence).toEqual({rule:1,recordedDays:3,mealDays:1,movementDays:1,restDays:1,sleepDays:1});
 for(const field of ['coins','food','careTokens','claimed','ledger','owned'])expect(saved[field]).toEqual(before[field]);
 await page.locator('#saveStageReview').click();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem('cf-love-pet-v2')).stageReviewHistory[key].length,key)).toBe(1);
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('cf-love-pet-v2')),e=healthHabitEvent('男方','2026-12-04','meal','2026-12-04');
  s.habits[e.key]=e;s.claimed.push(e.key);localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));drawStage();
 });
 await expect(completed).toContainText('均衡饮食 2 日');
 await page.locator('#stageHistory summary').click();
 await expect(page.locator('#stageHistoryList')).toContainText('均衡饮食 1 日');
 await page.screenshot({path:test.info().outputPath('stage-habit-evidence.png'),fullPage:true});
 await selectRecordMember(page,'女方');
 await expect(completed).toContainText('已记录 1 日：均衡饮食 1 日 · 计划内活动 0 日 · 主动恢复 0 日 · 睡眠照护 1 日');
 await expect(current).toContainText('已记录 0 日');
 await selectRecordMember(page,'男方');
 await expect(completed).toContainText('不要求补打卡');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('cloud stage habit evidence is bounded, historically preserved and read-only',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-18',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:1,mode:'observe',target:7},pets:[]}};
   const habits={rule_version:1,recorded_days:3,meal_days:2,movement_days:1,rest_days:1,sleep_days:1};
   window.cfGoodHabits=habits;
   window.cfMockStageProgress={rule_version:1,server_day:'2026-12-18',stage:{stage_start:'2026-12-16',stage_end:'2026-12-29',elapsed_days:3,goal_mode:'observe',goal_target:7,goal_version:1,care_days:2,rest_days:1,met:false,habit_evidence:{...habits}}};
   const absent={prior_n:0,recent_n:0,prior:null,recent:null,delta:null};
   const report={rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:2,rest_days:1,special_days:0,met:false,trend_available:false,metrics:{weight:absent,fat:absent,muscle:absent,water:absent,sleep:absent}};
   window.cfMockReview={revision:2,action:'recover',awarded:true,report:{...report,habit_evidence:{...habits}}};
   window.cfMockStageArchive={'2026-12-02':{stage_start:'2026-12-02',latest_revision:2,earliest_revision:1,history_complete:true,versions:[{revision:1,action:'continue',awarded:false,reviewed_at:'2026-12-16T08:00:00Z',report},{revision:2,action:'recover',awarded:true,reviewed_at:'2026-12-17T08:00:00Z',report:{...report,habit_evidence:{...habits,meal_days:1,sleep_days:2}}}]}};
 });
 await page.goto('/');await openTool(page,'garden');
 const progress=page.locator('#cloudStageProgressRead'),status=page.locator('#cloudStageProgressStatus'),habits=page.locator('#cloudStageProgressHabits');
 const read=page.locator('#cloudReviewRead'),form=page.locator('#cloudReviewForm'),metrics=page.locator('#cloudReviewMetrics');
 const archive=page.locator('#cloudStageArchiveRead'),list=page.locator('#cloudStageArchiveList');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await progress.click();await expect(habits).toContainText('均衡饮食 2 日 · 计划内活动 1 日 · 主动恢复 1 日 · 睡眠照护 1 日');
 await expect(habits).toContainText('不要求补打卡');
 for(const fault of [{recorded_days:4},{rest_days:0},{movement_days:3},{meal_days:1.5},{rule_version:2},{meal_days:0,sleep_days:0}]){
   await page.evaluate(f=>{window.cfMockStageProgress.stage.habit_evidence={...window.cfGoodHabits,...f}},fault);
   await progress.click();await expect(status).toContainText('不视为零进度');await expect(habits).toBeEmpty();
 }
 await page.evaluate(()=>{delete window.cfMockStageProgress.stage.habit_evidence});
 await progress.click();await expect(habits).toContainText('旧版报告未提供');
 await page.evaluate(()=>{window.cfMockStageProgress.stage.habit_evidence={...window.cfGoodHabits}});
 await progress.click();await expect(habits).toContainText('均衡饮食 2 日');
 await read.click();await expect(form).toBeVisible();await expect(metrics).toContainText('主动恢复 1 日');
 await page.evaluate(()=>{window.cfMockReview.report.habit_evidence=null});
 await read.click();await expect(form).toBeHidden();await expect(metrics).toBeEmpty();await expect(page.locator('#cloudReviewStatus')).toContainText('暂不可用');
 await page.evaluate(()=>{window.cfMockReview.report.habit_evidence={...window.cfGoodHabits}});
 await read.click();await expect(form).toBeVisible();
 await archive.click();await expect(list.locator('li')).toHaveCount(2);
 await list.locator('summary').first().click();await expect(list.locator('li').first()).toContainText('均衡饮食 1 日');
 await list.locator('summary').nth(1).click();await expect(list.locator('li').nth(1)).toContainText('旧版报告未提供当时习惯分类');
 await page.screenshot({path:test.info().outputPath('cloud-stage-habit-evidence.png'),fullPage:true});
 await page.evaluate(()=>{window.cfMockStageArchive['2026-12-02'].versions[1].report.habit_evidence.rest_days=9});
 await archive.click();await expect(list).toBeEmpty();await expect(page.locator('#cloudStageArchiveStatus')).toContainText('不视为空历史');
 await page.locator('#cloudPetRefresh').click();await expect(habits).toBeEmpty();await expect(metrics).toBeEmpty();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(x=>['cf_game_snapshot','cf_current_stage_progress','cf_stage_review_preview','cf_stage_review_history'].includes(x)))).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('historical prize draft has exact band boundaries and never settles a competition',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=race]').click();await openLegacyAssessment(page);
 const result=await page.evaluate(()=>{
   const points=[0,2,2.001,5,5.001,10,10.001,15,15.001,20,20.001,25,25.001,30,30.001,100];
   return {small:points.map(x=>draftPrizeAmount(300,x)),large:points.map(x=>draftPrizeAmount(700,x)),
      invalid:[-1,101,NaN,Infinity,null,'3',undefined].map(x=>draftPrizeAmount(300,x)),invalidBase:draftPrizeAmount(301,10)};
 });
 expect(result.small).toEqual([0,0,240,240,270,270,300,300,360,360,420,420,480,480,600,600]);
 expect(result.large).toEqual([0,0,560,560,630,630,700,700,840,840,980,980,1120,1120,1400,1400]);
 expect(result.invalid).toEqual(Array(7).fill(null));expect(result.invalidBase).toBeNull();
 const before=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 const draft=page.locator('#draftPrizeRules');
 await draft.locator('summary').click();
 await expect(draft).toContainText('尚待最终确认');
 await expect(draft).toContainText('不能直接代入奖金表');
 await expect(draft.locator('tbody tr')).toHaveCount(8);
 await expect(draft.locator('tbody tr').last()).toContainText('¥1400');
 await expect(draft).toContainText('目前不计算胜负、不付款、不改变宠物资源');
 await expect(page.locator('[data-race-round="grand"]')).toContainText('尚未结算');
 await page.screenshot({path:test.info().outputPath('historical-prize-draft.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 expect(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()))).toBe(before);
 await page.locator('#dailyJudgeDate').fill('2026-12-06');
 await expect(draft).toHaveCount(1);
 await expect(page.locator('[data-race-round="small-1"]')).toContainText('尚未结算');
});


test('local habit ledger rejects forged rewards and partial-history replay without mutation',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();
 const result=await page.evaluate(()=>{
  const today='2026-12-06',who='男方',seed=structuredClone(readLove('pet-v2',null)||pet);
  const make=(kind='meal',day=today,member=who)=>healthHabitEvent(member,day,kind,day);
  const rejected=[];
  const reject=(change,event,rows=[],special=false)=>{
   const s=structuredClone(seed);change(s);const before=JSON.stringify(s);
   rejected.push(!applyHealthHabit(s,event,today,rows,special)&&before===JSON.stringify(s));
  };
  for(const patch of [{coins:99},{xp:999},{food:5},{key:'forged'},{slot:'sleep'},{label:'forged'},{who:'未知'},{planVersion:-1},{planVersion:99}])reject(()=>{}, {...make(),...patch});
  reject(()=>{},make('meal','2026-12-07'));
  reject(s=>s.claimed.push(make().key),make());
  reject(s=>{s.habits??={};s.habits[make().key]={legacy:true}},make());
  reject(s=>s.ledger.push({key:make().key}),make());
  reject(s=>{s.coins=Number.MAX_SAFE_INTEGER},make());
  reject(s=>{s.owned[s.active].xp=-1},make());
  reject(s=>setDailySafetyChoice(s,who,today,'rest',today),make('movement'));
  reject(s=>saveCarePlan(s,who,'recovery',today,today),make('movement'));
  reject(s=>saveStageGoal(s,who,'recover',7,today),make('movement'));
  reject(()=>{},make('movement'),[{who,date:today,unwell:true}]);
  reject(()=>{},make('movement'),[],true);
  const a=structuredClone(seed),b=structuredClone(seed);
  const rest=applyHealthHabit(a,make('rest'),today),move=applyHealthHabit(b,make('movement'),today);
  const prior=JSON.stringify(a),repeat=applyHealthHabit(a,make('movement'),today);
  const equal=a.coins===b.coins&&a.food===b.food&&a.owned[a.active].xp===b.owned[b.active].xp;
  return {rejected,rest,move,repeat,unchanged:prior===JSON.stringify(a),equal,
    other:applyHealthHabit(a,make('rest',today,'女方'),today),resource:a.coins-seed.coins,xp:a.owned[a.active].xp-seed.owned[seed.active].xp};
 });
 expect(result.rejected).toEqual(Array(20).fill(true));
 expect(result).toMatchObject({rest:true,move:true,repeat:false,unchanged:true,equal:true,other:true,resource:2,xp:4});
 // A legacy ledger-only entry blocks the button and survives reload, without repairing or minting balances.
 await selectRecordMember(page,'男方');
 await page.evaluate(()=>{
  const s=structuredClone(readLove('pet-v2',null)||pet),day=petDay(),event=healthHabitEvent('男方',day,'meal',day);
  s.ledger.push({day,label:'旧记录',coins:1,food:1,key:event.key,pet:s.active});
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=check]').click();await selectRecordMember(page,'男方');
 await expect(page.locator('[data-habit=meal]')).toBeDisabled();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>document.querySelector('[data-habit=meal]').onclick());
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await expect(page.locator('[data-habit=rest]')).toBeEnabled();
 await page.screenshot({path:test.info().outputPath('habit-ledger-replay-protection.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('measurement and milestone credits reject legacy replay and unsafe balances',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
 const today='2026-12-16',who='男方',seed=JSON.parse(JSON.stringify(readLove('pet-v2',null)||pet));
 const row={who,date:'2026-12-05',weight:'160',fat:'25',unwell:true};
const key=who+'|'+row.date,rejected=[],clone=s=>JSON.parse(JSON.stringify(s));
const reject=(change,r=row)=>{const s=clone(seed);change(s);const before=JSON.stringify(s);rejected.push(!applyMeasurementCredit(s,r,today)&&JSON.stringify(s)===before)};
reject(s=>s.claimed.push(key));reject(s=>s.ledger.push({key}));
reject(s=>{s.coins=Number.MAX_SAFE_INTEGER});reject(s=>{s.food=-1});reject(s=>{s.owned[s.active].xp=Number.MAX_SAFE_INTEGER});
reject(s=>{s.coins='2'});reject(s=>{s.ledger=null});reject(s=>{}, {...row,date:'2026-12-17'});
reject(s=>{}, {...row,fat:99});reject(s=>{}, {...row,who:'未知'});
const s=clone(seed),first=applyMeasurementCredit(s,row,today),beforeReplay=JSON.stringify(s),replay=applyMeasurementCredit(s,{...row,weight:'150'},today),unchanged=JSON.stringify(s)===beforeReplay,other=applyMeasurementCredit(s,{...row,who:'女方'},today);
const totals=[s.coins-seed.coins,s.food-seed.food,s.owned[s.active].xp-seed.owned[seed.active].xp];
const stage=clone(seed);
for(let i=2;i<=8;i++){const day='2026-12-0'+i;applyHealthHabit(stage,healthHabitEvent(who,day,'rest',day),today)}
stage.ledger.push({key:'care-milestone|男方|1'});
const beforeCare=JSON.stringify(stage),careBlocked=!claimCareMilestone(stage,who,today)&&beforeCare===JSON.stringify(stage);
const stageKey='stage-review|男方|2026-12-02';stage.ledger.push({key:stageKey});
const tokenBefore=stage.careTokens??0,rows=[],saved=saveStageReview(stage,rows,who,'2026-12-02','recover',today);
const reviewBlocked=assessStage(stage,rows,who,'2026-12-02',today).issued&&(stage.careTokens??0)===tokenBefore&&!stage.claimed.includes(stageKey);
const fresh=clone(stage);fresh.ledger=fresh.ledger.filter(e=>!['care-milestone|男方|1',stageKey].includes(e.key));fresh.careTokens=Number.MAX_SAFE_INTEGER;
const beforeOverflow=JSON.stringify(fresh),overflowBlocked=!claimCareMilestone(fresh,who,today)&&!saveStageReview(fresh,rows,who,'2026-12-02','adjust',today)&&JSON.stringify(fresh)===beforeOverflow;
fresh.careTokens=0;
const care=claimCareMilestone(fresh,who,today),review=saveStageReview(fresh,rows,who,'2026-12-02','adjust',today);
return {rejected,first,replay,unchanged,other,totals,careBlocked,saved,reviewBlocked,overflowBlocked,care,review,tokens:fresh.careTokens};
 });
 expect(result).toEqual({"rejected":[true,true,true,true,true,true,true,true,true,true],"first":true,"replay":false,"unchanged":true,"other":true,"totals":[2,2,10],"careBlocked":true,"saved":true,"reviewBlocked":true,"overflowBlocked":true,"care":true,"review":true,"tokens":2});
 await page.evaluate(()=>{
  const s=JSON.parse(JSON.stringify(readLove('pet-v2',null)||pet)),day=petDay();
  s.ledger.push({day,label:'旧体测奖励',coins:1,food:1,key:'男方|'+day,pet:s.active});
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=check]').click();await openBodyMeasurement(page);await selectRecordMember(page,'男方');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#weight').fill('160');await page.locator('#form button').click();
 await expect(page.locator('#status')).toHaveText('已保存');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await page.screenshot({path:test.info().outputPath('measurement-milestone-ledger-guard.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('local pet consumption uses fixed prices and refuses legacy duplicate debits',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 const result=await page.evaluate(()=>{
  const day=petDay(),code='1f430',other='1f431';
  const seed=()=>({active:code,owned:{[code]:{name:'合成兔',xp:30},[other]:{name:'合成猫',xp:30}},coins:10,food:3,careTokens:2,claimed:[],ledger:[]});
  const rejected=[];
  const reject=(patch,item='scarf',c=code,d=day)=>{const s=seed();patch(s);const before=JSON.stringify(s);rejected.push(!applyLocalPetSpend(s,c,item,d)&&before===JSON.stringify(s))};
  reject(s=>s.coins='10');reject(s=>s.food=NaN);reject(s=>s.careTokens=-1);reject(s=>s.owned[code].xp=9);
  reject(s=>s.ledger=null);reject(s=>s.ledger.push({key:'spend|scarf|'+code}));reject(s=>s.ledger.push({label:'制作星光围巾',pet:code,key:''}));reject(s=>s.claimed.push('spend|scarf|'+code));
  reject(s=>s.ledger.push({label:'小屋装饰',pet:other}),'decor');reject(s=>s.ledger.push({label:'旅行车票',pet:code,day}),'trip');
  reject(s=>s.owned[code].tripDay='2026-12-07','trip');reject(s=>s.ledger.push({key:'keepsake|'+code}),'keepsake');
  reject(s=>{},'treat',other);reject(s=>{},'bad');reject(s=>{},'trip',code,'2026-02-30');reject(s=>s.food=0,'treat');reject(s=>s.coins=2,'decor');
  const s=seed(),scarf=applyLocalPetSpend(s,code,'scarf',day),scarfReplay=applyLocalPetSpend(s,code,'scarf',day);
  const decor=applyLocalPetSpend(s,code,'decor',day),decorReplay=applyLocalPetSpend(s,code,'decor',day);
  const trip=applyLocalPetSpend(s,code,'trip',day),tripReplay=applyLocalPetSpend(s,code,'trip',day);
  s.active=other;const otherTrip=applyLocalPetSpend(s,other,'trip',day);
  const treats=applyLocalPetSpend(s,other,'treat',day)&&applyLocalPetSpend(s,other,'treat',day);
  const keepsake=unlockCareKeepsake(s,day),keepsakeReplay=unlockCareKeepsake(s,day);
  return {rejected,scarf,scarfReplay,decor,decorReplay,trip,tripReplay,otherTrip,treats,keepsake,keepsakeReplay,coins:s.coins,food:s.food,tokens:s.careTokens,xp:[s.owned[code].xp,s.owned[other].xp],keys:s.ledger.map(e=>e.key),owned:[s.owned[code].wardrobe,s.owned[other].keepsake],decorated:s.decor};
 });
 expect(result.rejected).toEqual(Array(17).fill(true));
 expect(result).toMatchObject({scarf:true,scarfReplay:false,decor:true,decorReplay:false,trip:true,tripReplay:false,otherTrip:true,treats:true,keepsake:true,keepsakeReplay:false,coins:0,food:1,tokens:1,xp:[30,30],owned:[true,true],decorated:true});
 expect(result.keys.length).toBe(7);
 expect(new Set(result.keys).size).toBe(result.keys.length);
 await page.evaluate(()=>{
  const s=structuredClone(readLove('pet-v2',null)||pet);
  s.coins=10;s.food=0;s.careTokens=1;s.owned[s.active].xp=30;s.owned[s.active].wardrobe=false;s.owned[s.active].tripDay='';s.owned[s.active].keepsake=false;s.decor=false;
  for(const [label,coins,tokens] of [['制作星光围巾',-3,0],['旅行车票',-2,0],['小屋装饰',-3,0],['兑换成长纪念挂饰',0,-1]])s.ledger.push({day:petDay(),label,coins,food:0,tokens,key:'',pet:s.active});
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 for(const id of ['petWardrobe','petTrip','petDecor','petKeepsake']){
  await page.locator('#'+id).click();
  await expect(page.locator('#petMessage')).toContainText('未扣款');
  expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 }
 await page.locator('#petFeed').click();
 await expect(page.locator('#petFood')).toHaveText('零食 0');
 await expect(page.locator('#petCoins')).toHaveText('星星 10');
 await expect(page.locator('#petXp')).toHaveText('经验 30');
 await page.reload();await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await page.locator('#petWardrobe').click();
 await expect(page.locator('#petMessage')).toContainText('未扣款');
 await expect(page.locator('#petCoins')).toHaveText('星星 10');
 await page.screenshot({path:test.info().outputPath('local-consumption-replay-protection.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('voluntary travel destinations save independent postcards with a single debit',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 const rejected=await page.evaluate(()=>{
  const day=petDay(),code='1f430',other='1f431';
  const seed=()=>({active:code,owned:{[code]:{xp:30},[other]:{xp:30}},coins:8,food:0,claimed:[],ledger:[]});
  const out=[];
  for(const [patch,place,d,c] of [
   [s=>{},'unknown',day,code],[s=>{},'sea','2026-02-30',code],[s=>{},'sea',day,other],
   [s=>s.coins=1,'sea',day,code],[s=>s.owned[code].xp=29,'sea',day,code],
   [s=>s.owned[code].postcards={},'sea',day,code],
   [s=>s.owned[code].postcards=[{day,place:'sea'}],'sea',day,code],
   [s=>s.ledger.push({label:'旅行车票',pet:code,day}),'sea',day,code]
  ]){const s=seed();patch(s);const before=JSON.stringify(s);out.push(!applyLocalPetTravel(s,c,place,d)&&JSON.stringify(s)===before)}
  const s=seed();s.owned[code].postcards=[{day:'2026-12-05',place:'garden'}];
  const saved=applyLocalPetTravel(s,code,'sea',day);
  return {out,saved,cards:s.owned[code].postcards,coins:s.coins,xp:s.owned[code].xp,ledger:s.ledger.length};
 });
 expect(rejected).toEqual({out:Array(8).fill(true),saved:true,cards:[{day:'2026-12-05',place:'garden'},{day:'2026-12-06',place:'sea'}],coins:6,xp:30,ledger:1});
 await page.evaluate(()=>{
  const s=structuredClone(readLove('pet-v2',null)||pet);
  s.active='1f430';s.owned={'1f430':{name:'合成兔',xp:30,tripDay:'2026-12-05'},'1f431':{name:'合成猫',xp:30}};
  s.coins=6;s.food=0;s.ledger=[];s.claimed=[];
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await page.locator('#petPostcardPanel summary').click();
 await expect(page.locator('#petPostcardCount')).toHaveText('已收藏 0 张明信片');
 await page.locator('#petTripPlace').selectOption('sea');await page.locator('#petTrip').click();
 await expect(page.locator('#petPostcards')).toContainText('海边 明信片');
 await expect(page.locator('#petCoins')).toHaveText('星星 4');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#petTripPlace').selectOption('forest');await page.locator('#petTrip').click();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('#petSwitch').locator('..').locator('..').locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f431');
 await expect(page.locator('#petPostcardCount')).toHaveText('已收藏 0 张明信片');
 await page.locator('#petTripPlace').selectOption('forest');await page.locator('#petTrip').click();
 await expect(page.locator('#petPostcards')).toContainText('森林 明信片');
 await expect(page.locator('#petCoins')).toHaveText('星星 2');
 await expect(page.locator('#petXp')).toHaveText('经验 30');
 await page.reload();await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await page.locator('#petPostcardPanel summary').click();
 await expect(page.locator('#petPostcards')).toContainText('森林 明信片');
 await page.locator('#petSwitch').locator('..').locator('..').locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f430');
 await expect(page.locator('#petPostcards')).toContainText('海边 明信片');
 await expect(page.locator('#petPostcards')).not.toContainText('森林');
 await expect(page.locator('#petXp')).toHaveText('经验 30');
 await page.screenshot({path:test.info().outputPath('independent-travel-postcards.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('companion skills unlock only from individual health XP and free performances never spend or grow',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');
 expect(await page.evaluate(()=>[0,29,30,89,90,179,180,-1,30.5,'180'].map(xp=>availableCompanionSkills({xp}).length))).toEqual([0,0,1,1,2,2,3,0,0,0]);
 await page.evaluate(()=>{
  const s=structuredClone(readLove('pet-v2',null)||pet);
  s.active='1f430';s.owned={'1f430':{name:'合成兔',xp:28},'1f431':{name:'合成猫',xp:180,memories:{hug:{first:'2026-12-02',last:'2026-12-03'}}}};
  s.coins=0;s.food=0;s.ledger=[];s.claimed=[];s.habits={};
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await openTool(page,'garden');
 await page.locator('#petSkillPanel summary').click();
 await expect(page.locator('#petPerform')).toBeDisabled();
 await expect(page.locator('#petSkillList')).toContainText('花园问候 · 需要 30 健康经验');
 await page.locator('#petFeed').click();await page.locator('#petCare').click();
 await expect(page.locator('#petXp')).toHaveText('经验 28');
 expect(await page.evaluate(()=>{const s=structuredClone(pet),b=JSON.stringify(s);return !chooseCompanionSkill(s,s.active,'greeting')&&!chooseCompanionSkill(s,'1f431','story')&&JSON.stringify(s)===b})).toBeTruthy();
 await page.locator('[data-tab=check]').click();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await page.locator('[data-tab=home]').click();await openTool(page,'garden');
 await expect(page.locator('#petXp')).toHaveText('经验 30');
 await expect(page.locator('#petSkillList')).toContainText('花园问候 · 已解锁');
 await page.locator('#petSignature').selectOption('greeting');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('#petPerform').click();await expect(page.locator('#petSkillFeedback')).toContainText('温柔的问候');
 await page.locator('#petPerform').click();
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('#petSwitch').locator('..').locator('..').locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f431');
 await expect(page.locator('#petSignature')).toHaveValue('');
 await page.locator('#petSignature').selectOption('story');await page.locator('#petPerform').click();
 await expect(page.locator('#petSkillFeedback')).toContainText('2026-12-02 的抱抱');
 await page.reload();await openTool(page,'garden');await page.locator('#petSkillPanel summary').click();
 await expect(page.locator('#petSignature')).toHaveValue('story');
 await page.locator('#petSwitch').locator('..').locator('..').locator('summary').click();
 await page.locator('#petSwitch').selectOption('1f430');
 await expect(page.locator('#petSignature')).toHaveValue('greeting');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('cf-love-pet-v2')));
 expect(saved.owned['1f430'].xp).toBe(30);expect(saved.owned['1f431'].xp).toBe(180);
 expect(saved.coins).toBe(1);expect(saved.food).toBe(0);expect(saved.ledger).toHaveLength(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('independent-companion-skills.png'),fullPage:true});
});


test('cloud pet skills are explicit, versioned, independently unlocked and resource neutral',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-03',coins:4,food:1,care:{tokens:2},pets:[
     {species:'1f430',display_name:'合成甲',profile_revision:0,xp:90,level:4,life_stage:'mature',scarf:false,keepsake:false},
     {species:'1f431',display_name:'合成乙',profile_revision:0,xp:0,level:1,life_stage:'young',scarf:false,keepsake:false}]}};
 });
 await page.goto('/');
 await openTool(page,'garden');
 const a=page.locator('.cloud-skills').first(),b=page.locator('.cloud-skills').nth(1);
 await expect(a.locator('.cloud-skills-read')).toBeEnabled();
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}));
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await a.locator('.cloud-skills-read').click();
 await expect(a.locator('.cloud-skills-status')).toContainText('尚未部署');
 await expect(a.locator('select')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockSkills={};window.cfMockSkillBad=true});
 await a.locator('.cloud-skills-read').click();
 await expect(a.locator('.cloud-skills-status')).toContainText('读取失败');
 await expect(a.locator('select')).toHaveCount(0);
 await page.evaluate(()=>{window.cfMockSkillBad=false});
 await a.locator('.cloud-skills-read').click();
 await expect(a.locator('select option')).toHaveCount(3);
 await expect(a.locator('.cloud-skills-perform')).toBeDisabled();
 await a.locator('select').selectOption('starlight');await a.locator('form button').click();
 await expect(a.locator('select')).toHaveValue('starlight');
 const calls=await page.evaluate(()=>window.cfMockRpcCalls.length);
 await a.locator('.cloud-skills-perform').click();
 await a.locator('.cloud-skills-perform').click();
 await expect(a.locator('.cloud-skills-status')).toContainText('免费文字反馈');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.length)).toBe(calls);
 await page.evaluate(()=>{const s=window.cfMockSkills['1f430'];s.signature_skill='greeting';s.revision++});
 await a.locator('select').selectOption('');await a.locator('form button').click();
 await expect(a.locator('.cloud-skills-status')).toContainText('另一设备已修改');
 await expect(a.locator('select')).toHaveValue('greeting');
 await page.evaluate(()=>{window.cfMockSkillLost=true});
 await a.locator('select').selectOption('');await a.locator('form button').click();
 await expect(a.locator('.cloud-skills-status')).toContainText('不会自动重试');
 await expect(a.locator('select')).toHaveValue('');
 await expect(a.locator('.cloud-skills-perform')).toBeDisabled();
 expect(await page.evaluate(()=>window.cfMockRpcCalls.slice(-2))).toEqual(['cf_set_pet_skill','cf_pet_skills']);
 await b.locator('.cloud-skills-read').click();
 await expect(b.locator('select option')).toHaveCount(1);
 await expect(b.locator('.cloud-skills-perform')).toBeDisabled();
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('cloud-pet-skills.png'),fullPage:true});
});


test('individual trend quality requires joint dates and hydration evidence without modifying health rewards',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
 await page.goto('/');await expect(page.locator('#latest')).toContainText('尚未打卡');await openTrend(page);
 const result=await page.evaluate(()=>{
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  const end=Date.parse(today+'T00:00:00Z');
  const rows=Array.from({length:14},(_,i)=>({who:'男方',date:new Date(end-(13-i)*86400000).toISOString().slice(0,10),weight:160,fat:25,muscle:30,water:50}));
  const key='cf-love-pet-v2',before=localStorage.getItem(key),initial=JSON.parse(JSON.stringify(pet)),state=r=>trendReviewQuality(assessHealthTrend(r,'男方',today)).state;
  const split=rows.map((r,i)=>({...r,muscle:i%7<3?30:'',fat:i%7>=3?25:''}));
  const partial=assessHealthTrend(split,'男方',today);
  const states=[state(rows),state(split),state(rows.map(r=>({...r,water:''}))),state(rows.map((r,i)=>i===0?{...r,muscle:79}:r)),state([...rows,rows[0]]),state(rows.map((r,i)=>i===0?{...r,unwell:true}:r))];
  const all=[...rows,...rows.map(r=>({...r,who:'女方',water:''}))];
  // Actual display/assessment must leave both durable and in-memory balances untouched.
  renderTrendRows(all);drawHealthReview();drawTrend();
  const unchanged=before===localStorage.getItem(key)&&JSON.stringify(initial)===JSON.stringify(pet);
  // Saved-record ingestion is allowed exactly one fixed credit per member/date.
  window.cfSetTrend(all);
  const creditedRaw=localStorage.getItem(key),credited=JSON.parse(creditedRaw);
  const newLedger=credited.ledger.slice(initial.ledger.length);
  const exactCredit={coins:credited.coins-initial.coins,food:credited.food-initial.food,xp:credited.owned[credited.active].xp-initial.owned[initial.active].xp,claims:credited.claimed.length-initial.claimed.length,ledger:newLedger.length,unique:new Set(newLedger.map(e=>e.key)).size,fixed:newLedger.every(e=>e.coins===1&&e.food===1&&e.xp===5)};
  // Reclassification, a different reading for the same dates, and a replay never award more.
  renderTrendRows(all.map(r=>({...r,weight:159,unwell:true})));drawHealthReview();
  const readOnlyAfterCredit=creditedRaw===localStorage.getItem(key)&&JSON.stringify(credited)===JSON.stringify(pet);
  window.cfSetTrend(all.map(r=>({...r,weight:159,unwell:true})));
  window.cfSetTrend(all);
  const replayUnchanged=creditedRaw===localStorage.getItem(key)&&JSON.stringify(credited)===JSON.stringify(pet);
  return {states,marginal:partial.review,paired:partial.paired.ready,unchanged,exactCredit,readOnlyAfterCredit,replayUnchanged};
 });
 expect(result).toEqual({states:['observe','insufficient','hydration','review','review','review'],marginal:true,paired:false,unchanged:true,exactCredit:{coins:28,food:28,xp:140,claims:28,ledger:28,unique:28,fixed:true},readOnlyAfterCredit:true,replayUnchanged:true});
 await expect(page.locator('#healthReview [data-trend-quality=observe]')).toContainText('仍不能证明真实减脂或肌肉保护');
 await expect(page.locator('#healthReview [data-trend-quality=hydration]')).toContainText('正常饮水，无需补称');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('joint-trend-quality.png'),fullPage:true});
});


test('stage reviews freeze joint quality and hydration evidence without changing health rewards',async({page})=>{
 await page.context().route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const result=await page.evaluate(()=>{
  const who='男方',start='2026-12-02',today='2026-12-16',key='stage-review|'+who+'|'+start;
  const rows=['02','03','04','09','10','11'].map(d=>({who,date:'2026-12-'+d,weight:160,fat:25,muscle:32,water:''}));
  const covered=rows.map(r=>({...r,water:55}));
  const clone=x=>JSON.parse(JSON.stringify(x));
  const initial=clone(readLove('pet-v2',null)||pet),raw=localStorage.getItem('cf-love-pet-v2'),state=clone(initial);
  applyHealthHabit(state,healthHabitEvent(who,start,'rest',start));
  const before=state.careTokens||0;
  saveStageReview(state,rows,who,start,'recover',today);
  const first=clone(state.stageReviews[key]),afterFirst=state.careTokens;
  const current=assessStage(state,covered,who,start,today);
  const unchanged=JSON.stringify(current.saved)===JSON.stringify(first);
  saveStageReview(state,covered,who,start,'recover',today);
  const second=clone(state.stageReviews[key]),versions=stageReviewVersions(state,key);
  const repeat=saveStageReview(state,covered,who,start,'recover',today);
  const bad=stageQualityHistoryText({rule:1,state:'observe',priorWaterN:2,recentWaterN:3});
  const legacy=stageQualityHistoryText(undefined);
  healthRewardRows=rows;drawStage();
  return {first:first.compositionQuality,firstAvailable:first.trendAvailable,second:second.compositionQuality,secondAvailable:second.trendAvailable,unchanged,versions:versions.map(v=>v.compositionQuality.state),grant:afterFirst-before,secondGrant:state.careTokens-afterFirst,repeat,bad,legacy,readOnly:raw===localStorage.getItem('cf-love-pet-v2')&&JSON.stringify(initial)===JSON.stringify(readLove('pet-v2',null)||pet)};
 });
 expect(result.first).toEqual({rule:1,state:'hydration',priorWaterN:0,recentWaterN:0});
 expect(result.second).toEqual({rule:1,state:'observe',priorWaterN:3,recentWaterN:3});
 expect(result.firstAvailable).toBe(false);expect(result.secondAvailable).toBe(true);
 expect(result.unchanged).toBe(true);expect(result.versions).toEqual(['hydration','observe']);
 expect(result.grant).toBe(1);expect(result.secondGrant).toBe(0);expect(result.repeat).toBe(false);
 expect(result.bad).toContain('暂不可读');expect(result.legacy).toContain('不用当前数据回填');expect(result.readOnly).toBe(true);
 await expect(page.locator('#stageTrend')).toContainText('当前联合质量：同日水分观察不足');
 await page.locator('#stageAction').selectOption('continue');await page.locator('#saveStageReview').click();
 await expect(page.locator('#stageTrend')).toContainText('当时联合质量：同日水分覆盖不足');
 await expect(page.locator('#stageTrend')).toContainText('当时同日水分样本：前7天 0 日 / 后7天 0 日');
 await page.evaluate(()=>{healthRewardRows=healthRewardRows.map(r=>({...r,water:55}));drawStage();});
 await expect(page.locator('#stageTrend')).toContainText('当前联合质量：同日联合样本及水分覆盖满足观察条件');
 await expect(page.locator('#stageTrend')).toContainText('当时联合质量：同日水分覆盖不足');
 await page.locator('#saveStageReview').click();
 await page.locator('#stageHistory summary').click();
 await expect(page.locator('#stageHistoryList')).toContainText('当时联合质量：同日水分覆盖不足');
 await expect(page.locator('#stageHistoryList')).toContainText('当时联合质量：满足观察条件');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await page.screenshot({path:test.info().outputPath('stage-quality-history.png'),fullPage:true});
});

test('stage evidence and draft require bounded same-day sample counts in both report formats',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const cases=await page.evaluate(()=>{
  const m=(prior,recent)=>({prior,recent,delta:recent-prior}),range=(a,b,c,d,overlap)=>({prior:{min:a,max:b},recent:{min:c,max:d},overlap});
  const base={mode:'observe',met:true,quality:true,paired:{ready:true,priorN:3,recentN:4,metrics:{fatMass:m(20,18),muscle:m(32,32)},spread:{fatMass:range(19,21,17,18.5,false),muscle:range(31,33,31,33,true)},water:{priorN:3,recentN:3,prior:51,recent:50}}};
  const cloud=v=>{for(const obj of [v.paired,v.paired.water]){obj.prior_n=obj.priorN;obj.recent_n=obj.recentN;delete obj.priorN;delete obj.recentN}};
  const mutations=[()=>{},cloud,v=>delete v.paired.priorN,v=>delete v.paired.water.recentN,v=>v.paired.water.priorN=2,v=>v.paired.water.recentN=5,v=>v.paired.recentN=8,v=>v.paired.water.priorN=3.5,v=>{cloud(v);v.paired.water.prior_n=2},v=>{cloud(v);v.paired.priorN=3},v=>v.paired.water.prior=0,v=>v.quality=false];
  return mutations.map(fn=>{const v=JSON.parse(JSON.stringify(base));fn(v);const snapshot=JSON.stringify(v);const state=stageEvidenceAssessment(v).state,guard=stageDraftEvidenceGuard(v);if(snapshot!==JSON.stringify(v))throw Error('input mutated');return {state,guarded:!!guard}});
 });
 expect(cases.map(x=>x.state)).toEqual(['direction','direction',...Array(9).fill('insufficient'),'review']);
 expect(cases.map(x=>x.guarded)).toEqual([false,false,...Array(10).fill(true)]);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
});


test('cloud stage marginal evidence rejects invalid units and deltas before confirmation',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
  window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:1,mode:'observe',target:7},pets:[]}};
  const m=(prior,recent)=>({prior_n:3,recent_n:3,prior,recent,delta:recent-prior});
  window.cfMockReview={revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:0,met:false,trend_available:false,metrics:{weight:m(160,158),fat:m(25,24),muscle:m(32,31),water:m(51,50),sleep:m(0,7)}}};
  window.cfMetricOriginal=JSON.stringify(window.cfMockReview);
 });
 await page.goto('/');await openTool(page,'garden');
 const read=page.locator('#cloudReviewRead'),form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus');
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),cloud:JSON.stringify(window.cfMockSnapshot)}));
 await read.click();await expect(form).toBeVisible();await expect(page.locator('#cloudReviewMetrics')).toContainText('体脂率：-1.0 个百分点');
 for(const fault of ['weight','fat','muscle','water','sleep','delta','type','coverage']){
  await page.evaluate(fault=>{
   window.cfMockReview=JSON.parse(window.cfMetricOriginal);
   const m=window.cfMockReview.report.metrics;
   if(fault==='weight')Object.assign(m.weight,{prior:601,delta:158-601});
   if(fault==='fat')Object.assign(m.fat,{recent:76,delta:51});
   if(fault==='muscle')Object.assign(m.muscle,{recent:0,delta:-32});
   if(fault==='water')Object.assign(m.water,{prior:0,delta:50});
   if(fault==='sleep')Object.assign(m.sleep,{recent:25,delta:25});
   if(fault==='delta')m.fat.delta=1;
   if(fault==='type')m.fat.prior='25';
   if(fault==='coverage')m.fat.prior_n=2;
  },fault);
  await read.click();await expect(status).toContainText('阶段报告暂不可用');await expect(form).toBeHidden();
  await expect(page.locator('#cloudReviewMetrics')).toBeEmpty();
  await form.evaluate(e=>e.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 }
 await page.evaluate(()=>{window.cfMockReview=JSON.parse(window.cfMetricOriginal);window.cfMockReview.report.metrics.sleep={prior_n:2,recent_n:3,prior:null,recent:null,delta:null}});
 await read.click();await expect(form).toBeVisible();await expect(page.locator('#cloudReviewMetrics')).toContainText('睡眠：样本不足');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(n=>['cf_game_snapshot','cf_stage_review_preview'].includes(n)))).toBe(true);
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),cloud:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 2');
 await page.screenshot({path:test.info().outputPath('cloud-stage-marginal-evidence.png'),fullPage:true});
});


test('cloud stage coverage rejects impossible distinct dates and joint inconsistency counts',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
  window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-16',coins:3,food:1,care:{tokens:2},stage_goal:{stage_start:'2026-12-16',stage_end:'2026-12-29',version:1,mode:'observe',target:7},pets:[]}};
  const m=(prior,recent)=>({prior_n:4,recent_n:4,prior,recent,delta:recent-prior}),j=(prior,recent)=>({prior,recent,delta:recent-prior});
  window.cfMockReview={revision:0,action:null,awarded:false,report:{rule_version:1,stage_start:'2026-12-02',stage_end:'2026-12-15',goal_mode:'observe',goal_version:1,goal_target:7,care_days:1,rest_days:1,special_days:1,met:false,trend_available:false,metrics:{weight:m(160,158),fat:m(25,24),muscle:m(32,31),water:m(51,50),sleep:m(7,7)},joint:{rule_version:1,prior_n:3,recent_n:4,inconsistent:1,ready:true,metrics:{weight:j(160,158),fat:j(25,24),muscle:j(32,31),fatMass:j(20,18.96)}}}};
  window.cfCoverageOriginal=JSON.stringify(window.cfMockReview);
 });
 await page.goto('/');await openTool(page,'garden');
 const read=page.locator('#cloudReviewRead'),form=page.locator('#cloudReviewForm'),status=page.locator('#cloudReviewStatus');
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),cloud:JSON.stringify(window.cfMockSnapshot)}));
 await read.click();await expect(form).toBeVisible();
 for(const fault of ['crossWeek','jointCount','legacyCoverage','date']){
  await page.evaluate(fault=>{
   window.cfMockReview=JSON.parse(window.cfCoverageOriginal);const r=window.cfMockReview.report;
   if(fault==='crossWeek'){r.metrics.weight.prior_n=7;r.metrics.sleep.recent_n=7}
   if(fault==='jointCount')r.joint.inconsistent=2;
   if(fault==='legacyCoverage'){delete r.joint;r.special_days=7}
   if(fault==='date')r.stage_end='2026-12-15T00:00:00Z';
  },fault);
  await read.click();await expect(status).toContainText('阶段报告暂不可用');await expect(form).toBeHidden();
  await expect(page.locator('#cloudReviewMetrics')).toBeEmpty();
  await form.evaluate(e=>e.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 }
 await page.evaluate(()=>{window.cfMockReview=JSON.parse(window.cfCoverageOriginal);window.cfMockReview.report.special_days=6});
 await read.click();await expect(form).toBeVisible();
 await expect(status).toContainText('特殊状态 6 天');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(n=>['cf_game_snapshot','cf_stage_review_preview'].includes(n)))).toBe(true);
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),cloud:JSON.stringify(window.cfMockSnapshot)}))).toEqual(before);
 await page.screenshot({path:test.info().outputPath('cloud-stage-coverage-boundary.png'),fullPage:true});
});


test('personal daily guidance follows individual recovery and distinguishes legacy reserved slots',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await page.goto('/');await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 const guide=page.locator('#dailyPersonalGuide');
 await expect(guide).toContainText('均衡习惯');
 await expect(guide).toContainText('不跳餐或刻意少吃');
 await expect(guide).toContainText('也可以休息');
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const checks=await page.evaluate(()=>{
  const day=petDay(),who='男方',s=structuredClone(readLove('pet-v2',null)||pet),key='habit|'+who+'|'+day+'|meal';
  const unchanged=JSON.stringify(s);const initial=personalDailyGuide(s,who,day,false);
  const noWrite=unchanged===JSON.stringify(s);
  s.ledger.push({key});const legacy=personalDailyGuide(s,who,day,false);
  const other=personalDailyGuide(s,'女方',day,false);
  saveCarePlan(s,who,'maintenance',day,day);
  const maintain=personalDailyGuide(s,who,day,false);
  saveStageGoal(s,who,'recover',7,day);
  const recover=personalDailyGuide(s,who,day,false);
  return {noWrite,initial:initial.items[0].state,legacy:legacy.items[0].state,other:other.items[0].state,maintain:maintain.mode,recover:recover.mode,unknown:personalDailyGuide(s,who,day,undefined).mode};
 });
 expect(checks).toEqual({noWrite:true,initial:'optional',legacy:'reserved',other:'optional',maintain:'健康维持',recover:'恢复优先',unknown:'恢复优先'});
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await page.locator('#dailySafetyRest').click();
 await expect(guide).toContainText('恢复优先');await expect(guide).toContainText('不要求运动');
 await expect(page.locator('[data-habit=movement]')).toBeDisabled();
 await openPriorHabits(page);await page.locator('[data-habit=rest]').click();
 await expect(guide).toContainText('已记录恢复');await expect(page.locator('#habitSummary')).toContainText('1/3');
 await selectRecordMember(page,'女方');
 await expect(guide).toContainText('均衡习惯');await openPriorHabits(page);await expect(page.locator('#habitSummary')).toContainText('0/3');
 await selectRecordMember(page,'男方');
 await page.evaluate(()=>{
  const s=structuredClone(readLove('pet-v2',null)||pet);
  s.ledger.push({key:'habit|男方|'+petDay()+'|meal'});
  localStorage.setItem('cf-love-pet-v2',JSON.stringify(s));
 });
 await page.reload();await page.locator('[data-tab=check]').click();await openHabitSettings(page);await selectRecordMember(page,'男方');
 await expect(guide).toContainText('已有历史名额，待核对');
 await expect(page.locator('#habitSummary')).toContainText('1 项历史名额待核对');
 await expect(page.locator('[data-habit=meal]')).toBeDisabled();
 const saved=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.evaluate(()=>drawHabits());expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(saved);
 await page.screenshot({path:test.info().outputPath('personal-daily-guide.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('cloud daily guidance is recovery-first and read-only with unknown credit evidence',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   window.cfMockSnapshot={data:{schema_version:1,server_day:'2026-12-04',coins:3,food:1,care:{tokens:0},daily_credits:[{slot:'meal',kind:'meal',species:null},{slot:'activity',kind:'rest',species:'1f430'}],stage_goal:{stage_start:'2026-12-02',stage_end:'2026-12-15',mode:'maintain',target:7,version:1},pets:[{species:'1f430',display_name:'合成兔',profile_revision:0,xp:2,level:1,life_stage:'young',scarf:false,keepsake:false}]}};
   window.cfMockRecovery={server_day:'2026-12-04',revision:0,recovery:false,protected:false};
 });
 await page.goto('/');await openTool(page,'garden');
 const panel=page.locator('#cloudDailyGuidance'),mode=page.locator('#cloudDailyGuidanceMode');
 await expect(panel).toBeVisible();await expect(mode).toContainText('待核对');
 await expect(panel).toContainText('服务端已记录：均衡饮食');
 await expect(panel).toContainText('服务端已记录：主动休息 / 恢复');
 await expect(panel).toContainText('尚无服务端记录');
 const local=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 const snapshot=await page.evaluate(()=>JSON.stringify(window.cfMockSnapshot));
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot']);
 await page.locator('#cloudRecoveryRead').click();await expect(mode).toContainText('维持与稳定');
 await expect(panel).toContainText('两者奖励等额');
 await page.evaluate(()=>{window.cfMockRecovery.protected=true;});
 await page.locator('#cloudRecoveryRead').click();await expect(mode).toContainText('主动恢复');
 await expect(panel).toContainText('暂停运动建议');
 await page.evaluate(()=>{window.cfMockRecoveryBad=true;});
 await page.locator('#cloudRecoveryRead').click();await expect(mode).toContainText('待核对');
 expect(await page.evaluate(()=>JSON.stringify(window.cfMockSnapshot))).toBe(snapshot);
 await page.evaluate(()=>{window.cfMockSnapshot.data.stage_goal.mode='recover';window.cfMockSnapshot.data.daily_credits.push({slot:'meal',kind:'meal',species:null});});
 await page.locator('#cloudPetRefresh').click();await expect(mode).toContainText('主动恢复');
 await expect(panel.getByText('今日记录待核对（不代表未完成）',{exact:true})).toHaveCount(3);
 await expect(panel).not.toContainText('尚无服务端记录');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 3 · 零食 1 · 星徽 0');
 expect(await page.evaluate(()=>window.cfMockRpcCalls.every(n=>['cf_game_snapshot','cf_daily_recovery_status'].includes(n)))).toBe(true);
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(local);
 await page.screenshot({path:test.info().outputPath('cloud-daily-guidance.png'),fullPage:true});
 await page.evaluate(()=>{window.cfMockSnapshot={error:{code:'PGRST202'}};});
 await page.locator('#cloudPetRefresh').click();await expect(panel).toHaveCount(0);
});


async function openMeasurementDetails(page){
 const selector=page.locator('.health-optional');
 if(await selector.getAttribute('open')===null)await selector.locator('summary').click();
}
async function openBodyMeasurement(page){
 const panel=page.locator('#bodyMeasurement');
 if(!await panel.isVisible())await page.locator('nav [data-tab=check]').click();
 if(await panel.getAttribute('open')===null)await panel.locator(':scope > summary').click();
}
async function openLegacyAssessment(page){
 const panel=page.locator('#legacyAssessment');
 if(await panel.getAttribute('open')===null)await panel.locator(':scope > summary').click();
}
async function selectRecordMember(page,member){
 const active=page.locator('#who:visible, #legacyHabitMember:visible');
 await active.selectOption(member);
}
async function openPriorHabits(page){
 await page.locator('nav [data-tab=history]').click();
 const prior=page.locator('.prior-habits');
 if(await prior.getAttribute('open')===null)await prior.locator(':scope > summary').click();
}
async function openHabitSettings(page){
 await openPriorHabits(page);
 const settings=page.locator('.habit-settings');
 if(await settings.getAttribute('open')===null)await settings.locator(':scope > summary').click();
}
async function openTrend(page){
 await page.locator('nav [data-tab=history]').click();
 await page.locator('[data-tab=trend]').click();
}
async function openTool(page,destination){
 const target=page.locator('[data-destination='+destination+']');
 if(!await target.isVisible()){
  const details=page.locator('.health-more');
  if(await details.getAttribute('open')===null)await details.locator('summary').click();
 }
 await target.click();
}
async function openMealTools(page){
 await page.locator('[data-tab=home]').click();
 const details=page.locator('.health-more');
 if(await details.getAttribute('open')===null)await details.locator('summary').click();
 await page.locator('[data-destination=meals]').click();
}
test('four-person household menu aggregates ingredients, persists choices without health rewards',async({page})=>{
 await page.goto('/');await openMealTools(page);
 const panel=page.locator('#familyMealCard'),shopping=page.locator('#familyMealShopping');
 await expect(panel).toBeVisible();await expect(shopping.getByText('大米 560 克',{exact:true})).toBeVisible();await expect(shopping.getByText('鸡蛋 8 个',{exact:true})).toBeVisible();
 const before=await page.evaluate(()=>({pet:localStorage.getItem('cf-love-pet-v2'),calls:window.cfMockRpcCalls||[]}));
 await panel.locator('#familyMeal-lunch').selectOption('tofu');await panel.locator('#familyMeal-dinner').selectOption('noodles');
 await expect(shopping.getByText('小白菜 1100 克',{exact:true})).toBeVisible();await expect(shopping.getByText('鸡蛋 8 个',{exact:true})).toBeVisible();await expect(shopping.getByText(/去骨鱼肉/)).toHaveCount(0);
 await panel.locator('summary').last().click();await expect(panel).toContainText('鸡肉中心74°C');
 expect(await page.evaluate(()=>({pet:localStorage.getItem('cf-love-pet-v2'),calls:window.cfMockRpcCalls||[]}))).toEqual(before);
 await page.reload();await openMealTools(page);await expect(panel.locator('#familyMeal-lunch')).toHaveValue('tofu');await expect(panel.locator('#familyMeal-dinner')).toHaveValue('noodles');
 await panel.locator('#familyMealReset').click();await expect(shopping.getByText('大米 560 克',{exact:true})).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('cf-family-meals-v1','{broken'));await page.reload();await openMealTools(page);await expect(panel.locator('#familyMeal-dinner')).toHaveValue('fish');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before.pet);
 await panel.locator('summary').first().click();await panel.screenshot({path:test.info().outputPath('four-person-menu.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('optional weekly household template aggregates only saved days and preserves the daily menu',async({page})=>{
 await page.goto('/');await openMealTools(page);
 const panel=page.locator('#familyWeekPanel'),shopping=page.locator('#familyWeekShopping'),day=page.locator('#familyWeekDay');
 const before=await page.evaluate(()=>({pet:localStorage.getItem('cf-love-pet-v2'),daily:localStorage.getItem('cf-family-meals-v1'),calls:window.cfMockRpcCalls||[]}));
 await expect(panel).toBeVisible();await expect(panel.locator('#familyWeekTotal')).toContainText('0/7');
 await expect(shopping.locator('li')).toHaveCount(0);await expect(panel.locator('#familyWeekLoad')).toBeDisabled();
 await panel.locator('#familyWeekSave').click();await expect(shopping.getByText('大米 560 克',{exact:true})).toBeVisible();
 await expect(panel.locator('#familyWeekTotal')).toContainText('1/7');
 expect(await page.evaluate(()=>localStorage.getItem('cf-family-meals-v1'))).toBe(before.daily);
 await page.locator('#familyMeal-lunch').selectOption('tofu');await page.locator('#familyMeal-dinner').selectOption('noodles');
 await day.selectOption('tue');await panel.locator('#familyWeekSave').click();
 await expect(panel.locator('#familyWeekTotal')).toContainText('2/7');
 await expect(shopping.getByText('大米 880 克',{exact:true})).toBeVisible();
 await expect(shopping.getByText('鸡蛋 16 个',{exact:true})).toBeVisible();
 await expect(shopping.getByText('小白菜 1500 克',{exact:true})).toBeVisible();
 const saved=await page.evaluate(()=>localStorage.getItem('cf-family-week-v1'));
 await panel.locator('#familyWeekSave').click();expect(await page.evaluate(()=>localStorage.getItem('cf-family-week-v1'))).toBe(saved);
 await day.selectOption('mon');await panel.locator('#familyWeekLoad').click();
 await expect(page.locator('#familyMeal-dinner')).toHaveValue('fish');
 expect(await page.evaluate(()=>localStorage.getItem('cf-family-week-v1'))).toBe(saved);
 await page.reload();await openMealTools(page);
 await expect(panel.locator('#familyWeekTotal')).toContainText('2/7');await day.selectOption('tue');
 await panel.locator('#familyWeekRemove').click();await expect(panel.locator('#familyWeekTotal')).toContainText('1/7');
 await expect(page.locator('#familyMeal-dinner')).toHaveValue('fish');
 await expect(shopping.getByText('大米 560 克',{exact:true})).toBeVisible();
 await page.evaluate(()=>localStorage.setItem('cf-family-week-v1',JSON.stringify({mon:{breakfast:'oats',lunch:'chicken',dinner:'fish'},tue:{breakfast:'bad',lunch:'tofu',dinner:'noodles'},other:{breakfast:'oats',lunch:'chicken',dinner:'fish'}})));
 await page.reload();await openMealTools(page);await expect(panel.locator('#familyWeekTotal')).toContainText('1/7');
 await expect(panel.locator('#familyWeekOverview')).toContainText('星期二：未安排');
 await day.selectOption('tue');await expect(panel.locator('#familyWeekLoad')).toBeDisabled();
 expect(await page.evaluate(()=>({pet:localStorage.getItem('cf-love-pet-v2'),calls:window.cfMockRpcCalls||[]}))).toEqual({pet:before.pet,calls:before.calls});
 await panel.screenshot({path:test.info().outputPath('four-person-week-template.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('weekly grocery batch selection is read-only and counts each saved day once',async({page})=>{
 await page.goto('/');await openMealTools(page);
 const panel=page.locator('#familyWeekPanel'),shopping=page.locator('#familyWeekShopping'),day=page.locator('#familyWeekDay');
 const mon=panel.locator('#familyWeekBatch-mon'),tue=panel.locator('#familyWeekBatch-tue'),wed=panel.locator('#familyWeekBatch-wed');
 await expect(mon).toBeDisabled();await expect(panel.locator('#familyWeekBatchAll')).toBeDisabled();
 await panel.locator('#familyWeekSave').click();await expect(mon).toBeChecked();
 await page.locator('#familyMeal-lunch').selectOption('tofu');await page.locator('#familyMeal-dinner').selectOption('noodles');
 await day.selectOption('tue');await panel.locator('#familyWeekSave').click();
 await expect(tue).toBeChecked();await expect(wed).toBeDisabled();
 await expect(shopping.getByText('大米 880 克',{exact:true})).toBeVisible();
 const snapshot=()=>page.evaluate(()=>({week:localStorage.getItem('cf-family-week-v1'),daily:localStorage.getItem('cf-family-meals-v1'),pet:localStorage.getItem('cf-love-pet-v2'),calls:window.cfMockRpcCalls||[]}));
 const before=await snapshot();
 await mon.uncheck();await expect(shopping.getByText('大米 320 克',{exact:true})).toBeVisible();
 await expect(shopping.getByText(/去骨鱼肉/)).toHaveCount(0);
 await expect(panel.locator('#familyWeekTotal')).toContainText('2/7');
 await expect(panel.locator('#familyWeekBatchSummary')).toContainText('本次采购 1 天');
 await panel.locator('#familyWeekBatchNone').click();await expect(shopping.locator('li')).toHaveCount(0);
 await expect(panel.locator('#familyWeekBatchSummary')).toContainText('未选择采购日期');
 await panel.locator('#familyWeekBatchAll').click();await expect(shopping.getByText('鸡蛋 16 个',{exact:true})).toBeVisible();
 expect(await snapshot()).toEqual(before);
 const checks=await page.evaluate(()=>{
  const raw=JSON.parse(localStorage.getItem('cf-family-week-v1')),original=JSON.stringify(raw);
  const batch=familyWeekPlan(raw,familyMealCatalog,['tue','tue','wed','unknown']);
  return {days:batch.days.map(x=>x.day),rice:batch.shopping.find(x=>x.name==='大米').amount,invalid:familyWeekPlan(raw,familyMealCatalog,'mon').days.length,unchanged:JSON.stringify(raw)===original};
 });
 expect(checks).toEqual({days:['tue'],rice:320,invalid:0,unchanged:true});
 await tue.uncheck();await panel.locator('#familyWeekSave').click();await expect(tue).not.toBeChecked();
 expect(await snapshot()).toEqual(before);
 await page.reload();await openMealTools(page);await expect(mon).toBeChecked();await expect(tue).toBeChecked();
 await day.selectOption('tue');await panel.locator('#familyWeekRemove').click();await expect(tue).toBeDisabled();await expect(tue).not.toBeChecked();
 await expect(shopping.getByText('大米 560 克',{exact:true})).toBeVisible();
 await panel.screenshot({path:test.info().outputPath('family-week-grocery-batch.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});


test('local health ledger audit separates matched, legacy and conflicting evidence without rewards',async({page})=>{
 await page.goto('/');
 const evidence=await page.evaluate(()=>{
  const day='2026-12-02',today='2026-12-06',who='男方';
  const key='habit|'+who+'|'+day+'|activity',meal='habit|'+who+'|'+day+'|meal',sleep='habit|'+who+'|'+day+'|sleep',measurement=who+'|'+day;
  const event=healthHabitEvent(who,day,'rest',day);
  const s={claimed:[key,meal,measurement],ledger:[{key,day,label:event.label+' · '+who,coins:1,food:0,xp:2,pet:'1f431'},{key:measurement,day:today,measurementDay:day,label:'健康记录 '+measurement,coins:1,food:1,xp:5,pet:'1f431'},{key:sleep,day,coins:9}],habits:{[key]:{who,day,kind:'rest',slot:'activity'}}};
  const before=JSON.stringify(s),read=(p,w=who)=>localHealthLedgerAudit(p,w,day,today).map(x=>x.state);
  const result={states:read(s),other:read(s,'女方'),duplicate:read({...s,claimed:[...s.claimed,key]}),wrongDate:read({...s,ledger:s.ledger.map(e=>e.key===measurement?{...e,measurementDay:today}:e)}),legacy:read({...s,ledger:s.ledger.map(e=>e.key===measurement?{key:measurement}:e)}),unknown:read({...s,ledger:null}),unchanged:before===JSON.stringify(s)};
  return result;
 });
 expect(evidence).toEqual({states:['matched','reserved','matched','conflict'],other:['absent','absent','absent','absent'],duplicate:['matched','reserved','conflict','conflict'],wrongDate:['conflict','reserved','matched','conflict'],legacy:['reserved','reserved','matched','conflict'],unknown:['unavailable','unavailable','unavailable','unavailable'],unchanged:true});
 await page.locator('[data-tab=check]').click();
 await page.locator('#who').selectOption('男方');
 await page.locator('[data-habit=rest]').click();
 const before=await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'));
 await page.locator('[data-tab=race]').click();
 const audit=page.locator('[data-local-health-audit="男方"]');
 await audit.locator('summary').click();
 await expect(audit.locator('[data-audit-slot=activity]')).toHaveAttribute('data-audit-state','matched');
 const other=page.locator('[data-local-health-audit="女方"]');
 await other.locator('summary').click();
 await expect(other.locator('[data-audit-slot=activity]')).toHaveAttribute('data-audit-state','absent');
 expect(await page.evaluate(()=>localStorage.getItem('cf-love-pet-v2'))).toBe(before);
 await audit.screenshot({path:test.info().outputPath('local-health-ledger-audit.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('daily cloud ledger separates multiple pet XP allocations, unallocated credits and spending',async({page})=>{
 await mockSdk(page,true);
 await page.addInitScript(()=>{
   const day='2026-12-06';
   window.cfMockSnapshot={data:{schema_version:1,server_day:day,coins:4,food:1,care:{tokens:2},pets:[]}};
   const credit=(slot,kind,xp,food,species)=>({day,slot,kind,xp,food,species,coins:1,stage_start:null,goal_version:null});
   const spend=(item,coins,food,n)=>({day,species:'1f430',item,coins,food,request_id:'20000000-0000-4000-8000-00000000000'+n});
   window.cfMockHistoryV2={[day]:{schema_version:2,server_day:day,start_day:'2026-11-23',end_day:day,
    credits:[credit('measurement','measurement',5,1,'1f430'),credit('meal','meal',2,1,'1f431'),credit('activity','rest',2,0,null),credit('sleep','sleep',2,0,'1f430')],
    spends:[spend('scarf',3,0,1),spend('trip',2,0,2),spend('treat',0,1,3)],collection_events:[]}};
 });
 await page.goto('/');await page.locator('[data-destination=garden]').click();
 const read=page.locator('#cloudHistoryRead'),status=page.locator('#cloudHistoryStatus'),daily=page.locator('#cloudHistoryDaily');
 await expect(read).toBeEnabled();
 const before=await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot),history:JSON.stringify(window.cfMockHistoryV2)}));
 await read.click();await expect(status).toContainText('已读取本人云端');
 await daily.locator('summary').click();
 const row=daily.locator('[data-day="2026-12-06"]');
 await expect(row).toContainText('收入：+4 星星 / +2 零食 / +11 XP');
 await expect(row.locator('[data-detail=xp]')).toHaveText('经验归属：已分配 9 XP / 未分配 2 XP');
 await expect(row.locator('[data-species="1f430"]')).toHaveText('兔兔：+7 XP');
 await expect(row.locator('[data-species="1f431"]')).toContainText('+2 XP');
 await expect(row.locator('[data-species]')).toHaveCount(2);
 await expect(row.locator('[data-detail=expense]')).toHaveText('道具支出：−5 星星 / −1 零食 · 3 笔');
 await expect(page.locator('#cloudPetWallet')).toHaveText('星星 4 · 零食 1 · 星徽 2');
 expect(await page.evaluate(()=>({local:localStorage.getItem('cf-love-pet-v2'),wallet:JSON.stringify(window.cfMockSnapshot),history:JSON.stringify(window.cfMockHistoryV2)}))).toEqual(before);
 expect(await page.evaluate(()=>window.cfMockRpcCalls)).toEqual(['cf_game_snapshot','cf_resource_history_v2']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 await row.screenshot({path:test.info().outputPath('cloud-ledger-pet-allocation.png')});
});
