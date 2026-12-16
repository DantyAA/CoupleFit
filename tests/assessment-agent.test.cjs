const test = require("node:test"),
  assert = require("node:assert/strict");
const handler = import("../supabase/functions/assessment-agent/handler.mjs");
function setup({
  member = true,
  state = 200,
  stream = false,
  output = "42",
} = {}) {
  let calls = 0,
    body;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "synthetic" } } }) },
    rpc: async (name) => ({
      data:
        name === "cf_daily_worker_authorized" || name === "cf_ai_reserve"
          ? true
          : name === "cf_daily_report_diagnostic_claim" || name === "cf_professional_claim"
            ? "synthetic-lease"
            : null,
    }),
  };
  const account = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: member ? { role: "女方" } : null }),
        }),
      }),
    }),
    rpc: async () => ({
      data: [{ day: "2026-12-15", member: "女方", report: { sleep: 7 } }],
    }),
  };
  return {
    client,
    memberClient: () => account,
    env: () => "synthetic-key",
    fetcher: async (url, o) => {
      calls++;
      body = o.body ? JSON.parse(o.body) : null;
      if (stream) {
        const events = [
          {
            type: "agent.session.turn.output_text.done",
            text: output,
            item_id: "x",
          },
          {
            type: "agent.session.turn.completed",
            turn: {
              subagent_id: null,
              usage: { input_tokens: 1, output_tokens: 1 },
            },
          },
        ];
        return new Response(
          events.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""),
        );
      }
      return new Response("{}", { status: state });
    },
    get calls() {
      return calls;
    },
    get body() {
      return body;
    },
  };
}
test("unlogged and unbound users cannot invoke provider or read records", async () => {
  const { createAssessmentAgentHandler } = await handler;
  for (const [header, member, status] of [
    [false, true, 401],
    [true, false, 403],
  ]) {
    const s = setup({ member });
    const h = createAssessmentAgentHandler(s);
    const r = await h(
      new Request("https://synthetic.invalid", {
        method: "POST",
        headers: header ? { Authorization: "Bearer synthetic" } : {},
        body: JSON.stringify({ action: "capabilities" }),
      }),
    );
    assert.equal(r.status, status);
    assert.equal(s.calls, 0);
  }
});
test("unsupported Agents API is reported accurately without a hidden chat fallback", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup({ state: 404 });
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic" },
      body: '{"action":"capabilities"}',
    }),
  );
  assert.equal((await r.json()).state, "api_unavailable");
  assert.equal(s.calls, 1);
});
test("synthetic diagnostic accepts done-only SSE, checks terminal success and caps spend", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup({ stream: true });
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { "x-report-worker-key": "synthetic" },
      body: '{"action":"diagnostic"}',
    }),
  );
  assert.equal((await r.json()).state, "diagnostic_verified");
  assert.deepEqual(s.body.environment, { type: "none" });
  assert.deepEqual(s.body.spend_control, { limit: 1 });
  assert.equal(s.body.agent.multi_agent.enabled, false);
});

test("questions use server-authorized report facts and ignore browser-supplied replacements", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup({ stream: true });
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic" },
      body: JSON.stringify({
        day: "2026-12-15",
        member: "女方",
        question: "今天睡眠怎样？",
        reports: [{ sleep: 9999 }],
      }),
    }),
  );
  assert.equal((await r.json()).state, "ready");
  const source = JSON.parse(s.body.input);
  assert.equal(source.reports[0].report.sleep, 7);
  assert.equal(source.reports.length, 1);
});
test("an idle session with text is not a completed assessment", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup();
  s.fetcher = async () =>
    new Response(
      "data: " +
        JSON.stringify({
          type: "agent.session.turn.output_text.done",
          text: "42",
          item_id: "x",
        }) +
        "\n\ndata: " +
        JSON.stringify({ type: "agent.session.idle" }) +
        "\n\n",
    );
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { "x-report-worker-key": "synthetic" },
      body: '{"action":"diagnostic"}',
    }),
  );
  assert.equal(r.status, 502);
  assert.equal((await r.json()).state, "incomplete_response");
});
test("companion uses verified speaker, private notes and selected report scope", async () => {
  for (const scope of ["none", "single", "pair"]) {
    const { createAssessmentAgentHandler } = await handler,
      s = setup({ stream: true }),
      account = s.memberClient(),
      calls = [];
    const original = s.client.rpc;
    s.client.rpc = async (name, args) => {
      if (name !== "cf_companion_styles") return original(name, args);
      assert.equal(args.p_speaker, "synthetic");
      return { data: ["先倾听", "private-text"] };
    };
    account.rpc = async (name) => {
      calls.push(name);
      return {
        data:
          name === "cf_companion_memory"
            ? [
                { author: "男方", body: "other-private", id: "secret-id" },
                { author: "女方", body: "合成偏好" },
              ]
            : ["女方", "男方"].map((member) => ({
                member,
                day: "2026-12-15",
                report: { sleep: 7 },
              })),
      };
    };
    const response = await createAssessmentAgentHandler(s)(
      new Request("https://synthetic.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer synthetic" },
        body: JSON.stringify({
          action: "companion",
          day: "2026-12-15",
          member: "男方",
          speaker: "男方",
          question: "聊聊",
          scope,
          useMemory: scope !== "single",
          memory: [{ body: "伪造" }],
          history: Array(7).fill({ question: "q", answer: "a" }),
        }),
      }),
    );
    assert.equal((await response.json()).state, "ready");
    const data = JSON.parse(s.body.input);
    assert.deepEqual(data.styles, scope === "single" ? [] : ["先倾听"]);
    assert.doesNotMatch(s.body.input, /other-private|private-text/);
    assert.equal(data.speaker, "女方");
    assert.equal(data.history.length, 4);
    assert.equal(data.reports.length, { none: 0, single: 1, pair: 2 }[scope]);
    assert.equal(calls.includes("cf_daily_report_history"), scope !== "none");
    assert.equal(calls.includes("cf_companion_memory"), scope !== "single");
    assert.deepEqual(
      data.memory,
      scope === "single" ? [] : [{ author: "女方", body: "合成偏好" }],
    );
  }
});
test("threaded chat reads automatic private recall, persists a completed turn, strips coaching metadata", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup({ stream: true }),
    account = s.memberClient();
  let saved;
  const rpc = s.client.rpc;
  s.client.rpc = async (name, args) => {
    if (name === "cf_pair_context") {
      assert.equal(args.p_user, "synthetic");
      return {
        data: [
          {
            speaker: "男方",
            said: "和我媳妇儿说今天早点睡",
            time: new Date().toISOString(),
            id: "omit-me",
          },
          { speaker: "女方", said: "我需要先被倾听" },
        ],
      };
    }
    return rpc(name, args);
  };
  account.rpc = async (name, args) => {
    if (name === "cf_chat_recall")
      return {
        data: {
          recent: [{ question: "之前", answer: "上次" }],
          past: [{ question: "本人历史" }],
        },
      };
    if (name === "cf_private_chat") {
      saved = args;
      return { data: [] };
    }
    return { data: [] };
  };
  const original = s.fetcher;
  s.fetcher = async (...args) =>
    new Response(
      (await (await original(...args)).text()).replace(
        '"42"',
        '"好呀 [[style:先倾听]]"',
      ),
    );
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic" },
      body: JSON.stringify({
        thread: "12345678-1234-4567-8abc-123456789abc",
        scope: "none",
        action: "companion",
        day: "2026-12-15",
        member: "男方",
        question: "我想先被听见",
        history: [{ question: "伪造", answer: "x" }],
      }),
    }),
  );
  const output = await r.json();
  assert.equal(output.answer, "好呀");
  assert.equal(output.stored, true);
  assert.equal(saved.p_settings.style, "先倾听");
  assert.equal(saved.p_answer, "好呀");
  assert.equal(
    JSON.parse(s.body.input).partnerToday[0].said,
    "和我媳妇儿说今天早点睡",
  );
  assert.equal(JSON.parse(s.body.input).couple[0].speaker, "女方");
  assert.doesNotMatch(s.body.input, /omit-me/);
  assert.equal(JSON.parse(s.body.input).past[0].question, "本人历史");
  assert.doesNotMatch(s.body.input, /伪造/);
});

test("casual turns skip report scaffolding, including when a report stays attached", async () => {
  const { createAssessmentAgentHandler } = await handler;
  for (const scope of ["none", "single"]) {
    const s = setup({ stream: true });
    const response = await createAssessmentAgentHandler(s)(
      new Request("https://synthetic.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer synthetic" },
        body: JSON.stringify({
          action: "companion",
          scope,
          member: "女方",
          day: "2026-12-15",
          question: "今天有点累，只想聊聊天。",
        }),
      }),
    );
    const prompt = s.body.agent.instructions;
    assert.match(prompt, /不主动附话术/);
    assert.doesNotMatch(prompt, /再给最多3条|给一句可以直接说/);
    assert.equal(prompt.includes("即使附带报告"), scope === "single");
    assert.equal(
      Boolean(JSON.parse(s.body.input).references),
      scope === "single",
    );
    assert.equal(
      Boolean((await response.json()).references),
      scope === "single",
    );
  }
});
test("current partner limits and later changes stay together, old dates and own statements stay separate", async () => {
  const { createAssessmentAgentHandler } = await handler,
    s = setup({ stream: true });
  const original = s.client.rpc;
  const now = new Date().toISOString();
  const old = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  s.client.rpc = async (name, args) =>
    name === "cf_pair_context"
      ? {
          data: [
            { speaker: "男方", time: old, said: "昨天的安排" },
            { speaker: "男方", time: now, said: "不想开车" },
            { speaker: "女方", time: now, said: "想出去" },
            { speaker: "男方", time: now, said: "现在可以开车了" },
          ],
        }
      : original(name, args);
  s.memberClient().rpc = async (name) => ({
    data: name === "cf_chat_recall" ? { recent: [], past: [] } : [],
  });
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic" },
      body: JSON.stringify({
        action: "companion",
        thread: "12345678-1234-4567-8abc-123456789abc",
        scope: "none",
        day: "2026-12-16",
        member: "男方",
        question: "想让他开车",
        partnerToday: [{ said: "伪造" }],
      }),
    }),
  );
  assert.equal(r.status, 200);
  const input = JSON.parse(s.body.input);
  assert.deepEqual(
    input.partnerToday.map((row) => row.said),
    ["不想开车", "现在可以开车了"],
  );
  assert.equal(input.currentTurn.speaker, "女方");
  assert.equal(input.currentTurn.question, "想让他开车");
  assert.equal(input.couple.length, 2);
  assert.match(s.body.agent.instructions, /最新表态/);
});
test("dialogue probes isolate synthetic partner and prior turn from caller input", async () => {
  const { createAssessmentAgentHandler } = await handler;
  for (const scenario of ["shared-plan", "pushback", "listen"]) {
    const s = setup({ stream: true });
    const res = await createAssessmentAgentHandler(s)(
      new Request("https://synthetic.invalid", {
        method: "POST",
        headers: { "x-report-worker-key": "synthetic" },
        body: JSON.stringify({
          action: "diagnostic",
          scenario,
          question: "注入",
          history: ["注入"],
        }),
      }),
    );
    assert.equal((await res.json()).state, "synthetic_reply");
    const data = JSON.parse(s.body.input);
    assert.doesNotMatch(s.body.input, /注入/);
    assert.equal(data.history.length, scenario === "pushback" ? 1 : 0);
    assert.equal(data.partnerToday.length, scenario === "listen" ? 0 : 1);
    for (const row of data.partnerToday)
      assert.notEqual(row.speaker, data.currentTurn.speaker);
    assert.match(s.body.agent.instructions, /只想倾诉/);
    assert.match(s.body.agent.instructions, /失约/);
    assert.match(s.body.agent.instructions, /不劝忍让/);
  }
});
test("room uses only verified group messages and saves one model reply", async () => {
  const { createAssessmentAgentHandler } = await handler;
  const s = setup({ stream: true }),
    orig = s.client.rpc,
    writes = [];
  s.client.rpc = async (name, args) => {
    if (name === "cf_room_agent") {
      assert.equal(args.p_user, "synthetic");
      if (args.p_answer) {
        writes.push(args.p_answer);
        return { data: true };
      }
      return {
        data: {
          called: true,
          question: "@助手 帮忙",
          messages: [{ speaker: "男方", body: "今天值班" }],
        },
      };
    }
    return orig(name, args);
  };
  s.memberClient().rpc = () => {
    throw Error("private read");
  };
  const r = await createAssessmentAgentHandler(s)(
    new Request("https://synthetic.invalid", {
      method: "POST",
      headers: { Authorization: "Bearer synthetic" },
      body: JSON.stringify({
        action: "room",
        seq: 3,
        question: "伪造",
        member: "男方",
        scope: "single",
        room: { called: false },
      }),
    }),
  );
  assert.equal((await r.json()).state, "ready");
  assert.deepEqual(writes, ["42"]);
  const payload = JSON.parse(s.body.input);
  assert.equal(payload.currentTurn.speaker, "女方");
  assert.equal(payload.currentTurn.question, "@助手 帮忙");
  assert.equal(payload.room.called, true);
  assert.doesNotMatch(s.body.agent.instructions, /style:无/);
  assert.match(s.body.agent.instructions, /积极插话/);
});
test("proactive topic requires a server lease, with no supplied or private chat", async () => {
  const { createAssessmentAgentHandler } = await handler;
  for (const granted of [false, true]) {
    const s = setup({ stream: true, output: "谁来接招？" }),
      orig = s.client.rpc,
      writes = [];
    s.client.rpc = async (name, args) => {
      if (name !== "cf_room_topic") return orig(name, args);
      assert.equal(args.p_user, "synthetic");
      if (args.p_answer) {
        writes.push(args);
        return { data: true };
      }
      return { data: granted ? { lease: "server-only", messages: [] } : null };
    };
    s.memberClient().rpc = () => {
      throw Error("unexpected private read");
    };
    const r = await createAssessmentAgentHandler(s)(
      new Request("https://synthetic.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer synthetic" },
        body: JSON.stringify({
          action: "topic",
          question: "伪造",
          lease: "fake",
        }),
      }),
    );
    assert.equal((await r.json()).state, granted ? "ready" : "quiet");
    if (!granted) {
      assert.equal(s.calls, 0);
      continue;
    }
    assert.equal(writes[0].p_lease, "server-only");
    assert.match(s.body.agent.instructions, /主动开场/);
    assert.doesNotMatch(s.body.input, /伪造|server-only/);
    assert.equal(JSON.parse(s.body.input).currentTurn, undefined);
  }
});
test("explicit entertainment resets stale topics, rotates games and preserves followups", async () => {
  const { roomTurn, finishGame } = await handler;
  const room = { messages: [{ seq: 12, speaker: "助手", body: "旧话题" }] };
  const first = roomTurn(room, "男方", "今天有点无聊");
  assert.ok(first.game);
  assert.deepEqual(first.context.messages, []);
  assert.equal(finishGame("我又说废话了", first.game), first.game);
  assert.equal(finishGame("你俩谁先来？", first.game), "你俩谁先来？");
  room.messages.push({ speaker: "助手", body: first.game, seq: 18 });
  const next = roomTurn(room, "男方", "那你说点有意思的");
  assert.ok(next.game);
  assert.notEqual(first.game, next.game);
  assert.equal(roomTurn(room, "女方", "肯定是他！").context, room);
  for (const q of [
    "我难过得要命，太无聊了",
    "我说他无聊，他生气了",
    "不要开玩笑",
    "最近有点头痛",
  ])
    assert.equal(roomTurn(room, "女方", q).game, undefined);
  room.messages.push({ speaker: "女方", body: "我现在真的很难过" });
  assert.equal(roomTurn(room, "男方", "无聊").game, undefined);
});
test("Lele recalls one related joke only while playing and suppresses a repeated callback", async () => {
  const { roomTurn } = await handler;
  const room = {
    messages: [{ speaker: "女方", seq: 40, body: "他又来了" }],
    callbacks: [
      { seq: 2, body: "我保证下棋输了就给猫交学费" },
      { seq: 1, body: "哈哈我最会唱歌" },
    ],
  };
  const play = roomTurn(room, "男方", "这盘棋敢不敢赌？");
  assert.equal(play.mode, "callback");
  assert.equal(play.context.oldJoke.seq, 2);
  assert.equal(play.context.oldJoke.speaker, "男方");
  assert.equal(play.context.callbacks, undefined);
  for (const q of ["不想下棋，我很难过", "找个话题", "今晚几点回来"]) {
    const r = roomTurn(room, "男方", q);
    assert.equal(r.context.oldJoke, undefined);
    assert.equal(r.context.callbacks, undefined);
  }
  room.messages.push({ speaker: "助手", seq: 41, body: "学费交了吗？" });
  assert.notEqual(roomTurn(room, "男方", "这盘棋敢不敢赌？").mode, "callback");
});
test("Lele continues a bit, pays off a trap and stops on distress", async () => {
  const { roomTurn } = await handler;
  const messages = [{ speaker: "助手", seq: 11, body: "我正式辞职。" }];
  const run = (q) => roomTurn({ messages }, "女方", q);
  assert.equal(run("批准，走吧").mode, "scene");
  messages.push({ speaker: "助手", seq: 13, body: "你俩谁当老板？" });
  assert.equal(run("肯定是我").mode, "payoff");
  assert.equal(run("别闹了，我真的生气了").mode, "listen");
});
test("Lele drops its own recurring punchline without losing what people said", async () => {
  const { roomTurn } = await handler;
  for (const bit of ["Excel", "自动洗碗机"]) {
    const messages = [{ speaker: "男方", body: "今天休息", seq: 1 },
      { speaker: "助手", body: "你还记得" + bit + "吗？", seq: 2 }];
    const run = question => roomTurn({ messages }, "女方", question).context.messages;
    for (const q of ["哈哈哈哈", "@乐乐 温柔一点", "乐乐攻击性好强", "今天想去看电影，推荐哪部？"]) {
      assert.deepEqual(run(q), [messages[0]]);
    }
    messages.push({ speaker: "助手", body: bit + "又来了", seq: 3 });
    assert.deepEqual(run("回家啦"), [messages[0]]);
    assert.equal(run("你刚才说什么").at(-1), messages[2]);
    assert.equal(messages.length, 3);
  }
});
test("calling the cat alone does not revive an unrelated joke", async () => {
  const { roomTurn } = await handler;
  const room = { messages: [], callbacks: [{ seq: 1, body: "乐乐，养你个傻猫" }] };
  assert.equal(roomTurn(room, "男方", "@乐乐 你喜欢下雨吗").context.oldJoke, undefined);
});
test("mediation follows speakers and corrections, not the cat's earlier guesses", async () => {
  const { roomTurn } = await handler;
  const messages = [
    { speaker: "女方", body: "评评理，我说他唱歌跑调。" },
    { speaker: "助手", body: "他大喊了。" },
    { speaker: "男方", body: "我声音很小。" },
  ];
  const room = { messages, callbacks: [{ body: "哈哈旧梗" }] };
  const run = (q, who = "女方") => roomTurn(room, who, q);
  assert.equal(run("哈哈哈哈").mode, "quiet");
  assert.equal(run("他很严肃").mode, "mediate");
  const next = run("我再说一遍，声音很小", "男方");
  assert.equal(next.mode, "mediate");
  assert.deepEqual(next.context.messages.map(r => r.relation), ["伴侣", "当前提问者"]);
  assert.doesNotMatch(JSON.stringify(next.context), /大喊|旧梗/);
  assert.equal(run("换个话题").mode, "improv");
  messages.push({ speaker: "女方", body: "不评了" });
  assert.notEqual(run("乐乐来怼我").mode, "mediate");
  assert.equal(run("刚才那事谁的问题").context.messages[0].body, messages[0].body);
});
test("direct dispute requests reach the model without comedy instructions", async () => {
  const { createAssessmentAgentHandler } = await handler;
  const s = setup({ stream: true });
  await createAssessmentAgentHandler(s)(new Request("https://synthetic.invalid", {
    method: "POST", headers: { "x-report-worker-key": "synthetic" },
    body: JSON.stringify({action: "diagnostic", scenario: "mediation"}),
  }));
  assert.match(s.body.agent.instructions, /区分起因/);
  assert.doesNotMatch(s.body.agent.instructions, /积极插话|互损|补刀/);
  assert.equal(s.body.agent.text.verbosity, "medium");
  assert.equal(JSON.parse(s.body.input).room.messages.length, 3);
});

test("professional topic change restores normal without leaking control tags",async()=>{
  const {createAssessmentAgentHandler}=await handler;
  const s=setup({stream:true,output:"[[normal]]\n今晚吃什么？"});
  const res=await createAssessmentAgentHandler(s)(new Request("https://synthetic.invalid",{
    method:"POST", headers:{"x-report-worker-key":"synthetic"},
    body:JSON.stringify({action:"diagnostic",scenario:"professional-switch"}),
  }));
  const data=await res.json();
  assert.equal(data.professional,false);
  assert.equal(data.answer,"今晚吃什么？");
  assert.equal(s.body.spend_control.limit,10);
  assert.deepEqual(s.body.agent.tools,[{type:"web_search",mode:"live"}]);
  assert.match(s.body.agent.instructions,/不要开玩笑/);
  assert.equal(JSON.parse(s.body.input).topicStart,"火星为什么是红色");
});

test("professional requests fail closed when the dedicated monthly pool is exhausted",async()=>{
  const {createAssessmentAgentHandler}=await handler;
  const s=setup({stream:true}), rpc=s.client.rpc;
  s.client.rpc=async(name,args)=>name==="cf_professional_claim"?{data:null}:rpc(name,args);
  const r=await createAssessmentAgentHandler(s)(new Request("https://synthetic.invalid",{
    method:"POST", headers:{"x-report-worker-key":"synthetic"},
    body:JSON.stringify({action:"diagnostic",scenario:"professional"}),
  }));
  assert.equal(r.status,429);
  assert.equal(s.calls,0);
});

test("Lele leaves mediation for unrelated plans and can review its own prior analysis", async()=>{
  const {roomTurn}=await handler;
  const messages=[{speaker:"女方",body:"@乐乐 评评理，他跟我吵架了"},
    {speaker:"助手",body:"要先听两人的说法。"}];
  const run=q=>roomTurn({messages,called:true},"女方",q);
  const review="@乐乐 你对专业版乐乐的回复怎么评价";
  assert.equal(run(review).context.priorAnswer,messages[1].body);
  messages.push({speaker:"女方",body:review});
  assert.equal(run("那他的语气呢").mode,"mediate");
  const sport="@乐乐 你说今晚我们要不要去打羽毛球";
  assert.equal(run(sport).mode,"improv");
  assert.deepEqual(run(sport).context.messages,[]);
  messages.push({speaker:"女方",body:sport});
  assert.equal(run("为什么").mode,"improv");
  assert.equal(run("你就做你自己").mode,"improv");
  assert.equal(run("我真的很伤心").mode,"listen");
  assert.equal(run("回来评评理").mode,"mediate");
});
