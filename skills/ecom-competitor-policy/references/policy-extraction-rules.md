# Multi-Currency Policy Extraction & Comparison Guards

## 1. Common Extraction Bugs & Exact Rules

| Failure Mode | Broken Naive Behavior | Required Rule |
|---|---|---|
| Comma-formatted thresholds | `£1,000` parsed as `£1` because regex stops at `,` | Match `(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?` and strip commas before `Number()` |
| Space-separated ISO codes | `GBP 125` fails when whitespace collapsed or symbol-only regex used | Explicitly support `(£\|€\|\$\|\bGBP\b\|\bEUR\b\|\bUSD\b)\s*<amount>` |
| Multi-region policy page | Page lists `"Free shipping over €250 / $250 / £250"` and UK store displays `€250` | Extract **all** regional `{ currency, amount, quote }` candidates first, then pick strictly matching the target market's currency |
| Missing/decimal promo phrasing | Misses `"Save 20%"`, `"20% discount"`, truncates `"12.5% off"` to `5%` | Match full decimal `(\d+(?:\.\d+)?)%` bound to promo verbs (`off`, `save`, `discount`, `sale`, `code`, `extra`) |
| Material / fabric percentage | `"80% recycled fabric — Sale"` read as `"Up to 80% off"` | Reject percentages adjacent to fabric/material/rating words (`recycled`, `cotton`, `polyester`, `silk`, `wool`, `nylon`, `linen`, `spandex`, `elastane`, `viscose`, `fabric`, `material`, `organic`, `satisfaction`, `customers`) |
| Blocked / 403 policy page | Missing fee treated as `0` → `"Free returns"` | Preserve `status: "blocked" | "missing" | "unconfirmed"`, set `amount: null`, never coerce `null` → `0` |

## 2. Policy Comparison Rules
1. **Same currency only**: comparing `€250` against `£150` must return `comparable: false, reason: "currency_mismatch"`.
2. **Equal-free guard**: if own return fee is `0` (`free === true`), NEVER apply `compFee <= ownFee * 0.75` (since `0 <= 0` falsely flags every free-return competitor as "cheaper"). Return `advantage: "tie"`.
3. **Free-return short-window guard**: if our store offers free returns (e.g., 14 days, `£0`) and a competitor charges a return fee (e.g., 28 days, `£3.95`), do **not** label our policy as strictly worse on return cost or emit contradictory copy like `"competitors who also offer free returns charge £3.95"`. Only compare return window separately from return fee, and require `comp.free === true` before grouping them as free-return peers.
4. **Independent snapshot freshness**: competitor policy tables show each brand's own `checkedDate` and source URL; changing a 7-day / 30-day first-party analytics window must not pretend to re-crawl competitor policies.
