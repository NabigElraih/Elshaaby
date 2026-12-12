// Marketplace rules for merchants: passwords, encrypted bank details, the money ledger, and what each merchant may see.
// Pure functions with no server code, so they can be tested on their own.
import crypto from "node:crypto";
const bad = (m) => Object.assign(new Error(m), { status: 400 });
const r2 = (x) => Math.round(x * 100) / 100;

// ---------- passwords (scrypt with a random salt, compared in constant time) ----------
const SCRYPT = { N: 16384, r: 8, p: 1 };
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${crypto.scryptSync(String(pw), salt, 64, SCRYPT).toString("base64url")}`;
}
export function verifyPassword(pw, stored) {
  try {
    const [alg, s, h] = String(stored).split("$"); if (alg !== "scrypt") return false;
    const salt = Buffer.from(s, "base64url"), want = Buffer.from(h, "base64url");
    if (salt.length < 16 || want.length !== 64) return false; // a malformed or empty hash must never match anything
    const got = crypto.scryptSync(String(pw), salt, want.length, SCRYPT);
    return crypto.timingSafeEqual(got, want);
  } catch { return false; }
}
export function checkNewPassword(pw) {
  const s = String(pw ?? "");
  if (s.length < 10) throw bad("Use a password of at least 10 characters.");
  if (s.length > 200) throw bad("That password is too long.");
  if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) throw bad("Use at least one letter and one number.");
  return s;
}
export function tempPassword() { // shown once to the admin, who gives it to the merchant; the merchant must change it at first login
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return [...crypto.randomBytes(12)].map((x) => abc[x % abc.length]).join("") + "7";
}

// ---------- encryption for bank details (AES-256-GCM; the key lives only in the server's environment) ----------
export function parseKey(raw) {
  const s = String(raw || "").trim(); if (!s) return null;
  const k = /^[0-9a-fA-F]{64}$/.test(s) ? Buffer.from(s, "hex") : Buffer.from(s, "base64");
  return k.length === 32 ? k : null;
}
export function encrypt(obj, key) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}
export function decrypt(str, key) {
  const [v, iv, tag, ct] = String(str).split("."); if (v !== "v1") throw new Error("Unknown format");
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url")); d.setAuthTag(Buffer.from(tag, "base64url"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8"));
}

// ---------- merchant and bank input ----------
export function cleanMerchant(b = {}, { defaultPct = 10 } = {}) {
  const storeName = String(b.storeName ?? "").trim();
  if (storeName.length < 2 || storeName.length > 60) throw bad("The store name must be 2 to 60 characters.");
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) throw bad("Enter a valid email address.");
  const pct = b.commissionPct === undefined || b.commissionPct === "" ? defaultPct : Number(b.commissionPct);
  if (!(pct >= 0 && pct <= 60)) throw bad("The commission must be between 0 and 60 percent.");
  return { storeName, email, commissionPct: Math.round(pct * 100) / 100 };
}
export function cleanBank(b = {}) {
  const s = (v, max) => String(v ?? "").trim().slice(0, max);
  // names and notes may be shortened, but identifiers must never be silently cut: they are checked whole
  const holder = s(b.holder, 80), bank = s(b.bank, 80), account = String(b.account ?? "").trim().replace(/\s+/g, " "), swift = String(b.swift ?? "").trim().toUpperCase(), country = String(b.country ?? "").trim().toUpperCase(), notes = s(b.notes, 200);
  if (holder.length < 2) throw bad("Enter the account holder's name.");
  if (bank.length < 2) throw bad("Enter the bank's name.");
  if (!/^[A-Za-z0-9 \-]{5,40}$/.test(account)) throw bad("Enter a valid account number or IBAN (5 to 40 letters, digits, spaces or dashes).");
  if (swift && !/^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(swift)) throw bad("A SWIFT/BIC code has 8 or 11 letters and digits.");
  if (!/^[A-Z]{2}$/.test(country)) throw bad("Enter the bank's 2-letter country code, for example SD or EG.");
  return { holder, bank, account, swift, country, notes };
}
export const maskAccount = (a) => "•••• " + String(a).replace(/[\s-]/g, "").slice(-4);
export const bankSummary = (b) => (b ? { holder: b.holder, bank: b.bank, country: b.country, masked: maskAccount(b.account) } : null);

// ---------- who can buy what ----------
// A merchant's product is for sale only when the merchant is active, the product is approved and it is not paused.
export function isLive(p, merchantsById) {
  if (p.hidden) return false;
  if (p.merchantId) { const m = merchantsById[p.merchantId]; if (!m || m.status !== "active" || p.status === "pending") return false; }
  return true;
}
export const ownsProduct = (merchantId, p) => !!p && p.merchantId === merchantId;

// ---------- the money ledger ----------
// One entry per merchant when an order is paid. The merchant earns the listed price of their items minus the platform commission.
// Shipping and promo discounts are carried by the platform, so they do not change what a merchant earns.
export function saleEntries(order, merchantsById, now = new Date()) {
  const by = new Map();
  for (const i of order.items || []) if (i.merchantId) by.set(i.merchantId, r2((by.get(i.merchantId) || 0) + Number(i.total || 0)));
  return [...by].map(([merchantId, gross]) => {
    const pct = merchantsById[merchantId]?.commissionPct ?? 0, commission = r2((gross * pct) / 100);
    return { merchantId, type: "sale", orderNo: order.orderNo, currency: order.currency, gross, commissionPct: pct, commission, net: r2(gross - commission), at: now.toISOString() };
  });
}
// A refund of `fraction` of the order (0 to 1) takes the same share back from every merchant, commission included.
export function refundEntries(sales, fraction, now = new Date()) {
  return sales.filter((s) => s.type === "sale").map((s) => {
    const gross = r2(s.gross * fraction), commission = r2(s.commission * fraction);
    return { merchantId: s.merchantId, type: "refund", orderNo: s.orderNo, currency: s.currency, gross: -gross, commissionPct: s.commissionPct, commission: -commission, net: -r2(gross - commission), at: now.toISOString() };
  });
}
export function payoutEntry(merchantId, currency, amount, reference, note, now = new Date()) {
  return { merchantId, type: "payout", currency, net: -r2(amount), reference: String(reference ?? "").slice(0, 80), note: String(note ?? "").slice(0, 200), at: now.toISOString() };
}
export function balancesOf(ledger, merchantId) {
  const out = {};
  for (const e of ledger) {
    if (e.merchantId !== merchantId) continue;
    const b = out[e.currency] || (out[e.currency] = { sales: 0, commission: 0, refunds: 0, payouts: 0, balance: 0 });
    if (e.type === "sale") { b.sales = r2(b.sales + e.gross); b.commission = r2(b.commission + e.commission); }
    else if (e.type === "refund") { b.refunds = r2(b.refunds + Math.abs(e.gross)); b.commission = r2(b.commission + e.commission); }
    else if (e.type === "payout") b.payouts = r2(b.payouts + Math.abs(e.net));
    b.balance = r2(b.balance + e.net);
  }
  return out;
}

// ---------- what a merchant sees of an order, and shipping progress ----------
export function merchantOrderView(order, merchantId) {
  const mine = (order.items || []).filter((i) => i.merchantId === merchantId);
  if (!mine.length) return null;
  const c = order.customer || {}, part = (order.parts || []).find((p) => p.merchantId === merchantId) || { status: "new", tracking: "" };
  return { orderNo: order.orderNo, at: order.createdAt || order.paidAt, status: order.status, currency: order.currency,
    items: mine.map((i) => ({ name: i.name, qty: i.qty, total: i.total, variant: i.variant?.en })), gross: r2(mine.reduce((a, i) => a + Number(i.total || 0), 0)),
    shipTo: { name: c.name || order.name, phone: c.phone, line1: c.line1, line2: c.line2, city: c.city, postal: c.postal, country: c.country }, part }; // no email address
}
export const partsOf = (items) => [...new Set((items || []).filter((i) => i.merchantId).map((i) => i.merchantId))].map((merchantId) => ({ merchantId, status: "new", tracking: "" }));
const RANK = { new: 0, shipped: 1, delivered: 2 };
export function updatePart(parts, merchantId, status, tracking) {
  if (!(status in RANK)) throw bad("Choose New, Shipped or Delivered.");
  const cur = parts.find((p) => p.merchantId === merchantId); if (!cur) throw bad("This order has no items from your store.");
  if (RANK[status] < RANK[cur.status]) throw bad("An order can't move back to an earlier step.");
  return parts.map((p) => (p.merchantId === merchantId ? { ...p, status, tracking: String(tracking ?? p.tracking ?? "").trim().slice(0, 100), ...(status !== "new" && !p.at ? { at: new Date().toISOString() } : {}) } : p));
}
// When every merchant has shipped (and the store has nothing of its own in the order), the order itself counts as shipped/delivered.
export function overallFromParts(order, parts) {
  if ((order.items || []).some((i) => !i.merchantId) || !parts.length) return null;
  if (parts.every((p) => p.status === "delivered")) return "delivered";
  if (parts.every((p) => p.status !== "new")) return "shipped";
  return null;
}
