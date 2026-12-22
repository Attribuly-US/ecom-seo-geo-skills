#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Multi-Currency Competitor Policy Extractor, Comparator & Unit-Price Benchmarker (zero deps).
 * Fixes real production bugs:
 * - Parses comma-formatted thresholds ("£1,000" -> 1000, not 1) and spaced ISO codes ("GBP 125")
 * - Extracts all regional currencies ("€250 / $250 / £250") and selects strictly by target market currency
 * - Binds discounts to promo semantics ("Save 20%", "20% discount", "12.5% off") and rejects fabric % ("80% recycled fabric")
 * - Prevents cross-currency comparisons, equal-free disadvantages (0 <= 0 * 0.75), and blocked->free fabrications
 * - Benchmarks unit prices excluding own domain & missing currencies, requiring n >= 3, and flagging quartile wideSpread
 */

const MARKET_CURRENCY = {
  GB: "GBP",
  UK: "GBP",
  US: "USD",
  EU: "EUR",
  DE: "EUR",
  FR: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
};

const SYMBOL_TO_CURRENCY = {
  "£": "GBP",
  GBP: "GBP",
  "€": "EUR",
  EUR: "EUR",
  $: "USD",
  USD: "USD",
};

const MATERIAL_CONTEXT_RE =
  /\b(?:recycled|cotton|polyester|silk|wool|nylon|linen|spandex|elastane|viscose|rayon|fabric|material|organic|blend|polyamide|customers?|satisfaction|reviews?)\b/i;

export function marketToCurrency(market) {
  const code = String(market ?? "GB").split(/[-_/]/)[0].toUpperCase();
  return MARKET_CURRENCY[code] ?? "GBP";
}

/** Extract all { currency, amount, raw } money mentions from text (handles £1,000 and GBP 125). */
export function extractMoneyCandidates(text) {
  const s = String(text ?? "");
  const out = [];
  const re = /(£|€|\$|\bGBP\b|\bEUR\b|\bUSD\b)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/gi;
  for (const m of s.matchAll(re)) {
    const sym = m[1].toUpperCase();
    const currency = SYMBOL_TO_CURRENCY[sym];
    if (!currency) continue;
    const whole = m[2].replaceAll(",", "");
    const dec = m[3] ? `.${m[3]}` : "";
    const amount = Number(`${whole}${dec}`);
    if (!Number.isFinite(amount)) continue;
    out.push({ currency, amount, raw: m[0].trim(), index: m.index ?? 0 });
  }
  return out;
}

/** Extract regional shipping threshold matching the target market currency. */
export function extractFreeShippingThreshold(text, targetMarket = "GB") {
  const s = String(text ?? "");
  const targetCurrency = marketToCurrency(targetMarket);
  const clauseRe =
    /(?:free\s+(?:uk\s+|standard\s+|express\s+)?(?:shipping|delivery)[^.!?\n]{0,120}|(?:shipping|delivery)\s+is\s+free[^.!?\n]{0,120}|orders?\s+over[^.!?\n]{0,100}free\s+(?:shipping|delivery))/gi;
  const clauses = [...s.matchAll(clauseRe)].map((m) => m[0].trim());
  const scope = clauses.length ? clauses.join(" ; ") : s;
  const allCandidates = extractMoneyCandidates(scope);
  const match = allCandidates.find((c) => c.currency === targetCurrency) ?? null;

  return {
    targetCurrency,
    matched: match
      ? { currency: match.currency, amount: match.amount, raw: match.raw, quote: clauses[0] ?? s.slice(0, 140) }
      : null,
    otherMarketCandidates: allCandidates.filter((c) => c.currency !== targetCurrency),
  };
}

/** Extract return window days, free-return boolean, and target-market return fee. */
export function extractReturnPolicy(text, { targetMarket = "GB", status = "ok" } = {}) {
  if (status !== "ok") {
    return {
      status,
      windowDays: null,
      free: null,
      fee: null,
      quote: null,
      note: `Policy unavailable (status=${status}); never treat unknown fee as £0 or free.`,
    };
  }
  const s = String(text ?? "");
  const targetCurrency = marketToCurrency(targetMarket);
  const dayMatch = s.match(/\b(\d{1,3})\s*[-]?\s*days?\b/i);
  const windowDays = dayMatch ? Number(dayMatch[1]) : null;
  const explicitNotFree =
    /\b(?:not\s+free|return\s+(?:label\s+)?fee|fee\s+of|deducted\s+from|charge\s+of|costs?)\b/i.test(s);
  const explicitFree = !explicitNotFree && /\bfree\s+returns?\b|\breturns?\s+are\s+free\b/i.test(s);
  const candidates = extractMoneyCandidates(s);
  const feeMatch = candidates.find((c) => c.currency === targetCurrency) ?? null;

  return {
    status: "ok",
    windowDays,
    free: explicitFree ? true : feeMatch ? false : explicitNotFree ? false : null,
    fee: explicitFree
      ? { currency: targetCurrency, amount: 0, raw: `${targetCurrency} 0` }
      : feeMatch
        ? { currency: feeMatch.currency, amount: feeMatch.amount, raw: feeMatch.raw }
        : null,
    quote: s.trim().slice(0, 180),
  };
}

/** Extract promotional max discount percentage, rejecting fabric/material percentages. */
export function extractMaxPromoDiscount(text) {
  const s = String(text ?? "");
  const matches = [];
  const pctRe = /(\d+(?:\.\d+)?)\s*%/g;

  for (const m of s.matchAll(pctRe)) {
    const pct = Number(m[1]);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 95) continue;
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const beforeRaw = s.slice(Math.max(0, start - 32), start);
    const afterRaw = s.slice(end, Math.min(s.length, end + 32));
    // Stay within the same sentence/clause so an earlier sentence's fabric word does not mask a promo
    const before = beforeRaw.replace(/^[\s\S]*[.!?;:\n]/, "");
    const after = afterRaw.replace(/[.!?;:\n][\s\S]*$/, "");
    const localWindow = `${before} ${after}`;

    if (MATERIAL_CONTEXT_RE.test(after.slice(0, 24)) || MATERIAL_CONTEXT_RE.test(before.slice(-24))) {
      continue;
    }
    const hasPromoVerb =
      /\b(?:off|discount|markdown|reduction)\b/i.test(after.slice(0, 20)) ||
      /\b(?:save|up\s+to|extra|take|get|enjoy|code|voucher)\b/i.test(before.slice(-24)) ||
      /\b(?:off|save|discount)\b/i.test(localWindow);
    if (!hasPromoVerb) continue;
    matches.push({ pct, snippet: s.slice(Math.max(0, start - 20), Math.min(s.length, end + 20)).trim() });
  }

  const sorted = matches.sort((a, b) => b.pct - a.pct);
  return {
    maxDiscountPct: sorted[0]?.pct ?? null,
    matches: sorted,
  };
}

/** Compare own vs competitor return & shipping policies with currency & equal-free guards. */
export function comparePolicies(own, competitor) {
  if (competitor.status && competitor.status !== "ok") {
    return {
      comparable: false,
      reason: `competitor_${competitor.status}`,
      returnFeeAdvantage: "unknown",
      freeShippingAdvantage: "unknown",
    };
  }

  // Return fee comparison
  let returnFeeAdvantage = "unknown";
  if (own.free === true && competitor.free === true) {
    returnFeeAdvantage = "tie";
  } else if (own.free === true && competitor.free === false) {
    returnFeeAdvantage = "own_better";
  } else if (own.free === false && competitor.free === true) {
    returnFeeAdvantage = "competitor_better";
  } else if (own.fee && competitor.fee) {
    if (own.fee.currency !== competitor.fee.currency) {
      returnFeeAdvantage = "uncomparable_currency";
    } else if (own.fee.amount === competitor.fee.amount) {
      returnFeeAdvantage = "tie";
    } else if (competitor.fee.amount < own.fee.amount) {
      returnFeeAdvantage = "competitor_better";
    } else {
      returnFeeAdvantage = "own_better";
    }
  }

  // Free shipping threshold comparison
  let freeShippingAdvantage = "unknown";
  if (own.freeShipping && competitor.freeShipping) {
    if (own.freeShipping.currency !== competitor.freeShipping.currency) {
      freeShippingAdvantage = "uncomparable_currency";
    } else if (own.freeShipping.amount === competitor.freeShipping.amount) {
      freeShippingAdvantage = "tie";
    } else if (competitor.freeShipping.amount < own.freeShipping.amount) {
      freeShippingAdvantage = "competitor_better";
    } else {
      freeShippingAdvantage = "own_better";
    }
  }

  return {
    comparable: returnFeeAdvantage !== "uncomparable_currency" && freeShippingAdvantage !== "uncomparable_currency",
    returnFeeAdvantage,
    freeShippingAdvantage,
    windowDaysDiff:
      own.windowDays != null && competitor.windowDays != null
        ? competitor.windowDays - own.windowDays
        : null,
  };
}

function quantile(sorted, q) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * Same-market, same-currency, same-category single-unit price benchmark.
 * Excludes own domain and missing/mismatched currencies, requires n >= 3, detects wideSpread outliers.
 */
export function benchmarkUnitPrices({
  ownUnitMedian,
  ownDomains = [],
  targetCurrency = "GBP",
  listings = [],
  minSample = 3,
}) {
  const ownSet = new Set(ownDomains.map((d) => String(d).toLowerCase().replace(/^www\./, "")));
  const targetCur = String(targetCurrency).toUpperCase();

  let excludedOwn = 0;
  let excludedCurrency = 0;
  const validPrices = [];

  for (const item of listings) {
    const dom = String(item.domain ?? "").toLowerCase().replace(/^www\./, "");
    if (dom && ownSet.has(dom)) {
      excludedOwn++;
      continue;
    }
    const cur = item.currency ? String(item.currency).toUpperCase() : "";
    if (!cur || cur !== targetCur) {
      excludedCurrency++;
      continue;
    }
    const price = Number(item.unitPrice);
    if (!Number.isFinite(price) || price <= 0) continue;
    validPrices.push(price);
  }

  validPrices.sort((a, b) => a - b);
  if (validPrices.length < minSample) {
    return {
      status: "insufficient_sample",
      currency: targetCur,
      sampleSize: validPrices.length,
      excludedOwn,
      excludedCurrency,
      positioning: null,
      note: `Need at least ${minSample} comparable same-currency competitor unit prices (found ${validPrices.length}).`,
    };
  }

  const min = validPrices[0];
  const q1 = Math.round(quantile(validPrices, 0.25) * 100) / 100;
  const median = Math.round(quantile(validPrices, 0.5) * 100) / 100;
  const q3 = Math.round(quantile(validPrices, 0.75) * 100) / 100;
  const max = validPrices.at(-1);
  const wideSpread = (q1 > 0 && q3 / q1 >= 3) || (median > 0 && max / median >= 4);

  let positioning = "parity";
  if (wideSpread) {
    positioning = "wide_spread_reference_only";
  } else if (typeof ownUnitMedian === "number" && ownUnitMedian > 0) {
    if (ownUnitMedian <= median * 0.85) positioning = "lower_than_market_median";
    else if (ownUnitMedian >= median * 1.15) positioning = "higher_than_market_median";
  }

  return {
    status: "ok",
    currency: targetCur,
    sampleSize: validPrices.length,
    excludedOwn,
    excludedCurrency,
    min,
    q1,
    median,
    q3,
    max,
    wideSpread,
    positioning,
    allowPriorityBoost: !wideSpread && positioning !== "parity",
    note: wideSpread
      ? "Wide price spread across listings — reference only; do not claim definitive price positioning or boost priority."
      : `Compared against ${validPrices.length} same-currency competitor single-unit prices.`,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node policy-extract.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const p = snap.competitorPolicy ?? snap;
  const targetMarket = p.targetMarket ?? "GB";
  const ownReturn = extractReturnPolicy(p.own?.returnText ?? "", { targetMarket });
  const ownShip = extractFreeShippingThreshold(p.own?.shippingText ?? "", targetMarket);
  const ownNormalized = { ...ownReturn, freeShipping: ownShip.matched };

  const competitors = (p.competitors ?? []).map((c) => {
    const ret = extractReturnPolicy(c.returnText ?? "", { targetMarket, status: c.status ?? "ok" });
    const ship = c.status && c.status !== "ok"
      ? { matched: null, otherMarketCandidates: [] }
      : extractFreeShippingThreshold(c.shippingText ?? "", targetMarket);
    const promo = extractMaxPromoDiscount(c.promoText ?? "");
    const normalized = { ...ret, freeShipping: ship.matched };
    return {
      name: c.name,
      returnPolicy: ret,
      freeShipping: ship.matched,
      maxPromoDiscountPct: promo.maxDiscountPct,
      comparisonVsOwn: comparePolicies(ownNormalized, normalized),
    };
  });

  const priceBenchmarks = (p.priceBenchmarks ?? []).map(benchmarkUnitPrices);
  console.log(JSON.stringify({ targetMarket, own: ownNormalized, competitors, priceBenchmarks }, null, 2));
}
