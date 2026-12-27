import {dailyScore,recentScoreReports} from './daily-score.mjs';
import {renderScorePanel} from './score-details.mjs';
import {
  energyObservation,
  sleepObservation,
} from "./scientific-assessment.mjs";
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text != null) {
    const value = String(text)
      .split(/(?<=[。！？\n])/u)
      .filter((sentence) => !/(待补充|请补充|需要补充)/.test(sentence))
      .join("")
      .trim();
    node.textContent = value || (["td", "th", "dd"].includes(tag) ? "—" : "");
    if (!value && tag === "p") node.hidden = true;
  }
  if (className) node.className = className;
  return node;
};
function table(parent, title, columns, rows) {
  const region = element("div", null, "report-table-wrap");
  region.tabIndex = 0;
  region.setAttribute("role", "region");
  region.setAttribute("aria-label", title + "，可横向滑动");
  const t = element("table");
  t.append(element("caption", title));
  const head = element("thead"),
    hr = element("tr");
  for (const name of columns) {
    const th = element("th", name);
    th.scope = "col";
    hr.append(th);
  }
  head.append(hr);
  t.append(head);
  const body = element("tbody");
  for (const row of rows) {
    const tr = element("tr");
    row.forEach((value, index) => {
      const cell = element(index === 0 ? "th" : "td", value ?? "—");
      if (index === 0) cell.scope = "row";
      tr.append(cell);
    });
    body.append(tr);
  }
  t.append(body);
  region.append(t);
  parent.append(region);
  return t;
}
export function renderDailyReport(row, reports = []) {
  const root = element("div", null, "report-body"),
    r = row.report;
  const state = {
    queued: "等待生成",
    processing: "AI 分析中",
    retry: "等待重试",
    failed: "生成失败",
    needs_review: "日报已生成",
  };
  root.append(
    element(
      "p",
      row.status === "ready"
        ? row.cleanupPending
          ? "正式日报已保存 · 原图清理中"
          : "正式日报已保存 · 原始资料已清理"
        : (state[row.status] || "状态待确认") + " · 原始打卡和图片保留",
      "report-status",
    ),
  );
  if (!r) {
    table(
      root,
      "生成进度",
      ["项目", "当前状态"],
      [
        ["尝试次数", row.attempts ?? 0],
        [
          "处理状态",
          row.code === "provider_quota"
            ? "API 额度或使用上限需核对"
            : row.status === "failed"
              ? "本次处理已失败"
              : state[row.status] || "等待后台处理",
        ],
        ["原始资料", "保留"],
      ],
    );
    return root;
  }

  const e = energyObservation(r),
    sleep = sleepObservation(r);
  const lines = [];
  if (e.intake)
    lines.push(
      (e.complete ? "摄入" : "已识别摄入") + " " + e.intake.join("–") + " kcal",
    );
  if (e.total) lines.push("消耗 " + e.total.join("–") + " kcal");
  if (sleep.total != null)
    lines.push("睡眠 " + Number(sleep.total.toFixed(1)) + " 小时");
  if (lines.length)
    root.append(element("p", lines.join(" · "), "report-brief"));
  const link = element("a", "打开这一天的健康报告 ↗", "science-entry");
  link.href =
    "assessment.html?" +
    new URLSearchParams({ day: row.day, member: row.member });
  const details=element("details");
  const score=dailyScore({...r,day:row.day},recentScoreReports(reports,row.day,row.member));
  details.append(element("summary","每日评分明细 · "+score.label),renderScorePanel(score));
  root.append(details,link);
  return root;
}
