import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deduplicateWindowEnrichment,
  estimateAiSamplingCost,
  estimateGoogleOrganicSerpCost,
  evaluateSpendGate,
} from "../skills/seo-api-cost-guard/scripts/serp-cost-estimator.mjs";

describe("seo-api-cost-guard / serp-cost-estimator", () => {
  it("applies DataForSEO 2026-12-21 default extra page rule and honors explicit opt-out", () => {
    const before = estimateGoogleOrganicSerpCost({ keywords: 1, depth: 30, effectiveDate: "2026-12-20" });
    assert.equal(before.billedPagesPerKeyword, 3);
    assert.equal(before.totalUsd, 0.006);

    const afterDefault = estimateGoogleOrganicSerpCost({ keywords: 1, depth: 30, effectiveDate: "2026-12-21" });
    assert.equal(afterDefault.billedPagesPerKeyword, 4);
    assert.equal(afterDefault.totalUsd, 0.008);

    const afterOptOut = estimateGoogleOrganicSerpCost({
      keywords: 1,
      depth: 30,
      effectiveDate: "2026-12-21",
      resolvePoisonedResults: false,
    });
    assert.equal(afterOptOut.billedPagesPerKeyword, 3);
    assert.equal(afterOptOut.totalUsd, 0.006);
  });

  it("prices dual-endpoint ChatGPT sampling alongside Gemini and AI Overview", () => {
    const est = estimateAiSamplingCost({
      questions: 10,
      samplesPerQuestion: 1,
      engines: ["chatgpt", "gemini", "google_ai_overview"],
    });
    assert.equal(est.breakdown.length, 3);
    assert.equal(est.totalUsd, 0.375);
  });

  it("preserves unique 7-day primary keyword for the same landing page path", () => {
    const out = deduplicateWindowEnrichment({
      candidates: [
        { path: "/collections/evening-gowns", keyword: "evening gowns", market: "GB", window: 30 },
        { path: "/collections/evening-gowns", keyword: "formal evening dresses", market: "GB", window: 7 },
        { path: "/collections/evening-gowns", keyword: "Evening Gowns", market: "gb", window: 7 },
      ],
      maxKeywordLookups: 10,
    });
    assert.deepEqual(out.uniquePages, ["/collections/evening-gowns"]);
    assert.equal(out.uniqueKeywords.length, 2);
  });

  it("blocks paid calls without confirmation or over budget", () => {
    assert.equal(evaluateSpendGate({ estimatedUsd: 0.5, budgetLeftUsd: 10, confirmed: false }).allow, false);
    assert.equal(evaluateSpendGate({ estimatedUsd: 12, budgetLeftUsd: 10, confirmed: true }).reason, "budget_exceeded");
    assert.equal(evaluateSpendGate({ estimatedUsd: 0.5, budgetLeftUsd: 10, confirmed: true }).allow, true);
  });
});
