import { createBoundedFetch } from "./connection-recovery.mjs";
const { createClient } = window.supabase;
const network = createBoundedFetch(undefined, 12000);
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return [...bytes]
    .map(
      (b, i) =>
        ([4, 6, 8, 10].includes(i) ? "-" : "") +
        b.toString(16).padStart(2, "0"),
    )
    .join("");
}
async function timed(task, ms = 12000) {
  let timer;
  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const $ = (id) => document.getElementById(id),
  sb = createClient(
    "https://uaedhyqvaiazpvfsixqg.supabase.co",
    "sb_publishable_Uwj6ZDUgUtkJ9w-UCinUCQ_wAglezjG",
    {
      global: {
        fetch: (input, init) =>
          String(input).includes("/functions/v1/")
            ? fetch(input, init)
            : network(input, init),
      },
      auth: { persistSession: true, autoRefreshToken: true },
    },
  );
const node = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const params = new URL(location.href).searchParams;
const inRoom = !params.has("member") && !params.has("solo");
$(inRoom ? "room" : "solo").hidden = false;
// Android keyboards can pan the visual viewport without resizing the layout.
// Keep both edges in view and preserve the reading position in older messages.
const viewport = window.visualViewport;
const chat = $(inRoom ? "room" : "solo");
const chatStream = $(inRoom ? "roomStream" : "stream");
let resizeFrame;
function fitChat() {
  if (!viewport || resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    if (!viewport.height || viewport.scale !== 1) return;
    const atEnd = chatStream.scrollHeight - chatStream.clientHeight - chatStream.scrollTop < 40;
    chat.style.height = viewport.height + "px";
    chat.style.top = viewport.offsetTop + "px";
    chat.classList.toggle("compact", viewport.height < 490);
    if (atEnd) chatStream.scrollTop = chatStream.scrollHeight;
  });
}
viewport?.addEventListener("resize", fitChat);
viewport?.addEventListener("scroll", fitChat);
window.addEventListener("pageshow", fitChat);
window.addEventListener("resize", fitChat);
fitChat();
const proButton = document.querySelector(".chat:not([hidden]) .proSwitch");
const proHint = proButton.nextElementSibling;
let pro = null;
function setProfessional(on, hint = inRoom ? "点猫叫乐乐，点头像提及对方" : "点击开启 · 按需联网查证") {
  pro = on ? {} : null;
  proButton.setAttribute("aria-pressed", String(on));
  proHint.textContent = on ? "按需联网 · 换话题自动退出" : hint;
}
proButton.onclick = () => setProfessional(!pro);
function beginMode(question, seq) {
  if (!pro) return null;
  if (pro.anchor && /^(?:[@＠]乐乐\s*)?(?:换个?话题|说点别的|不聊这个|退出专业模式|回到普通模式)/.test(question)) {
    setProfessional(false, "已恢复日常聊天");
    return null;
  }
  const mode = pro;
  const fields = { professional: true, ...mode.anchor };
  if (seq) mode.anchor = { topicSeq: seq };
  else mode.anchor ||= { topicStart: question };
  const id = mode.latest = Symbol();
  proHint.textContent = "正在分析…";
  return { fields, finish(data) {
    if (pro !== mode || mode.latest !== id) return;
    if (data?.professional === false) setProfessional(false, "已恢复日常聊天");
    else proHint.textContent = "详细分析 · 换话题自动退出";
  }};
}
function linkSources(box) {
  const text = box.textContent;
  if (!text.includes("https://")) return;
  box.replaceChildren();
  let start = 0;
  for (const match of text.matchAll(/https:\/\/[a-zA-Z0-9.-]+(?:\/[^\s<>"'，。；、）】)\]]*)?/g)) {
    const link = node("a", match[0]);
    link.href = match[0];
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    box.append(text.slice(start, match.index), link);
    start = match.index + match[0].length;
  }
  box.append(text.slice(start));
}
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
    const portrait = node("span", null, "portrait");
    portrait.append(image);
    b.append(
      portrait,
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

let thread, before;
const scroll = () =>
  requestAnimationFrame(() => {
    $("stream").scrollTop = $("stream").scrollHeight;
  });
function clearChat() {
  setProfessional(false);
  ++chatVersion;
  thread = uuid();
  before = null;
  $("conversation").replaceChildren();
  $("older").hidden = true;
  $("intro").hidden = false;
  $("question").value = "";
  $("send").disabled = !agentAvailable;
}
function reset() {
  stopRoom();
  agentAvailable = false;
  clearChat();
  $("history").disabled =
    $("clear").disabled =
    $("options").disabled =
    $("older").disabled =
      false;
  $("scope").value = "none";
  $("day").value = today;
  $("context").hidden = true;
  resetMail();
  $("threads").replaceChildren();
  $("notes").replaceChildren();
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  $("status").textContent = "";
  $("agentState").textContent = "";
}
function changeContext() {
  const scope = $("scope").value;
  $("context").hidden = scope === "none";
  $("members").hidden = scope !== "single";
  $("reportLink").href =
    scope === "none"
      ? "assessment.html"
      : "assessment.html?" +
        new URLSearchParams({ member: selected, day: $("day").value });
  $("status").textContent = !user
    ? "请登录"
    : scope === "none"
      ? ""
      : $("day").value +
        " · " +
        (scope === "pair" ? "两人" : profileName(selected)) +
        "的报告";
}
let mailVersion = 0,
  nonce = null;
function resetMail() {
  ++mailVersion;
  nonce = null;
  $("relayBody").value = "";
  $("letters").replaceChildren();
  $("incoming").hidden = true;
  $("incoming").textContent = "";
  $("relayState").textContent = "";
  $("relaySend").disabled = false;
  $("relayBody").disabled = false;
}
async function refreshMail() {
  if (inRoom || !user || document.hidden) return;
  const v = ++mailVersion;
  try {
    const rows = await rpc("cf_relay_inbox", {});
    if (v !== mailVersion) return;
    const received = rows.filter((row) => !row.mine);
    $("incoming").hidden = !received.length;
    $("incoming").textContent = received.length
      ? "来自 " +
        profileName(received[0].member || (role === "女方" ? "男方" : "女方")) +
        " 的留言 · " +
        received[0].day +
        "  ›"
      : "";
    $("letters").replaceChildren();
    for (const row of rows) {
      const card = node("article", null, "reference");
      card.append(
        node("strong", (row.mine ? "我" : "TA") + " · " + row.day),
        node("p", row.body),
      );
      if (row.mine) {
        const undo = node("button", "撤回留言");
        undo.onclick = async () => {
          if (!confirm("撤回这条留言？已有的聊天回答不会被删除。")) return;
          try {
            await rpc("cf_daily_message_delete", { p_id: row.id });
            await refreshMail();
          } catch {
            $("relayState").textContent = "撤回失败，请重试";
          }
        };
        card.append(undo);
      }
      $("letters").append(card);
    }
  } catch {
    if (v === mailVersion)
      $("relayState").textContent = "读取留言失败，请稍后重试";
  }
}
function mail(draft = "") {
  if (!user) return;
  if (draft && draft !== $("relayBody").value) {
    if ($("relayBody").value && !confirm("替换之前的留言草稿？")) return;
    $("relayBody").value = draft;
    nonce = null;
  }
  $("tools").close();
  $("relayState").textContent = "";
  $("relayLabel").textContent =
    "写给 " +
    profileName(role === "女方" ? "男方" : "女方") +
    " · 仅发送下方文字";
  $("mail").showModal();
  void refreshMail();
}
$("relayBody").oninput = () => {
  nonce = null;
};
$("relayForm").onsubmit = async (e) => {
  e.preventDefault();
  const body = $("relayBody").value.trim(),
    v = version;
  if (!body || !user || $("relaySend").disabled) return;
  nonce ??= uuid();
  $("relaySend").disabled = $("relayBody").disabled = true;
  try {
    const id = await rpc("cf_relay", { p_body: body, p_nonce: nonce });
    if (v !== version) return;
    if (typeof id !== "string") throw Error("missing receipt");
    nonce = null;
    $("relayBody").value = "";
    $("relayState").textContent = "已写入双人留言，TA 打开助手即可查看。";
    await refreshMail();
  } catch {
    if (v === version)
      $("relayState").textContent = "未确认发送成功，重试不会重复发送。";
  } finally {
    if (v === version)
      $("relaySend").disabled = $("relayBody").disabled = false;
  }
};
$("incoming").onclick = $("openMail").onclick = () => mail();
document.addEventListener("visibilitychange", () => void refreshMail());
setInterval(() => void refreshMail(), 30000);
function bubble(q, a) {
  $("intro").hidden = true;
  const question = node("div", q, "message user"),
    answer = node("div", a, "message assistant");
  const draft = q.match(
    /^(?:请|麻烦你|你)?(?:帮我|替我)?(?:和|跟|告诉|提醒|转告|转达给|给)(?:我|我的)?(?:媳妇儿?|老婆|妻子|老公|丈夫|他|她|TA)(?:说一声|说|讲|留言)?[，,:： ]*(.{1,500})$/iu,
  )?.[1];
  if (draft) {
    const send = node("button", "预览并转达");
    send.onclick = () => mail(draft);
    question.append(send);
  }
  linkSources(answer);
  return [question, answer];
}
function newChat() {
  clearChat();
  $("scope").value = "none";
  selected = role;
  $("day").value = today;
  paintMembers();
  changeContext();
}
$("clear").onclick = newChat;
for (const id of ["day", "scope"]) $(id).onchange = changeContext;
for (const button of document.querySelectorAll(".close"))
  button.onclick = () => button.closest("dialog").close();
$("options").onclick = async () => {
  $("tools").showModal();
  if (!user) return;
  const v = version;
  try {
    const notes = await rpc("cf_companion_memory", {});
    if (v !== version) return;
    $("notes").replaceChildren();
    $("noteState").textContent = "";
    for (const row of notes.filter((r) => r.author === role)) {
      const item = node("article", null, "reference"),
        remove = node("button", "删除旧便签");
      item.append(node("p", row.body), remove);
      $("notes").append(item);
      remove.onclick = async () => {
        if (!confirm("删除这条私人便签？")) return;
        try {
          await rpc("cf_companion_memory", { p_remove: row.id });
          item.remove();
        } catch {
          $("noteState").textContent = "删除失败";
        }
      };
    }
  } catch {
    $("noteState").textContent = "旧记忆读取失败";
  }
};
async function resume(id, older = false) {
  const v = ++chatVersion;
  $("send").disabled = true;
  $("older").disabled = true;
  try {
    const rows = await rpc("cf_private_chat", {
      p_thread: id,
      p_before: older ? before : null,
    });
    if (v !== chatVersion) return;
    if (!rows?.length) {
      $("older").hidden = true;
      return;
    }
    if (!older) {
      if (thread !== id) setProfessional(false);
      thread = id;
      $("conversation").replaceChildren();
      $("question").value = "";
      const settings = rows.at(-1).settings || {};
      selected = settings.member || role;
      $("day").value = settings.day || today;
      $("scope").value = settings.scope || "none";
      paintMembers();
      changeContext();
      $("drawer").close();
    }
    const height = $("stream").scrollHeight;
    before = rows[0].seq;
    $("older").hidden = rows.length < 40;
    $("conversation").prepend(
      ...rows.flatMap((row) => bubble(row.question, row.answer)),
    );
    if (older) $("stream").scrollTop += $("stream").scrollHeight - height;
    else scroll();
  } catch {
    if (v === chatVersion)
      $("status").textContent = "对话读取失败，请从历史重试";
  } finally {
    if (v === chatVersion) {
      $("send").disabled = !agentAvailable;
      $("older").disabled = false;
    }
  }
}
$("older").onclick = () => void resume(thread, true);
async function list(auto = false) {
  const v = chatVersion;
  if (!user) return;
  if (!auto) {
    $("drawer").showModal();
    $("threads").textContent = "正在读取…";
  }
  try {
    const rows = await rpc("cf_private_chat", {});
    if (v !== chatVersion) return;
    if (auto) {
      if (rows?.length && !$("question").value) await resume(rows[0].thread_id);
      return;
    }
    $("threads").replaceChildren();
    if (!rows.length) $("threads").textContent = "还没有已保存的对话";
    for (const row of rows) {
      const item = node("article"),
        open = node("button", row.title),
        remove = node("button", "删除");
      open.append(
        node("small", new Date(row.created_at).toLocaleString("zh-CN")),
      );
      open.onclick = () => void resume(row.thread_id);
      remove.onclick = async () => {
        if (!confirm("永久删除这段对话？助手将不再调取它。")) return;
        try {
          await rpc("cf_private_chat", {
            p_thread: row.thread_id,
            p_delete: true,
          });
          item.remove();
          if (thread === row.thread_id) newChat();
        } catch {
          remove.textContent = "重试删除";
        }
      };
      item.append(open, remove);
      $("threads").append(item);
    }
  } catch {
    if (v === chatVersion)
      $(auto ? "status" : "threads").textContent = "历史同步失败，请稍后重试";
  }
}
$("history").onclick = () => void list();
$("question").oninput = () => {
  const q = $("question");
  q.style.height = "auto";
  q.style.height = q.scrollHeight + "px";
};
$("question").onkeydown = (e) => {
  if (
    e.key === "Enter" &&
    !e.shiftKey &&
    !e.isComposing &&
    matchMedia("(pointer:fine)").matches
  ) {
    e.preventDefault();
    $("ask").requestSubmit();
  }
};
const agentMessages = {
  available: "在线 · 共同记忆",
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
    $("tools").showModal();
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

  const mode = beginMode(question);
  const [outgoing, answer] = bubble(question, mode ? "正在整理依据…" : "让我想一想…");
  conversation.append(outgoing, answer);
  scroll();
  $("question").value = "";
  $("question").oninput();
  $("history").disabled =
    $("clear").disabled =
    $("options").disabled =
    $("older").disabled =
      true;
  try {
    const r = await sb.functions.invoke("assessment-agent", {
      body: {
        action: "companion",
        ...mode?.fields,
        day: date,
        member,
        question,
        scope: $("scope").value,
        thread,
      },
    });
    if (v !== chatVersion || owner !== user?.id) return;
    if (r.error) {
      const info = await r.error.context?.json?.().catch(() => null);
      if (v !== chatVersion) return;
      answer.textContent =
        {
          session_budget_exceeded: "本轮达到费用上限，未能完成回答。可以缩小问题范围再试。",
          incomplete_response: "本轮未完整返回，请稍后再试。",
          memory_unavailable: "历史暂时无法读取，请稍后再试。",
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
      mode?.finish(d);
      linkSources(answer);
      if (d.stored === false)
        answer.append(node("small", "本轮未保存，请保留当前页面。"));
      else {
        answer.dataset.ready = "1";
        if (location.search)
          history.replaceState(null, "", location.pathname + "?solo=1");
      }
    }
  } catch {
    if (v === chatVersion)
      answer.textContent = "暂时没有取得回答，请稍后重试。";
  } finally {
    if (v === chatVersion) {
      $("send").disabled = !agentAvailable;
      $("history").disabled =
        $("clear").disabled =
        $("options").disabled =
        $("older").disabled =
          false;
      if (!answer.dataset.ready) {
        mode?.finish();
        const retry = node("button", "重新编辑");
        retry.onclick = () => {
          $("question").value = question;
          $("question").focus();
        };
        answer.append(retry);
      }
      answer.scrollIntoView({ block: "nearest" });
    }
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
let disposeRoom;
function stopRoom() {
  disposeRoom?.();
  disposeRoom = null;
  $("roomLog").replaceChildren();
  $("roomSend").textContent = "↑";
  $("mentionJump").hidden =
    $("mentionMenu").hidden =
    $("roomReconnect").hidden =
      true;
  delete $("mentionJump").dataset.seq;
  if (user === null) $("roomText").value = "";
  $("roomNames").textContent = "正在连接…";
  $("roomStatus").textContent = "";
  $("roomSend").disabled = true;
  $("roomOlder").hidden = true;
  $("roomEmpty").hidden = false;
}
function startRoom(v, initial) {
  const other = role === "女方" ? "男方" : "女方",
    tab = uuid();
  const jump = $("mentionJump"),
    menu = $("mentionMenu");
  let peer = "连接中",
    self = "在线",
    pingVersion = 0;
  function names() {
    $("roomNames").textContent = ["女方", "男方"]
      .map(
        (m) =>
          (m === role ? "我" : profileName(m)) +
          " · " +
          (m === role ? self : peer),
      )
      .join("　");
    $("mentionOther").textContent = "@" + profileName(other);
  }
  let nextTopicCheck = 0,
    topicTimer;
  function checkTopic() {
    if (
      !current() ||
      document.hidden ||
      pro ||
      field.value.trim() ||
      send.disabled ||
      Date.now() < nextTopicCheck
    )
      return;
    const latest =
      Date.parse(labels.get(log.lastElementChild)?.created_at) || 0;
    if (Date.now() - latest < 1800000) return;
    nextTopicCheck = Date.now() + 300000;
    void sb.functions
      .invoke("assessment-agent", { body: { action: "topic" } })
      .then((r) => {
        if (current() && r.data?.state === "ready") void read();
      })
      .catch(() => {});
  }
  async function ping(visible = !document.hidden) {
    const id = ++pingVersion;
    if (!navigator.onLine) {
      self = "离线";
      peer = "未知";
      names();
      return;
    }
    try {
      const online = await timed(
        rpc("cf_room_ping", { p_tab: tab, p_visible: visible }),
        8000,
      );
      if (!current() || id !== pingVersion) return;
      if (visible && Date.now() >= nextTopicCheck) {
        clearTimeout(topicTimer);
        topicTimer = setTimeout(checkTopic, 4000);
      }
      peer = online === true ? "在线" : online === false ? "离线" : "未知";
      self = visible ? "在线" : "离线";
    } catch {
      if (!current() || id !== pingVersion) return;
      peer = "未知";
      self = "重连中";
    }
    names();
  }

  const log = $("roomLog"),
    stream = $("roomStream"),
    field = $("roomText"),
    status = $("roomStatus"),
    send = $("roomSend"),
    older = $("roomOlder");
  let first,
    last = 0,
    live = false,
    loading = false,
    again = false,
    retry,
    delay,
    channel,
    active = true;
  const current = () => active && version === v;
  names();
  const labels = new Map();
  const seenKey = "cf-room-mention-" + user.id;
  let seen = 0;
  try {
    seen = Number(localStorage.getItem(seenKey)) || 0;
  } catch {}
  function label(row, box) {
    const mine = row.speaker === role,
      cat = row.speaker === "助手";
    const n = cat ? "乐乐" : mine ? "我" : profileName(row.speaker);
    const small = box.querySelector("small");
    small.replaceChildren(node("b", n), node("time", small.dataset.time));
    if (!cat)
      box.querySelector("img").src = $("members").querySelector(
        '[data-member="' + row.speaker + '"] img',
      ).src;
    box.querySelector("p").textContent = row.body.replace(
      /@(男方|女方)(?=\s|$)/g,
      (_, m) => "@" + profileName(m),
    );
    if (cat) linkSources(box.querySelector("p"));
  }
  void timed(rpc("cf_pair_profiles"))
    .then((data) => {
      if (!current() || !Array.isArray(data)) return;
      profiles = data;
      paintMembers();
      names();
      for (const [box, row] of labels) label(row, box);
    })
    .catch(() => {});

  function render(row) {
    const mine = row.speaker === role,
      cat = row.speaker === "助手";
    const box = node("article", null, mine ? "mine" : cat ? "cat" : "partner");
    const date = new Date(row.created_at);
    const sameDay = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Shanghai"}).format(date) === today;
    const time = date.toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      ...(sameDay ? {} : {month:"numeric",day:"numeric"}),
      hour: "2-digit",
      minute: "2-digit",
    });
    const name = cat ? "乐乐" : mine ? "我" : profileName(row.speaker);
    const avatar = new Image(34, 34);
    avatar.alt = "";
    avatar.src = cat
      ? "assets/ui/meal-cat-head.webp"
      : $("members").querySelector('[data-member="' + row.speaker + '"] img')
          .src;
    const content = node("div");
    content.append(node("small", name + " · " + time), node("p", row.body));
    const face = node("span", null, "portrait");
    face.append(avatar);
    box.append(face, content);
    content.firstChild.dataset.time = time;
    labels.set(box, row);
    label(row, box);
    if (!mine && !cat) {
      avatar.onclick = () => tag(other);
      avatar.style.cursor = "pointer";
      if (row.body.includes("@" + role)) {
        box.classList.add("mentioned");
        if (row.seq > seen && row.seq > Number(jump.dataset.seq || 0)) {
          jump.dataset.seq = row.seq;
          jump.hidden = false;
          jump.textContent = "有人 @ 了我 · 查看";
          jump.onclick = () => {
            box.scrollIntoView({ block: "center" });
            jump.hidden = true;
            seen = row.seq;
            try {
              localStorage.setItem(seenKey, seen);
            } catch {}
          };
        }
      }
    }
    return box;
  }
  async function read(back = false) {
    if (!current() || document.hidden) return;
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    older.disabled = true;
    try {
      const rows =
        initial ??
        (await timed(
          rpc("cf_room", back ? { p_before: first } : { p_after: last }),
        ));
      initial = null;
      if (!current()) return;
      const bottom =
        stream.scrollHeight - stream.scrollTop - stream.clientHeight < 100;
      if (back || !last) older.hidden = rows.length < 50;
      if (rows.length) {
        const old = stream.scrollHeight;
        $("roomEmpty").hidden = true;
        if (back) {
          log.prepend(...rows.map(render));
          stream.scrollTop += stream.scrollHeight - old;
        } else {
          log.append(...rows.map(render));
          if (!last || bottom) stream.scrollTop = stream.scrollHeight;
          if (last && rows.length === 50) again = true;
        }
        if (!first || back) first = rows[0].seq;
        last = Math.max(last, rows.at(-1).seq);
      }
      if (status.dataset.error) {
        status.textContent = "";
        delete status.dataset.error;
      }
    } catch {
      if (current()) {
        status.dataset.error = "1";
        status.textContent = "群消息同步中断，正在重连…";
      }
    } finally {
      loading = false;
      if (current()) {
        older.disabled = false;
        if (again) {
          again = false;
          void read();
        }
      }
    }
  }
  async function invite(seq, mode) {
    if (!current()) return;
    try {
      const r = await sb.functions.invoke("assessment-agent", {
        body: { action: "room", seq, ...mode?.fields },
      });
      if (!current()) return;
      if (
        r.error?.context?.status === 429 ||
        r.data?.state === "budget_unavailable"
      ) {
        status.textContent =
          "消息已送到群里。乐乐的 AI 额度用完了，你俩照常聊。";
        return;
      }
      if (r.error?.context?.status === 502) {
        const info = await r.error.context.json().catch(() => null);
        if (current()) status.textContent = info?.state === "session_budget_exceeded"
          ? "本轮达到费用上限，未能完成回答。可以缩小问题范围再试。"
          : "消息已送达，乐乐本轮未能完成回答。";
        return;
      }
      if (r.error || !["ready", "quiet"].includes(r.data?.state)) throw Error();
      mode?.finish(r.data);
      await read();
    } catch {
      if (current())
        status.textContent = "消息已发出，乐乐暂时没连上。你们可以继续聊。";
    } finally { mode?.finish(); }
  }
  function tag(m) {
    const prefix = "@" + (m === "助手" ? "乐乐" : profileName(m)) + " ";
    const value = field.value.replace(/[@＠]$/, "") + prefix;
    if (value.length > 1000) {
      status.textContent = "字数已满，请先缩短消息。";
      return;
    }
    field.value = value;
    field.oninput();
    field.focus();
  }
  $("callCat").onclick = $("mentionCat").onclick = () => tag("助手");
  $("mentionOther").onclick = () => tag(other);
  $("mention").onclick = () => {
    menu.hidden = !menu.hidden;
  };
  field.onkeydown = (e) => {
    if (
      e.key === "Enter" &&
      !e.isComposing &&
      !e.shiftKey &&
      e.keyCode !== 229
    ) {
      e.preventDefault();
      $("roomForm").requestSubmit();
    }
  };
  field.oninput = () => {
    menu.hidden = !/[@＠]$/.test(field.value);
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
  };
  $("roomForm").onsubmit = async (e) => {
    e.preventDefault();
    const text = field.value.trim();
    if (!current() || send.disabled) return;
    if (!text) {
      field.focus();
      return;
    }
    if (!navigator.onLine) {
      status.textContent = "当前离线，联网后可重新发送。";
      return;
    }
    const body = text.replaceAll("@" + profileName(other), "@" + other);
    if (retry?.text !== text) retry = { text, body, id: uuid() };
    send.disabled = true;
    status.textContent = "发送中…";
    send.textContent = "…";
    try {
      const seq = await timed(
        rpc("cf_room", { p_body: retry.body, p_nonce: retry.id }),
      );
      if (!Number.isSafeInteger(seq)) throw Error();
      if (!current()) return;
      status.textContent = "";
      retry = null;
      if (field.value.trim() === text) {
        field.value = "";
        field.oninput();
      }
      stream.scrollTop = stream.scrollHeight;
      void read();
      clearTimeout(delay);
      const mode = beginMode(text, seq);
      if (mode || /[@＠](乐乐|助手|猫|小猫|陪伴助手)/.test(text)) void invite(seq, mode);
      else delay = setTimeout(() => void invite(seq), 1300);
    } catch {
      if (current())
        status.textContent = "没有确认发送，原文已保留，再点一次试试。";
    } finally {
      if (current()) {
        send.disabled = false;
        send.textContent = "↑";
      }
    }
  };
  older.onclick = () => void read(true);
  const resumeRoom = () => {
    network.abortOverdue();
    void ping();
    void read();
  };
  const away = () => void ping(false);
  const heartbeat = setInterval(() => {
    if (!document.hidden) void ping();
  }, 12000);
  window.addEventListener("pagehide", away);
  window.addEventListener("online", resumeRoom);
  window.addEventListener("offline", resumeRoom);
  void ping();
  document.addEventListener("visibilitychange", resumeRoom);
  window.addEventListener("pageshow", resumeRoom);
  const timer = setInterval(() => {
    if (!live) void read();
  }, 4500);
  const sync = setInterval(resumeRoom, 30000);
  disposeRoom = () => {
    active = false;
    clearTimeout(topicTimer);
    clearInterval(heartbeat);
    window.removeEventListener("pagehide", away);
    window.removeEventListener("online", resumeRoom);
    window.removeEventListener("offline", resumeRoom);
    clearInterval(timer);
    clearInterval(sync);
    clearTimeout(delay);
    document.removeEventListener("visibilitychange", resumeRoom);
    window.removeEventListener("pageshow", resumeRoom);
    if (channel) void sb.removeChannel(channel);
  };
  send.disabled = false;
  void read();
  if (sb.channel)
    channel = sb
      .channel("pair-room")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "cf_room_messages" },
        resumeRoom,
      )
      .subscribe((state) => {
        live = state === "SUBSCRIBED";
        if (live) resumeRoom();
      });
}
async function boot() {
  const v = ++version;
  reset();
  const session = await timed(sb.auth.getSession());
  if (v !== version) return;
  if (session.error || !session.data?.session?.user) {
    user = null;
    $("members").replaceChildren();
    $(inRoom ? "roomStatus" : "status").textContent =
      "请先在手帐中登录，再回到本页。";
    return;
  }
  const owner = session.data.session.user;
  const m = inRoom
    ? await timed(sb.rpc("cf_room_open", {}))
    : await sb
        .from("cf_members")
        .select("role")
        .eq("user_id", owner.id)
        .maybeSingle();
  if (v !== version) return;
  if (m.error || !["女方", "男方"].includes(m.data?.role)) {
    user = null;
    $("roomReconnect").hidden = false;
    $(inRoom ? "roomStatus" : "status").textContent =
      "暂时无法核验成员身份，请返回手帐检查登录。";
    return;
  }
  user = owner;
  role = m.data.role;
  selected = ["女方", "男方"].includes(
    new URL(location.href).searchParams.get("member"),
  )
    ? new URL(location.href).searchParams.get("member")
    : role;
  if (inRoom) {
    paintMembers();
    startRoom(v, m.data.rows);
    return;
  }
  try {
    profiles = await rpc("cf_pair_profiles");
  } catch {
    profiles = [];
  }
  if (v !== version) return;
  paintMembers();

  if (new URL(location.href).searchParams.has("member")) {
    $("scope").value = "single";
    $("day").value = new URL(location.href).searchParams.get("day") || today;
  }
  changeContext();
  if (!new URL(location.href).searchParams.has("member")) await list(true);
  if (v !== version) return;
  void refreshMail();
  void capability();
}
sb.auth.onAuthStateChange?.((event, session) => {
  if (event === "SIGNED_IN" && session?.user?.id !== user?.id) {
    ++version;
    user = null;
    profiles = [];
    reset();
    $("members").replaceChildren();
    setTimeout(connect, 0);
    return;
  }
  if (event === "SIGNED_OUT") {
    ++version;
    user = null;

    profiles = [];
    reset();
    $("members").replaceChildren();
    $(inRoom ? "roomStatus" : "status").textContent =
      "已退出账号，请返回手帐登录。";
  }
});
function connect() {
  const expected = version + 1;
  void boot().catch(() => {
    if (version !== expected) return;
    $("roomReconnect").hidden = false;
    $(inRoom ? "roomStatus" : "status").textContent = "连接超时，请重新连接。";
  });
}
$("roomReconnect").onclick = connect;
window.addEventListener("online", () => {
  if (inRoom && !$("roomReconnect").hidden) connect();
});
connect();
