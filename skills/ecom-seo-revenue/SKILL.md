---
name: ecom-seo-revenue
description: >-
  Use this skill when auditing e-commerce SEO performance, prioritizing landing page
  optimizations from first-party order attribution + Google Search Console data,
  evaluating keyword cannibalization, checking seasonal timing, or verifying organic
  revenue/opportunity math without cross-scope funnel errors.
---

# Revenue-First E-Commerce SEO & Attribution Discipline

Prioritize e-commerce SEO work using **first-party order revenue and Search Console data** rather than vanity search volume alone, while enforcing strict mathematical and seasonal guardrails.

## Core Workflow

1. **Align Data Scope & Period First**
   - Always carry the exact date range (`from`, `to`), store timezone, target market (`country/language`), and store currency (never default GBP/EUR amounts to `$`).
   - Keep landing page list, page detail, and action plan backed by the **same** primary-query selector and metrics (never display `difficulty: 0` as missing/unknown).
2. **Enforce Attribution & Funnel Hygiene**
   - Compute non-last-click organic assisted orders by **order-ID set difference** (`|assisted ∖ lastClick|`), never by subtracting two unaligned aggregate counts.
   - Surface **checkout-only assisted orders** separately from content/landing-page assisted orders so checkout-return visits do not distort SEO prioritization.
   - Never call `orders / GSC clicks` a conversion rate — the two sources do not match the same cohort. Label it **"orders per 100 clicks"** (`ordersPer100Clicks`).
3. **Separate Active Scenarios From Off-Season & Weak-Evidence Items**
   - Label revenue upside explicitly as a **whole-page scenario range** (not realized revenue, never split per subtask).
   - Verify the page's recommended target query actually has rank headroom and sufficient impressions before anchoring advice to it.
   - Exclude **off-season deferred pages** (e.g., past-peak holiday/event collections) from the active monthly scenario total; report them separately under `deferredEstimate` ("next-season reference").
   - State coverage alongside totals (e.g., `"2 of 10 actions estimable"` when short windows leave most pages unestimable).
4. **Apply Strict Escalation Thresholds**
   - **Competitor-led escalation**: only escalate priority when a competitor outranks the store on the **normalized exact same query in the same target market** (related modifiers like `petite X` or `X rental` remain supporting context only).
   - **Cannibalization**: treat dual-page impressions as an **observation** unless both pages hold meaningful impression share (default secondary share ≥ 15%), share overlapping commercial intent, and split traffic persistently. Recommend `canonical` / `301` only after verifying pages are genuinely duplicate.

## Reference Routing

Load only the reference document needed for the current question:

| Question / Task | Read Reference |
|---|---|
| Reconciling multi-touch Linear vs Last-click orders, checkout-only visits, or funnel ratios | [`references/attribution-and-funnel.md`](./references/attribution-and-funnel.md) |
| Calculating scenario totals, off-season deferral, exact-keyword escalation, or cannibalization thresholds | [`references/opportunity-scoring.md`](./references/opportunity-scoring.md) |

## Verification Script

Run the deterministic verifier against any JSON snapshot to audit set-difference orders, cross-source ratios, active vs deferred totals, competitor exact-match eligibility, and cannibalization escalation:

```bash
node skills/ecom-seo-revenue/scripts/seo-audit-check.mjs <snapshot.json>
```

## Done Criteria

- Every reported revenue figure states its exact date range, currency, and attribution basis (actual Linear/Last-click vs monthly scenario estimate).
- Active monthly totals exclude off-season deferred pages.
- No cross-source ratio (`orders / clicks`) is labeled as a conversion rate.
- No competitor escalation or `301`/`canonical` recommendation fires on loose keyword overlap or trivial (< 15%) secondary impression share.
