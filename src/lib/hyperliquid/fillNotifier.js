import { LocalNotifications } from "@capacitor/local-notifications";
import { fetchOpenOrders, fetchOrderStatus } from "./api";
import { subscribeUserStream } from "./userStream";
import { HL_SPOT_MARKETS } from "./market";

/**
 * A local notification when one of the user's orders fills completely.
 *
 * While the app is open the shared user stream reports each order's
 * status change; `filled` is the one that counts (a partial fill leaves the
 * order open). There is no server watching while the app is away, so the
 * open orders are remembered on the device: when the app starts or comes
 * back, any of them that are no longer open are looked up and the filled
 * ones are announced then. Each order is announced at most once.
 *
 * An order that fills the moment it is placed (a market order, or a limit
 * that crosses) is not announced while the app is on screen: the trade
 * screen already shows it.
 */

const KNOWN_KEY = (addr) => `hlKnownOrders:${addr.toLowerCase()}`;
const NOTIFIED_KEY = (addr) => `hlNotifiedFills:${addr.toLowerCase()}`;
const MAX_NOTIFIED = 200;
// Lookups after a return, so a long list of vanished orders can't flood the API.
const MAX_STATUS_LOOKUPS = 20;
// Filled within this long of being placed: an immediate fill.
const IMMEDIATE_FILL_MS = 3_000;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // a convenience only
  }
}

/** The fields kept of an open order: enough to describe it once it is gone. */
export function slimOrder(o) {
  return { oid: o.oid, coin: o.coin, side: o.side, sz: String(o.origSz ?? o.sz) };
}

/** Remembered orders that are no longer in `openNow`. Pure — exported for tests. */
export function vanishedOrders(known, openNow) {
  const open = new Set(openNow.map((o) => o.oid));
  return known.filter((o) => !open.has(o.oid));
}

/**
 * Whether an orderUpdates push is a fill worth announcing: status `filled`,
 * not already announced, and not an immediate fill while the app is visible.
 * Pure — exported for tests.
 */
export function isAnnounceableFill(update, notified, visible) {
  const o = update?.order;
  if (update?.status !== "filled" || o?.oid == null) return false;
  if (notified.includes(o.oid)) return false;
  const placedAt = Number(o.timestamp);
  const filledAt = Number(update.statusTimestamp);
  const immediate = placedAt > 0 && filledAt > 0 && filledAt - placedAt < IMMEDIATE_FILL_MS;
  return !(visible && immediate);
}

// "@<pairIndex>" → { pair: "NAV-USDC", base, quote }, resolved once.
let marketsPromise = null;
function marketsByCoin() {
  if (!marketsPromise) {
    marketsPromise = Promise.all(
      Object.entries(HL_SPOT_MARKETS).map(async ([pair, m]) => {
        try {
          const r = await m.resolver();
          return r ? [r.coin, { pair, base: m.base, quote: m.quote }] : null;
        } catch {
          return null;
        }
      })
    ).then((rows) => new Map(rows.filter(Boolean)));
    marketsPromise.catch(() => (marketsPromise = null));
  }
  return marketsPromise;
}

let permission = null; // 'granted' | 'denied' | 'prompt…' once checked
/** Asks for permission to notify (once a decision is made, it is kept). */
export async function ensureNotifyPermission() {
  try {
    if (permission !== "granted") {
      permission = (await LocalNotifications.checkPermissions()).display;
      if (permission !== "granted" && permission !== "denied") {
        permission = (await LocalNotifications.requestPermissions()).display;
      }
    }
  } catch (e) {
    console.error("[hyperliquid] notification permission unavailable:", e);
    permission = "denied";
  }
  return permission === "granted";
}

let nextId = Date.now() % 1_000_000_000;

/**
 * Starts watching `address`'s orders. `t` is the i18n translate function;
 * `isVisible()` says whether the app is on screen. Returns stop().
 */
export function startFillNotifier(address, { t, isVisible }) {
  let stopped = false;
  let known = readJson(KNOWN_KEY(address), []);
  let notified = readJson(NOTIFIED_KEY(address), []);

  function remember(list) {
    known = list;
    writeJson(KNOWN_KEY(address), known);
  }
  function markNotified(oid) {
    notified = [...notified.filter((x) => x !== oid), oid].slice(-MAX_NOTIFIED);
    writeJson(NOTIFIED_KEY(address), notified);
  }

  async function announce(order) {
    if (stopped || notified.includes(order.oid)) return;
    markNotified(order.oid);
    if (!(await ensureNotifyPermission())) return;
    const markets = await marketsByCoin().catch(() => new Map());
    const m = markets.get(order.coin);
    const base = m?.base ?? order.coin;
    const amount = Number(order.sz).toLocaleString(undefined, { maximumFractionDigits: 8 });
    const sideKey = order.side === "B" ? "notify.orderFilledBuy" : "notify.orderFilledSell";
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: nextId++ % 2_000_000_000,
            title: t("notify.orderFilledTitle"),
            body: t(sideKey, { amount, base, pair: m ? `${m.base}/${m.quote}` : order.coin }),
            extra: m ? { route: `/market/hl/${m.pair}` } : {},
          },
        ],
      });
    } catch (e) {
      console.error("[hyperliquid] fill notification failed:", e);
    }
  }

  // Orders that went away while nobody was listening: look each one up.
  async function catchUp() {
    let openNow;
    try {
      openNow = await fetchOpenOrders(address);
    } catch (e) {
      console.error("[hyperliquid] fill catch-up failed:", e);
      return;
    }
    if (stopped) return;
    const gone = vanishedOrders(known, openNow).filter((o) => !notified.includes(o.oid));
    remember(openNow.map(slimOrder));
    for (const o of gone.slice(-MAX_STATUS_LOOKUPS)) {
      try {
        const res = await fetchOrderStatus(address, o.oid);
        if (stopped) return;
        if (res?.order?.status === "filled") await announce({ ...o, ...slimOrder(res.order.order ?? o) });
      } catch (e) {
        console.error("[hyperliquid] order status lookup failed:", e);
      }
    }
  }

  const unsubscribe = subscribeUserStream(address, {
    onOpen() {
      catchUp();
    },
    onOrderUpdates(updates) {
      for (const u of updates) {
        const o = u?.order;
        if (!o || o.oid == null) continue;
        if (u.status === "open") {
          remember([slimOrder(o), ...known.filter((k) => k.oid !== o.oid)]);
          continue;
        }
        remember(known.filter((k) => k.oid !== o.oid));
        if (isAnnounceableFill(u, notified, isVisible())) announce(slimOrder(o));
        else if (u.status === "filled") markNotified(o.oid);
      }
    },
  });

  return () => {
    stopped = true;
    unsubscribe();
  };
}

/** Tapping a fill notification opens its market. Returns remove(). */
export async function onFillNotificationTap(navigate) {
  try {
    const handle = await LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
      const route = action?.notification?.extra?.route;
      if (route) navigate(route);
    });
    return () => handle.remove();
  } catch {
    return () => {};
  }
}
