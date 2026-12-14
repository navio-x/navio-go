import { describe, it, expect } from "vitest";
import { fillForQuote, fillForBase, estimateOrder } from "../bookFill.js";

// Asks best (lowest) first; bids best (highest) first.
const asks = [
  { px: "0.04", sz: "50000" }, // 2000 USDC
  { px: "0.05", sz: "40000" }, // 2000 USDC
  { px: "0.08", sz: "25000" }, // 2000 USDC
];
const bids = [
  { px: "0.039", sz: "10000" }, // 390 USDC
  { px: "0.03", sz: "20000" }, //  600 USDC
];

describe("fillForQuote", () => {
  it("walks the asks until the money runs out", () => {
    const f = fillForQuote(asks, 5000, { side: "buy" });
    // 2000 → 50000, 2000 → 40000, 1000 → 12500
    expect(f.base).toBeCloseTo(102500, 6);
    expect(f.quote).toBeCloseTo(5000, 6);
    expect(f.avgPx).toBeCloseTo(5000 / 102500, 12);
    expect(f.worstPx).toBe(0.08);
    expect(f.levelsUsed).toBe(3);
    expect(f.remaining).toBe(0);
  });

  it("stops at the limit price and reports what is left", () => {
    const f = fillForQuote(asks, 5000, { side: "buy", limitPx: 0.05 });
    expect(f.base).toBeCloseTo(90000, 6);
    expect(f.quote).toBeCloseTo(4000, 6);
    expect(f.remaining).toBeCloseTo(1000, 6);
    expect(f.levelsUsed).toBe(2);
  });

  it("reports a book too thin for the amount", () => {
    const f = fillForQuote(asks, 10000, { side: "buy" });
    expect(f.quote).toBeCloseTo(6000, 6);
    expect(f.remaining).toBeCloseTo(4000, 6);
  });

  it("walks the bids for a sell", () => {
    const f = fillForQuote(bids, 500, { side: "sell", limitPx: 0.03 });
    expect(f.base).toBeCloseTo(10000 + 110 / 0.03, 6);
    expect(f.remaining).toBe(0);
    expect(fillForQuote(bids, 500, { side: "sell", limitPx: 0.035 }).remaining).toBeCloseTo(110, 6);
  });

  it("returns nothing for no amount or an empty book", () => {
    expect(fillForQuote(asks, 0, { side: "buy" })).toMatchObject({ base: 0, quote: 0, avgPx: null, remaining: 0 });
    expect(fillForQuote([], 100, { side: "buy" })).toMatchObject({ base: 0, remaining: 100 });
  });
});

describe("fillForBase", () => {
  it("prices a size against the book", () => {
    const f = fillForBase(asks, 60000, { side: "buy" });
    expect(f.quote).toBeCloseTo(2000 + 10000 * 0.05, 6);
    expect(f.remaining).toBe(0);
  });
});

describe("estimateOrder", () => {
  it("lets a limit order's rest wait at its price", () => {
    const e = estimateOrder(asks, 5000, { side: "buy", limitPx: 0.05, orderType: "limit", byQuote: true });
    expect(e.now.base).toBeCloseTo(90000, 6);
    expect(e.resting).toBeCloseTo(1000 / 0.05, 6);
    expect(e.size).toBeCloseTo(110000, 6);
    expect(e.total).toBeCloseTo(5000, 6);
    expect(e.unfilled).toBe(0);
  });

  it("leaves a market order's rest unfilled", () => {
    const e = estimateOrder(asks, 5000, { side: "buy", limitPx: 0.05, orderType: "market", byQuote: true });
    expect(e.size).toBeCloseTo(90000, 6);
    expect(e.total).toBeCloseTo(4000, 6);
    expect(e.unfilled).toBeCloseTo(1000, 6);
  });

  it("prices a size in base", () => {
    const e = estimateOrder(asks, 100000, { side: "buy", limitPx: 0.05, orderType: "limit" });
    expect(e.now.base).toBeCloseTo(90000, 6);
    expect(e.resting).toBeCloseTo(10000, 6);
    expect(e.total).toBeCloseTo(4000 + 500, 6);
  });
});
