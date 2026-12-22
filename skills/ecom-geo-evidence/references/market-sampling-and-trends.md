# Market-Isolated Sampling, Batch Completeness & 3-Layer AI Referrals

## 1. Market-Isolated Complete Batches
AI answers vary dramatically by market (`GB/en` vs `US/en`: currency, shipping fees, local retailers). Mixing markets or reading half-finished daily runs causes phantom alerts (e.g., flagging US `$8.99` shipping inside a UK `£` diagnosis).

**Rules**:
1. Share a single complete-batch selector (`completeMonitorAnswers`) across overview metrics, negative-concern counts, prior-period trends, displayed quotes, and error verification.
2. Only switch to a new sampling date once the batch for the target market meets the completeness threshold (expected active questions × active engines). While a run is in progress or partial, keep serving the latest complete batch.
3. Exclude cross-market (`otherMarket`) and unverified (`unknownMarket`) answers from primary market rates; report their counts separately.
4. Always display: `market`, `cutoffDate`, actual `sampledDates` (e.g., `"2026-12-20 to 2026-12-21, 2 days"` — never imply 28 full days of data when only 2 days were sampled!), and sample size `n`.

## 2. Trend Classification: `no_baseline` vs True `new`
If the prior window has **zero** complete samples, `previousCount === 0` does **not** mean the negative sentiment is `"newly appeared"`.

| Condition | Classification | Allowed Copy |
|---|---|---|
| `previousAnswers === 0` (no complete prior batch) | `no_baseline` | `"No comparable prior period (sampled <dates>)"` — **forbid** `"newly appeared"`, `"up"`, `"down"`, or `%` deltas |
| `previousAnswers > 0 && previousHits === 0 && currentHits > 0` | `new` | `"Newly appeared vs prior complete batch (0 hits in <previousAnswers> answers)"` |
| `previousAnswers > 0 && previousHits > 0` | `up` / `down` / `flat` | Report both periods' counts and sample sizes |

## 3. Single-Hit High-Mention Noise Filter
When an aspect is mentioned heavily (e.g., `aspectMentions >= 10`) and only `1` answer is tagged negative, it is frequently a false positive or off-topic phrasing. Require `negativeCount >= 2` (or explicitly flag `"low sample"`) before elevating to a top action card.

## 4. Three-Layer AI Referral Reporting
Keep the three AI traffic layers in separate blocks:
1. **Layer 1 — All-visitor AI sessions**: lower bound of visits carrying identifiable AI referrers or `agentic_shopping` / AI UTM tags.
2. **Layer 2 — Buyer-journey AI orders**: orders whose customer journey had ≥ 1 AI visit (split into `awareness` = first touch AI, `consideration` = middle touch AI, `conversion` = ordering session AI) + Linear attributed revenue.
3. **Layer 3 — Shopper's AI prompt**: **unknown**. Never claim to know what buyers typed into ChatGPT/Gemini; show monitored prompts that cited the landing page as indirect topic evidence only.

**Forbidden**: dividing Layer 2 orders by Layer 1 sessions to invent an "AI conversion rate", summing sessions + orders, or estimating fixed monthly revenue gains (like `"+40 visits/mo"`) for unmentioned GEO prompts.
