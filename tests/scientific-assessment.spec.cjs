const { test, expect } = require("@playwright/test");
const sdk = "**/supabase-client.mjs";
const fixture = `export function createClient(){window.agentCalls=[];const report={sleep:8,sleepSessions:[{kind:'night',start:'2026-12-14T23:00',end:'2026-12-15T06:30'},{kind:'nap',start:'2026-12-15T13:00',end:'2026-12-15T13:30'}],measurement:{weight:65,unit:'kg',bodyFat:25},mealRecordStatus:Object.fromEntries(['breakfast','lunch','dinner'].map(k=>[k,{hasNotes:true}])),mealEnergy:['breakfast','lunch','dinner'].map(kind=>({kind,result:{minKcal:400,maxKcal:500}})),energyExpenditure:{mode:'split',naturalMin:1800,naturalMax:1900,exerciseMin:100,exerciseMax:150}};return {auth:{getSession:async()=>({data:{session:{user:{id:'synthetic'}}}}),onAuthStateChange:cb=>{window.authEvent=cb}},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:'男方'}})})})}),rpc:async(name,args)=>({data:name==='cf_pair_profiles'?[{role:'女方',name:'小桃',avatar:'female'},{role:'男方',name:'阿森',avatar:'male'}]:args?.p_month==='2026-12-01'?['女方','男方'].flatMap(member=>['2026-12-02','2026-12-03','2026-12-04','2026-12-10','2026-12-11','2026-12-15'].map(day=>({day,member,report:{...report,measurement:{...report.measurement,weight:day<'2026-12-09'?66:65},period:day==='2026-12-11'?'on':'off'}}))):[]}),functions:{invoke:async(name,args)=>{window.agentCalls.push(args.body);return {data:args.body.action==='capabilities'?{state:window.mockAgentState||'available'}:{state:'ready',answer:'合成回答：<img src=x onerror=alert(1)> 不作为HTML执行。'}}}}};}`;
async function localSdk(page, body) {
  await page.route("**/assets/third-party/supabase-js/supabase.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body:
        body
          .replace("export function createClient", "function createClient")
          .replace(
            "rpc:async(name,args)=>",
            "rpc:async(name,args)=>name==='cf_room_open'?{data:{role:'男方',rows:window.roomRpc?.({p_after:0}).data||[]}}:name==='cf_room_ping'?{data:true}:",
          ) + ";window.supabase={createClient};",
    }),
  );
}
async function open(page, permission) {
  await localSdk(page, fixture);
  await page.route(sdk, (r) =>
    r.fulfill({ contentType: "text/javascript", body: fixture }),
  );
  if (permission)
    await page.addInitScript(
      () => (window.mockAgentState = "permission_required"),
    );
  await page.goto("/assessment.html?day=2026-12-15");
  await expect(page.locator("#status")).toContainText("阿森");
  await expect(page.locator("#energyMetrics")).toContainText("400–850 kcal");
}
test("scientific page shows real interval calculations, female-first tabs and separate evidence", async ({
  page,
}) => {
  await open(page);
  await expect(page.locator("#members button").first()).toContainText("小桃");
  await expect(page.locator("#members [aria-pressed=true]")).toContainText(
    "阿森",
  );
  const score=page.locator('#digest .daily-score-panel');
  await expect(score.locator('.score-rules')).toContainText('运动与恢复');
  await expect(score.locator('.score-part-detail')).toHaveCount(8);
  await score.locator('[data-score-part="减脂能量匹配"] summary').click();
  await expect(score).toContainText('估算缺口率');
  await expect(score).toContainText('扣分说明');
  await expect(page.locator("#sleepMetrics")).toContainText("8 小时");
  await expect(page.locator("#trendMetrics")).toContainText("-1 kg");
  await expect(page.locator("#references a")).toHaveCount(4);
  await expect(page.locator("#bodyMetrics")).toContainText("25 %");
  expect(
    (await page.evaluate(() => window.agentCalls)).every(
      (c) => c.action === "capabilities",
    ),
  ).toBe(true);
  await page.locator("#members button").first().click();
  await expect(page.locator("#status")).toContainText("小桃");
  await page.setViewportSize({ width: 360, height: 780 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("science-mobile.png"),
    fullPage: true,
  });
});
test("assistant uses selected member/date, prints text safely and sign-out clears private observations", async ({
  page,
}) => {
  await open(page);
  await page.locator("#chatLink").click();
  await expect(page.locator("#send")).toBeEnabled();
  await page
    .locator("#question")
    .fill("为什么今天的体重变化不能当作减脂成绩？");
  await page.locator("#send").click();
  await expect(page.locator(".message.assistant")).toContainText("<img src=x");
  await expect(page.locator(".conversation img")).toHaveCount(0);
  const call = await page.evaluate(() => window.agentCalls.at(-1));
  expect(call.member).toBe("男方");
  expect(call.day).toBe("2026-12-15");
  await page.evaluate(() => window.authEvent("SIGNED_OUT"));
  await expect(page.locator("#status")).toContainText("已退出");
  await expect(page.locator("#energyMetrics .metric")).toHaveCount(0);
  await expect(page.locator(".message")).toHaveCount(0);
});
test("harness permission failure is explicit and prevents paid submissions", async ({
  page,
}) => {
  await open(page, true);
  await page.locator("#chatLink").click();
  await expect(page.locator("#agentState")).toContainText("缺少 Agents");
  await expect(page.locator("#send")).toBeDisabled();
  await expect(page.locator("#scope")).toHaveValue("single");
});
test("private chat automatically resumes, switches, and deletes without manual memory controls", async ({
  page,
}) => {
  const body = fixture.replace(
    "rpc:async(name,args)=>(",
    "rpc:async(name,args)=>name==='cf_private_chat'?window.savedChats(args):(",
  );
  await page.addInitScript(() => {
    window.savedChats = (args) => {
      const old = JSON.parse(sessionStorage.getItem("chat") || "null");
      if (args?.p_delete) {
        sessionStorage.removeItem("chat");
        return { data: [] };
      }
      if (!old) return { data: [] };
      return {
        data: args?.p_thread
          ? [old]
          : [
              {
                title: old.question,
                thread_id: old.thread,
                created_at: old.created_at,
              },
            ],
      };
    };
  });
  await localSdk(page, body);
  await page.route(sdk, (r) =>
    r.fulfill({ contentType: "text/javascript", body }),
  );
  await page.goto("/assistant.html?solo=1");
  await expect(page.locator("#send")).toBeEnabled();
  await expect(page.locator("#useMemory,#note,#hint")).toHaveCount(0);
  await page.locator("#question").fill("我喜欢先被倾听");
  await page.locator("#send").click();
  await expect(page.locator("#send")).toBeEnabled();
  const call = await page.evaluate(() => window.agentCalls.at(-1));
  expect(call.scope).toBe("none");
  expect(call.thread).toBeTruthy();
  await page.evaluate(
    (c) =>
      sessionStorage.setItem(
        "chat",
        JSON.stringify({
          ...c,
          answer: "上次的回答",
          settings: c,
          created_at: new Date().toISOString(),
          seq: 1,
        }),
      ),
    call,
  );
  await page.reload();
  await expect(page.locator(".assistant")).toHaveText("上次的回答");
  await page.locator("#question").fill("怎么和 TA 说？");
  await page.locator("#send").click();
  await expect(page.locator(".assistant")).toHaveCount(2);
  expect(await page.evaluate(() => window.agentCalls.at(-1).thread)).toBe(
    call.thread,
  );
  await page.locator("#options").click();
  await page.locator("#scope").selectOption("pair");
  await expect(page.locator("#members")).toBeHidden();
  await page.locator("#tools .close").click();
  await page.setViewportSize({ width: 360, height: 780 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "/tmp/cf-chat-" + test.info().project.name + ".png",
  });
  await page.locator("#clear").click();
  await expect(page.locator(".message")).toHaveCount(0);
  await page.locator("#history").click();
  await page.locator("#threads button").first().click();
  await expect(page.locator(".assistant")).toHaveText("上次的回答");
  page.on("dialog", (d) => d.accept());
  await page.locator("#history").click();
  await page.getByText("删除", { exact: true }).click();
  await expect(page.locator(".message")).toHaveCount(0);
});
test("relay preview sends only the intended message, once", async ({
  page,
}) => {
  const body = fixture.replace(
    "rpc:async(name,args)=>(",
    "rpc:async(name,args)=>name==='cf_relay'?(window.relay=args,{data:'receipt'}):(",
  );
  await localSdk(page, body);
  await page.route(sdk, (r) =>
    r.fulfill({ contentType: "text/javascript", body }),
  );
  await page.goto("/assistant.html?solo=1");
  await expect(page.locator("#send")).toBeEnabled();
  await page.locator("#question").fill("和我媳妇儿说今天早点睡");
  await page.locator("#send").click();
  await page.getByText("预览并转达").click();
  await expect(page.locator("#relayBody")).toHaveValue("今天早点睡");
  expect(await page.evaluate(() => window.relay)).toBeUndefined();
  await page.locator("#relaySend").click();
  await expect(page.locator("#relayState")).toContainText("已写入");
  expect((await page.evaluate(() => window.relay)).p_body).toBe("今天早点睡");
});
test("room opens first, shows partner and cat, keeps private history separate", async ({
  page,
}) => {
  const body = fixture.replace(
    "rpc:async(name,args)=>(",
    "rpc:async(name,args)=>name==='cf_room'?window.roomRpc(args):(",
  );
  await page.addInitScript(() => {
    const rows = [
      {
        seq: 1,
        speaker: "女方",
        body: "回来吃饭吗",
        created_at: new Date().toISOString(),
      },
    ];
    window.roomRpc = (args) => {
      if (args.p_body) {
        rows.push({
          seq: 2,
          speaker: "男方",
          body: args.p_body,
          created_at: new Date().toISOString(),
        });
        rows.push({
          seq: 3,
          speaker: "助手",
          body: "群聊回复",
          created_at: new Date().toISOString(),
        });
        return { data: 2 };
      }
      return { data: rows.filter((r) => r.seq > args.p_after) };
    };
  });
  await localSdk(page, body);
  await page.route(sdk, (r) =>
    r.fulfill({ contentType: "text/javascript", body }),
  );
  await page.goto("/assistant.html");
  await expect(page.locator("#roomLog")).toContainText("小桃");
  await expect(page.locator("#solo")).toBeHidden();
  await page.locator("#callCat").click();
  await page.locator("#roomText").pressSequentially("hi");
  await page.locator("#roomSend").click();
  await expect(page.locator("#roomLog")).toContainText("@乐乐 hi");
  await expect(page.locator("#roomLog .cat")).toContainText("群聊回复");
  expect(await page.evaluate(() => window.agentCalls.at(-1))).toEqual({
    action: "room",
    seq: 2,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("#room .proSwitch").click();
  await page.locator("#roomText").fill("请查证");
  await page.locator("#roomSend").click();
  await expect.poll(()=>page.evaluate(()=>window.agentCalls.at(-1))).toMatchObject({action:"room", professional:true});
  await page.locator(".soloLink").click();
  await expect(page.locator("#solo")).toBeVisible();
  await expect(page.locator("#room")).toBeHidden();
});
test("send before profile download, mention, live badge, retry after failure with same nonce", async ({
  page,
}) => {
  await localSdk(
    page,
    fixture.replace(
      "rpc:async(name,args)=>(",
      "rpc:async(name,args)=>name==='cf_pair_profiles'?new Promise(()=>{}):name==='cf_room'?window.roomRpc(args):(",
    ),
  );
  await page.addInitScript(() => {
    window.pending = [];
    Object.defineProperty(crypto, "randomUUID", { value: undefined });
    window.roomRpc = (args) => {
      if (args.p_body) {
        window.pending.push(args);
        return window.pending.length === 1
          ? { error: { code: "offline" } }
          : { data: 2 };
      }
      return {
        data: args.p_after
          ? []
          : [
              {
                seq: 1,
                speaker: "女方",
                created_at: new Date().toISOString(),
                body: "@男方 你好",
              },
            ],
      };
    };
  });
  await page.goto("/assistant.html");
  await expect(page.locator("#roomNames")).toContainText("女方 · 在线");
  await page.locator("#mentionJump").click();
  await page.locator("#mention").click();
  await page.locator("#mentionOther").click();
  await page.locator("#roomText").pressSequentially("hi");
  await page.locator("#roomSend").click();
  await expect(page.locator("#roomText")).toHaveValue("@女方 hi");
  await page.locator("#roomSend").click();
  await expect(page.locator("#roomText")).toHaveValue("");
  const sent = await page.evaluate(() => window.pending);
  expect(sent[0]).toEqual(sent[1]);
  await expect
    .poll(() => page.evaluate(() => window.agentCalls.at(-1)))
    .toEqual({ action: "room", seq: 2 });
});
test("actual bundled SDK opens room with one request and sends through PostgREST", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "sb-uaedhyqvaiazpvfsixqg-auth-token",
      JSON.stringify({
        access_token: "synthetic",
        refresh_token: "synthetic",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "synthetic" },
      }),
    ),
  );
  await page.routeWebSocket(/supabase/, () => {});
  let submitted = false;
  await page.route("https://*.supabase.co/**", async (r) => {
    const path = new URL(r.request().url()).pathname.split("/").pop();
    const payload = r.request().postDataJSON() || {};
    if (path === "cf_room" && payload.p_body === "hello") submitted = true;
    await r.fulfill({
      json:
        path === "cf_room_open"
          ? { role: "女方", rows: [] }
          : path === "cf_room_ping"
            ? false
            : path === "cf_room" && payload.p_body
              ? 1
              : [],
    });
  });
  await page.goto("/assistant.html");
  await expect(page.locator("#roomSend")).toBeEnabled();
  await page.locator("#roomText").fill("hello");
  await page.locator("#roomSend").click();
  await expect(page.locator("#roomText")).toHaveValue("");
  expect(submitted).toBe(true);
});
test("idle foreground room can start a topic without a human message", async ({
  page,
}) => {
  await localSdk(page, fixture);
  await page.goto("/assistant.html");
  await expect(page.locator("#roomSend")).toBeEnabled();
  await expect
    .poll(() => page.evaluate(() => window.agentCalls), { timeout: 8000 })
    .toEqual([{ action: "topic" }]);
});

test("professional mode follows a topic, links sources and returns to normal", async ({page})=>{
  await localSdk(page, fixture.replace("answer:'合成回答：", "professional:!args.body.topicStart,answer:'https://example.org/ref 合成回答："));
  await page.goto("/assistant.html?solo=1");
  const toggle=page.locator("#solo .proSwitch");
  const hint=page.locator("#solo .proBar span");
  await expect(hint).toBeEmpty();
  await expect(page.locator("#send")).toBeEnabled();
  await toggle.click();
  const ask=async q=>{
    await page.locator("#question").fill(q);
    await page.locator("#send").click();
    await expect(page.locator("#send")).toBeEnabled();
    return page.evaluate(()=>window.agentCalls.at(-1));
  };
  expect((await ask("火星的颜色")).professional).toBe(true);
  await expect(page.locator(".assistant a").first()).toHaveAttribute("href","https://example.org/ref");
  expect((await ask("换一件事")).topicStart).toBe("火星的颜色");
  await expect(toggle).toHaveAttribute("aria-pressed","false");
  await expect(hint).toBeEmpty();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed","true");
  await toggle.click();
  await expect(hint).toBeEmpty();
  expect((await ask("回来了")).professional).toBeUndefined();
});

test("chat fits a panned Android keyboard and keeps portrait and send button visible", async ({page},info)=>{
  await page.addInitScript(()=>{
    window.roomRpc=()=>({data:Array.from({length:12},(_,i)=>({
      seq:i+1, speaker:["女方","男方","助手"][i%3],
      body:["今天收工啦！晚上去散步吗？","好啊，等我十分钟。","十分钟？那我先眯一觉，你俩出门的时候记得叫我。"][i%3],created_at:new Date().toISOString()
    }))});
  });
  await localSdk(page,fixture);
  await page.setViewportSize({width:360,height:792});
  await page.goto('/assistant.html');
  await expect(page.locator('#roomLog .cat').first()).toBeVisible();
  await page.locator('#roomText').focus();
  await page.waitForTimeout(400);
  await page.screenshot({path:info.outputPath('chat-mobile.png'),scale:'css'});
  for(const [height,top] of [[375,48],[792,0]]){
    await page.evaluate(([h,y])=>{
      Object.defineProperties(visualViewport,{height:{value:h,configurable:true},offsetTop:{value:y,configurable:true}});
      visualViewport.dispatchEvent(new Event('resize'));
    },[height,top]);
    await expect.poll(()=>page.locator('#room').evaluate(e=>e.getBoundingClientRect().height)).toBe(height);
    const send=await page.locator('#roomSend').boundingBox();
    expect(send.y+send.height).toBeLessThanOrEqual(height+top-8);
    expect(send.x+send.width).toBeLessThanOrEqual(360);
    const last=await page.locator('#roomLog article').last().boundingBox();
    expect(last.y+last.height).toBeLessThanOrEqual((await page.locator('#room footer').boundingBox()).y+1);
    expect(await page.locator('#roomLog .partner img').first().evaluate(img=>img.width>img.parentElement.clientWidth)).toBe(true);
  }
});
