# Paid SEO / SERP / AI Sampling API Pricing Rules

## 1. DataForSEO Google Organic SERP (Effective 2026-12-21)
Starting **2026-12-21**, DataForSEO's Google Organic SERP API resolves poisoned results **by default**, which bills **one additional result page** per request unless explicitly disabled.

| Request Configuration | Billed Pages Formula (`depth` results) | Example: `depth = 30` (Live Standard `$0.002/page`) |
|---|---|---|
| Before `2026-12-21` | `ceil(depth / 10)` | `3 pages × $0.002 = $0.006` |
| On/after `2026-12-21`, default (`resolvePoisonedResults` omitted or `true`) | `ceil(depth / 10) + 1` | `4 pages × $0.002 = $0.008` |
| On/after `2026-12-21`, explicitly disabled (`resolvePoisonedResults: false`) | `ceil(depth / 10)` | `3 pages × $0.002 = $0.006` |

**Invariant**: The pre-call estimator MUST read the **exact same** `depth`, `effectiveDate`, and `resolvePoisonedResults` option that the outbound HTTP request sends.

## 2. Multi-Engine AI Visibility Sampling Cost Model
When estimating AI sampling batches across `Q` monitored questions and `S` samples per question:
- Price every enabled engine explicitly (e.g., if ChatGPT samples both LLM Responses API and web scraper endpoints together, include both endpoint costs in the per-sample total).
- Multiply: `totalSamples = Q × S × enabledEngines.length`.
- Always show the breakdown per engine plus remaining monthly data budget before asking for confirmation.

## 3. Window Deduplication Without Losing 7-Day Keywords
When collecting SERP / seasonality / Shopping evidence for both 30-day and 7-day action plans:
- Deduplicate **on-page technical checks** by `path`.
- Deduplicate **SERP / seasonality / Shopping queries** by `(normalizedKeyword, market)` — **never** deduplicate by `path` before extracting each window's primary keyword, or a page whose 7-day primary query differs from its 30-day primary query will lose its 7-day evidence!
- Enforce a hard batch budget cap; if the deduplicated lookup set exceeds the cap, prioritize active high-revenue pages first and log which lookups were deferred.

## 4. Mandatory Confirmation & Stop-on-402 Contract
1. Any call with `estimatedUsd > 0` returns a **pending confirmation payload** (`executed: false, needsConfirmation: true, estimateUsd, budgetLeftUsd`) unless explicitly pre-approved by the configured confirmation flow.
2. Verbal confirmation in free-form chat text must **never** bypass a required UI/API confirmation gate.
3. On HTTP/DataForSEO `40200 Payment Required` or exhausted monthly budget: halt immediately and surface the exact error without retrying.
