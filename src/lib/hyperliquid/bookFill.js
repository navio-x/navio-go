// What an order would take from the order book, level by level.
//
// `levels` is one side of the book, best price first, as
// useHyperliquidOrderBook gives it ({ px, sz } strings). A buy takes the
// asks and a sell takes the bids; `limitPx` stops the walk at the first
// level an order at that price could not take (an ask above it when buying,
// a bid below it when selling). These are estimates for display: the book
// moves, and only the levels the exchange sends (~20 a side) are known.

// Float dust below this share of the target counts as nothing left.
const EPS = 1e-9;

function crosses(px, side, limitPx) {
  if (limitPx == null) return true;
  return side === "buy" ? px <= limitPx : px >= limitPx;
}

function walk(levels, target, { side, limitPx = null, byQuote }) {
  let base = 0;
  let quote = 0;
  let worstPx = null;
  let levelsUsed = 0;
  if (!(target > 0)) return { base, quote, avgPx: null, worstPx, levelsUsed, remaining: 0 };
  for (const lvl of levels ?? []) {
    const px = Number(lvl.px);
    const sz = Number(lvl.sz);
    if (!(px > 0) || !(sz > 0)) continue;
    if (!crosses(px, side, limitPx)) break;
    const left = target - (byQuote ? quote : base);
    if (left <= target * EPS) break;
    const take = Math.min(sz, byQuote ? left / px : left);
    base += take;
    quote += take * px;
    worstPx = px;
    levelsUsed += 1;
    if (take < sz) break;
  }
  let remaining = target - (byQuote ? quote : base);
  if (remaining <= target * EPS) remaining = 0;
  return { base, quote, avgPx: base > 0 ? quote / base : null, worstPx, levelsUsed, remaining };
}

/**
 * Spending (buy) or receiving (sell) `quote` of the quote token against the
 * book. `remaining` is the quote the reachable levels could not cover.
 */
export function fillForQuote(levels, quote, opts) {
  return walk(levels, Number(quote), { ...opts, byQuote: true });
}

/** Buying or selling `base` of the base token against the book. `remaining` is in base. */
export function fillForBase(levels, base, opts) {
  return walk(levels, Number(base), { ...opts, byQuote: false });
}

/**
 * A whole order: what fills against the book right away, and the rest. A
 * limit order's rest waits in the book at `limitPx` (`resting`, in base);
 * a market order's rest is cancelled (`unfilled`, in the unit entered).
 * `amount` is in base, or in quote with `byQuote`.
 *
 * Returns { size, total, now: <the walk>, resting, unfilled }: `size` in
 * base and `total` in quote for everything that fills or rests.
 */
export function estimateOrder(levels, amount, { side, limitPx, orderType, byQuote = false }) {
  const now = byQuote
    ? fillForQuote(levels, amount, { side, limitPx })
    : fillForBase(levels, amount, { side, limitPx });
  let resting = 0;
  let unfilled = 0;
  if (now.remaining > 0) {
    if (orderType === "limit" && limitPx > 0) resting = byQuote ? now.remaining / limitPx : now.remaining;
    else unfilled = now.remaining;
  }
  return {
    size: now.base + resting,
    total: now.quote + resting * (limitPx || 0),
    now,
    resting,
    unfilled,
  };
}

/**
 * The most base a buy at `limitPx` can get for `quote`: what it takes from
 * the asks at their own prices, plus what the money left over buys at the
 * limit. Dividing the whole balance by the limit price instead would shrink
 * the answer as the limit rises past cheaper asks.
 */
export function maxBuySize(asks, quote, limitPx) {
  if (!(limitPx > 0) || !(quote > 0)) return 0;
  return estimateOrder(asks, quote, { side: "buy", limitPx, orderType: "limit", byQuote: true }).size;
}

/**
 * `levels` continued past its last price with the deeper part of `coarse`,
 * the same side from a price-grouped feed that reaches further out. Both are
 * best price first with `total` running sums; a coarse row adds only the size
 * not already counted.
 */
export function extendLevels(levels, coarse, side) {
  const last = levels[levels.length - 1];
  if (!last) return levels;
  const lastPx = Number(last.px);
  let counted = Number(last.total);
  const deeper = [];
  for (const lvl of coarse) {
    const px = Number(lvl.px);
    if (side === "buy" ? px <= lastPx : px >= lastPx) continue;
    const sz = Number(lvl.total) - counted;
    if (!(sz > counted * EPS)) continue;
    counted = Number(lvl.total);
    deeper.push({ px: lvl.px, sz: String(sz), total: lvl.total });
  }
  return deeper.length ? [...levels, ...deeper] : levels;
}
