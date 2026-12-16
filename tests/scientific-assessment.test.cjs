const test = require("node:test"),
  assert = require("node:assert/strict");
test("energy uses interval subtraction and never guesses metabolism from weight", async () => {
  const { energyObservation } = await import("../scientific-assessment.mjs");
  const report = {
    measurement: { weight: 80, unit: "kg" },
    mealRecordStatus: Object.fromEntries(
      ["breakfast", "lunch", "dinner"].map((k) => [k, { hasNotes: true }]),
    ),
    mealEnergy: ["breakfast", "lunch", "dinner"].map((kind) => ({
      kind,
      result: { minKcal: 400, maxKcal: 500 },
    })),
    energyExpenditure: {
      mode: "split",
      naturalMin: 1800,
      naturalMax: 1900,
      exerciseMin: 100,
      exerciseMax: 150,
    },
  };
  assert.deepEqual(energyObservation(report).balance, [400, 850]);
  delete report.energyExpenditure;
  assert.equal(energyObservation(report).natural, null);
  assert.equal(energyObservation(report).total, null);
  report.mealEnergy.pop();
  assert.equal(energyObservation(report).complete, false);
  assert.equal(energyObservation(report).balance, null);
});
test("sleep unions overlapping naps, preserves actual night and zero rather than null", async () => {
  const { sleepObservation } = await import("../scientific-assessment.mjs");
  const s = sleepObservation({
    sleepSessions: [
      { kind: "night", start: "2026-12-14T23:00", end: "2026-12-15T06:00" },
      { kind: "nap", start: "2026-12-15T13:00", end: "2026-12-15T14:00" },
      { kind: "nap", start: "2026-12-15T13:30", end: "2026-12-15T14:30" },
    ],
  });
  assert.equal(s.total, 8.5);
  assert.equal(s.main, 7);
  assert.equal(sleepObservation({ sleep: 0 }).total, 0);
  assert.equal(sleepObservation({}).total, null);
});
test("trend deduplicates dates, keeps period data, and requires both windows", async () => {
  const { trendObservation } = await import("../scientific-assessment.mjs");
  const row = (day, weight, member = "女方", period = "off") => ({
    day,
    member,
    report: { measurement: { weight, unit: "kg" }, period },
  });
  const rows = [
    row("2026-12-02", 80),
    row("2026-12-03", 80),
    row("2026-12-04", 80),
    row("2026-12-10", 79),
    row("2026-12-11", 79),
    row("2026-12-12", 79, "女方", "on"),
    row("2026-12-12", 79, "女方", "on"),
    row("2026-12-15", 100, "男方"),
    row("2026-12-17", 60),
  ];
  const t = trendObservation(rows, "2026-12-15", "女方");
  assert.equal(t.ready, true);
  assert.equal(t.samples.length, 6);
  assert.equal(t.periodDays, 1);
  assert.equal(t.change, -1);
  assert.equal(t.percent, -1.25);
  assert.equal(
    trendObservation(rows.slice(1), "2026-12-15", "女方").ready,
    false,
  );
});
