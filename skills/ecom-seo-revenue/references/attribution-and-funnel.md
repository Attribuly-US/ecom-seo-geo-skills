# Attribution & Funnel Hygiene (E-Commerce SEO)

## 1. Set-Difference for Non-Last-Click Assisted Orders
Never compute non-last-click organic assisted orders as `totalOrganicAssistedOrders - totalLastClickOrganicOrders`.
In real attribution data, some orders appear **only** in the last-click organic set (for example, direct/landing re-classification or truncated journey logs), causing aggregate subtraction to undercount true non-last-click assisted orders.

**Rule**: Always compute by order-ID set difference:
```text
nonLastClickAssisted = |assistedOrganicOrderIds \ lastClickOrganicOrderIds|
onlyLastClick        = |lastClickOrganicOrderIds \ assistedOrganicOrderIds|
```

## 2. Checkout-Only Assisted Visits vs Content Landing Pages
Customers frequently leave checkout, search the brand name on Google to check a discount code or policy, and re-enter on `/checkout` or `/cart`.
If checkout-only organic visits are lumped silently into total organic assisted orders, SEO opportunity rankings get inflated by orders that content pages never influenced.

**Rule**:
- Keep the primary attribution total unchanged for consistency with the store's attribution system.
- Break out `checkoutOnlyAssistedOrders` (orders whose ONLY organic touchpoints were checkout/cart/account URLs) and provide a **content-landing-page comparison** alongside the total.

## 3. Never Call `Orders / GSC Clicks` a Conversion Rate
Google Search Console clicks (anonymous search impressions/clicks) and first-party attribution orders (post-checkout journeys across a multi-day lookback window) **cannot be joined to the same user cohort**.

**Rule**:
- Rename the ratio to **"orders per 100 clicks"** (`ordersPer100Clicks = (orders / gscClicks) * 100`).
- Never display it as `"Conversion Rate: 5.9%"`, and never use it as a causal conversion probability inside revenue projections without flagging the denominator mismatch.

## 4. Reporting Context Checklist
Whenever quoting SEO metrics:
1. State the exact date window (`from` to `to`), store timezone, market, and store currency.
2. Distinguish **Linear attributed revenue** (multi-touch share), **Last-click revenue**, and **participating order value** (cannot be summed across pages because one order can touch multiple pages).
3. Never treat `keywordDifficulty === 0` as `"unknown"` or `"not looked up"` — `0` is a valid low-difficulty score; only `null` / `undefined` means unqueried.
