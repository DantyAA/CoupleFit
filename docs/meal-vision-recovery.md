# Meal vision recovery — 2026-12-08

The global 20-second fetch deadline was shorter than the 60-second model deadline, and meal results were never polled after processing. AI calls now have a bounded 75-second deadline; ordinary reads retain 20 seconds. Read-only polling runs for at most 135 seconds without repeated inference.

New photos use high-detail vision and instructions to estimate visible edible portions. Missing exact grams alone must not suppress calorie estimates. Unreadable images remain unknown rather than inventing values. Legacy empty photo estimates are re-read once; valid extractions remain incremental, and versioned unreadable results are cached to prevent retry loops.

Thumbnail loading falls back to a clickable slow-load message after 15 seconds. Existing Supabase SDK and fetch wrapper are extended; no new dependencies/licenses.

Verification uses synthetic data, including browser processing-to-ready recovery, legacy empty-result retries, photo forwarding, SQL caching and restricted claim privileges. No private meal/photo data is used as a model test; actual calorie accuracy requires use-time review.

Server deployed: meal-feedback v7 and meal_vision_recovery migration. Frontend cache: v35.
