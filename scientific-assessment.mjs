// Deterministic observations, separate from product competition scores.
export const scienceReferences = Object.freeze([
  {
    id: "CDC",
    title: "CDC：减重的生活方式基础",
    url: "https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html",
    scope: "饮食、活动、睡眠与压力需要综合考虑；不是一项指标决定健康。",
  },
  {
    id: "NIDDK",
    title: "NIDDK：个体化能量与活动计划",
    url: "https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner",
    scope:
      "能量目标需要个体化。基础代谢不是全天消耗，估算缺口不等于实测减脂量。",
  },
  {
    id: "NIH-SLEEP",
    title: "NIH：体重管理与健康生活",
    url: "https://health.nih.gov/health-topics-a-z/overweight-obesity-adults",
    scope: "成人睡眠通常参考每晚7–9小时；个体安排、轮班与恢复需要另行考虑。",
  },
  {
    id: "BIA",
    title: "OMA 临床声明：体组成测量的限制",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10661987/",
    scope:
      "生物电阻抗体脂估计受水分等条件影响，单日变化不等于脂肪或肌肉真实变化。",
  },
]);
const range = (a, b) =>
  Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= a ? [a, b] : null;
const median = (values) => {
  const a = [...values].sort((x, y) => x - y),
    i = (a.length - 1) / 2;
  return a.length ? (a[Math.floor(i)] + a[Math.ceil(i)]) / 2 : null;
};
const weight = (r) => {
  const m = r?.measurement;
  if (Number.isFinite(m?.weight) && ["kg", "jin"].includes(m.unit)) {
    const kg = m.weight * (m.unit === "jin" ? 0.5 : 1);
    return kg >= 20 && kg <= 500 ? kg : null;
  }
  const kg = r?.energyExpenditure?.weightKg;
  return Number.isFinite(kg) && kg >= 20 && kg <= 500 ? kg : null;
};
export function sleepObservation(report) {
  const intervals = (report?.sleepSessions || [])
    .map((s) => [Date.parse(s.start + "+08:00"), Date.parse(s.end + "+08:00")])
    .filter(
      ([a, b]) =>
        Number.isFinite(a) && Number.isFinite(b) && b > a && b - a <= 86400000,
    )
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of intervals) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(b, last[1]);
    else merged.push([a, b]);
  }
  const main = (report?.sleepSessions || []).find((s) => s.kind === "night");
  const night = main
    ? (Date.parse(main.end + "+08:00") - Date.parse(main.start + "+08:00")) /
      3600000
    : null;
  const total = merged.length
    ? merged.reduce((sum, [a, b]) => sum + (b - a) / 3600000, 0)
    : Number.isFinite(report?.sleep) && report.sleep >= 0 && report.sleep <= 24
      ? report.sleep
      : null;
  return {
    total,
    main: Number.isFinite(night) && night >= 0 && night <= 24 ? night : null,
    naps: (report?.sleepSessions || []).filter((s) => s.kind === "nap").length,
    reference: [7, 9],
    source: "NIH-SLEEP",
  };
}
export function energyObservation(report) {
  const meals = [];
  let complete = !!report;
  for (const kind of ["breakfast", "lunch", "dinner", "snack"]) {
    const record = report?.mealRecordStatus?.[kind],
      result = report?.mealEnergy?.find((x) => x.kind === kind)?.result;
    if (record?.skipped) {
      if (kind !== "snack") meals.push({ kind, range: [0, 0], skipped: true });
      continue;
    }
    const value = range(result?.minKcal, result?.maxKcal);
    if (kind === "snack" && !record?.photoCount && !record?.hasNotes && !record?.notes && !result)
      continue;
    if (!value) complete = false;
    meals.push({ kind, range: value, skipped: false });
  }
  const known = meals.filter((m) => m.range),
    intake = known.length
      ? known.reduce(
          (sum, m) => [sum[0] + m.range[0], sum[1] + m.range[1]],
          [0, 0],
        )
      : null;
  const e = report?.energyExpenditure;
  const natural = range(e?.naturalMin, e?.naturalMax),
    exercise = range(e?.exerciseMin, e?.exerciseMax) ?? (e?.mode !== 'total' && e?.activityRecorded === false ? [0, 0] : null);
  const total =
    e?.mode === "total"
      ? range(e.totalMin, e.totalMax)
      : natural && exercise
        ? [natural[0] + exercise[0], natural[1] + exercise[1]]
        : null;
  const balance =
    complete && intake && total
      ? [total[0] - intake[1], total[1] - intake[0]]
      : null;
  return {
    meals,
    intake,
    complete,
    natural,
    exercise,
    total,
    balance,
    basal: Number.isFinite(e?.basalKcal) ? e.basalKcal : null,
    source: "NIDDK",
  };
}
export function trendObservation(rows, day, member) {
  const end = Date.parse(day + "T00:00:00Z"),
    unique = new Map();
  for (const row of rows) {
    const r = row.report ?? row;
    if (
      (row.member && row.member !== member) ||
      !row.day ||
      row.day > day ||
      !r
    )
      continue;
    unique.set(row.day, { ...r, day: row.day });
  }
  const samples = [...unique.values()]
    .map((r) => {
      const kg = weight(r),
        fat = r.measurement?.bodyFat ?? r.energyExpenditure?.bodyFat,
        age = (end - Date.parse(r.day + "T00:00:00Z")) / 86400000;
      return {
        day: r.day,
        age,
        weight: kg,
        fat:
          kg !== null && Number.isFinite(fat) && fat >= 1 && fat <= 75
            ? (kg * fat) / 100
            : null,
        period: r.period === "on",
      };
    })
    .filter((s) => s.weight !== null && s.age >= 0 && s.age < 14)
    .sort((a, b) => a.day.localeCompare(b.day));
  const before = samples.filter((s) => s.age >= 7),
    recent = samples.filter((s) => s.age < 7);
  const prior = median(before.map((s) => s.weight)),
    current = median(recent.map((s) => s.weight));
  const ready = before.length >= 3 && recent.length >= 3;
  return {
    samples,
    beforeCount: before.length,
    recentCount: recent.length,
    ready,
    prior,
    current,
    change: ready ? current - prior : null,
    percent: ready ? ((current - prior) / prior) * 100 : null,
    periodDays: samples.filter((s) => s.period).length,
    source: "BIA",
    method:
      "前后两个不重叠7日窗口各至少3个记录日，按日去重并比较体重中位数。这是产品的稳健展示方法，不是经过临床验证的评分量表。",
  };
}
