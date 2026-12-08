# Complete meal estimates and automatic report scoring — 2026-12-08

The previous validator erased the entire meal total if a single visible ingredient had null calories. The new structured output requires numeric per-item ranges and directs the model to choose a plausible food category and visible portion. Missing exact grams or precise ingredient identity no longer causes an empty meal result. Totals are still summed from the model's items; no client hardcoded calorie fallback or zero substitution is added.

The meal view keeps the concise food/calorie table and actionable advice, and removes repetitive uncertainty/basis paragraphs. Legacy version-one empty photo estimates are automatically reclaimed once for version-two estimation; valid numeric extractions remain incremental. No new libraries are needed: reuse existing structured-output schema, Supabase SDK, task claims and native report tables.

Daily reports display AI management scoring only. Personal confirmation is not a prerequisite and is no longer emitted by new reports or shown for old reports. Biometrics and trend safeguards remain unchanged; this change estimates meal calories, not missing measured body-fat readings.

Proof uses synthetic model output, synthetic browser records and isolated SQL transactions. It verifies numeric ingredient schemas, complete sums, legacy-cache refresh, absence of personal-confirmation scoring, and retained claim permissions. Real image estimation accuracy is not a measured test result.
