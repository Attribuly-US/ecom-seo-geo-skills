# Opportunity Scoring, Seasonal Deferral & Escalation Rules

## 1. Whole-Page Scenario Estimates vs Query-Level Reality
A landing page can have an average GSC position of `4.6` while a single long-tail query inside it already ranks `1.6` with 1 click.
**Rules**:
- Explicitly label revenue upside as a **whole-page scenario estimate** (range in minor units of store currency), never realized revenue and never split across individual subtasks.
- Verify the recommended primary query actually has rank headroom and meaningful impression volume; if sample volume is too thin, mark it `"needs verification"` instead of promising whole-page upside from that single term.
- Always report estimation coverage alongside the plan total (e.g., `"2 of 10 SEO actions estimable"` on a 7-day window).

## 2. Off-Season Deferral Split
Holiday, seasonal, or past-peak event collection pages (e.g., Christmas party dresses reviewed in late December) still carry high trailing 30-day impressions. Including their scenario estimates inside the active monthly total artificially inflates expected immediate gains.

**Rule**:
- Tag off-season items as `deferred: true` (next-season preparation).
- Exclude all deferred actions from `totalEstimate` (active monthly total).
- Sum deferred actions separately in `deferredEstimate` labeled `"Next-season reference — excluded from active monthly total"`.

## 3. Strict Exact-Keyword Competitor Escalation
Do **not** escalate a page's SEO priority merely because a competitor ranks higher on a substring or modifier query (e.g., competitor outranking on `petite bridesmaid dresses` or `bridesmaid dresses rental` does **not** prove they lead on `bridesmaid dresses`).

**Rule**:
- Normalize both queries (`lowercase`, collapse whitespace, trim punctuation).
- Require **exact normalized query equality** AND **same target market** AND **valid snapshot date** before triggering competitor-led priority escalation.
- Keep modifier/related queries as supporting context only.

## 4. Cannibalization: Observation vs Structural Action (`canonical` / `301`)
Seeing a product page capture 3% of impressions while the category page holds 96% on a broad term is normal SERP behavior — **not** harmful cannibalization.

**Rule**:
- Treat dual-page impressions as an **observation** by default.
- Escalate to structural remediation (`canonical` / `301` / merge) **only** when ALL three hold:
  1. Secondary page holds meaningful impression share (default `>= 15%`),
  2. Both pages target overlapping commercial intent (not broad category vs single SKU),
  3. Split persists across the comparison window AND pages are confirmed genuinely duplicate.
