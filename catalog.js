import { SEED } from "./seed.js";
// Server-side source of truth for prices. The browser only sends product ids + quantities,
// so a customer can never change what they pay by editing the page.
export const PRODUCTS = Object.fromEntries(SEED.products.map((p) => [p.id, { name: p.name.en, cents: Math.round(p.usd * 100), options: p.options }])); // starting prices; the live catalog is data/catalog.json
export const COUNTRIES = ["SD", "EG", "SA", "AE", "KW", "QA", "BH", "OM", "JO", "LB", "IQ", "LY", "TN", "DZ", "MA", "TR", "FR", "GB", "US", "DE", "CA"];
export const FREE_SHIPPING_OVER = 6000; // cents
export const PROMOS = { ELSHAABY10: 10 }; // code -> percent off

const bad = (m) => Object.assign(new Error(m), { status: 400 });

const LANGS3 = ["en", "fr", "ar"];
// Checks the cart lines and merges identical ones (same product AND same chosen options).
export function priceItems(items, products = PRODUCTS) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw bad("Your cart is empty.");
  const merged = new Map();
  for (const it of items) {
    const id = Number(it?.id), qty = Number(it?.qty), p = products[id];
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 20) throw bad("Invalid item in cart.");
    const groups = p.options || [], sel = Array.isArray(it?.options) ? it.options.map(Number) : [];
    if (groups.length && (sel.length !== groups.length || sel.some((v, i) => !Number.isInteger(v) || v < 0 || v >= groups[i].values.length))) throw bad(`Please choose the options for ${p.name}.`);
    const key = groups.length ? `${id}|${sel.join(".")}` : String(id), prev = merged.get(key);
    merged.set(key, { id, key, qty: (prev?.qty || 0) + qty, sel: groups.length ? sel : [] });
  }
  return [...merged.values()].map((m) => {
    const p = products[m.id], g = p.options || [];
    let adjCents = 0, adjSdg = 0; // price changes of the chosen option values (USD in cents; SDG in whole pounds)
    g.forEach((o, i) => { const v = o.values[m.sel[i]]; adjCents += Math.round((v.usd || 0) * 100); adjSdg += Math.round(v.sdg || 0); });
    const cents = p.cents + adjCents; if (cents <= 0) throw bad("Invalid price.");
    const variant = g.length ? Object.fromEntries(LANGS3.map((l) => [l, g.map((o, i) => `${o.name[l] || o.name.en}: ${o.values[m.sel[i]][l] || o.values[m.sel[i]].en}`).join(", ")])) : undefined;
    return { id: m.id, key: m.key, qty: m.qty, sel: m.sel, name: p.name, cents, sdgAdj: adjSdg, ...(p.merchantId ? { merchantId: p.merchantId } : {}), ...(variant ? { variant } : {}) };
  });
}
export const subtotalCents = (lines) => lines.reduce((a, l) => a + l.cents * l.qty, 0);
export const shippingCents = (ship, sub) => (ship === "exp" ? 1400 : sub >= FREE_SHIPPING_OVER ? 0 : 650);
export const promoPercent = (code) => PROMOS[String(code || "").trim().toUpperCase()] || 0;
export const totalCents = (lines, ship, promo) => {
  const sub = subtotalCents(lines);
  return sub - Math.round((sub * promoPercent(promo)) / 100) + shippingCents(ship, sub);
};

export function validateCustomer(c = {}) {
  const s = (v, max = 200) => String(v ?? "").trim().slice(0, max);
  const out = { email: s(c.email), phone: s(c.phone, 30), name: s(c.name), country: s(c.country, 2),
    line1: s(c.line1), line2: s(c.line2), city: s(c.city), postal: s(c.postal, 20) };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(out.email)) throw bad("Please enter a valid email.");
  if (!COUNTRIES.includes(out.country)) throw bad("Unsupported country.");
  for (const k of ["name", "line1", "city", "postal", "phone"]) if (!out[k]) throw bad("Please complete all required fields.");
  return out;
}

// ---- Currencies ----
// Product prices are stored in USD (cents, above) and converted with the rates below.
export const DEFAULT_CURRENCY = "SDG";
export const CURRENCY_DEFS = {
  SDG: { step: 500, dec: 0 }, // Sudanese pound: prices rounded to the nearest 500
  EGP: { step: 5, dec: 0 },   // Egyptian pound: nearest 5
  SAR: { step: 1, dec: 2 },   // Saudi riyal: nearest 1
  AED: { step: 1, dec: 2 },   // UAE dirham: nearest 1
  USD: { step: 0.01, dec: 2 },
};
// Units of currency per 1 USD for EGP, SAR and AED. SAR and AED are pegged to the dollar. EGP moves, so keep it current in Admin > Exchange rates.
export const DEFAULT_RATES = { USD: 1, SAR: 3.75, AED: 3.6725, EGP: 50 };
// The Sudanese pound is NOT converted. Admins set a fixed SDG price for every product (plus shipping and the free-shipping threshold).
// These are only the starting values (the old 7,400 SDG/USD figure, rounded). Change them in Admin > Sudanese pound prices.
export const DEFAULT_SDG = { prices: Object.fromEntries(SEED.products.map((p) => [p.id, p.sdg])), shipStd: 48000, shipExp: 103500, freeOver: 444000 };
const r2 = (x) => Math.round(x * 100) / 100;
const rs = (x, s) => r2(Math.round(x / s) * s);

// The ONE place that decides what an order costs. public/index.html uses the same algorithm to display prices.
export function quote(lines, ship, promo, cur, rates, sdg) {
  const def = CURRENCY_DEFS[cur];
  if (!def) throw bad("Unsupported currency.");
  const rate = rates?.[cur];
  let items;
  if (cur === "SDG") { // fixed prices chosen by the admin, no exchange rate involved
    items = lines.map((l) => { const unit = Number(sdg?.prices?.[l.id]) + (l.sdgAdj || 0); if (!(unit > 0)) throw bad("This item has no Sudanese pound price yet."); return { id: l.id, name: l.name, ...(l.merchantId ? { merchantId: l.merchantId } : {}), ...(l.variant ? { variant: l.variant } : {}), qty: l.qty, unit, total: r2(unit * l.qty) }; });
  } else {
    if (!(rate > 0)) throw bad("Unsupported currency.");
    items = lines.map((l) => { const unit = rs((l.cents / 100) * rate, def.step); return { id: l.id, name: l.name, ...(l.merchantId ? { merchantId: l.merchantId } : {}), ...(l.variant ? { variant: l.variant } : {}), qty: l.qty, unit, total: r2(unit * l.qty) }; });
  }
  const subtotal = r2(items.reduce((a, i) => a + i.total, 0));
  const f = 10 ** def.dec, discount = Math.round((subtotal * promoPercent(promo)) / 100 * f) / f;
  const baseSub = lines.reduce((a, l) => a + l.cents * l.qty, 0) / 100; // USD, used for the free-shipping rule in converted currencies
  const shipping = cur === "SDG" ? (ship === "exp" ? sdg.shipExp : subtotal >= sdg.freeOver ? 0 : sdg.shipStd)
    : rs((ship === "exp" ? 14 : baseSub >= 60 ? 0 : 6.5) * rate, def.step);
  return { currency: cur, items, subtotal, discount, shipping, total: r2(subtotal - discount + shipping) };
}
export const minor = (x) => Math.round(x * 100); // Stripe amounts are in minor units (all supported currencies here have 2 decimals)
