---
name: seo-api-cost-guard
description: >-
  Use this skill before making any paid SEO, SERP, backlink, or AI-sampling API
  calls (such as DataForSEO Google Organic SERP, Labs, or LLM Responses/Scraper)
  to estimate exact spend with date/depth/option billing rules, check budget caps,
  and enforce human confirmation before spending.
---

# Paid SEO/SERP API Cost Estimation & Confirmation Guardrails

Prevent surprise API bills by estimating exact pre-call costs from outbound request parameters, checking tenant/project budget caps, and requiring explicit user confirmation before any paid call executes.

## Core Workflow

1. **Estimate Cost From Actual Outbound Parameters**
   - Never hardcode flat per-call prices that ignore `depth`, pagination, effective billing date, or request flags.
   - **DataForSEO Google Organic SERP (effective 2026-12-21)**:
     - Default requests (`resolvePoisonedResults` omitted or `true`) resolve poisoned results by billing **one additional result page** (`billedPages = ceil(depth / 10) + 1`, e.g., `depth = 30` bills 4 pages = `$0.008` at `$0.002/page` live standard).
     - Requests before `2026-12-21`, OR requests explicitly disabling the behavior (`resolvePoisonedResults: false`), bill standard `ceil(depth / 10)` pages (e.g., `depth = 30` bills 3 pages = `$0.006`).
     - Always verify that the estimator's outbound option matches the actual payload sent to the provider.
   - **AI Multi-Engine Sampling**:
     - Price each engine explicitly (note when an engine samples two endpoints together, e.g., API + web scraper, and multiply `questions × samplesPerQuestion × engines`).
2. **Prefer Cached Snapshots & Deduplicate Keys First**
   - Check unexpired local snapshots before estimating paid refreshes.
   - When enriching both 7-day and 30-day action plans, deduplicate page audits by `path` and SERP/seasonality/shopping lookups by `(normalizedKeyword, market)` — never drop a 7-day unique primary keyword just because the page path also appeared in the 30-day window.
3. **Enforce Mandatory Pre-Spend Confirmation & Stop-on-402**
   - Before any paid execution (`estimatedUsd > 0`): present `units × unitPrice ≈ $totalUsd (estimate)` and remaining budget; **do not execute** until explicitly confirmed (a verbal "go ahead" inside an unapproved flow cannot bypass a required UI/approval gate).
   - If the provider returns `40200 Payment Required` or budget cap is reached, **stop immediately** — never retry in a loop or silently downgrade without notifying the user.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| DataForSEO 2026-12-21 SERP pricing mechanics, depth pagination, AI engine pricing, and budget gate contract | [`references/dataforseo-pricing-rules.md`](./references/dataforseo-pricing-rules.md) |

## Verification Script

Estimate exact SERP or AI sampling costs from CLI flags before running any batch:

```bash
# Example: 50 keywords at depth=30 after 2026-12-21 (default vs explicit opt-out)
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --depth 30 --date 2026-12-22 --keywords 50
node skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs --depth 30 --date 2026-12-22 --keywords 50 --no-poison-fix
```

## Done Criteria

- Pre-call estimate matches the exact outbound parameters (`date`, `depth`, flags, market, engine list).
- Zero paid calls run without explicit confirmation or beyond remaining budget.
- Repeated window merges preserve unique `(keyword, market)` lookups without re-buying duplicate pages.
