// Numbers for the admin and merchant dashboards. Pure functions: orders, products and the ledger go in, plain data comes out.
import { balancesOf } from "./merchants.js";
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100, DAY = 864e5;
export const SELLABLE = ["paid", "cod_pending", "cod_paid", "partially_refunded"];          // paid or promised, so it needs shipping
export const PAIDISH = ["paid", "cod_paid", "partially_refunded", "refunded"];              // money was received
const REAL = [...SELLABLE, "refunded"];                                                    // orders that really exist (not abandoned or failed)
const KEEP = ["paid", "cod_paid", "partially_refunded"];                                    // sales that still count for "best sellers"
const dayKey = (t) => new Date(t).toISOString().slice(0, 10), at = (o) => Date.parse(o.createdAt || o.paidAt || "") || 0;
export const clampDays = (d) => { if (d === undefined || d === null || d === "") return 30; const n = Math.floor(Number(d)); return Number.isFinite(n) ? Math.min(366, Math.max(1, n)) : 30; };
export function methodOf(o) {
  if (["cod_pending", "cod_paid"].includes(o.status)) return "cod";
  if (o.payVia === "applepay") return "apple";
  return { stripe: "card", paypal: "paypal", moyasar: "mada", stcpay: "stc" }[o.provider] || (o.paymentIntent ? "card" : "cod");
}
const net = (o) => r2((o.total || 0) - (o.refunded || 0));
const needsShip = (o) => SELLABLE.includes(o.status) && (o.fulfillment || "new") === "new";
function frame(days, now) { days = clampDays(days); const to = now, from = now - days * DAY; return { days, to, from, prev: from - days * DAY }; }
function dayKeys(days, now) { const out = []; for (let i = days - 1; i >= 0; i--) out.push(dayKey(now - i * DAY)); return out; }
const cur = (o) => o.currency || "SDG";
function low(products, threshold, own) {
  const out = [];
  for (const p of products) { if (own && p.merchantId !== own) continue; if (!own && p.merchantId) continue; if (!p.tracked || p.hidden || !p.stock) continue;
    const left = Math.min(...Object.values(p.stock).map(Number).filter(Number.isFinite)); if (Number.isFinite(left) && left <= threshold) out.push({ id: p.id, name: p.name?.en || String(p.id), left: Math.max(0, left) }); }
  return out.sort((a, b) => a.left - b.left || String(a.name).localeCompare(b.name)).slice(0, 10);
}
const bucket = (list, keyOf, init, add) => { const m = new Map(); for (const x of list) { const k = keyOf(x); if (!m.has(k)) m.set(k, init()); add(m.get(k), x); } return m; };
const ordered = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, r2(v)]));

// ---------------- the store owner ----------------
// `products` includes every seller's products; low-stock and approval alerts are for the store's own catalogue and merchants' pending products.
export function adminDashboard({ orders = [], products = [], merchants = [], ledger = [], days = 30, now = Date.now(), lowStock = 5 } = {}) {
  const f = frame(days, now), all = orders.filter((o) => o && o.orderNo), inP = (o, a, b) => { const t = at(o); return t >= a && t < b; };
  const cur1 = all.filter((o) => inP(o, f.from, f.to + 1)), prev1 = all.filter((o) => inP(o, f.prev, f.from));
  const real = cur1.filter((o) => REAL.includes(o.status)), realPrev = prev1.filter((o) => REAL.includes(o.status));
  const money = (list) => { const m = {}; for (const o of list.filter((x) => PAIDISH.includes(x.status))) { const c = cur(o), e = m[c] || (m[c] = { revenue: 0, orders: 0, refunds: 0 }); e.revenue += net(o); e.orders++; e.refunds += o.refunded || 0; } return m; };
  const now1 = money(real), before = money(realPrev), keys = dayKeys(f.days, f.to), per = {};
  const currencies = [...new Set([...Object.keys(now1), ...Object.keys(before)])].sort((a, b) => (now1[b]?.revenue || 0) - (now1[a]?.revenue || 0) || a.localeCompare(b)); if (!currencies.length) currencies.push("SDG");
  for (const c of currencies) { const a = now1[c] || { revenue: 0, orders: 0, refunds: 0 }, b = before[c] || { revenue: 0, orders: 0 };
    const series = keys.map((d) => ({ d, revenue: 0, orders: 0 })), at_ = Object.fromEntries(series.map((s) => [s.d, s]));
    for (const o of real) if (PAIDISH.includes(o.status) && cur(o) === c) { const s = at_[dayKey(at(o))]; if (s) { s.revenue += net(o); s.orders++; } }
    per[c] = { revenue: r2(a.revenue), prevRevenue: r2(b.revenue), orders: a.orders, prevOrders: b.orders, aov: a.orders ? r2(a.revenue / a.orders) : 0, refunds: r2(a.refunds), series: series.map((s) => ({ d: s.d, revenue: r2(s.revenue), orders: s.orders })) }; }
  const count = (list, key) => { const m = {}; for (const o of list) m[key(o)] = (m[key(o)] || 0) + 1; return m; };
  const methods = [...bucket(real, methodOf, () => ({ count: 0, revenue: {} }), (e, o) => { e.count++; if (PAIDISH.includes(o.status)) e.revenue[cur(o)] = (e.revenue[cur(o)] || 0) + net(o); }).entries()].map(([key, e]) => ({ key, count: e.count, revenue: ordered(e.revenue) })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  const sold = new Map(); for (const o of real.filter((x) => KEEP.includes(x.status))) for (const i of o.items || []) { const e = sold.get(i.name) || { name: i.name, units: 0, revenue: {} }; e.units += Number(i.qty) || 0; e.revenue[cur(o)] = (e.revenue[cur(o)] || 0) + Number(i.total || 0); sold.set(i.name, e); }
  const top = [...sold.values()].sort((a, b) => b.units - a.units || String(a.name).localeCompare(b.name)).slice(0, 8).map((e) => ({ ...e, revenue: ordered(e.revenue) }));
  const recent = all.filter((o) => REAL.includes(o.status)).sort((a, b) => at(b) - at(a)).slice(0, 8).map((o) => ({ orderNo: o.orderNo, name: o.name || "", total: r2(o.total), currency: cur(o), status: o.status, fulfillment: o.fulfillment || "new", at: o.createdAt || o.paidAt || null }));
  const toCollect = {}; for (const o of all.filter((x) => x.status === "cod_pending")) toCollect[cur(o)] = (toCollect[cur(o)] || 0) + (o.total || 0);
  const byId = Object.fromEntries(merchants.map((m) => [m.id, m])), owed = [];
  for (const m of merchants) { const b = balancesOf(ledger, m.id), pos = Object.fromEntries(Object.entries(b).filter(([, v]) => v.balance > 0.004).map(([c, v]) => [c, v.balance])); if (Object.keys(pos).length) owed.push({ id: m.id, storeName: m.storeName, balances: pos }); }
  owed.sort((a, b) => Object.values(b.balances).reduce((x, y) => x + y, 0) - Object.values(a.balances).reduce((x, y) => x + y, 0));
  return { kind: "admin", days: f.days, from: new Date(f.from).toISOString(), to: new Date(f.to).toISOString(), currencies, perCurrency: per,
    orders: { total: real.length, prev: realPrev.length, customers: new Set(real.map((o) => String(o.email || o.name || o.orderNo).toLowerCase())).size, prevCustomers: new Set(realPrev.map((o) => String(o.email || o.name || o.orderNo).toLowerCase())).size },
    fulfillment: { new: 0, shipped: 0, delivered: 0, canceled: 0, ...count(real, (o) => o.fulfillment || "new") }, statuses: count(cur1, (o) => o.status), methods, top, recent,
    attention: { toShip: all.filter(needsShip).length, paymentReview: all.filter((o) => o.status === "payment_review").length, awaitingPayment: all.filter((o) => o.status === "awaiting_payment").length, codToCollect: ordered(toCollect),
      pendingProducts: products.filter((p) => p.status === "pending").length, lowStock: low(products, lowStock), owed: owed.slice(0, 6), owedCount: owed.length, suspended: merchants.filter((m) => m.status === "suspended").length, merchants: merchants.length, lowStockLimit: lowStock } };
}

// ---------------- one merchant ----------------
// Nothing here carries a customer's email, phone or address.
export function merchantDashboard({ orders = [], products = [], ledger = [], merchant, days = 30, now = Date.now(), lowStock = 5 } = {}) {
  const mid = merchant?.id, f = frame(days, now), mine = (o) => (o.items || []).filter((i) => i.merchantId === mid);
  const all = orders.filter((o) => o && o.orderNo && mine(o).length), inP = (o, a, b) => { const t = at(o); return t >= a && t < b; };
  const cur1 = all.filter((o) => inP(o, f.from, f.to + 1) && REAL.includes(o.status)), prev1 = all.filter((o) => inP(o, f.prev, f.from) && REAL.includes(o.status));
  const gross = (o) => r2(mine(o).reduce((a, i) => a + Number(i.total || 0), 0)), units = (o) => mine(o).reduce((a, i) => a + (Number(i.qty) || 0), 0);
  const sums = (list) => { const m = {}; for (const o of list.filter((x) => PAIDISH.includes(x.status))) { const c = cur(o), e = m[c] || (m[c] = { gross: 0, orders: 0, units: 0 }); e.gross += gross(o); e.orders++; e.units += units(o); } return m; };
  const a1 = sums(cur1), b1 = sums(prev1), led = (a, b) => { const m = {}; for (const e of ledger) { if (e.merchantId !== mid || e.type === "payout") continue; const t = Date.parse(e.at); if (!(t >= a && t < b)) continue; const x = m[e.currency] || (m[e.currency] = { earned: 0, commission: 0 }); x.earned += e.net; x.commission += e.commission; } return m; };
  const e1 = led(f.from, f.to + 1), e0 = led(f.prev, f.from), balances = balancesOf(ledger, mid), keys = dayKeys(f.days, f.to);
  const currencies = [...new Set([...Object.keys(a1), ...Object.keys(b1), ...Object.keys(balances)])].sort((a, b) => (a1[b]?.gross || 0) - (a1[a]?.gross || 0) || a.localeCompare(b)); if (!currencies.length) currencies.push("SDG");
  const per = {};
  for (const c of currencies) { const a = a1[c] || { gross: 0, orders: 0, units: 0 }, b = b1[c] || { gross: 0, orders: 0, units: 0 }, series = keys.map((d) => ({ d, revenue: 0, orders: 0 })), idx = Object.fromEntries(series.map((s) => [s.d, s]));
    for (const o of cur1) if (PAIDISH.includes(o.status) && cur(o) === c) { const s = idx[dayKey(at(o))]; if (s) { s.revenue += gross(o); s.orders++; } }
    const x = e1[c] || { earned: 0, commission: 0 }, y = e0[c] || { earned: 0 };
    per[c] = { revenue: r2(a.gross), prevRevenue: r2(b.gross), orders: a.orders, prevOrders: b.orders, units: a.units, aov: a.orders ? r2(a.gross / a.orders) : 0, earned: r2(x.earned), prevEarned: r2(y.earned), commission: r2(x.commission), series: series.map((s) => ({ d: s.d, revenue: r2(s.revenue), orders: s.orders })) }; }
  const partOf = (o) => (o.parts || []).find((p) => p.merchantId === mid)?.status || "new", live = all.filter((o) => SELLABLE.includes(o.status) && o.fulfillment !== "canceled");
  const sold = new Map(); for (const o of cur1.filter((x) => KEEP.includes(x.status))) for (const i of mine(o)) { const e = sold.get(i.name) || { name: i.name, units: 0, revenue: {} }; e.units += Number(i.qty) || 0; e.revenue[cur(o)] = (e.revenue[cur(o)] || 0) + Number(i.total || 0); sold.set(i.name, e); }
  const own = products.filter((p) => p.merchantId === mid), balanceOwed = {}; for (const [c, v] of Object.entries(balances)) balanceOwed[c] = v.balance;
  return { kind: "merchant", store: merchant?.storeName || "", commissionPct: merchant?.commissionPct ?? 0, days: f.days, from: new Date(f.from).toISOString(), to: new Date(f.to).toISOString(), currencies, perCurrency: per,
    orders: { total: cur1.length, prev: prev1.length }, balances, owed: ordered(balanceOwed),
    shipping: { toShip: live.filter((o) => partOf(o) === "new").length, shipped: live.filter((o) => partOf(o) === "shipped").length, delivered: live.filter((o) => partOf(o) === "delivered").length },
    top: [...sold.values()].sort((a, b) => b.units - a.units || String(a.name).localeCompare(b.name)).slice(0, 8).map((e) => ({ ...e, revenue: ordered(e.revenue) })),
    recent: all.filter((o) => REAL.includes(o.status)).sort((a, b) => at(b) - at(a)).slice(0, 8).map((o) => ({ orderNo: o.orderNo, at: o.createdAt || o.paidAt || null, status: o.status, currency: cur(o), gross: gross(o), items: units(o), step: partOf(o) })),
    products: { total: own.length, live: own.filter((p) => !p.hidden && p.status !== "pending").length, pending: own.filter((p) => p.status === "pending").length, paused: own.filter((p) => p.hidden).length, lowStock: low(products, lowStock, mid), lowStockLimit: lowStock },
    payouts: ledger.filter((e) => e.merchantId === mid && e.type === "payout").sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 5).map((e) => ({ at: e.at, amount: r2(Math.abs(e.net)), currency: e.currency, reference: e.reference || "" })) };
}
