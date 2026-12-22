---
name: ecom-geo-evidence
description: >-
  Use this skill when auditing AI search visibility (GEO), diagnosing negative or
  inaccurate brand statements in ChatGPT/Gemini/Perplexity/Google AI answers,
  analyzing AI referral traffic and buyer journeys, deduplicating AI evidence quotes,
  or building a structured GEO Claim Ledger without fabricated revenue promises.
---

# Evidence-Grade GEO Diagnosis & Perception Auditing

Deliver verifiable **AI visibility, citation accuracy, and factual error remediation** grounded in market-isolated complete sampling batches — never speculative "GEO scores" or invented traffic multipliers.

## Core Workflow

1. **Lock to Complete, Target-Market Sampling Batches**
   - Filter all GEO metrics, trends, negative counts, and displayed quotes to the **same target market** and the **latest complete monitoring batch** (skip incomplete/in-progress batches; never mix US `$` answers into UK `£` diagnoses).
   - Always report **market**, **sample cutoff date** (and actual sampled days, e.g., `"sampled 2026-12-20 to 12-21, 2 days"`), and **sample size `n`**.
   - Never call an issue `"newly appeared"` when the prior comparison window has zero complete samples — explicitly classify it as `no_baseline` (`"no comparable prior period"`). Only emit `trend: "new"` when a complete prior batch exists and had `0` hits.
   - Deduplicate per answer × topic (one AI answer mentioning a topic twice counts once) and suppress 1-hit high-mention noise (`hits < 2 && aspectMentions >= 10` → mark low-sample / omit from top priority cards).
2. **Keep the 3 AI Referral Layers Strictly Separate**
   - **Layer 1 — All-visitor AI sessions**: lower-bound count of sessions carrying recognizable AI referrers/channels (`chatgpt`, `perplexity`, `agentic_shopping`, etc.).
   - **Layer 2 — Buyer-journey AI orders**: orders whose customer journey included at least one AI visit (broken down by stage: `awareness`, `consideration`, `conversion`) + Linear attributed revenue.
   - **Layer 3 — Customer prompt intent**: **unknown** (the exact prompt a shopper typed into an AI chat is unavailable — never guess it; only show monitored prompts that cited the page as indirect evidence).
   - **Hard rule**: never divide Layer 2 orders by Layer 1 sessions to produce an "AI conversion rate", never sum them, and never promise a fixed monthly revenue lift for fixing GEO visibility.
3. **Audit & Deduplicate Quotes Without Corrupting Facts**
   - Before deduplicating displayed quotes, strip formatting artifacts (citation badges like `Trustpilot +2`, thousand commas `£1,000` → `£1000`), then apply **hybrid similarity** (`max(char 3-gram Jaccard, token Jaccard)`).
   - **Hard factual conflict guards**: never merge two quotes that disagree on numbers/days (`14 days` vs `28 days`), currency (`£6.99` vs `€6.99`), polarity (`free` vs `not free`, `refundable` vs `non-refundable`), or aspect topic (e.g., never attach a return-window quote to a shipping card).
   - Guard rule-based perception classifiers against common false positives (e.g., `"48-hour refund"` is not a return complaint; brand names or common words like `"next"` / `"think"` must not trigger false hits).
4. **Track Inaccurate Claims in a Structured Claim Ledger**
   - Record every inaccurate AI claim with: `answerId`, `engine`, `sampledDate`, `market`, `quote`, `claimType`, `verdict` (`inaccurate | outdated | unverified | subjective`), `authoritativeSource`, and `likelySource` (`own_site_unclear | policy_page | third_party_review | cross_market_bleed | unknown`) so teams know **which exact page** to fix.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Batch completeness rules, `no_baseline` vs `new` trends, and the 3-layer AI referral framework | [`references/market-sampling-and-trends.md`](./references/market-sampling-and-trends.md) |
| Claim Ledger schema, false-positive perception guards, and fact-protected quote deduplication | [`references/claim-ledger-and-quotes.md`](./references/claim-ledger-and-quotes.md) |

## Verification Script

Run the deterministic quote deduplicator, batch completeness checker, trend classifier, and AI funnel guard:

```bash
node skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs <snapshot.json>
```

## Done Criteria

- Every GEO metric quotes market, cutoff date, actual sampled dates, and sample size `n`.
- Prior-period gaps are labeled `no_baseline`, never `"newly appeared"`.
- Conflicting factual quotes (`14d` vs `28d`, `£` vs `€`, `free` vs `not free`) remain distinct.
- AI sessions and buyer-journey orders are reported in separate blocks with zero cross-scope division and zero invented GEO revenue estimates.
