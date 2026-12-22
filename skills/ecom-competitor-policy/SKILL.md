---
name: ecom-competitor-policy
description: >-
  Use this skill when extracting or comparing e-commerce competitor shipping
  thresholds, return windows, return fees, homepage discounts, or Google Shopping
  unit-price positioning across multi-currency markets without currency mixing,
  textile-percentage false discounts, or cart-AOV vs single-item comparison bugs.
---

# Competitor Commercial Policy & Price-Positioning Intelligence

Extract and benchmark competitor commercial terms (shipping, returns, promotions, and unit prices) with strict **market, currency, semantic, and statistical guards**.

## Core Workflow

1. **Extract Structured Multi-Market Policy Clauses**
   - Store every extracted monetary threshold as `{ currency, amount, condition, quote, url, checkedDate }` rather than a bare number.
   - Parse comma-formatted amounts accurately (`£1,000` → `1000`, never `1`) and space-separated ISO codes (`GBP 125`, `EUR 250`, `USD 99`).
   - When a policy page lists multiple regional thresholds (e.g., `€250 / $250 / £250`), extract all regional candidates first, then select strictly by the **target market's currency** (never blindly take the first symbol).
   - Bind discount percentages to **promotional semantics** (`off`, `save`, `discount`, `sale`, `code`, `up to X% off`, including decimals like `12.5% off`) and explicitly reject material/composition percentages (`80% recycled fabric`, `100% cotton`, `95% polyester`).
2. **Compare Policies Only When Comparable**
   - Never compare cross-currency thresholds directly (`€250` vs `£150` → mark `uncomparable_currency`).
   - Never treat equal-free return policies as a disadvantage (`0 <= 0 * 0.75` bug: if own return fee is `0` / free, no competitor can be "cheaper on return fee").
   - Never report a store with free returns and a shorter window as "strictly worse" than a paid-return competitor.
   - Never treat missing, `403 blocked`, or unparsed competitor pages as `"free"` or `£0` — preserve their exact `status` (`blocked`, `missing`, `unconfirmed`) and quote.
   - Keep own-brand and competitor policy check dates visible; never imply a 7-day/30-day first-party date picker re-fetches static competitor snapshots.
3. **Benchmark Unit Prices Without Cart-AOV Distortion**
   - Never compare single-item Google Shopping shelf prices against store-wide order AOV (multi-item orders routinely inflate cart totals far above single-unit prices).
   - Compare **same-market, same-currency, same-category single-unit prices** only:
     - Exclude the brand's own domain/listings from the competitor set.
     - Drop listings with missing or mismatched currency (never assume missing currency equals store currency).
     - Require at least **3** comparable competitor listings before reporting a benchmark median.
     - Run a quartile spread check (`q3 / q1 >= 3` or `max / median >= 4`): when prices span an extreme range (e.g., luxury outlier `£480` amid `£39–£92`), flag `wideSpread: true` (`"wide price spread — reference only"`) and do **not** claim a definitive price advantage or boost task priority.

## Reference Routing

| Question / Task | Read Reference |
|---|---|
| Regex pitfalls (`£1,000`, `GBP 125`, `12.5% off`, fabric %), regional currency selection, and comparison edge cases | [`references/policy-extraction-rules.md`](./references/policy-extraction-rules.md) |
| Unit-price vs multi-item cart AOV traps, own-brand filtering, and quartile outlier guards | [`references/price-positioning.md`](./references/price-positioning.md) |

## Verification Script

Run the multi-currency policy extractor, comparator, and quartile unit-price benchmark script:

```bash
node skills/ecom-competitor-policy/scripts/policy-extract.mjs <snapshot.json>
```

## Done Criteria

- Every monetary policy clause carries currency, numeric value, condition, source quote, and check date.
- Zero cross-currency comparisons, zero equal-free false disadvantages, zero fabric-% false discounts, and zero `blocked`→`£0` fabrications.
- Price-positioning benchmarks exclude own domain and missing currencies, require `n >= 3`, and downgrade high-spread distributions to reference-only.
