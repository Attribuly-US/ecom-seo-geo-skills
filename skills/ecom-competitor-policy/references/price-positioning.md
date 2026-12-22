# Unit-Price Positioning Without Cart-AOV Distortion

## 1. Why Cart AOV ≠ Single-Item Shopping Price
On apparel and e-commerce storefronts, **50%–65% of orders frequently contain multiple items**. Comparing Google Shopping single-item prices (e.g., median `£68` per dress) against a store-wide median order value (e.g., `£72` across multi-item carts) mixes:
- different units (1 item vs 1.8–2.4 items per order),
- different categories (one query's dresses vs whole-store catalog),
- potentially mixed currencies or the store's own Shopping listings.

**Hard rule**: Never use store-wide order AOV to claim a "clear price advantage" against single-item Shopping results. Compare **same-market, same-currency, same-category single-unit prices** only.

## 2. Clean Competitor Price Benchmark Pipeline
Given a target query's Shopping shelf listings and the store's own single-unit median price for that category/page:
1. **Exclude own brand**: strip any listing matching the store's domain or brand aliases.
2. **Enforce strict currency match**: drop any listing whose `currency` is missing/empty (`null`, `""`) or differs from `targetCurrency` — never silently assume missing currency equals store currency.
3. **Require minimum sample size**: if fewer than **3** valid competitor listings remain (`n < 3`), return `status: "insufficient_sample"` and hide any price-positioning claim.
4. **Quartile spread / outlier check**:
   - Compute sorted `min`, `q1`, `median`, `q3`, `max`.
   - Flag `wideSpread = (q1 > 0 && q3 / q1 >= 3) || (median > 0 && max / median >= 4)`.
   - Example: a luxury outlier (`£480`) mixed with mass-market listings (`£39–£92`) yields a distorted spread; label it `"wide price spread — reference only"` (never claim `"luxury boutiques"` unless seller identity was actually verified) and **never boost task priority** from a wide-spread distribution.
5. **Always disclose `n`, `currency`, `min–max`, and `median`** alongside any positioning statement.
