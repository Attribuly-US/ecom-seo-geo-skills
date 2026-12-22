#!/usr/bin/env node
import { pathToFileURL } from "node:url";

/**
 * Paid SEO / SERP / AI Sampling Cost Estimator & Pre-Spend Gate (zero dependencies).
 * Implements:
 * - DataForSEO Google Organic SERP pricing with 2026-12-21 default extra-page resolution rule
 * - Multi-engine AI visibility sampling estimator
 * - Window lookup deduplication preserving unique (keyword, market) pairs across 7d & 30d windows
 * - Pre-spend confirmation & budget cap guard
 */

export const POISON_FIX_EFFECTIVE_DATE = "2026-12-21";

export const DEFAULT_SERP_PRICES_USD = {
  live_standard_per_page: 0.002,
  task_standard_per_page: 0.0006,
  live_advanced_per_page: 0.003,
};

export const DEFAULT_AI_ENGINE_PRICES_USD = {
  chatgpt_api: 0.0235,
  chatgpt_web_scraper: 0.004,
  gemini: 0.006,
  google_ai_overview: 0.004,
  claude: 0.015,
  perplexity: 0.008,
  google_ai_mode: 0.005,
};

/**
 * Estimate DataForSEO Google Organic SERP cost accounting for depth, effectiveDate, and resolvePoisonedResults.
 */
export function estimateGoogleOrganicSerpCost({
  keywords = 1,
  depth = 30,
  effectiveDate = new Date().toISOString().slice(0, 10),
  resolvePoisonedResults = undefined,
  mode = "live_standard_per_page",
} = {}) {
  const n = Math.max(0, Math.floor(Number(keywords) || 0));
  const d = Math.max(1, Math.floor(Number(depth) || 10));
  const basePages = Math.ceil(d / 10);
  const afterCutoff = String(effectiveDate) >= POISON_FIX_EFFECTIVE_DATE;
  const extraPageApplied = afterCutoff && resolvePoisonedResults !== false;
  const billedPagesPerKeyword = basePages + (extraPageApplied ? 1 : 0);
  const pricePerPageUsd = DEFAULT_SERP_PRICES_USD[mode] ?? DEFAULT_SERP_PRICES_USD.live_standard_per_page;
  const perKeywordUsd = Math.round(billedPagesPerKeyword * pricePerPageUsd * 1_000_000) / 1_000_000;
  const totalUsd = Math.round(n * perKeywordUsd * 1_000_000) / 1_000_000;

  return {
    keywords: n,
    depth: d,
    effectiveDate: String(effectiveDate),
    resolvePoisonedResults: extraPageApplied,
    basePagesPerKeyword: basePages,
    billedPagesPerKeyword,
    pricePerPageUsd,
    perKeywordUsd,
    totalUsd,
    note: extraPageApplied
      ? `Includes +1 billed page under DataForSEO's ${POISON_FIX_EFFECTIVE_DATE} default poisoned-results resolution rule.`
      : afterCutoff
        ? "Extra poisoned-results page explicitly disabled (verify outbound payload passes the matching flag)."
        : `Pre-${POISON_FIX_EFFECTIVE_DATE} pricing: billed strictly as ceil(depth / 10).`,
  };
}

/** Estimate multi-engine AI visibility sampling batch cost. */
export function estimateAiSamplingCost({
  questions = 10,
  samplesPerQuestion = 1,
  engines = ["chatgpt", "gemini", "google_ai_overview"],
} = {}) {
  const q = Math.max(0, Math.floor(Number(questions) || 0));
  const s = Math.max(1, Math.floor(Number(samplesPerQuestion) || 1));
  const breakdown = [];
  let totalUsd = 0;

  for (const eng of engines) {
    let unitUsd = DEFAULT_AI_ENGINE_PRICES_USD[eng] ?? 0.005;
    let detail = eng;
    if (eng === "chatgpt") {
      unitUsd = DEFAULT_AI_ENGINE_PRICES_USD.chatgpt_api + DEFAULT_AI_ENGINE_PRICES_USD.chatgpt_web_scraper;
      detail = "chatgpt (API + web scraper dual endpoint)";
    }
    const calls = q * s;
    const costUsd = Math.round(calls * unitUsd * 1_000_000) / 1_000_000;
    totalUsd += costUsd;
    breakdown.push({ engine: eng, detail, calls, unitUsd, costUsd });
  }

  return {
    questions: q,
    samplesPerQuestion: s,
    totalUsd: Math.round(totalUsd * 1_000_000) / 1_000_000,
    breakdown,
  };
}

/**
 * Deduplicate page audits by path and SERP/shopping lookups by (normalizedKeyword, market)
 * so merging 30d and 7d candidates never drops a 7d-unique primary keyword for the same page.
 */
export function deduplicateWindowEnrichment({ candidates = [], maxKeywordLookups = 20 } = {}) {
  const uniquePages = [];
  const seenPages = new Set();
  const uniqueKeywords = [];
  const seenKeywords = new Set();
  const deferredKeywords = [];

  for (const c of candidates) {
    const path = String(c.path ?? "").trim();
    if (path && !seenPages.has(path)) {
      seenPages.add(path);
      uniquePages.push(path);
    }
    const kw = String(c.keyword ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    const market = String(c.market ?? "GB").toUpperCase();
    if (!kw) continue;
    const key = `${market}:${kw}`;
    if (seenKeywords.has(key)) continue;
    seenKeywords.add(key);
    if (uniqueKeywords.length < maxKeywordLookups) {
      uniqueKeywords.push({ keyword: kw, market, window: c.window ?? null, path });
    } else {
      deferredKeywords.push({ keyword: kw, market, window: c.window ?? null, path });
    }
  }

  return { uniquePages, uniqueKeywords, deferredKeywords };
}

/** Enforce budget cap & explicit human confirmation before executing any paid call. */
export function evaluateSpendGate({ estimatedUsd, budgetLeftUsd, confirmed = false, readOnly = false }) {
  if (estimatedUsd <= 0) return { allow: true, reason: "free_or_cached" };
  if (readOnly) return { allow: false, reason: "read_only_connection" };
  if (budgetLeftUsd != null && estimatedUsd > budgetLeftUsd) {
    return {
      allow: false,
      reason: "budget_exceeded",
      message: `Estimated $${estimatedUsd.toFixed(4)} exceeds remaining budget $${budgetLeftUsd.toFixed(4)}.`,
    };
  }
  if (!confirmed) {
    return {
      allow: false,
      needsConfirmation: true,
      reason: "confirmation_required",
      message: `Paid call estimated at ~$${estimatedUsd.toFixed(4)} (budget left: ${budgetLeftUsd == null ? "unlimited" : `$${budgetLeftUsd.toFixed(2)}`}). Present estimate and wait for explicit confirmation.`,
    };
  }
  return { allow: true, reason: "confirmed_within_budget" };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const arg = (flag, fallback) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };
  const serp = estimateGoogleOrganicSerpCost({
    keywords: Number(arg("--keywords", "10")),
    depth: Number(arg("--depth", "30")),
    effectiveDate: arg("--date", new Date().toISOString().slice(0, 10)),
    resolvePoisonedResults: args.includes("--no-poison-fix") ? false : undefined,
  });
  const gate = evaluateSpendGate({
    estimatedUsd: serp.totalUsd,
    budgetLeftUsd: Number(arg("--budget", "25")),
    confirmed: args.includes("--confirmed"),
  });
  console.log(JSON.stringify({ serp, gate }, null, 2));
}
