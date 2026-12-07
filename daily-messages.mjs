import {displayName} from './pair-profiles.mjs';
import {shanghaiClock} from './health-daily-tasks.mjs';
let welcomeBubble, welcomeTimer;
const shownOnLogin=new Set();
let backend, dialog, list, status, input, send, replyLabel, replyCancel, currentDay, replyTo = null, nonce = null, pending = false, version = 0, opener, timer, readVersion = 0, lastMessages = "";
const node = (tag, text, className) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (className) n.className = className;
  return n;
};
function setDailyMessageBackend(value) {
  version++;
  backend = value;
  clearTimeout(welcomeTimer);
  welcomeBubble?.remove();
  if(value?.messages)void showWelcomeMessage(value,version);
  clearInterval(timer);
  if (dialog?.open) dialog.close();
  list?.replaceChildren();
  lastMessages = "";
  if (input) input.value = "";
  replyTo = null;
  nonce = null;
  pending = false;
}
async function showWelcomeMessage(host, accountVersion) {
  const today=shanghaiClock().day;
  try {
    {
      const day=today;
      const messages=await host.messages(day);
      if(backend!==host||version!==accountVersion||dialog?.open)return;
      const message=[...messages].reverse().find(row=>!row.mine&&!row.deleted&&row.body);
      if(!message)return;
      const key="cf-welcome-message:"+host.role+":"+message.id;
      if(shownOnLogin.has(key))return;
      try { if(localStorage.getItem(key))return;localStorage.setItem(key,"1"); } catch {}
      shownOnLogin.add(key);
      const bubble=node("div",null,"login-message-bubble");
      const button=node("button");
      button.type="button";
      button.append(node("strong",displayName(message.member)+" 的留言"),node("span",message.body));
      bubble.setAttribute("aria-live","polite");
      bubble.append(button);
      button.onclick=()=>{clearTimeout(welcomeTimer);bubble.remove();void open(day,document.querySelector(".day-message-entry"));};
      welcomeBubble=bubble;
      document.body.append(bubble);
      const dismiss=()=>{ if(bubble.matches(":focus-within,:hover")){welcomeTimer=setTimeout(dismiss,1500);return;}bubble.classList.add("fading");welcomeTimer=setTimeout(()=>bubble.remove(),420); };
      welcomeTimer=setTimeout(dismiss,6500);
      return;
    }
  }catch{}
}
function dayMessageButton(day) {
  const b = node("button", "这一天的悄悄话", "day-message-entry");
  b.type = "button";
  b.setAttribute("aria-label", day + " 的悄悄话");
  b.onclick = () => open(day, b);
  return b;
}
function setup() {
  if (dialog) return;
  dialog = node("dialog", null, "day-message-dialog");
  dialog.setAttribute("aria-labelledby", "dayMessageTitle");
  const header = node("header"), heading = node("div");
  heading.append(node("small", "只属于我们 · 按日期收藏"));
  const title = node("h2");
  title.id = "dayMessageTitle";
  heading.append(title);
  const close = node("button", "关闭");
  close.type = "button";
  close.onclick = () => dialog.close();
  header.append(heading, close);
  const intro = node("p", "聊聊今天的三餐、睡眠或一个小进步。原图清理后，这些话也会留下。", "message-intro");
  list = node("ol", null, "day-message-list");
  list.setAttribute("aria-label", "双方留言");
  const form = node("form"), label = node("label", "想对 TA 说的话");
  input = node("textarea");
  input.rows = 3;
  input.maxLength = 500;
  input.required = true;
  input.placeholder = "今天辛苦啦，有没有好好吃饭？";
  label.append(input);
  input.addEventListener("input", () => {
    nonce = null;
  });
  replyLabel = node("p", null, "message-reply-target");
  replyLabel.hidden = true;
  const controls = node("div", null, "message-controls");
  const cancel = replyCancel = node("button", "取消回复");
  cancel.type = "button";
  cancel.onclick = () => setReply(null);
  const refresh = node("button", "刷新留言");
  refresh.type = "button";
  refresh.onclick = () => void load(false);
  send = node("button", "送出这句话");
  send.type = "submit";
  controls.append(cancel, refresh, send);
  status = node("p");
  status.setAttribute("role", "status");
  form.append(replyLabel, label, controls, status);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (pending || !backend?.sendMessage) return;
    const body = input.value.trim();
    if (!body) {
      status.textContent = "先写一点想说的话吧。";
      return;
    }
    const host = backend, v = version;
    nonce ??= crypto.randomUUID();
    pending = true;
    send.disabled = true;
    input.disabled = true;
    status.textContent = "正在送出…";
    try {
      await host.sendMessage(currentDay, body, nonce, replyTo?.id ?? null);
      if (v !== version || host !== backend) return;
      input.value = "";
      nonce = null;
      setReply(null, true);
      status.textContent = "已送达。";
      await load(true);
    } catch {
      if (v === version) status.textContent = "尚未确认送达，文字已保留。可以重试，同一句不会重复发送。";
    } finally {
      if (v === version) {
        pending = false;
        send.disabled = false;
        input.disabled = false;
      }
    }
  };
  dialog.append(header, intro, list, form);
  document.body.append(dialog);
  dialog.addEventListener("close", () => {
    version++;
    clearInterval(timer);
    list.replaceChildren();
    lastMessages = "";
    input.value = "";
    input.disabled = false;
    send.disabled = false;
    pending = false;
    replyTo = null;
    nonce = null;
    opener?.focus();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && dialog.open) void load(true);
  });
}
function setReply(message, force = false) {
  if (pending && !force) return;
  replyTo = message;
  nonce = null;
  replyLabel.hidden = !message;
  replyCancel.hidden = !message;
  replyLabel.textContent = message ? "正在回复 " + displayName(message.member) + "：" + message.body.slice(0, 50) : "";
  if (message) input.focus();
}
async function open(day, button) {
  setup();
  if (dialog.open) return;
  currentDay = day;
  opener = button;
  version++;
  const openedVersion = version;
  lastMessages = "";
  input.value = "";
  nonce = null;
  setReply(null);
  dialog.querySelector("h2").textContent = day + " · 悄悄话";
  dialog.showModal();
  await load(false);
  if (!dialog.open || openedVersion !== version) return;
  clearInterval(timer);
  timer = setInterval(() => {
    if (dialog.open && !document.hidden && !pending) void load(true);
  }, 3e4);
}
async function load(quiet) {
  const host = backend, v = version, read = ++readVersion;
  if (!host?.messages) {
    status.textContent = "留言连接尚未就绪，请稍后重新打开。";
    return;
  }
  if (!quiet) status.textContent = "正在翻开今天的留言…";
  try {
    const rows = await host.messages(currentDay);
    if (v !== version || host !== backend || !dialog.open || read !== readVersion) return;
    const signature = JSON.stringify(rows);
    if (signature === lastMessages) {
      if (!quiet) status.textContent = "两个人的留言只对双方可见。";
      return;
    }
    lastMessages = signature;
    const oldTop = list.scrollTop, atBottom = list.scrollHeight - oldTop - list.clientHeight < 28;
    list.replaceChildren();
    if (!rows.length) list.append(node("li", "今天的第一句话，就从这里开始吧。", "message-empty"));
    for (const message of rows) {
      const item = node("li", null, message.mine ? "message-bubble mine" : "message-bubble");
      const meta = node("div", null, "message-meta");
      meta.append(node("strong", message.mine ? "我" : displayName(message.member)), node("time", new Date(message.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Shanghai" })));
      item.append(meta);
      if (message.replyTo) {
        const parent = rows.find((x) => x.id === message.replyTo);
        item.append(node("blockquote", parent && !parent.deleted ? displayName(parent.member) + "：" + parent.body.slice(0, 90) : "回复的留言已撤回"));
      }
      item.append(node("p", message.deleted ? "这句话已撤回" : message.body));
      if (!message.deleted) {
        const actions = node("div", null, "message-bubble-actions");
        const reply = node("button", "回复");
        reply.type = "button";
        reply.onclick = () => setReply(message);
        actions.append(reply);
        if (message.mine) {
          const remove = node("button", "撤回");
          remove.type = "button";
          remove.onclick = async () => {
            if (!confirm("撤回自己这条留言？")) return;
            remove.disabled = true;
            try {
              await host.deleteMessage(message.id);
              if (v === version) {
                if (replyTo?.id === message.id) setReply(null);
                await load(true);
              }
            } catch {
              if (v === version) {
                status.textContent = "撤回未成功，请重试。";
                remove.disabled = false;
              }
            }
          };
          actions.append(remove);
        }
        item.append(actions);
      }
      list.append(item);
    }
    list.scrollTop = atBottom ? list.scrollHeight : oldTop;
    if (!quiet) status.textContent = "两个人的留言只对双方可见。";
  } catch {
    if (v === version && !quiet) status.textContent = "暂时没能读取留言，请点刷新重试。";
  }
}
export {
  dayMessageButton,
  setDailyMessageBackend
};
