import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  auditAiReferralLayers,
  classifyConcernTrend,
  deduplicateQuotes,
  hasConflictingFacts,
} from "../skills/ecom-geo-evidence/scripts/geo-quote-dedupe.mjs";

describe("ecom-geo-evidence / geo-quote-dedupe", () => {
  it("never merges conflicting days, currencies, free/paid, or refundable/non-refundable quotes", () => {
    assert.equal(hasConflictingFacts("Returns allowed within 14 days.", "Returns allowed within 28 days."), true);
    assert.equal(hasConflictingFacts("Return fee is £6.99 per parcel.", "Return fee is €6.99 per parcel."), true);
    assert.equal(hasConflictingFacts("Returns are free in the UK.", "Returns are not free in the UK."), true);
    assert.equal(hasConflictingFacts("Sale items are refundable.", "Sale items are non-refundable."), true);
  });

  it("merges equivalent quotes despite citation badges, thousand commas, or GBP vs £ notation", () => {
    const { selected, dropped } = deduplicateQuotes([
      { engine: "chatgpt", quote: "Returns are not free; a £6.99 fee applies on orders under £1,000. Trustpilot +2" },
      { engine: "gemini", quote: "Returns are not free; a GBP 6.99 fee applies on orders under £1000." },
      { engine: "perplexity", quote: "Returns are not free; a €6.99 fee applies on orders under €1000." },
    ]);
    assert.equal(selected.length, 2);
    assert.equal(dropped.length, 1);
  });

  it("classifies missing prior market batch as no_baseline and suppresses single-hit high-mention noise", () => {
    const noBase = classifyConcernTrend({
      market: "GB",
      batches: [
        { market: "GB", date: "2026-12-20", period: "current", complete: true, answers: 300 },
        { market: "GB", date: "2026-12-21", period: "current", complete: false, answers: 40 },
        // US prior batch must NOT leak into GB baseline
        { market: "US", date: "2026-11-28", period: "previous", complete: true, answers: 500 },
      ],
      currentHits: 12,
      aspectMentions: 55,
      previousHits: 0,
    });
    assert.equal(noBase.trend, "no_baseline");
    assert.deepEqual(noBase.sampledDates, ["2026-12-20"]);
    assert.equal(noBase.previousAnswers, 0);
    assert.equal(noBase.shouldPromoteToCard, true);

    const trueNew = classifyConcernTrend({
      market: "GB",
      batches: [
        { market: "GB", date: "2026-12-20", period: "current", complete: true, answers: 600 },
        { market: "GB", date: "2026-11-28", period: "previous", complete: true, answers: 580 },
      ],
      currentHits: 8,
      aspectMentions: 40,
      previousHits: 0,
    });
    assert.equal(trueNew.trend, "new");

    const noise = classifyConcernTrend({
      market: "GB",
      batches: [{ market: "GB", date: "2026-12-20", period: "current", complete: true, answers: 600 }],
      currentHits: 1,
      aspectMentions: 143,
      previousHits: 0,
    });
    assert.equal(noise.lowSampleNoise, true);
    assert.equal(noise.shouldPromoteToCard, false);
  });

  it("keeps AI referral layers separate with unknown customer prompt intent", () => {
    const layers = auditAiReferralLayers({
      sessions: 420,
      ordersWithAiVisit: 18,
      linearRevenueCents: 129600,
      currency: "GBP",
    });
    assert.equal(layers.layer3_customerPromptIntent, "unknown");
    assert.equal(layers.forbiddenCrossScopeDivision, true);
  });
});
