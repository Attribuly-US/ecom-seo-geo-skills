# GEO Claim Ledger & Fact-Protected Quote Deduplication

## 1. Structured Claim Ledger Schema
Instead of grouping AI negatives only into vague themes ("returns", "price"), record each inaccurate or outdated statement as a structured ledger row:

| Field | Purpose |
|---|---|
| `answerId`, `engine`, `sampledDate`, `market` | Exact provenance & market scope |
| `prompt`, `quote` | Monitored question + verbatim snippet |
| `claimType` | `price` \| `shipping` \| `returns` \| `sizing` \| `stock` \| `quality` \| `policy` |
| `verdict` | `inaccurate` \| `outdated` \| `unverified` \| `subjective` |
| `authoritativeSource` | Store URL + policy/spec version checked against |
| `likelySource` | `own_site_unclear` \| `policy_page` \| `third_party_review` \| `cross_market_bleed` \| `unknown` |
| `dedupeKey` | `(answerId, claimType, normalizedClaim)` — count each answer at most once per topic |

## 2. Rule-Based Perception False-Positive Guards
- **Separate refund speed from return friction**: `"Refunds processed within 48 hours"` is positive/neutral, not a negative return complaint.
- **Avoid common-word brand / sentiment traps**: do not trigger negative/brand matches on generic English words (`"next"`, `"think"`, `"consider"`), and mask URLs/emails with equal-length spaces before matching brand mentions in prose so a bare URL does not masquerade as a brand recommendation.
- **Version rule caches**: when updating heuristic sentiment rules, bump the rules version or bypass stale mock/rule caches (`r1` → `r2`) so old cached labels never silently override new rules.
- **Topic-match quotes**: verify a quote attached to a shipping card actually discusses shipping/delivery rather than return windows.

## 3. Fact-Protected Hybrid Deduplication
When picking 2–3 representative quotes for a card, naive fuzzy similarity (`Jaccard >= 0.72`) can dangerously collapse two quotes with opposite or materially different facts.

**Algorithm (`geo-quote-dedupe.mjs`)**:
1. **Normalize display noise before comparison**:
   - Strip inline citation badges (e.g., `Trustpilot +2`, `[1]`, `+3`).
   - Normalize thousand commas (`£1,000` → `£1000`, `1,200` → `1200`) and ISO currency codes (`GBP 6.99` → `£6.99`, `EUR 250` → `€250`, `USD 99` → `$99`).
2. **Check hard factual conflicts FIRST (never merge if ANY conflict exists)**:
   - **Currency conflict**: one quote mentions `£` and the other mentions `€` or `$`.
   - **Numeric conflict**: normalized numbers differ (`14` vs `28`, `6.99` vs `4.50`).
   - **Polarity conflict**: `"free"` vs `"not free"` / `"fee"` / `"paid"`; `"refundable"` vs `"non-refundable"` / `"final sale"`; `"returnable"` vs `"no returns"`.
3. **Compute hybrid similarity** only when facts are compatible:
   - `sim = max(char3GramJaccard(a, b), stopwordFilteredTokenJaccard(a, b))`
   - Merge if `sim >= 0.72` (configurable).
4. **Preserve provenance & diversity**: keep engine, question, date, and full verbatim quote on every retained representative; prefer distinct engines/questions for slots 2–3 when scores tie.
