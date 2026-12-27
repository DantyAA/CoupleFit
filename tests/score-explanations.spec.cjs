const { test, expect } = require("@playwright/test"),
  fs = require("node:fs"),
  path = require("node:path");
const sdk = "**/supabase-client.mjs";
let fixture = fs
  .readFileSync(path.join(__dirname, "health-fixes.spec.cjs"), "utf8")
  .split("const fixture=`")[1]
  .split("`;")[0];
fixture = fixture.replace(
  "rpc:async(name,args)=>{",
  `rpc:async(name,args)=>{
if(name==='cf_pair_management_day')return {data:{members:['男方','女方'].map(member=>({member,mine:member==='男方'}))}};
if(name==='cf_daily_report_history')return {data:args.p_month==='2026-12-01'?['男方','女方'].map(member=>({day:'2026-12-08',member,status:'ready',report:{sleep:7,sleepSessions:[{kind:'night',start:'2026-12-07T23:30',end:'2026-12-08T06:30'}],measurement:{weight:70,unit:'kg',bodyFat:25},mealRecordStatus:{breakfast:{photoCount:1},lunch:{photoCount:1},dinner:{photoCount:1}},mealEnergy:['breakfast','lunch','dinner'].map(kind=>({kind,result:{foods:['合成食物'],minKcal:500,maxKcal:500}})),energyExpenditure:{mode:'total',totalMin:1800,totalMax:2000},analysis:{summary:'合成日报，所有餐图齐全。',judgment:{nutrition:{score:70,basis:'合成依据：有蛋白质记录，蔬菜与食物种类较少。'},activity:{score:75,basis:'合成活动记录有运动与恢复。'},context:{score:80,basis:'合成作息安排。'}},reasons:{},meals:[],uncertainties:[]}}})):[]};
`,
);
test("calendar opens one current report for the selected historical member and day", async ({
  page,
}) => {
  await page.route(sdk, (r) =>
    r.fulfill({ contentType: "text/javascript", body: fixture }),
  );
  await page.clock.setFixedTime(new Date("2026-12-08T02:00:00Z"));
  await page.goto("/#history");
  await page.locator('[data-journal-date="2026-12-08"]').click();
  const link = page.locator(".report-body a.science-entry");
  await expect(link).toHaveAttribute(
    "href",
    /assessment.html.*2026-12-08.*member=/,
  );
  await expect(page.locator(".report-body .score-part-detail")).toHaveCount(8);
  await link.click();
  await expect(page.locator("#digest .score-part-detail")).toHaveCount(8);
  await expect(page.locator("#day")).toHaveValue("2026-12-08");
});
