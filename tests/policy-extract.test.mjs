import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  benchmarkUnitPrices,
  comparePolicies,
  extractFreeShippingThreshold,
  extractMaxPromoDiscount,
  extractMoneyCandidates,
  extractReturnPolicy,
} from "../skills/ecom-competitor-policy/scripts/policy-extract.mjs";

describe("ecom-competitor-policy / policy-extract", () => {
  it("parses £1,000 without truncating to £1 and handles spaced GBP 125", () => {
    const items = extractMoneyCandidates("Free delivery over £1,000 or GBP 125 for express tier.");
    assert.deepEqual(
      items.map((x) => [x.currency, x.amount]),
      [
        ["GBP", 1000],
        ["GBP", 125],
      ],
    );
  });

  it("selects strictly target-market currency from multi-region shipping clauses", () => {
    const uk = extractFreeShippingThreshold("Free shipping over €250 / $250 / £250 worldwide.", "GB");
    assert.equal(uk.matched?.currency, "GBP");
    assert.equal(uk.matched?.amount, 250);
    assert.equal(uk.otherMarketCandidates.length, 2);
  });

  it("parses Save 20%, 20% discount, and 12.5% off while rejecting fabric percentages", () => {
    assert.equal(extractMaxPromoDiscount("Made with 80% recycled fabric — Sale!").maxDiscountPct, null);
    assert.equal(extractMaxPromoDiscount("100% organic cotton dress. Save 20% today!").maxDiscountPct, 20);
    assert.equal(extractMaxPromoDiscount("Enjoy 20% discount on occasionwear.").maxDiscountPct, 20);
    assert.equal(extractMaxPromoDiscount("Limited offer: 12.5% off evening gowns.").maxDiscountPct, 12.5);
  });

  it("guards equal-free returns, free-vs-paid returns, cross-currency thresholds, and blocked pages", () => {
    const equalFree = comparePolicies(
      { free: true, fee: { currency: "GBP", amount: 0 }, windowDays: 14 },
      { status: "ok", free: true, fee: { currency: "GBP", amount: 0 }, windowDays: 28 },
    );
    assert.equal(equalFree.returnFeeAdvantage, "tie");

    const freeShortVsPaidLong = comparePolicies(
      { free: true, fee: { currency: "GBP", amount: 0 }, windowDays: 14 },
      { status: "ok", free: false, fee: { currency: "GBP", amount: 3.95 }, windowDays: 28 },
    );
    assert.equal(freeShortVsPaidLong.returnFeeAdvantage, "own_better");

    const crossCur = comparePolicies(
      { free: false, fee: { currency: "GBP", amount: 6.99 }, freeShipping: { currency: "GBP", amount: 150 } },
      { status: "ok", free: false, fee: { currency: "EUR", amount: 4.5 }, freeShipping: { currency: "EUR", amount: 250 } },
    );
    assert.equal(crossCur.comparable, false);
    assert.equal(crossCur.freeShippingAdvantage, "uncomparable_currency");

    const blocked = extractReturnPolicy("", { targetMarket: "GB", status: "blocked" });
    assert.equal(blocked.status, "blocked");
    assert.equal(blocked.free, null);
    assert.equal(blocked.fee, null);
  });

  it("excludes own domain and missing currencies, enforces n >= 3, and flags wideSpread outliers", () => {
    const thin = benchmarkUnitPrices({
      ownUnitMedian: 60,
      ownDomains: ["store.example"],
      targetCurrency: "GBP",
      listings: [
        { domain: "store.example", currency: "GBP", unitPrice: 58 },
        { domain: "a.example", currency: "GBP", unitPrice: 70 },
        { domain: "b.example", currency: "", unitPrice: 75 },
        { domain: "c.example", currency: "USD", unitPrice: 80 },
      ],
    });
    assert.equal(thin.status, "insufficient_sample");
    assert.equal(thin.excludedOwn, 1);
    assert.equal(thin.excludedCurrency, 2);

    const spread = benchmarkUnitPrices({
      ownUnitMedian: 68,
      ownDomains: ["store.example"],
      targetCurrency: "GBP",
      listings: [
        { domain: "a.example", currency: "GBP", unitPrice: 39 },
        { domain: "b.example", currency: "GBP", unitPrice: 64 },
        { domain: "c.example", currency: "GBP", unitPrice: 92 },
        { domain: "d.example", currency: "GBP", unitPrice: 480 },
      ],
    });
    assert.equal(spread.wideSpread, true);
    assert.equal(spread.positioning, "wide_spread_reference_only");
    assert.equal(spread.allowPriorityBoost, false);
  });
});
