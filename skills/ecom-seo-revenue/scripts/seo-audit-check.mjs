#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Revenue-First E-Commerce SEO & Attribution Audit Helpers (zero dependencies).
 * Implements:
 * - Set-difference non-last-click assisted organic orders (fixes aggregate subtraction undercount)
 * - Checkout-only assisted order separation + "orders per 100 clicks" (no fake cross-source CVR)
 * - Active vs off-season deferred scenario total split + estimation coverage
 * - Strict normalized exact-keyword + same-market competitor escalation
 * - Cannibalization secondary-share & intent-overlap threshold guard
 */

const CHECKOUT_PATH_RE = /^\/(?:checkout|checkouts|cart|account|login|orders)(?:\/|$)/i;

export function normalizeQuery(q) {
  return String(q ?? "")
    .toLowerCase()
    .replace(/['"`.,!?;:()[\]{}]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compute non-last-click organic assisted orders by true order-ID set difference.
 * Also reports orders whose ONLY organic visits were checkout/cart/account URLs.
 */
export function auditOrganicOrders({
  assistedOrders = [],
  lastClickOrderIds = [],
  gscClicks = 0,
}) {
  const lastSet = new Set(lastClickOrderIds.map(String));
  const assistedIds = new Set();
  const nonLastClickIds = new Set();
  const checkoutOnlyIds = new Set();

  for (const order of assistedOrders) {
    const id = String(order.orderId);
    assistedIds.add(id);
    if (!lastSet.has(id)) nonLastClickIds.add(id);
    const organicPaths = Array.isArray(order.organicPaths) ? order.organicPaths : [];
    if (organicPaths.length > 0 && organicPaths.every((p) => CHECKOUT_PATH_RE.test(String(p)))) {
      checkoutOnlyIds.add(id);
    }
  }

  let onlyInLastClick = 0;
  for (const id of lastSet) {
    if (!assistedIds.has(id)) onlyInLastClick++;
  }

  const naiveSubtraction = assistedIds.size - lastSet.size;
  const ordersPer100Clicks =
    gscClicks > 0 ? Math.round((assistedIds.size / gscClicks) * 10_000) / 100 : null;

  return {
    assistedOrganicOrders: assistedIds.size,
    lastClickOrganicOrders: lastSet.size,
    nonLastClickAssistedOrders: nonLastClickIds.size,
    naiveSubtractionWouldGive: naiveSubtraction,
    onlyInLastClickCount: onlyInLastClick,
    checkoutOnlyAssistedOrders: checkoutOnlyIds.size,
    contentLandingAssistedOrders: assistedIds.size - checkoutOnlyIds.size,
    gscClicks,
    ordersPer100Clicks,
    ratioLabel:
      ordersPer100Clicks == null
        ? "unavailable"
        : `${ordersPer100Clicks} orders per 100 GSC clicks (cross-source ratio — NOT conversion rate)`,
  };
}

/**
 * Separate active SEO monthly scenario totals from off-season deferred actions.
 * Also reports how many active SEO actions actually produced an estimate.
 */
export function summarizePlanEstimates(actions = []) {
  let activeLowCents = 0;
  let activeHighCents = 0;
  let activeSeoTotal = 0;
  let activeSeoEstimable = 0;
  let deferredLowCents = 0;
  let deferredHighCents = 0;
  let deferredCount = 0;

  for (const a of actions) {
    if (a.area !== "search") continue;
    const hasEst =
      a.estimate &&
      typeof a.estimate.lowCents === "number" &&
      typeof a.estimate.highCents === "number";
    if (a.deferred) {
      deferredCount++;
      if (hasEst) {
        deferredLowCents += a.estimate.lowCents;
        deferredHighCents += a.estimate.highCents;
      }
      continue;
    }
    activeSeoTotal++;
    if (hasEst) {
      activeSeoEstimable++;
      activeLowCents += a.estimate.lowCents;
      activeHighCents += a.estimate.highCents;
    }
  }

  return {
    activeEstimate:
      activeSeoEstimable > 0
        ? {
            lowCents: activeLowCents,
            highCents: activeHighCents,
            estimableCount: activeSeoEstimable,
            totalActiveSeoCount: activeSeoTotal,
            coverageNote: `${activeSeoEstimable} of ${activeSeoTotal} active SEO actions estimable`,
          }
        : null,
    deferredEstimate:
      deferredCount > 0
        ? {
            lowCents: deferredLowCents,
            highCents: deferredHighCents,
            count: deferredCount,
            note: "Off-season deferred actions (next-season reference, excluded from active total)",
          }
        : null,
  };
}

/**
 * Only escalate SEO priority when a competitor outranks the store on the exact
 * normalized query in the same target market (modifiers stay supporting context).
 */
export function evaluateCompetitorEscalation({
  targetQuery,
  targetMarket,
  ourPosition,
  competitorRankings = [],
}) {
  const normTarget = normalizeQuery(targetQuery);
  const normMarket = String(targetMarket ?? "").toUpperCase();
  const exactLeads = [];
  const supportingRelated = [];

  for (const r of competitorRankings) {
    const q = normalizeQuery(r.query);
    const m = String(r.market ?? "").toUpperCase();
    const pos = Number(r.position);
    if (!Number.isFinite(pos) || pos <= 0) continue;
    const leadsUs = ourPosition == null || pos < ourPosition;
    if (!leadsUs) continue;
    if (q === normTarget && m === normMarket) {
      exactLeads.push({
        domain: r.domain,
        query: r.query,
        market: r.market,
        position: pos,
        snapshotDate: r.snapshotDate ?? null,
      });
    } else if (m === normMarket && (q.includes(normTarget) || normTarget.includes(q))) {
      supportingRelated.push({
        domain: r.domain,
        query: r.query,
        position: pos,
        reason: "modifier_or_partial_match_only",
      });
    }
  }

  return {
    shouldEscalate: exactLeads.length > 0,
    exactLeads,
    supportingRelated,
  };
}

/**
 * Guard cannibalization alerts: require meaningful secondary share (>= 15%),
 * overlapping intent, and persistence before upgrading from observation.
 */
export function evaluateCannibalization({
  query,
  pages = [],
  minSecondaryShare = 0.15,
  confirmedDuplicate = false,
}) {
  const sorted = [...pages]
    .filter((p) => Number(p.impressions) > 0)
    .sort((a, b) => Number(b.impressions) - Number(a.impressions));
  const totalImpressions = sorted.reduce((s, p) => s + Number(p.impressions), 0);
  if (sorted.length < 2 || totalImpressions <= 0) {
    return { query, status: "none", recommendation: "none" };
  }
  const primary = sorted[0];
  const secondary = sorted[1];
  const primaryShare = Number(primary.impressions) / totalImpressions;
  const secondaryShare = Number(secondary.impressions) / totalImpressions;
  const sameKind = primary.kind && secondary.kind ? primary.kind === secondary.kind : true;
  const persistent = Boolean(secondary.persistentAcrossWindow);

  if (secondaryShare < minSecondaryShare) {
    return {
      query,
      status: "observation_only",
      primaryPath: primary.path,
      secondaryPath: secondary.path,
      primaryShare: Math.round(primaryShare * 1000) / 1000,
      secondaryShare: Math.round(secondaryShare * 1000) / 1000,
      recommendation: "monitor_only",
      reason: `Secondary page holds only ${(secondaryShare * 100).toFixed(1)}% (< ${(minSecondaryShare * 100).toFixed(0)}%) of impressions; do not escalate to canonical/301.`,
    };
  }
  if (!sameKind || !persistent) {
    return {
      query,
      status: "observation_only",
      primaryPath: primary.path,
      secondaryPath: secondary.path,
      primaryShare: Math.round(primaryShare * 1000) / 1000,
      secondaryShare: Math.round(secondaryShare * 1000) / 1000,
      recommendation: "clarify_intent_and_links",
      reason: !sameKind
        ? "Pages have distinct page types/intents (e.g., category vs product); clarify internal links instead of 301."
        : "Traffic split is not yet persistent across the full window; keep observing.",
    };
  }
  return {
    query,
    status: "actionable_cannibalization",
    primaryPath: primary.path,
    secondaryPath: secondary.path,
    primaryShare: Math.round(primaryShare * 1000) / 1000,
    secondaryShare: Math.round(secondaryShare * 1000) / 1000,
    recommendation: confirmedDuplicate ? "consolidate_canonical_or_301" : "verify_duplication_first",
    reason: confirmedDuplicate
      ? "Persistent overlapping split across confirmed duplicate pages."
      : "Substantial persistent split detected; verify genuine page duplication before recommending canonical/301.",
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node seo-audit-check.mjs <snapshot.json>");
    process.exit(1);
  }
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const seo = snap.seo ?? snap;
  const report = {
    organicOrders: auditOrganicOrders(seo.organicOrders ?? {}),
    planEstimates: summarizePlanEstimates(seo.planActions ?? []),
    competitorEscalations: (seo.competitorEscalationChecks ?? []).map(evaluateCompetitorEscalation),
    cannibalizationChecks: (seo.cannibalizationChecks ?? []).map(evaluateCannibalization),
  };
  console.log(JSON.stringify(report, null, 2));
}
