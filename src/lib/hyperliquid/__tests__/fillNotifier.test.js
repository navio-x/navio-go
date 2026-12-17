import { describe, it, expect, vi } from "vitest";

vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: {} }));

import { vanishedOrders, isAnnounceableFill, slimOrder } from "../fillNotifier";

describe("slimOrder", () => {
  it("keeps the placed size", () => {
    expect(slimOrder({ oid: 1, coin: "@5", side: "B", sz: "4", origSz: "10", limitPx: "1" })).toEqual({
      oid: 1, coin: "@5", side: "B", sz: "10",
    });
  });
});

describe("vanishedOrders", () => {
  it("returns remembered orders that are no longer open", () => {
    const known = [{ oid: 1 }, { oid: 2 }, { oid: 3 }];
    expect(vanishedOrders(known, [{ oid: 2 }])).toEqual([{ oid: 1 }, { oid: 3 }]);
  });
  it("is empty when nothing was remembered", () => {
    expect(vanishedOrders([], [{ oid: 1 }])).toEqual([]);
  });
});

describe("isAnnounceableFill", () => {
  const fill = (placed, filled, oid = 7) => ({
    status: "filled",
    statusTimestamp: filled,
    order: { oid, timestamp: placed },
  });
  it("announces a resting order that filled later", () => {
    expect(isAnnounceableFill(fill(1_000, 60_000), [], true)).toBe(true);
  });
  it("skips an immediate fill while the app is visible", () => {
    expect(isAnnounceableFill(fill(1_000, 1_500), [], true)).toBe(false);
  });
  it("announces an immediate fill when the app is not visible", () => {
    expect(isAnnounceableFill(fill(1_000, 1_500), [], false)).toBe(true);
  });
  it("skips one already announced", () => {
    expect(isAnnounceableFill(fill(1_000, 60_000), [7], true)).toBe(false);
  });
  it("ignores other statuses", () => {
    expect(isAnnounceableFill({ status: "canceled", order: { oid: 7 } }, [], true)).toBe(false);
    expect(isAnnounceableFill({ status: "open", order: { oid: 7 } }, [], true)).toBe(false);
  });
});
