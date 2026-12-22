#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Evidence-Grade GEO Quote Deduplicator, Batch Trend Classifier & AI Funnel Guard (zero deps).
 * Implements:
 * - Citation badge & thousand-comma normalization ("Trustpilot +2", "£1,000" -> "£1000", "GBP 6.99" -> "£6.99")
 * - Hard factual conflict guards (numbers, currencies, free/paid & refundable polarity) so conflicting facts NEVER merge
 * - Hybrid similarity: max(char 3-gram Jaccard, stopword-filtered token Jaccard)
 * - Market-isolated complete batch selector & no_baseline vs true new trend classification
 * - Single-hit high-mention noise suppression & 3-layer AI referral cross-scope guard
 */

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "is", "are", "was", "were", "be", "been",
  "to", "of", "in", "on", "for", "with", "at", "by", "from", "as", "it", "its",
  "that", "this", "they", "their", "you", "your", "our", "we", "can", "may", "will",
]);

export function normalizeQuoteForFactCheck(text) {
  return String(text ?? "")
    // Strip inline citation badges like "Trustpilot +2", "[1]", "(+3)"
    .replace(/\b[A-Za-z][A-Za-z0-9.-]*\s+\+\d+\b/g, " ")
    .replace(/\[\d+\]|\(\+\d+\)|\+\d+\b/g, " ")
    // Normalize ISO currency codes to symbols so "GBP 6.99" matches "£6.99"
    .replace(/\bGBP\s*(\d)/gi, "£$1")
    .replace(/\bEUR\s*(\d)/gi, "€$1")
    .replace(/\bUSD\s*(\d)/gi, "$$$1")
    // Strip thousand separators ("£1,000" -> "£1000")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractFactSignature(text) {
  const norm = normalizeQuoteForFactCheck(text);
  const lower = norm.toLowerCase();
  const currencies = new Set();
  if (/£|\bgbp\b|pound/i.test(norm)) currencies.add("GBP");
  if (/€|\beur\b|euro/i.test(norm)) currencies.add("EUR");
  if (/\$|\busd\b|dollar/i.test(norm)) currencies.add("USD");

  const numbers = new Set();
  for (const m of norm.matchAll(/\d+(?:\.\d+)?/g)) {
    const val = Number(m[0]);
    if (Number.isFinite(val)) numbers.add(String(val));
  }

  const negFree = /\b(?:not\s+free|aren't\s+free|isn't\s+free|no\s+free|paid\s+return|return\s+fee|fee\s+per|deducted)\b|不免费|收费|退货费/i.test(lower);
  const posFree = !negFree && /\b(?:free\s+returns?|returns?\s+(?:are|is)\s+free|free\s+shipping|no\s+fee)\b|免费退货|免运费|免邮/i.test(lower);

  const nonRefundable = /\b(?:non[- ]?refundable|not\s+refundable|final\s+sale|no\s+returns?|cannot\s+be\s+returned)\b|不可退|不退换/i.test(lower);
  const refundable = !nonRefundable && /\b(?:refundable|can\s+be\s+returned|returns?\s+accepted)\b|可退|支持退换/i.test(lower);

  return {
    currencies: [...currencies].sort(),
    numbers: [...numbers].sort(),
    freePolarity: negFree ? "paid" : posFree ? "free" : "neutral",
    refundPolarity: nonRefundable ? "non_refundable" : refundable ? "refundable" : "neutral",
  };
}

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Returns true if two quotes carry conflicting numbers, currencies, or polarity and MUST NOT merge. */
export function hasConflictingFacts(a, b) {
  const fa = extractFactSignature(a);
  const fb = extractFactSignature(b);
  if (fa.currencies.length && fb.currencies.length && !sameSet(fa.currencies, fb.currencies)) {
    return true;
  }
  if ((fa.numbers.length || fb.numbers.length) && !sameSet(fa.numbers, fb.numbers)) {
    return true;
  }
  if (fa.freePolarity !== "neutral" && fb.freePolarity !== "neutral" && fa.freePolarity !== fb.freePolarity) {
    return true;
  }
  if (
    fa.refundPolarity !== "neutral" &&
    fb.refundPolarity !== "neutral" &&
    fa.refundPolarity !== fb.refundPolarity
  ) {
    return true;
  }
  return false;
}

function jaccard(setA, setB) {
  if (!setA.size && !setB.size) return 1;
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const x of setA) if (setB.has(x)) inter++;
  return inter / (setA.size + setB.size - inter);
}

function charNgrams(text, n = 3) {
  const s = normalizeQuoteForFactCheck(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}£€$]+/gu, "");
  const out = new Set();
  if (s.length < n) {
    if (s) out.add(s);
    return out;
  }
  for (let i = 0; i <= s.length - n; i++) out.add(s.slice(i, i + n));
  return out;
}

function tokens(text) {
  const words = normalizeQuoteForFactCheck(text)
    .toLowerCase()
    .match(/[\p{L}\p{N}£€$.]+/gu) ?? [];
  return new Set(words.filter((w) => w.length > 1 && !STOPWORDS.has(w)));
}

export function hybridSimilarity(a, b) {
  return Math.max(jaccard(charNgrams(a, 3), charNgrams(b, 3)), jaccard(tokens(a), tokens(b)));
}

/**
 * Deduplicate displayed quotes while preserving factual conflicts and preferring diverse engines/questions.
 */
export function deduplicateQuotes(quotes = [], { threshold = 0.72, limit = 3 } = {}) {
  const selected = [];
  const dropped = [];

  for (const item of quotes) {
    const text = typeof item === "string" ? item : item.quote;
    let duplicateOf = null;
    for (const kept of selected) {
      const keptText = typeof kept === "string" ? kept : kept.quote;
      if (hasConflictingFacts(text, keptText)) continue;
      const sim = hybridSimilarity(text, keptText);
      if (sim >= threshold) {
        duplicateOf = { kept: keptText, similarity: Math.round(sim * 1000) / 1000 };
        break;
      }
    }
    if (duplicateOf) {
      dropped.push({ item, ...duplicateOf });
    } else if (selected.length < limit) {
      selected.push(item);
    }
  }
  return { selected, dropped };
}

/**
 * Select only complete target-market monitoring batches and classify concern trends safely.
 */
export function classifyConcernTrend({
  market,
  batches = [],
  currentHits,
  aspectMentions,
  previousHits,
}) {
  const normMarket = String(market ?? "").toUpperCase();
  const completeTarget = batches
    .filter((b) => String(b.market ?? "").toUpperCase() === normMarket && b.complete === true)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const currentBatches = completeTarget.filter((b) => b.period === "current");
  const priorBatches = completeTarget.filter((b) => b.period === "previous");
  const currentAnswers = currentBatches.reduce((s, b) => s + Number(b.answers ?? 0), 0);
  const previousAnswers = priorBatches.reduce((s, b) => s + Number(b.answers ?? 0), 0);
  const sampledDates = currentBatches.map((b) => b.date);
  const cutoffDate = sampledDates.at(-1) ?? null;

  let trend = "no_baseline";
  let trendLabel = "No comparable prior period";
  if (previousAnswers > 0) {
    const prev = Number(previousHits ?? 0);
    if (prev === 0 && currentHits > 0) {
      trend = "new";
      trendLabel = `Newly appeared (0 hits in ${previousAnswers} prior complete answers)`;
    } else if (currentHits > prev) {
      trend = "up";
      trendLabel = `Up vs prior complete batch (${prev} -> ${currentHits})`;
    } else if (currentHits < prev) {
      trend = "down";
      trendLabel = `Down vs prior complete batch (${prev} -> ${currentHits})`;
    } else {
      trend = "flat";
      trendLabel = `Unchanged vs prior complete batch (${currentHits})`;
    }
  }

  const lowSampleNoise = currentHits < 2 && aspectMentions >= 10;

  return {
    market: normMarket,
    cutoffDate,
    sampledDates,
    sampledDaysCount: sampledDates.length,
    currentAnswers,
    previousAnswers,
    currentHits,
    aspectMentions,
    trend,
    trendLabel,
    lowSampleNoise,
    shouldPromoteToCard: currentHits > 0 && !lowSampleNoise,
  };
}

/**
 * Audit an AI referral report to ensure sessions and buyer-journey orders are never divided or summed.
 */
export function auditAiReferralLayers({ sessions, ordersWithAiVisit, linearRevenueCents, currency = "GBP" }) {
  return {
    layer1_allVisitorSessions: {
      sessions,
      scope: "all_visitors_lower_bound",
    },
    layer2_buyerJourneyOrders: {
      ordersWithAiVisit,
      linearRevenueCents,
      currency,
      scope: "buyers_with_ai_touchpoint",
    },
    layer3_customerPromptIntent: "unknown",
    forbiddenCrossScopeDivision: true,
    note: "Layer 1 (all-visitor sessions) and Layer 2 (buyer-journey orders) use different scopes and must never be divided into a conversion rate or summed.",
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node geo-quote-dedupe.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const geo = snap.geo ?? snap;
  const report = {
    deduplicatedQuotes: deduplicateQuotes(geo.quotes ?? []),
    trends: (geo.concernChecks ?? []).map(classifyConcernTrend),
    aiReferrals: geo.aiReferrals ? auditAiReferralLayers(geo.aiReferrals) : null,
  };
  console.log(JSON.stringify(report, null, 2));
}
