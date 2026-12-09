const {test,expect}=require('@playwright/test'),fs=require('node:fs'),path=require('node:path');
const sdk='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
const base=fs.readFileSync(path.join(__dirname,'health-fixes.spec.cjs'),'utf8').split('const fixture=`')[1].split('`;')[0];
async function open(page,role='男方'){
 const source=base.replace("day='2026-12-07'","day='2026-12-09'").replace("data:{role:'男方'}","data:{role:'"+role+"'}").replace("day,member:'男方',tasks","day,member:'"+role+"',tasks").replace('rpc:async(name,args)=>{',`rpc:async(name,args)=>{
 if(name==='cf_daily_pair_records')return {data:['2026-12-07','2026-12-08','2026-12-09'].flatMap(day=>['男方','女方'].map(member=>({day,member,sleep:member==='男方'?7:8,meals:{breakfast:{notes:member+'合成早餐 '+day,photos:[]}},activity:member+'合成运动',period:'off'})))};
 if(name==='cf_daily_report_history')return {data:[]};
 if(name==='cf_energy_read')return {data:{members:['男方','女方'].map(member=>({member,status:'ready',result:{mode:'split',naturalMin:1500,naturalMax:1600,exerciseMin:0,exerciseMax:0},meals:{breakfast:{notes:'合成餐'},lunch:{skipped:true},dinner:{skipped:true}},feedback:[{member,kind:'breakfast',status:'ready',result:{minKcal:member==='女方'?(window.healthFixture.partnerEnergy||200):100,maxKcal:member==='女方'?(window.healthFixture.partnerEnergy||200):100}}]})),hasSource:true,status:'ready',result:{mode:'split',naturalMin:1500,naturalMax:1600,exerciseMin:0,exerciseMax:0,evidence:'采用合成基础代谢计算；无运动记录'},meals:{},feedback:[]}};
 `);
 await page.route(sdk,r=>r.fulfill({contentType:'text/javascript',body:source}));await page.clock.setFixedTime(new Date('2026-12-09T02:00:00Z'));await page.goto('/');await expect(page.locator('#taskFields')).toBeEnabled();
}
test('calendar selects a day, defaults to own records and switches one member at a time',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);await page.locator('nav [data-tab=history]').click();
 await expect(page.locator('.journal-calendar-grid')).toBeVisible();await expect(page.locator('.journal-member-tabs button').first()).toHaveAttribute('data-journal-member','女方');await expect(page.locator('#homeCheckinMembers .health-member').first().locator('[data-member-name]')).toHaveAttribute('data-member-name','女方');await expect(page.locator('#homeCheckinMembers .health-member').first()).toContainText('1 / 3');await expect(page.locator('#homeCheckinMembers .health-member').last()).toContainText('3 / 3');await expect(page.locator('[data-journal-date="2026-12-09"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.journal-member-tabs [aria-pressed=true]')).toContainText('男方');await expect(page.locator('#pairRecordResults')).toContainText('男方合成早餐');await expect(page.locator('#pairRecordResults')).not.toContainText('女方合成早餐');
 await page.locator('[data-journal-member="女方"]').click();await expect(page.locator('#pairRecordResults')).toContainText('女方合成早餐');await expect(page.locator('#pairRecordResults')).not.toContainText('男方合成早餐');await expect(page.locator('#pairDailyEnergy')).toContainText('200–200');
 await page.evaluate(()=>{window.healthFixture.partnerEnergy=350;});await expect(page.locator('#pairDailyEnergy')).toContainText('350–350',{timeout:15000});
 await page.locator('[data-journal-date="2026-12-08"]').click();await expect(page.locator('.journal-member-tabs [aria-pressed=true]')).toContainText('男方');await expect(page.locator('#pairRecordResults')).toContainText('男方合成早餐 2026-12-08');
 await expect(page.locator('.journal-day')).toHaveCount(1);await page.getByRole('button',{name:'返回日历选择日期'}).click();await expect(page.locator('.journal-calendar-grid')).toBeInViewport();await expect(page.locator('.journal-date-marks i')).toHaveCount(6);await expect(page.locator('[data-journal-date="2026-12-10"]')).toBeDisabled();
 await page.setViewportSize({width:360,height:780});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.locator('.journal-calendar-card').screenshot({path:test.info().outputPath('shared-record-calendar.png'),style:'nav[aria-label="主导航"]{visibility:hidden}'});expect(errors).toEqual([]);
});
test('female account defaults to herself and calendar keeps touch targets on narrow screens',async({page})=>{
 await open(page,'女方');await page.locator('nav [data-tab=history]').click();await expect(page.locator('.journal-member-tabs [aria-pressed=true]')).toContainText('女方');await expect(page.locator('#pairRecordResults')).toContainText('女方合成早餐');
 await page.setViewportSize({width:375,height:812});expect((await page.locator('[data-journal-date="2026-12-09"]').boundingBox()).height).toBeGreaterThanOrEqual(44);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('[data-journal-member="男方"]').focus();await page.keyboard.press('Enter');await expect(page.locator('#pairRecordResults')).toContainText('男方合成早餐');
});
test('energy explanation is a compact dismissible tip and mascot reuses the home illustration',async({page})=>{
 await open(page);await page.locator('nav [data-tab=check]').click();const tip=page.getByLabel('查看热量计算说明');await expect(page.locator('#energyStatus')).not.toBeVisible();await tip.click();await expect(page.locator('#energyStatus')).toBeVisible();await expect(page.locator('.energy-tip-panel')).toContainText('全天估算');
 await page.waitForTimeout(500);
 const geometry=await page.locator('.energy-tip-panel').evaluate(n=>{const b=n.getBoundingClientRect(),tip=n.closest('details'),h=n.closest('header').getBoundingClientRect();return {width:b.width,left:b.left,right:b.right,headerWidth:h.width,tipWidth:tip.getBoundingClientRect().width,transform:getComputedStyle(tip).transform};});
 expect(geometry.width).toBeGreaterThanOrEqual(Math.min(250,geometry.headerWidth-8));expect(geometry.right).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));expect(geometry.left).toBeGreaterThanOrEqual(0);
 await page.locator('#dailyEnergyLedger').screenshot({path:test.info().outputPath('expanded-energy-tip.png'),style:'nav[aria-label="主导航"]{visibility:hidden}'});
 for(const width of [360,320]){await page.setViewportSize({width,height:780});const box=await page.locator('.energy-tip-panel').boundingBox();expect(box.width).toBeGreaterThan(200);expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);expect((await page.locator('.energy-tip-panel h4').boundingBox()).height).toBeLessThan(80);}
 await page.keyboard.press('Escape');await expect(page.locator('#energyStatus')).not.toBeVisible();
 const cat=page.locator('[data-page=check] .scene-kitten img');await expect(cat).toHaveAttribute('src','./assets/ui/peach-days-picnic.webp');await expect.poll(()=>cat.evaluate(n=>n.complete&&n.naturalWidth>0)).toBe(true);await page.locator('#dailyEnergyLedger').screenshot({path:test.info().outputPath('compact-energy-tip.png')});await page.locator('[data-page=check] .motion-scene').screenshot({path:test.info().outputPath('silver-kitten-mascot.png')});
});
