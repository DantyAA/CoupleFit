const test = require("node:test"),
  assert = require("node:assert/strict");
const handler = import("../supabase/functions/assessment-agent/handler.mjs");
function setup({ member = true, state = 200, stream = false } = {}) {
  let calls = 0,
    body;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "synthetic" } } }) },
    rpc: async (name) => ({
      data:
        name === "cf_daily_worker_authorized" || name === "cf_ai_reserve"
          ? true
          : name === "cf_daily_report_diagnostic_claim"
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
            text: "42",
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
