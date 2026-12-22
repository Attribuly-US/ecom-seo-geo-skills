import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditOrganicOrders,
  evaluateCannibalization,
  evaluateCompetitorEscalation,
  summarizePlanEstimates,
} from "../skills/ecom-seo-revenue/scripts/seo-audit-check.mjs";

describe("ecom-seo-revenue / seo-audit-check", () => {
  it("computes non-last-click organic orders by true set difference and splits checkout-only orders", () => {
    const res = auditOrganicOrders({
      assistedOrders: [
        { orderId: "1", organicPaths: ["/collections/dresses"] },
        { orderId: "2", organicPaths: ["/checkout/payment"] },
        { orderId: "3", organicPaths: ["/cart"] },
        { orderId: "4", organicPaths: ["/collections/gowns"] },
      ],
      // Order "99" appears only in last-click set -> naive subtraction gives 4-2=2 instead of true 3
      lastClickOrderIds: ["1", "99"],
      gscClicks: 800,
    });
    assert.equal(res.assistedOrganicOrders, 4);
    assert.equal(res.nonLastClickAssistedOrders, 3);
    assert.equal(res.naiveSubtractionWouldGive, 2);
    assert.equal(res.onlyInLastClickCount, 1);
    assert.equal(res.checkoutOnlyAssistedOrders, 2);
    assert.equal(res.contentLandingAssistedOrders, 2);
    assert.equal(res.ordersPer100Clicks, 0.5);
    assert.match(res.ratioLabel, /NOT conversion rate/);
  });

  it("excludes off-season deferred actions from active monthly scenario total", () => {
    const res = summarizePlanEstimates([
      { area: "search", deferred: false, estimate: { lowCents: 41000, highCents: 128000 } },
      { area: "search", deferred: false, estimate: null },
      { area: "search", deferred: true, estimate: { lowCents: 200000, highCents: 350000 } },
      { area: "ai", deferred: false, estimate: null },
    ]);
    assert.equal(res.activeEstimate.lowCents, 41000);
    assert.equal(res.activeEstimate.highCents, 128000);
    assert.equal(res.activeEstimate.estimableCount, 1);
    assert.equal(res.activeEstimate.totalActiveSeoCount, 2);
    assert.equal(res.deferredEstimate.lowCents, 200000);
    assert.equal(res.deferredEstimate.count, 1);
  });

  it("escalates competitor leads only on normalized exact query in same market", () => {
    const noEsc = evaluateCompetitorEscalation({
      targetQuery: "bridesmaid dresses",
      targetMarket: "GB",
      ourPosition: 7,
      competitorRankings: [
        { domain: "a.example", query: "petite bridesmaid dresses", market: "GB", position: 2 },
        { domain: "b.example", query: "bridesmaid dresses rental", market: "GB", position: 1 },
        { domain: "c.example", query: "bridesmaid dresses", market: "US", position: 1 },
      ],
    });
    assert.equal(noEsc.shouldEscalate, false);
    assert.equal(noEsc.supportingRelated.length, 2);

    const yesEsc = evaluateCompetitorEscalation({
      targetQuery: "bridesmaid dresses",
      targetMarket: "GB",
      ourPosition: 7,
      competitorRankings: [
        { domain: "a.example", query: "  Bridesmaid   Dresses! ", market: "gb", position: 3 },
      ],
    });
    assert.equal(yesEsc.shouldEscalate, true);
    assert.equal(yesEsc.exactLeads.length, 1);
  });

  it("keeps trivial secondary share as observation and requires confirmation before 301/canonical", () => {
    const trivial = evaluateCannibalization({
      query: "black tie event dresses",
      pages: [
        { path: "/collections/black-tie", kind: "collection", impressions: 9600, persistentAcrossWindow: true },
        { path: "/products/dress-1", kind: "product", impressions: 300, persistentAcrossWindow: true },
      ],
    });
    assert.equal(trivial.status, "observation_only");
    assert.equal(trivial.recommendation, "monitor_only");

    const real = evaluateCannibalization({
      query: "evening gowns",
      confirmedDuplicate: false,
      pages: [
        { path: "/collections/evening-gowns", kind: "collection", impressions: 6000, persistentAcrossWindow: true },
        { path: "/collections/evening-dresses", kind: "collection", impressions: 4000, persistentAcrossWindow: true },
      ],
    });
    assert.equal(real.status, "actionable_cannibalization");
    assert.equal(real.recommendation, "verify_duplication_first");
  });
});
