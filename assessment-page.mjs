import {paintDiary,foodLines,weekDays} from './energy-diary.mjs';
import {dailyScore,recentScoreReports} from './daily-score.mjs';
import {renderScorePanel,renderScoreRules} from './score-details.mjs';
import { createClient } from "./supabase-client.mjs";
import {
  energyObservation,
  sleepObservation,
  trendObservation,
  scienceReferences,
} from "./scientific-assessment.mjs";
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
  reports = [],
  version = 0,
  selectLatest = !new URL(location.href).searchParams.has("day");
const fmt = (n) =>
  Number.isFinite(n)
    ? new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 }).format(n)
    : "—";
const kcal = (r) =>
  r ? `${Math.round(r[0])}–${Math.round(r[1])} kcal` : "没有已保存估算";
const names = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
  snack: "加餐与饮品",
};
async function rpc(name, args) {
  const r = await sb.rpc(name, args);
  if (r.error) throw r.error;
  return r.data;
}
function metric(parent, label, value, note, highlight = false) {
  const m = node("dl", null, "metric" + (highlight ? " highlight" : ""));
  m.append(node("dt", label), node("dd", value));
  if (note) m.append(node("small", note));
  parent.append(m);
}
function reset() {
  for (const id of [
    "reportDial","weekSwitch","energyMetrics",
    "sleepMetrics",
    "bodyMetrics",
    "trendMetrics",
    "trendChart",
    "meals",
  ])
    $(id).replaceChildren();
  for (const id of ["energyNote", "sleepNote", "trendNote", "freshness"])
    $(id).textContent = "";
  $("digest").hidden = true;
  $("digest").replaceChildren();
  $("chatLink").href = "assistant.html";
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
      void load();
    };
    host.append(b);
  }
}
function plot(trend) {
  const host = $("trendChart");
  host.replaceChildren();
  if (!trend.samples.length) {
    host.append(node("p", "这一段还没有可展示的体重记录。"));
    return;
  }
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 720 180");
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    "近14日体重记录，单位千克；仅展示读数，不判定减脂胜负",
  );
  const values = trend.samples.map((s) => s.weight),
    min = Math.min(...values) - 0.3,
    max = Math.max(...values) + 0.3,
    start = Date.parse($("day").value + "T00:00:00Z") - 13 * 86400000;
  const points = trend.samples.map((s) => [
    40 + ((Date.parse(s.day + "T00:00:00Z") - start) / 86400000 / 13) * 640,
    145 - ((s.weight - min) / (max - min)) * 110,
  ]);
  for (let i = 0; i < 3; i++) {
    const y = 35 + i * 55,
      l = document.createElementNS(ns, "line");
    for (const [k, v] of Object.entries({
      x1: 40,
      x2: 680,
      y1: y,
      y2: y,
      stroke: "#e7dfcf",
      "stroke-dasharray": "4 5",
    }))
      l.setAttribute(k, v);
    svg.append(l);
  }
  const line = document.createElementNS(ns, "polyline");
  line.setAttribute("points", points.map((p) => p.join(",")).join(" "));
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", "#68896d");
  line.setAttribute("stroke-width", "3");
  svg.append(line);
  points.forEach(([x, y], i) => {
    const c = document.createElementNS(ns, "circle");
    for (const [k, v] of Object.entries({
      cx: x,
      cy: y,
      r: 5,
      fill: trend.samples[i].period ? "#d6977c" : "#68896d",
    }))
      c.setAttribute(k, v);
    const title = document.createElementNS(ns, "title");
    title.textContent =
      trend.samples[i].day +
      " · " +
      fmt(trend.samples[i].weight) +
      " kg" +
      (trend.samples[i].period ? " · 生理期" : "");
    c.append(title);
    svg.append(c);
  });
  for (const [x, text, anchor] of [
    [40, trend.samples[0].day.slice(5), "start"],
    [680, $("day").value.slice(5), "end"],
  ]) {
    const t = document.createElementNS(ns, "text");
    t.setAttribute("x", x);
    t.setAttribute("y", "173");
    t.setAttribute("fill", "#77685b");
    t.setAttribute("font-size", "14");
    t.setAttribute("text-anchor", anchor);
    t.textContent = text;
    svg.append(t);
  }
  host.append(
    svg,
    node(
      "p",
      `${trend.samples.length} 个记录日 · ${fmt(Math.min(...values))}–${fmt(Math.max(...values))} kg${trend.periodDays ? " · 桃色点表示生理期" : ""}`,
    ),
  );
}
function renderDigest(report) {
  const box = $("digest");
  box.hidden = false;
  box.append(
    node("p", "每日回顾", "eyebrow"),
    node("h2", profileName(selected) + " 的一天"),
  );
  const a = report.analysis || {};
  if (a.summary) box.append(node("p", a.summary));
  const facts = node("details");
  facts.append(node("summary", "记录明细与分析依据"));
  for (const session of report.sleepSessions || [])
    facts.append(
      node(
        "p",
        (session.kind === "nap" ? "小睡" : "主睡眠") +
          " · " +
          session.start.replace("T", " ") +
          " 至 " +
          session.end.replace("T", " "),
      ),
    );
  for (const [key, label] of Object.entries({
    nutrition: "饮食",
    activity: "活动与恢复",
    sleep: "睡眠",
    adaptation: "调整",
  }))
    if (a.reasons?.[key])
      facts.append(node("p", label + " · " + a.reasons[key]));
  if (report.energyExpenditure?.evidence)
    facts.append(node("p", report.energyExpenditure.evidence));
  for (const [key, label] of Object.entries(names)) {
    if(report.mealEnergy?.some(x=>x.kind===key&&(x.result?.foods?.length||x.result?.items?.length)))continue;
    const foods = report.mealEnergy?.find((x) => x.kind === key)?.result?.foods;
    const list = foods?.length
      ? foods
      : a.meals?.find((x) => x.meal === key)?.foods;
    if (list?.length) box.append(node("p", label + " · " + list.join("、")));
  }
  if (facts.childElementCount > 1) box.append(facts);
  if (report.period === "on") box.append(node("p", "生理期"));
  const plan = report.nextDay || {};
  const detail = node("details");
  detail.append(node("summary", "次日安排与食材"));
  for (const meal of plan.meals || []) {
    detail.append(
      node("h3", meal.name),
      node(
        "p",
        (meal.ingredients || [])
          .map(
            (x) =>
              x.name +
              (Number.isFinite(x.gramsForFour)
                ? " " + x.gramsForFour + "g（四人）"
                : ""),
          )
          .join("、"),
      ),
      node("p", meal.steps),
    );
  }
  for (const item of [plan.activity, plan.sleep, plan.adaptation])
    if (item) detail.append(node("p", item));
  if (detail.childElementCount > 1) box.append(detail);
}
function paint() {
  const date = $("day").value,
    row = reports.find((r) => r.day === date && r.member === selected),
    report = row?.report;
  reset();
  $("status").textContent = report
    ? `${profileName(selected)} · ${date} · 已保存日报`
    : "当天尚无已保存日报。记录仍可在手帐中查看。";
  $("freshness").textContent = report
    ? "本页从云端报告读取；重生成日报后刷新即可更新。"
    : "";
  const e = energyObservation(report),
    em = $("energyMetrics");
  weekDays(date).forEach((day,i)=>{
    const btn=node("button",null);
    btn.type="button";btn.append(node("span","一二三四五六日"[i]),node("b",Number(day.slice(-2))));
    btn.disabled=day>today||day<$("day").min;
    btn.setAttribute("aria-label",day);btn.setAttribute("aria-pressed",String(day===date));
    btn.onclick=()=>{$("day").value=day;$("day").onchange();};$("weekSwitch").append(btn);
  });
  if(report)paintDiary($("reportDial"),e,e.meals.map(m=>({...m,result:report.mealEnergy?.find(x=>x.kind===m.kind)?.result})));
  metric(
    em,
    "已识别摄入",
    kcal(e.intake),
    `${e.meals.filter((m) => m.range).length} 个餐次有结果`,
  );
  metric(em, "日常消耗", kcal(e.natural), "包含基础代谢，不重复相加");
  metric(em, "运动额外消耗", kcal(e.exercise), "仅展示已保存的运动估算");
  metric(em, "全天消耗", kcal(e.total), "有总量时不再另加运动");
  metric(
    em,
    "估算能量差",
    e.balance
      ? `${Math.round(e.balance[0])}–${Math.round(e.balance[1])} kcal`
      : "仅展示已有记录",
    e.balance ? "正数为缺口，负数为盈余" : "未把缺失记录当作0",
    true,
  );
  $("energyNote").textContent = !report
    ? "先选择已有日报的日期。"
    : !e.complete
      ? "正在展示已有的餐次分析；没有结果的餐次不算0。"
      : !e.total
        ? "饮食分析已齐；当前没有可用于合并的全天消耗。"
        : e.balance[0] <= 0 && e.balance[1] >= 0
          ? "估算区间跨过0，暂不能确定是缺口还是盈余。"
          : "这是估算范围，不把缺口越大评价为越好。";
  const list = $("meals");
  for (const m of e.meals) {
    const r = node("div", null, "meal-row");
    r.append(
      node("span", names[m.kind]),
      node(
        "span",
        m.skipped ? "已记录未吃" : m.range ? kcal(m.range) : "无已保存分析",
      ),
    );
    const saved=report?.mealEnergy?.find(x=>x.kind===m.kind)?.result;
    if(saved&&!m.skipped)r.append(foodLines(saved));
    list.append(r);
  }
  const s = sleepObservation(report);
  metric(
    $("sleepMetrics"),
    "全天记录睡眠",
    s.total !== null ? fmt(s.total) + " 小时" : "没有已保存时长",
    "重叠时段已去重",
  );
  metric(
    $("sleepMetrics"),
    "主要睡眠",
    s.main !== null
      ? fmt(s.main) + " 小时"
      : s.total !== null
        ? "使用记录总时长"
        : "—",
    s.naps ? `另有 ${s.naps} 段小睡` : "主睡与小睡分别观察",
  );
  $("sleepNote").textContent =
    s.total === null
      ? "时长未记录时不按0小时评价。"
      : "成人通常参考每晚7–9小时；这里只对照记录，不据此诊断睡眠质量或按早睡晚睡扣分。";
  const m = report?.measurement || {},
    ex = report?.energyExpenditure || {},
    w =
      Number.isFinite(m.weight) && ["kg", "jin"].includes(m.unit)
        ? m.weight * (m.unit === "jin" ? 0.5 : 1)
        : ex.weightKg;
  for (const [label, value, unit] of [
    ["体重", w, "kg"],
    ["体脂率", m.bodyFat ?? ex.bodyFat, "%"],
    ["骨骼肌量", m.skeletalMuscle, "kg"],
    ["身体水分", m.water, "%"],
  ])
    if (Number.isFinite(value))
      metric(
        $("bodyMetrics"),
        label,
        fmt(value) + " " + unit,
        "本日保存的体测读数",
      );
  const trend = trendObservation(reports, date, selected);
  plot(trend);
  metric(
    $("trendMetrics"),
    "前7日覆盖",
    trend.beforeCount + " 个记录日",
    "按日期去重",
  );
  metric(
    $("trendMetrics"),
    "近7日覆盖",
    trend.recentCount + " 个记录日",
    "生理期保留并标注",
  );
  if (trend.ready) {
    metric(
      $("trendMetrics"),
      "体重中位数变化",
      fmt(trend.change) + " kg",
      "分别比较两个窗口",
    );
    metric(
      $("trendMetrics"),
      "相对本人前期体重",
      fmt(trend.percent) + "%",
      "不同起点不比绝对公斤数",
      true,
    );
  }
  $("trendNote").textContent = trend.ready
    ? "可以观察本人趋势。读数下降不等于全是脂肪，读数上涨也不能单独判定变胖。"
    : "历史正在积累，两个窗口各有至少3个记录日后再展示变化比较；不会因此扣分。";
  $("trendMethod").textContent = trend.method;
  $("chatLink").href =
    "assistant.html?" + new URLSearchParams({ day: date, member: selected });
  if (!report) {
    $("digest").hidden=false;
    $("digest").append(renderScoreRules());
  } else {
    renderDigest(report);
    $("digest").prepend(renderScorePanel(dailyScore({...report,day:date},recentScoreReports(reports,date,selected))));
  }
}
async function load() {
  const v = ++version,
    owner = user?.id;
  reset();
  if (!owner) {
    $("status").textContent = "请先在手帐中登录，再回到本页。";
    return;
  }
  const date = $("day").value;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < "2026-12-07" ||
    date > today
  ) {
    $("status").textContent = "请选择记录开始后、今天之前的有效日期。";
    return;
  }
  $("status").textContent = "正在读取所选日期与近期日报…";
  $("observations").setAttribute("aria-busy", "true");
  $("reload").disabled = true;
  try {
    const month = date.slice(0, 7) + "-01",
      previous =
        new Date(Date.parse(month + "T00:00:00Z") - 86400000)
          .toISOString()
          .slice(0, 7) + "-01";
    const data = await Promise.all([
      rpc("cf_daily_report_history", { p_month: month }),
      rpc("cf_daily_report_history", { p_month: previous }),
    ]);
    if (v !== version || owner !== user?.id) return;
    reports = data.flat().filter(Boolean);
    if (selectLatest) {
      const latest = reports
        .filter((r) => r.member === selected && r.report && r.day <= today)
        .sort((a, b) => b.day.localeCompare(a.day))[0];
      if (latest) $("day").value = latest.day;
      selectLatest = false;
    }
    paint();
  } catch {
    if (v === version) {
      reports = [];
      $("status").textContent = "日报读取失败，请点击刷新重试。";
    }
  } finally {
    if (v === version) {
      $("observations").removeAttribute("aria-busy");
      $("reload").disabled = false;
    }
  }
}
$("reload").onclick = () => void load();
$("day").onchange = () => {
  selectLatest = false;
  void load();
};
for (const r of scienceReferences) {
  const article = node("article", null, "reference"),
    a = node("a", r.title);
  a.href = r.url;
  a.target = "_blank";
  a.rel = "noopener";
  article.append(
    a,
    node("p", r.scope),
    node("small", "来源核查：2026-12-16 · 点击查看原文"),
  );
  $("references").append(article);
}
async function boot() {
  const v = ++version;
  reset();
  reports = [];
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
  await load();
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
    reports = [];
    profiles = [];
    reset();
    $("members").replaceChildren();
    $("status").textContent = "已退出账号，请返回手帐登录。";
  }
});
void boot().catch(() => {
  $("status").textContent = "暂时无法连接云端，请刷新重试。";
});
