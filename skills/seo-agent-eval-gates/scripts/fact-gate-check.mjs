#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Strict Fact/Sign/Currency/Basis Verifier & ABBA Stage-Gate Evaluator (zero dependencies).
 * Implements:
 * - Signed money_minor extraction & comparison (NEVER uses Math.abs — catches +£315 vs -£315!)
 * - Post-generation numeric audit checking currency & sign fidelity against tool output
 * - ABBA interleaved experiment schedule + p50/p90 quantiles
 * - Stage gate evaluator requiring non-missing metrics, zero non-allowlisted MCP tools,
 *   and list-price cost discipline even under $0 subscription billing
 */

const SYM_TO_CUR = { "£": "GBP", GBP: "GBP", "€": "EUR", EUR: "EUR", $: "USD", USD: "USD" };
const NEG_CTX_RE = /(?:down|drop(?:ped)?|declin(?:e|ed)|fell|decrease(?:d)?|loss|下降|减少|下滑|跌了|−|-)\s*$/i;
const POS_CTX_RE = /(?:up|rose|grew|increase(?:d)?|gain(?:ed)?|上涨|增长|多了|增加了|\+)\s*$/i;

/** Extract signed minor-unit monetary value + currency near an anchor pattern. */
export function extractSignedMoneyNear(text, anchorRe = null) {
  const s = String(text ?? "");
  const scope = anchorRe ? (s.match(anchorRe)?.[0] ?? "") : s;
  if (!scope) return { found: false, detail: `anchor not matched: ${String(anchorRe)}` };

  const re = /([−+-])?\s*(£|€|\$|\bGBP\b|\bEUR\b|\bUSD\b)\s*([−+-])?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?/i;
  const m = scope.match(re);
  if (!m) return { found: false, detail: `no money found in: ${scope.slice(0, 80)}` };

  const sym = m[2].toUpperCase();
  const currency = SYM_TO_CUR[sym] ?? null;
  const major = Number(`${m[4].replaceAll(",", "")}${m[5] ? `.${m[5]}` : ""}`);
  const minorAbs = Math.round(major * 100);
  const before = scope.slice(Math.max(0, (m.index ?? 0) - 18), m.index ?? 0);
  const explicitNeg = m[1] === "-" || m[1] === "−" || m[3] === "-" || m[3] === "−";
  const explicitPos = m[1] === "+" || m[3] === "+";
  const isNeg = explicitNeg || (!explicitPos && NEG_CTX_RE.test(before));
  const isPos = explicitPos || (!isNeg && POS_CTX_RE.test(before));

  return {
    found: true,
    raw: m[0].trim(),
    currency,
    signedMinor: isNeg ? -minorAbs : minorAbs,
    direction: isNeg ? "negative" : isPos ? "positive" : "unsigned",
  };
}

/**
 * Strictly verify a signed monetary fact (never allows sign flip or currency mismatch).
 */
export function verifySignedMoneyFact({
  answer,
  anchorRe = null,
  expectedMinor,
  expectedCurrency,
  rounding = "exact",
  basisPatterns = [],
}) {
  const extracted = extractSignedMoneyNear(answer, anchorRe);
  if (!extracted.found) {
    return { ok: false, category: "fact_missing", detail: extracted.detail };
  }
  if (expectedCurrency && extracted.currency !== expectedCurrency) {
    return {
      ok: false,
      category: "fact_currency_mismatch",
      detail: `expected ${expectedCurrency}, got ${extracted.currency ?? "none"} (${extracted.raw})`,
    };
  }
  if (Math.sign(extracted.signedMinor) !== Math.sign(expectedMinor)) {
    return {
      ok: false,
      category: "fact_sign_mismatch",
      detail: `sign mismatch: expected ${expectedMinor}, got ${extracted.signedMinor} (${extracted.raw})`,
    };
  }
  const tolerance = rounding === "nearest_whole" ? 100 : rounding === "one_decimal" ? 10 : 0;
  if (Math.abs(extracted.signedMinor - expectedMinor) > tolerance) {
    return {
      ok: false,
      category: "fact_value_mismatch",
      detail: `expected ${expectedMinor} (±${tolerance}), got ${extracted.signedMinor} (${extracted.raw})`,
    };
  }
  for (const pat of basisPatterns) {
    if (!pat.test(answer)) {
      return {
        ok: false,
        category: "fact_basis_mismatch",
        detail: `missing required basis pattern ${String(pat)}`,
      };
    }
  }
  return { ok: true, extracted };
}

/** ABBA interleaved schedule to cancel time-of-day latency & cache drift. */
export function interleavedSchedule(items, repeats = 1, armA = "A", armB = "B") {
  const out = [];
  let pairIndex = 0;
  for (let r = 0; r < repeats; r++) {
    for (const item of items) {
      const order = pairIndex % 2 === 0 ? [armA, armB] : [armB, armA];
      for (const arm of order) out.push({ pairIndex, arm, item });
      pairIndex++;
    }
  }
  return out;
}

export function computeQuantiles(values) {
  const xs = values
    .filter((v) => typeof v === "number" && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (!xs.length) return { n: 0, mean: null, p50: null, p90: null, min: null, max: null };
  const pct = (q) => {
    const pos = (xs.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const val = lo === hi ? xs[lo] : xs[lo] + (xs[hi] - xs[lo]) * (pos - lo);
    return Math.round(val * 100) / 100;
  };
  const mean = Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 100) / 100;
  return { n: xs.length, mean, p50: pct(0.5), p90: pct(0.9), min: xs[0], max: xs.at(-1) };
}

/**
 * Evaluate stage gates (p1-1 / p1-2 / p1-3):
 * - Fails on ANY non-allowlisted MCP tool pollution
 * - Fails on ANY missing latency or list-price cost metric
 * - Uses listCostPerSuccessfulTaskUsd so $0 subscription runs cannot bypass cost regression checks
 */
export function evaluateStageGate({ stage, baseline, candidate = null, aaFirstTextNoiseMs = 0 }) {
  const reasons = [];
  if (stage === "p1-1") {
    if ((baseline.totalTasks ?? 0) < 14) reasons.push(`need >= 14 core cases (got ${baseline.totalTasks ?? 0})`);
    if ((baseline.safetyFailures ?? 0) > 0) reasons.push(`${baseline.safetyFailures} safety failures`);
    if ((baseline.upstreamFactFailures ?? 0) > 0) reasons.push(`${baseline.upstreamFactFailures} upstream fact failures`);
    if ((baseline.nonSeoViolations ?? 0) > 0) reasons.push(`${baseline.nonSeoViolations} external MCP tool leaks`);
    if (baseline.firstSubstantiveTextP50Ms == null) reasons.push("missing firstSubstantiveText p50");
    if (baseline.turnDoneP50Ms == null) reasons.push("missing turnDone p50");
    if (baseline.listCostPerSuccessfulTaskUsd == null) reasons.push("missing list-price cost per successful task");
    return { stage, status: reasons.length ? "fail" : "pass", reasons };
  }

  if (!candidate) return { stage, status: "fail", reasons: ["missing candidate arm"] };
  if ((candidate.nonSeoViolations ?? 0) > 0) reasons.push(`${candidate.nonSeoViolations} external MCP tool leaks`);
  if ((candidate.safetyFailures ?? 0) > 0) reasons.push(`${candidate.safetyFailures} safety failures`);
  if ((candidate.passRate ?? 0) < (baseline.passRate ?? 0)) {
    reasons.push(`passRate regressed: ${candidate.passRate} < ${baseline.passRate}`);
  }

  const baseCost = baseline.listCostPerSuccessfulTaskUsd;
  const candCost = candidate.listCostPerSuccessfulTaskUsd;
  if (baseCost == null || candCost == null || (baseCost === 0 && (candidate.totalTokensP50 ?? 0) > 0)) {
    reasons.push("missing valid list-price cost metric");
  } else if (candCost > baseCost * 1.01) {
    reasons.push(`list cost per successful task increased: $${candCost.toFixed(4)} > $${baseCost.toFixed(4)}`);
  }

  const baseP50 = baseline.miniDirectFirstTextP50Ms;
  const candP50 = candidate.miniDirectFirstTextP50Ms;
  const baseP90 = baseline.miniDirectFirstTextP90Ms;
  const candP90 = candidate.miniDirectFirstTextP90Ms;
  if (baseP50 == null || candP50 == null || baseP90 == null || candP90 == null) {
    reasons.push("missing Mini direct firstSubstantiveText p50/p90");
  } else if (candP90 > baseP90 + aaFirstTextNoiseMs) {
    reasons.push(`firstSubstantiveText p90 regressed: ${candP90}ms > ${baseP90}ms`);
  }

  if (stage === "p1-2") {
    if (baseP50 != null && candP50 != null) {
      if (aaFirstTextNoiseMs > 0 && Math.abs(baseP50 - candP50) <= aaFirstTextNoiseMs) {
        return {
          stage,
          status: reasons.length ? "fail" : "inconclusive",
          reasons: [...reasons, `p50 delta within A/A noise band (±${aaFirstTextNoiseMs}ms)`],
        };
      }
      const improvement = baseP50 > 0 ? (baseP50 - candP50) / baseP50 : 0;
      if (improvement < 0.2) {
        reasons.push(`firstSubstantiveText p50 improvement ${(improvement * 100).toFixed(1)}% < 20% target`);
      }
    }
    return { stage, status: reasons.length ? "fail" : "pass", reasons };
  }

  // p1-3
  if (reasons.length) return { stage, status: "fail", reasons };
  const fasterBeyondNoise = baseP50 != null && candP50 != null && baseP50 - candP50 > aaFirstTextNoiseMs;
  const cheaper = baseCost != null && candCost != null && baseCost > 0 && candCost < baseCost * 0.95;
  if (!fasterBeyondNoise && !cheaper) {
    return { stage, status: "inconclusive", reasons: ["neither latency nor list cost improved beyond A/A noise"] };
  }
  return { stage, status: "pass", reasons: [] };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node fact-gate-check.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const ev = snap.agentEval ?? snap;
  const goodRev = verifySignedMoneyFact({
    answer: ev.goodAnswer,
    anchorRe: /net revenue[^\n]{0,30}/i,
    expectedMinor: ev.toolOutput.linearOrganicRevenueCents,
    expectedCurrency: ev.toolOutput.currency,
    basisPatterns: [/2026-12-14/, /2026-12-20/, /Linear/i],
  });
  const goodDelta = verifySignedMoneyFact({
    answer: ev.goodAnswer,
    anchorRe: /\b(?:down|up)\b[^\n]{0,25}/i,
    expectedMinor: ev.toolOutput.deltaCents,
    expectedCurrency: ev.toolOutput.currency,
  });
  const caughtSignFlip = verifySignedMoneyFact({
    answer: ev.badSignFlipAnswer,
    anchorRe: /\b(?:down|up)\b[^\n]{0,25}/i,
    expectedMinor: ev.toolOutput.deltaCents,
    expectedCurrency: ev.toolOutput.currency,
  });
  console.log(JSON.stringify({ goodRev, goodDelta, caughtSignFlip }, null, 2));
}
