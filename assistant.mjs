import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm";
const $ = (id) => document.getElementById(id),
  sb = createClient(
    "https://uaedhyqvaiazpvfsixqg.supabase.co",
    "sb_publishable_Uwj6ZDUgUtkJ9w-UCinUCQ_wAglezjG",
    { auth: { persistSession: true, autoRefreshToken: true } },
  );
const node = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
$("day").max = today;
$("day").value = new URL(location.href).searchParams.get("day") || today;
let user = null,
  role = null,
  selected = null,
  profiles = [],
  version = 0,
  chatVersion = 0,
  agentAvailable = false;
async function rpc(name, args) {
  const r = await sb.rpc(name, args);
  if (r.error) throw r.error;
  return r.data;
}
function profileName(member) {
  return profiles.find((p) => p.role === member)?.name || member;
}
function paintMembers() {
  const host = $("members");
  host.replaceChildren();
  for (const member of ["女方", "男方"]) {
    const p = profiles.find((p) => p.role === member),
      b = node("button", null, "member");
    b.type = "button";
    b.dataset.member = member;
    b.setAttribute("aria-pressed", String(selected === member));
    const a = p?.avatar;
    const image = new Image(38, 38);
    image.alt = "";
    image.src = /^data:image\/(webp|jpeg);base64,/.test(a || "")
      ? a
      : `assets/2d/avatar-${a === "female" || (!a && member === "女方") ? "female" : "male"}.webp`;
    b.append(
      image,
      node("span", profileName(member) + (member === role ? " · 我" : "")),
    );
    b.onclick = () => {
      selected = member;
      paintMembers();
      changeContext();
    };
    host.append(b);
  }
}

let turns = [],
  revision = 0;
function clearChat() {
  ++chatVersion;
  turns = [];
  $("conversation").replaceChildren();
  $("send").disabled = !agentAvailable;
}
function reset() {
  ++revision;
  agentAvailable = false;
  clearChat();
  $("question").value = "";
  $("note").value = "";
  $("notes").replaceChildren();
  $("noteState").textContent = "";
  $("count").textContent = "查看";
  $("status").textContent = "";
  $("agentState").textContent = "";
}
function changeContext() {
  clearChat();
  const scope = $("scope").value;
  $("context").hidden = scope === "none";
  $("members").hidden = scope !== "single";
  $("reportLink").href =
    "assessment.html?" +
    new URLSearchParams({ member: selected, day: $("day").value });
  $("status").textContent = user
    ? profileName(role) + " · 正在以本人身份聊天"
    : "请先登录";
}
$("clear").onclick = () => {
  clearChat();
  $("question").value = "";
};
for (const id of ["day", "scope", "useMemory"]) $(id).onchange = changeContext;
async function memory(args = {}) {
  if (!user) return;
  const current = ++revision;
  $("noteState").textContent = "同步中…";
  $("saveNote").querySelector("button").disabled = true;
  try {
    const rows = await rpc("cf_companion_memory", args);
    if (current !== revision) return;
    $("notes").replaceChildren();
    $("count").textContent = rows.length + " / 30";
    for (const row of rows) {
      const card = node("article", null, "reference"),
        remove = node("button", "删除");
      remove.onclick = () => {
        if (confirm("双方都会移除这条记忆，确定删除？"))
          void memory({ p_remove: row.id });
      };
      card.append(
        node(
          "strong",
          profileName(row.author) +
            " · " +
            new Date(row.created).toLocaleDateString("zh-CN"),
        ),
        node("p", row.body),
        remove,
      );
      $("notes").append(card);
    }
    if (args.p_body) $("note").value = "";
    if (args.p_remove) clearChat();
    $("noteState").textContent = rows.length ? "已同步" : "还没有共享便签";
  } catch (e) {
    if (current === revision)
      $("noteState").textContent = e.message?.includes("memory_full")
        ? "已存满，请先删除一条。"
        : "同步失败，请确认两人已绑定后重新展开。";
  } finally {
    if (current === revision)
      $("saveNote").querySelector("button").disabled = false;
  }
}
$("saveNote").onsubmit = (e) => {
  e.preventDefault();
  const body = $("note").value.trim();
  if (body) void memory({ p_body: body });
};
$("notebook").ontoggle = () => {
  if ($("notebook").open) void memory();
};
const agentMessages = {
  available: "官方代理接口已连接 · OpenAI Agents API",
  permission_required: "当前 API Key 缺少 Agents 接口权限，基础评测仍可查看。",
  api_unavailable: "当前项目暂未开放代理服务，基础评测仍可查看。",
  key_invalid: "服务端 API Key 未通过验证。",
  connection_unavailable: "代理暂时无法连接，基础评测仍可查看。",
  not_configured: "服务端尚未配置 OpenAI 密钥。",
};
async function capability() {
  if (!user) return;
  const v = version;
  $("agentState").textContent = "正在检查代理接口…";
  try {
    const r = await sb.functions.invoke("assessment-agent", {
      body: { action: "capabilities" },
    });
    if (v !== version) return;
    const data = r.data;
    agentAvailable = !r.error && data?.state === "available";
    $("agentState").textContent =
      agentMessages[data?.state] || "代理暂时无法连接，基础评测仍可查看。";
    $("send").disabled = !agentAvailable;
  } catch {
    if (v === version)
      $("agentState").textContent = agentMessages.connection_unavailable;
  }
}
$("ask").onsubmit = async (event) => {
  event.preventDefault();
  if (!agentAvailable || !user || $("send").disabled) return;
  if (
    $("scope").value !== "none" &&
    (!$("day").value || !$("day").reportValidity())
  ) {
    $("day").focus();
    return;
  }
  if ($("scope").value === "none") $("day").value = today;
  const question = $("question").value.trim();
  if (!question) return;
  const v = ++chatVersion,
    owner = user.id,
    member = selected,
    date = $("day").value;
  $("send").disabled = true;
  const conversation = $("conversation");
  const bubble = node("div", question, "message user");
  const remember = node("button", "写进共享便签");
  remember.type = "button";
  remember.onclick = () => {
    if ($("note").value && !confirm("替换还没保存的便签草稿？")) return;
    $("notebook").open = true;
    $("note").value = question.slice(0, 300);
    $("note").focus();
  };
  bubble.append(remember);
  conversation.append(bubble);
  const answer = node("div", "让我想一想…", "message assistant");
  conversation.append(answer);
  try {
    const r = await sb.functions.invoke("assessment-agent", {
      body: {
        action: "companion",
        day: date,
        member,
        question,
        scope: $("scope").value,
        useMemory: $("useMemory").checked,
        history: turns,
      },
    });
    if (v !== chatVersion || owner !== user?.id) return;
    if (r.error) {
      const info = await r.error.context?.json?.().catch(() => null);
      if (v !== chatVersion) return;
      answer.textContent =
        {
          memory_unavailable: "记忆读取失败，可关闭参考记忆再试。",
          budget_unavailable: "共用预算或次数已达上限。",
          records_unavailable: "报告读取失败，请稍后重试。",
        }[info?.state] || "连接失败，请稍后再试。";
      return;
    }
    const d = r.data;
    answer.textContent =
      d?.state === "ready"
        ? d.answer
        : {
            budget_unavailable:
              "当前AI预算或次数已达到限制，计算与已保存报告仍可查看。",
            no_report: "这一天还没有已保存日报。",
            permission_required: "当前密钥缺少 Agents 接口权限。",
            provider_limit: "API额度或调用限额暂不可用。",
            incomplete_response: "本次代理未完成回答，已有记录未受影响。",
          }[d?.state] || "本次未取得代理回答，记录未受影响。";
    if (d?.state === "ready") {
      turns = [...turns, { question, answer: d.answer }].slice(-4);
      if ($("question").value.trim() === question) $("question").value = "";
    }
  } catch {
    if (v === chatVersion)
      answer.textContent = "暂时没有取得回答，请稍后重试。";
  } finally {
    if (v === chatVersion) $("send").disabled = !agentAvailable;
  }
};
for (const button of document.querySelectorAll("[data-question]"))
  button.onclick = () => {
    if (button.hasAttribute("data-health") && $("scope").value === "none") {
      $("scope").value = "single";
      changeContext();
    }
    $("question").value = button.dataset.question;
    $("question").focus();
  };
async function boot() {
  const v = ++version;
  reset();
  const session = await sb.auth.getSession();
  if (v !== version) return;
  if (session.error || !session.data?.session?.user) {
    user = null;
    $("members").replaceChildren();
    $("status").textContent = "请先在手帐中登录，再回到本页。";
    return;
  }
  const owner = session.data.session.user;
  const m = await sb
    .from("cf_members")
    .select("role")
    .eq("user_id", owner.id)
    .maybeSingle();
  if (v !== version) return;
  if (m.error || !["女方", "男方"].includes(m.data?.role)) {
    user = null;
    $("status").textContent = "暂时无法核验成员身份，请返回手帐检查登录。";
    return;
  }
  user = owner;
  role = m.data.role;
  selected = ["女方", "男方"].includes(
    new URL(location.href).searchParams.get("member"),
  )
    ? new URL(location.href).searchParams.get("member")
    : role;
  try {
    profiles = await rpc("cf_pair_profiles");
  } catch {
    profiles = [];
  }
  if (v !== version) return;
  paintMembers();
  if (new URL(location.href).searchParams.has("member"))
    $("scope").value = "single";
  changeContext();
  void memory();
  void capability();
}
sb.auth.onAuthStateChange?.((event, session) => {
  if (event === "SIGNED_IN" && session?.user?.id !== user?.id) {
    ++version;
    user = null;
    profiles = [];
    reset();
    $("members").replaceChildren();
    setTimeout(() => void boot(), 0);
    return;
  }
  if (event === "SIGNED_OUT") {
    ++version;
    user = null;

    profiles = [];
    reset();
    $("members").replaceChildren();
    $("status").textContent = "已退出账号，请返回手帐登录。";
  }
});
void boot().catch(() => {
  $("status").textContent = "暂时无法连接云端，请刷新重试。";
});
