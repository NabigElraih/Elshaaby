import "dotenv/config";
import express from "express";
import Stripe from "stripe";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sendConfirmation, sendRefund } from "./mailer.js";
import { priceItems, promoPercent, validateCustomer, quote, minor, CURRENCY_DEFS, DEFAULT_RATES, DEFAULT_SDG, DEFAULT_CURRENCY } from "./catalog.js";
import { SEED } from "./seed.js";
import { checkStock, adjustStock } from "./stock.js";
import { makeStore } from "./merchantStore.js";
import { mountMarketplace } from "./marketplace.js";
import { adminDashboard } from "./dashboard.js";
import { DEFAULTS as SLIDE_DEFAULTS, cleanSlides, publicSlides } from "./slides.js";
import { makeProviders, mountPayments, newConfirmKey, normalizeSaudiMobile } from "./payments.js";
import { isLive, partsOf, parseKey } from "./merchants.js";
import { SHAPES, cleanProduct, buildCategories, nextId, detectImageType } from "./catalogAdmin.js";

const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, BASE_URL = "http://localhost:3000", CURRENCY = "usd", PORT = 3000, ADMIN_PASSWORD, SESSION_SECRET = crypto.randomBytes(32).toString("hex") } = process.env;
if (!STRIPE_SECRET_KEY) { console.error("Missing STRIPE_SECRET_KEY. Copy .env.example to .env first."); process.exit(1); }

const stripe = new Stripe(STRIPE_SECRET_KEY);
const app = express();
app.disable("x-powered-by");
const dir = path.dirname(fileURLToPath(import.meta.url));

// ---- marketplace settings ----
const merchantStore = makeStore(dir);
const ENC_KEY = parseKey(process.env.DATA_ENCRYPTION_KEY); // protects merchants' bank details; generate one with the command in the README
if (process.env.DATA_ENCRYPTION_KEY && !ENC_KEY) console.warn("DATA_ENCRYPTION_KEY is not a valid 32-byte key (64 hex characters). Merchants can't save bank details until it is fixed.");
const NEED_APPROVAL = String(process.env.MERCHANT_PRODUCTS_NEED_APPROVAL ?? "true").toLowerCase() !== "false"; // new merchant products wait for the store's approval
const DEFAULT_COMMISSION = Number(process.env.DEFAULT_COMMISSION_PCT ?? 10);
const providers = makeProviders(process.env); // PayPal and Moyasar (mada); each is switched on by its keys in .env

// ---- currencies ----
// Stripe cannot charge in every currency (it does not support SDG). Cards in an unsupported currency are charged in FALLBACK instead.
const STRIPE_OK = new Set((process.env.STRIPE_CURRENCIES || "usd,aed,sar,egp").toLowerCase().split(/[\s,]+/).filter(Boolean));
const FALLBACK = (process.env.STRIPE_FALLBACK_CURRENCY || CURRENCY).toUpperCase();
const RATES_FILE = path.join(dir, "data", "rates.json");
// ---- catalog (categories + products) ----
// Starts from seed.js. The first change made in the admin saves the whole catalog to data/catalog.json, which then takes over.
const CAT_FILE = path.join(dir, "data", "catalog.json");
function getCatalog() {
  try { const j = JSON.parse(fs.readFileSync(CAT_FILE, "utf8")); if (Array.isArray(j.categories) && Array.isArray(j.products)) return j; } catch {}
  return { categories: SEED.categories, products: SEED.products };
}
function saveCatalog(c) {
  fs.mkdirSync(path.dirname(CAT_FILE), { recursive: true });
  const tmp = CAT_FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify({ ...c, updatedAt: new Date().toISOString() }, null, 2)); fs.renameSync(tmp, CAT_FILE);
}
function productMap() { const m = {}, mb = merchantStore.byId(); for (const p of getCatalog().products) if (isLive(p, mb)) m[p.id] = { merchantId: p.merchantId, name: p.name.en, cents: Math.round(p.usd * 100), options: p.options, tracked: !!p.tracked, stock: p.stock }; return m; }

// Gives an order's reserved stock back, once (payment timed out or failed, or the order was canceled).
async function refundPayment(o, cents, done) {
  const key = `refund-${o.orderNo}-${done}-${cents}`;
  if (o.provider === "paypal") return providers.paypal.refund(o.paymentId, cents / 100, o.currency, key);
  if (o.provider === "moyasar" || o.provider === "stcpay") return providers.moyasar.refund(o.paymentId, cents / 100);
  return stripe.refunds.create({ payment_intent: o.paymentIntent, amount: cents, reason: "requested_by_customer", metadata: { order_no: o.orderNo } }, { idempotencyKey: key });
}
function releaseOrderStock(no) {
  const o = readOrders()[no];
  if (!o || !o.reserved?.length || o.released) return;
  saveCatalog(adjustStock(getCatalog(), o.reserved, +1)); saveOrder({ orderNo: no, released: true });
}

const SDG_FILE = path.join(dir, "data", "sdg.json");
function setSdgPrice(id, price) { // keeps one product's fixed SDG price in sdg.json next to the shipping values
  let j = {}; try { j = JSON.parse(fs.readFileSync(SDG_FILE, "utf8")); } catch {}
  j.prices = { ...(j.prices || {}), [id]: price }; j.updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(SDG_FILE), { recursive: true }); fs.writeFileSync(SDG_FILE, JSON.stringify(j, null, 2));
}
function getSdg() { // fixed Sudanese pound prices set by the admin
  let j = {}; try { j = JSON.parse(fs.readFileSync(SDG_FILE, "utf8")); } catch {}
  return { prices: { ...DEFAULT_SDG.prices, ...(j.prices || {}) }, shipStd: j.shipStd ?? DEFAULT_SDG.shipStd, shipExp: j.shipExp ?? DEFAULT_SDG.shipExp, freeOver: j.freeOver ?? DEFAULT_SDG.freeOver };
}
function getRates() { try { return { ...DEFAULT_RATES, ...JSON.parse(fs.readFileSync(RATES_FILE, "utf8")).rates, USD: 1 }; } catch { return { ...DEFAULT_RATES }; } }

// ---- tiny order store (swap for a real database in production) ----
const FILE = path.join(dir, "data", "orders.json");
const readOrders = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } };
const saveOrder = (o) => { const all = readOrders(); all[o.orderNo] = { ...all[o.orderNo], ...o }; fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(all, null, 2)); };
const newOrderNo = () => "EL-" + Math.floor(10000 + Math.random() * 90000);

// Sends the confirmation once per order. Failures never break checkout or the webhook; use "Resend email" in the admin.
async function sendOrderEmail(no) {
  const o = readOrders()[no];
  if (!o || o.emailSent) return;
  try { await sendConfirmation(o); saveOrder({ orderNo: no, emailSent: true, emailError: null, emailSentAt: new Date().toISOString() }); }
  catch (e) { console.error("Confirmation email failed for", no, e.message); saveOrder({ orderNo: no, emailError: e.message }); }
}

// ---- Stripe webhook (needs the RAW body, so it is registered before express.json) ----
app.post("/api/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  let event;
  try { event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], STRIPE_WEBHOOK_SECRET); }
  catch (e) { return res.status(400).send(`Webhook error: ${e.message}`); }
  try {
    const s = event.data.object;
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) && s.payment_status === "paid") {
      const order = readOrders()[s.metadata?.order_no];
      if (order?.status !== "paid") { // idempotent: Stripe may send the same event twice
        const items = (await stripe.checkout.sessions.listLineItems(s.id, { limit: 100 })).data.map((i) => ({ name: i.description, qty: i.quantity, total: i.amount_total / 100 }));
        saveOrder({ orderNo: s.metadata.order_no, status: "paid", sessionId: s.id, email: s.customer_email, name: s.metadata.customer_name, total: s.amount_total / 100, currency: String(s.currency).toUpperCase(), paymentIntent: s.payment_intent, items: order?.items?.length ? order.items : items, paidAt: new Date().toISOString() });
        console.log("PAID", s.metadata.order_no, s.amount_total / 100);
        // TODO: decrement stock, notify your fulfilment team
      }
      market.recordSale(s.metadata.order_no); // merchants earn their share once the order is paid
      await sendOrderEmail(s.metadata.order_no); // does nothing if already sent
    } else if (["checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type)) {
      saveOrder({ orderNo: s.metadata?.order_no, status: "failed" }); releaseOrderStock(s.metadata?.order_no);
    } else if (event.type === "charge.refunded") { // keeps us in sync with refunds made in the Stripe Dashboard
      const o = Object.values(readOrders()).find((x) => x.paymentIntent && x.paymentIntent === s.payment_intent);
      if (o) { saveOrder({ orderNo: o.orderNo, refunded: s.amount_refunded / 100, status: s.amount_refunded >= s.amount ? "refunded" : "partially_refunded" }); market.recordRefund(o.orderNo); }
    }
    res.json({ received: true });
  } catch (e) { console.error(e); res.status(500).end(); }
});

const payments = mountPayments(app, { providers, express, readOrders, saveOrder, getCatalog, saveCatalog, adjustStock, recordSale: (no) => market.recordSale(no), sendOrderEmail, releaseOrderStock, env: process.env });

app.use(express.json({ limit: "20kb" }));

// ---- very small per-IP rate limit for the order endpoints ----
const hits = new Map();
const limit = (req, res, next) => {
  const k = req.ip, now = Date.now(), arr = (hits.get(k) || []).filter((t) => now - t < 60_000);
  if (arr.length >= 20) return res.status(429).json({ error: "Too many requests." });
  hits.set(k, [...arr, now]); next();
};


// Public config the storefront reads: which currencies exist, their rates, and which ones cards can use.
// ---- hero carousel (edited in the admin) ----
const SLIDES_FILE = path.join(dir, "data", "slides.json");
function getSlides() { try { const j = JSON.parse(fs.readFileSync(SLIDES_FILE, "utf8")); if (Array.isArray(j.slides)) return j; } catch {} return SLIDE_DEFAULTS; }
const slideImgOk = (u) => fs.existsSync(path.join(UPLOAD_DIR, String(u).slice(9)));
function liveSlides() { const c = getCatalog(), mb = merchantStore.byId(), live = c.products.filter((p) => isLive(p, mb));
  return publicSlides(getSlides(), { categoryIds: new Set(c.categories.filter((k) => live.some((p) => p.cat === k.id)).map((k) => k.id)), productIds: new Set(live.map((p) => p.id)), imgOk: slideImgOk }); }
app.get("/api/config", (_req, res) => {
  const r = getRates();
  res.json({ default: DEFAULT_CURRENCY, fallback: FALLBACK, slides: liveSlides().slides, slideSecs: liveSlides().secs, sdg: getSdg(), payments: { card: true, ...providers.info() },
    currencies: Object.fromEntries(Object.entries(CURRENCY_DEFS).map(([c, d]) => [c, c === "SDG" ? { fixed: true, dec: 0, stripe: STRIPE_OK.has("sdg") } : { rate: r[c], step: d.step, dec: d.dec, stripe: STRIPE_OK.has(c.toLowerCase()) }])) });
});

// The products and categories the storefront shows (hidden products and empty categories are left out).
app.get("/api/catalog", (_req, res) => {
  const c = getCatalog(), sdg = getSdg(), mb = merchantStore.byId();
  const products = c.products.filter((p) => isLive(p, mb)).map(({ merchantId, status, ...p }) => ({ ...p, sdg: sdg.prices[p.id], ...(merchantId ? { merchant: { id: merchantId, name: mb[merchantId].storeName } } : {}) }));
  res.json({ categories: c.categories.filter((k) => products.some((p) => p.cat === k.id)), products });
});

// ---- 1) Card payments: create a Stripe Checkout Session and send the browser to it ----
app.post("/api/checkout", limit, async (req, res, next) => {
  let hold = [];
  try {
    const { items, ship, promo, customer, lang, currency, provider: want } = req.body || {};
    const lines = priceItems(items, productMap()), c = validateCustomer(customer);
    const provider = ["stripe", "paypal", "moyasar", "stcpay"].includes(want) ? want : "stripe"; // Stripe = Visa/Mastercard cards and Apple Pay; Moyasar = mada (and cards) in SAR; stcpay = STC Pay wallet
    if (provider !== "stripe" && !providers[provider].enabled) return res.status(400).json({ error: "That payment method isn't available." });
    const mobile = provider === "stcpay" ? normalizeSaudiMobile(req.body?.stcMobile) : null;
    if (provider === "stcpay" && !mobile) return res.status(400).json({ error: "Enter your STC Pay mobile number, starting with 05." });
    const method = ship === "exp" ? "exp" : "std";
    const orderNo = newOrderNo();
    const shown = CURRENCY_DEFS[currency] ? currency : DEFAULT_CURRENCY;            // what the shopper was looking at
    const cur = provider === "stripe" ? (STRIPE_OK.has(shown.toLowerCase()) ? shown : FALLBACK) : providers[provider].chargeCurrency(shown); // what the provider will actually charge
    const q = quote(lines, method, promo, cur, getRates(), getSdg()), code = cur.toLowerCase();
    // Stock is held while the customer pays (a card session lasts about 30 minutes) so two people can't buy the last item.
    const pm = productMap(); checkStock(lines, pm);
    hold = lines.filter((l) => pm[l.id]?.tracked).map((l) => ({ id: l.id, sel: l.sel, qty: l.qty }));
    if (hold.length) saveCatalog(adjustStock(getCatalog(), hold, -1));
    const confirmKey = newConfirmKey(), returnUrl = `${BASE_URL}/?pay=${provider}&order=${orderNo}&k=${confirmKey}`, cancelUrl = `${BASE_URL}/?canceled=1`;
    let created;
    if (provider === "stripe") {
    // A one-time coupon carries the exact discount, so Stripe's total always equals ours.
    const discounts = q.discount > 0 ? [{ coupon: (await stripe.coupons.create({ amount_off: minor(q.discount), currency: code, duration: "once", max_redemptions: 1, name: `${String(promo).trim().toUpperCase()} (${orderNo})` })).id }] : undefined;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: ["en", "fr"].includes(lang) ? lang : "auto",
      customer_email: c.email,
      client_reference_id: orderNo,
      line_items: q.items.map((l) => ({ quantity: l.qty, price_data: { currency: code, unit_amount: minor(l.unit), product_data: { name: l.name, ...(l.variant ? { description: l.variant.en } : {}), metadata: { product_id: String(l.id) } } } })),
      shipping_options: [{ shipping_rate_data: { type: "fixed_amount", fixed_amount: { amount: minor(q.shipping), currency: code },
        display_name: method === "exp" ? "Express delivery" : "Standard delivery",
        delivery_estimate: { minimum: { unit: "business_day", value: method === "exp" ? 1 : 5 }, maximum: { unit: "business_day", value: method === "exp" ? 2 : 7 } } } }],
      ...(discounts ? { discounts } : {}),
      payment_intent_data: {
        shipping: { name: c.name, phone: c.phone, address: { line1: c.line1, line2: c.line2 || undefined, city: c.city, postal_code: c.postal, country: c.country } },
        metadata: { order_no: orderNo },
      },
      metadata: { order_no: orderNo, customer_name: c.name, phone: c.phone },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // unpaid stock is released when the session expires
      success_url: `${BASE_URL}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${BASE_URL}/?canceled=1`,
    });
    created = { url: session.url, ref: session.id };
    } else if (provider === "stcpay") {
      created = await providers.stcpay.create({ q, orderNo, mobile, description: `Elshaaby order ${orderNo}`, callbackUrl: `${BASE_URL}/api/webhook/moyasar` });
    } else if (provider === "paypal") {
      created = await providers.paypal.create({ q, cur, orderNo, customer: c, returnUrl, cancelUrl, description: `Elshaaby order ${orderNo}` });
    } else {
      created = await providers.moyasar.create({ q, orderNo, description: `Elshaaby order ${orderNo}`, successUrl: returnUrl, backUrl: cancelUrl, callbackUrl: `${BASE_URL}/api/webhook/moyasar`, expiresInMs: 45 * 60_000 });
    }
    saveOrder({ orderNo, status: "awaiting_payment", provider, providerRef: created.ref, ...(provider === "stripe" ? { sessionId: created.ref, ...(req.body?.wallet === "applepay" ? { payVia: "applepay" } : {}) } : { confirmKey }), ...(provider === "stcpay" ? { stcUrl: created.otpUrl } : {}), email: c.email, name: c.name, customer: c, lang: ["en", "fr", "ar"].includes(lang) ? lang : "en", ship: method,
      currency: cur, displayCurrency: shown, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, total: q.total,
      items: q.items.map((l) => ({ name: l.name, qty: l.qty, total: l.total, ...(l.merchantId ? { merchantId: l.merchantId } : {}), ...(l.variant ? { variant: l.variant } : {}) })), createdAt: new Date().toISOString(), reserved: hold, parts: partsOf(q.items) });
    if (provider === "stcpay") return res.json({ otp: true, order: orderNo, k: confirmKey }); // the buyer types the SMS code on our page; no redirect
    res.json({ url: created.url });
  } catch (e) { if (hold.length) saveCatalog(adjustStock(getCatalog(), hold, +1)); next(e); }
});

// ---- 2) Cash on delivery: no Stripe, just record the order ----
app.post("/api/orders/cod", limit, (req, res, next) => {
  try {
    const { items, ship, promo, customer, lang, currency } = req.body || {};
    const lines = priceItems(items, productMap()), c = validateCustomer(customer), orderNo = newOrderNo();
    const method = ship === "exp" ? "exp" : "std", cur = CURRENCY_DEFS[currency] ? currency : DEFAULT_CURRENCY, q = quote(lines, method, promo, cur, getRates(), getSdg());
    const pm = productMap(); checkStock(lines, pm);
    const hold = lines.filter((l) => pm[l.id]?.tracked).map((l) => ({ id: l.id, sel: l.sel, qty: l.qty }));
    if (hold.length) saveCatalog(adjustStock(getCatalog(), hold, -1));
    saveOrder({ orderNo, status: "cod_pending", email: c.email, name: c.name, customer: c, lang: ["en", "fr", "ar"].includes(lang) ? lang : "en", ship: method,
      currency: cur, subtotal: q.subtotal, discount: q.discount, shipping: q.shipping, total: q.total,
      items: q.items.map((l) => ({ name: l.name, qty: l.qty, total: l.total, ...(l.merchantId ? { merchantId: l.merchantId } : {}), ...(l.variant ? { variant: l.variant } : {}) })), createdAt: new Date().toISOString(), reserved: hold, parts: partsOf(q.items) });
    sendOrderEmail(orderNo); // fire and forget: a mail problem must not block the order
    res.json({ orderNo, total: q.total, currency: cur });
  } catch (e) { next(e); }
});

// ---- 3) The success page asks Stripe (not the URL) whether the session was really paid ----
app.get("/api/order", async (req, res, next) => {
  try {
    const s = await stripe.checkout.sessions.retrieve(String(req.query.session_id || ""));
    res.json({ paid: s.payment_status === "paid", orderNo: s.metadata?.order_no, name: (s.metadata?.customer_name || "").split(" ")[0], email: s.customer_email, total: s.amount_total / 100, currency: String(s.currency).toUpperCase() });
  } catch (e) { next(Object.assign(e, { status: 404 })); }
});

// ---- Admin: password login (signed, HttpOnly cookie) + order management ----
const sign = (v) => crypto.createHmac("sha256", SESSION_SECRET).update(v).digest("hex");
const h = (v) => crypto.createHash("sha256").update(String(v)).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(h(a), h(b));
const cookieOf = (req, n) => (req.headers.cookie || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === n)?.[1];
const isAdmin = (req) => { const [exp, sig] = (cookieOf(req, "el_admin") || "").split("."); return !!sig && Number(exp) > Date.now() && safeEq(sig, sign(exp)); };
const needAdmin = (req, res, next) => !ADMIN_PASSWORD ? res.status(503).json({ error: "Set ADMIN_PASSWORD in .env to enable the admin." }) : isAdmin(req) ? next() : res.status(401).json({ error: "Please sign in." });
const cookieFlags = `HttpOnly; SameSite=Strict; Path=/api/admin${BASE_URL.startsWith("https") ? "; Secure" : ""}`;
const tries = new Map();

// the admin and merchant pages find their style files by relative links, so "/admin/" must go to "/admin"
app.use((req, res, next) => (req.path === "/admin/" || req.path === "/merchant/" ? res.redirect(301, req.path.slice(0, -1)) : next()));
app.get("/admin", (_req, res) => { res.set("X-Robots-Tag", "noindex"); res.sendFile(path.join(dir, "public", "admin.html")); });

app.post("/api/admin/login", (req, res) => {
  if (!ADMIN_PASSWORD) return res.status(503).json({ error: "Set ADMIN_PASSWORD in .env to enable the admin." });
  const now = Date.now(), arr = (tries.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (arr.length >= 5) return res.status(429).json({ error: "Too many attempts. Wait a minute." });
  if (!safeEq(req.body?.password ?? "", ADMIN_PASSWORD)) { tries.set(req.ip, [...arr, now]); return res.status(401).json({ error: "Wrong password." }); }
  const exp = String(now + 8 * 3600_000);
  res.setHeader("Set-Cookie", `el_admin=${exp}.${sign(exp)}; Max-Age=28800; ${cookieFlags}`);
  res.json({ ok: true });
});
app.post("/api/admin/logout", (_req, res) => { res.setHeader("Set-Cookie", `el_admin=; Max-Age=0; ${cookieFlags}`); res.json({ ok: true }); });

const when = (o) => String(o.createdAt || o.paidAt || "");
app.get("/api/admin/orders", needAdmin, (_req, res) =>
  res.json(Object.values(readOrders()).filter((o) => o.orderNo).map(({ stcUrl, confirmKey, ...o }) => ({ fulfillment: "new", ...o })).sort((a, b) => when(b).localeCompare(when(a)))));

const FULFIL = ["new", "shipped", "delivered", "canceled"];
app.patch("/api/admin/orders/:no", needAdmin, (req, res) => {
  const o = readOrders()[req.params.no];
  if (!o) return res.status(404).json({ error: "Order not found." });
  const { fulfillment, tracking, markPaid } = req.body || {}, upd = { orderNo: o.orderNo };
  if (fulfillment !== undefined) {
    if (!FULFIL.includes(fulfillment)) return res.status(400).json({ error: "Invalid status." });
    if (["shipped", "delivered"].includes(fulfillment) && ["awaiting_payment", "failed", "refunded"].includes(o.status)) return res.status(400).json({ error: "This order hasn't been paid." });
    upd.fulfillment = fulfillment;
  }
  if (tracking !== undefined) upd.tracking = String(tracking).trim().slice(0, 100);
  if (markPaid) {
    if (o.status !== "cod_pending") return res.status(400).json({ error: "Only cash-on-delivery orders can be marked paid." });
    upd.status = "cod_paid"; upd.paidAt = new Date().toISOString();
  }
  saveOrder(upd);
  if (upd.status === "cod_paid") market.recordSale(o.orderNo); // cash received: merchants earn their share
  if (upd.fulfillment === "canceled") releaseOrderStock(o.orderNo);
  res.json({ ...o, ...upd });
});

// ---- Admin: refund through Stripe ----
const refunding = new Set();
app.post("/api/admin/orders/:no/refund", needAdmin, async (req, res, next) => {
  const no = req.params.no;
  if (refunding.has(no)) return res.status(409).json({ error: "A refund is already in progress for this order." });
  refunding.add(no);
  try {
    const o = readOrders()[no];
    if (!o) return res.status(404).json({ error: "Order not found." });
    if (!(o.paymentIntent || o.paymentId) || !["paid", "partially_refunded"].includes(o.status)) return res.status(400).json({ error: "Only paid online orders can be refunded here. Cash-on-delivery orders are refunded outside the store." });
    const done = Math.round((o.refunded || 0) * 100), remaining = Math.round(o.total * 100) - done;
    const cents = req.body?.amount === undefined || req.body.amount === "" ? remaining : Math.round(Number(req.body.amount) * 100);
    if (!Number.isInteger(cents) || cents < 1 || cents > remaining) return res.status(400).json({ error: `Enter an amount between 0.01 and ${(remaining / 100).toFixed(2)}.` });
    const refund = await refundPayment(o, cents, done);
    const refunded = (done + cents) / 100, full = done + cents >= Math.round(o.total * 100);
    const upd = { orderNo: no, refunded, status: full ? "refunded" : "partially_refunded", refunds: [...(o.refunds || []), { id: refund.id, amount: cents / 100, at: new Date().toISOString() }] };
    if (full && (o.fulfillment || "new") === "new") upd.fulfillment = "canceled";
    saveOrder(upd);
    market.recordRefund(no);
    if (upd.fulfillment === "canceled") releaseOrderStock(no);
    if (req.body?.notify !== false) { try { await sendRefund({ ...o, ...upd }, cents / 100); } catch (e) { console.error("Refund email failed", no, e.message); } }
    res.json({ ...o, ...upd });
  } catch (e) { if (String(e.type).startsWith("Stripe")) e.status = 400; next(e); }
  finally { refunding.delete(no); }
});

app.post("/api/admin/orders/:no/resend-email", needAdmin, async (req, res) => {
  const no = req.params.no, o = readOrders()[no];
  if (!o) return res.status(404).json({ error: "Order not found." });
  if (!["paid", "cod_pending", "cod_paid", "partially_refunded"].includes(o.status)) return res.status(400).json({ error: "This order doesn't need a confirmation email." });
  saveOrder({ orderNo: no, emailSent: false });
  await sendOrderEmail(no);
  const u = readOrders()[no];
  if (!u.emailSent) return res.status(502).json({ error: "Email failed: " + (u.emailError || "unknown error") });
  res.json(u);
});

// ---- Admin: product photo uploads (stored on disk, never executed, content checked by its bytes) ----
const UPLOAD_DIR = path.join(dir, "data", "uploads");
function sweepUploads() { // removes uploaded photos no product uses any more (only ones older than 6 hours)
  try {
    const used = new Set(); for (const p of getCatalog().products) for (const u of p.images || []) if (u.startsWith("/uploads/")) used.add(u.slice(9));
    for (const sl of getSlides().slides) if (String(sl.img || "").startsWith("/uploads/")) used.add(sl.img.slice(9)); // carousel photos are in use too
    for (const f of fs.readdirSync(UPLOAD_DIR)) { const fp = path.join(UPLOAD_DIR, f); if (!used.has(f) && Date.now() - fs.statSync(fp).mtimeMs > 6 * 3600_000) fs.unlinkSync(fp); }
  } catch {}
}
const rawImage = express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "6mb" });
function storeUpload(b) {
  const ext = Buffer.isBuffer(b) ? detectImageType(b) : null;
  if (!ext) throw Object.assign(new Error("Choose a JPEG, PNG or WebP photo."), { status: 400 });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (fs.readdirSync(UPLOAD_DIR).length > 3000) throw Object.assign(new Error("Too many stored photos. Delete unused products first."), { status: 400 });
  const name = crypto.randomBytes(12).toString("hex") + "." + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), b); return "/uploads/" + name;
}
app.post("/api/admin/upload", needAdmin, rawImage, (req, res) => { try { res.json({ url: storeUpload(req.body) }); } catch (e) { res.status(e.status || 500).json({ error: e.message }); } });
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "30d", immutable: true, index: false, setHeaders: (r) => { r.setHeader("X-Content-Type-Options", "nosniff"); r.setHeader("Content-Security-Policy", "default-src 'none'"); } }));

// ---- Admin: categories and products ----
app.get("/api/admin/dashboard", needAdmin, (req, res) => { const d = merchantStore.read();
  res.json(adminDashboard({ orders: Object.values(readOrders()), products: getCatalog().products, merchants: d.merchants, ledger: d.ledger, days: req.query?.days })); });
app.get("/api/admin/slides", needAdmin, (_req, res) => res.json(getSlides()));
app.put("/api/admin/slides", needAdmin, (req, res) => { try { const c = getCatalog(), data = cleanSlides(req.body, { categoryIds: new Set(c.categories.map((k) => k.id)), productIds: new Set(c.products.map((p) => p.id)), imgOk: slideImgOk });
  fs.mkdirSync(path.dirname(SLIDES_FILE), { recursive: true }); const tmp = SLIDES_FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify({ ...data, updatedAt: new Date().toISOString() }, null, 2)); fs.renameSync(tmp, SLIDES_FILE); res.json(data); }
  catch (e) { res.status(e.status || 500).json({ error: e.status ? e.message : "Could not save the carousel." }); } });
app.get("/api/admin/catalog", needAdmin, (_req, res) => {
  const c = getCatalog(), sdg = getSdg();
  res.json({ categories: c.categories, shapes: SHAPES, products: c.products.map((p) => ({ ...p, sdg: sdg.prices[p.id] })), merchants: merchantStore.read().merchants.map((m) => ({ id: m.id, storeName: m.storeName, status: m.status })) });
});
app.put("/api/admin/categories", needAdmin, (req, res) => {
  const c = getCatalog(), categories = buildCategories(req.body?.categories, c);
  saveCatalog({ ...c, categories }); res.json({ categories });
});
app.post("/api/admin/products", needAdmin, (req, res) => {
  const c = getCatalog(), { sdg, ...rec } = cleanProduct(req.body, c.categories), id = nextId(c.products);
  saveCatalog({ ...c, products: [...c.products, { id, ...rec }] }); setSdgPrice(id, sdg); sweepUploads(); res.json({ id });
});
app.put("/api/admin/products/:id", needAdmin, (req, res) => {
  const c = getCatalog(), id = Number(req.params.id);
  if (!c.products.some((p) => p.id === id)) return res.status(404).json({ error: "Product not found." });
  const { sdg, ...rec } = cleanProduct(req.body, c.categories);
  saveCatalog({ ...c, products: c.products.map((p) => (p.id === id ? { id, ...rec, ...(p.merchantId ? { merchantId: p.merchantId, status: p.status } : {}) } : p)) }); setSdgPrice(id, sdg); sweepUploads(); res.json({ id });
});
app.delete("/api/admin/products/:id", needAdmin, (req, res) => {
  const c = getCatalog(), id = Number(req.params.id);
  if (!c.products.some((p) => p.id === id)) return res.status(404).json({ error: "Product not found." });
  saveCatalog({ ...c, products: c.products.filter((p) => p.id !== id) }); sweepUploads(); res.json({ ok: true });
});

// ---- Admin: fixed Sudanese pound prices (never converted from USD) ----
app.get("/api/admin/sdg", needAdmin, (_req, res) => {
  let updatedAt = null; try { updatedAt = JSON.parse(fs.readFileSync(SDG_FILE, "utf8")).updatedAt; } catch {}
  res.json({ ...getSdg(), updatedAt, products: getCatalog().products.map((p) => ({ id: p.id, name: p.name.en, usd: p.usd })) });
});
app.put("/api/admin/sdg", needAdmin, (req, res) => {
  const b = req.body || {}, prices = {};
  for (const p of getCatalog().products) { const v = Number(b.prices?.[p.id]); if (!(v > 0 && v < 1e10)) return res.status(400).json({ error: `Enter a Sudanese pound price for ${p.name.en}.` }); prices[p.id] = Math.round(v); }
  const ship = {};
  for (const [k, label] of [["shipStd", "standard shipping"], ["shipExp", "express shipping"], ["freeOver", "the free-shipping amount"]]) { const v = Number(b[k]); if (!(v >= 0 && v < 1e10)) return res.status(400).json({ error: `Enter a valid amount for ${label}.` }); ship[k] = Math.round(v); }
  const out = { prices, ...ship, updatedAt: new Date().toISOString() };
  fs.mkdirSync(path.dirname(SDG_FILE), { recursive: true }); fs.writeFileSync(SDG_FILE, JSON.stringify(out, null, 2));
  res.json(out);
});

// ---- Admin: exchange rates (units per 1 USD) ----
app.get("/api/admin/rates", needAdmin, (_req, res) => {
  let updatedAt = null; try { updatedAt = JSON.parse(fs.readFileSync(RATES_FILE, "utf8")).updatedAt; } catch {}
  const r = getRates(); res.json({ rates: { EGP: r.EGP, SAR: r.SAR, AED: r.AED }, updatedAt });
});
app.put("/api/admin/rates", needAdmin, (req, res) => {
  const rates = {};
  for (const c of ["EGP", "SAR", "AED"]) { const v = Number(req.body?.rates?.[c]); if (!(v > 0 && v < 1e7)) return res.status(400).json({ error: `Enter a valid rate for ${c}.` }); rates[c] = v; }
  const updatedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(RATES_FILE), { recursive: true });
  fs.writeFileSync(RATES_FILE, JSON.stringify({ rates, updatedAt }, null, 2));
  res.json({ rates, updatedAt });
});

app.get("/api/admin/export.csv", needAdmin, (_req, res) => {
  const q = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; // blocks spreadsheet formula injection
  const rows = Object.values(readOrders()).map((o) => [o.orderNo, o.createdAt || o.paidAt, o.name, o.email, o.customer?.phone,
    [o.customer?.line1, o.customer?.line2, o.customer?.city, o.customer?.postal, o.customer?.country].filter(Boolean).join(", "),
    (o.items || []).map((i) => `${i.qty}x ${i.name}${i.variant ? ` (${i.variant.en})` : ""}`).join("; "), o.total, o.status, o.fulfillment || "new", o.tracking]);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=elshaaby-orders.csv");
  res.send("\ufeff" + [["Order", "Date", "Name", "Email", "Phone", "Address", "Items", "Total", "Payment", "Fulfillment", "Tracking"], ...rows].map((r) => r.map(q).join(",")).join("\n"));
});

// ---- merchants: sign-in, their panel's API, and the admin's merchant management ----
const market = mountMarketplace(app, { store: merchantStore, needAdmin, rawImage, cookieOf, safeEq, sessionSecret: SESSION_SECRET, secureCookies: BASE_URL.startsWith("https"),
  getCatalog, saveCatalog, getSdg, setSdgPrice, readOrders, saveOrder, storeUpload, sweepUploads, encKey: ENC_KEY, requireApproval: NEED_APPROVAL, defaultCommission: DEFAULT_COMMISSION });
app.get("/merchant", (_req, res) => { res.set("X-Robots-Tag", "noindex"); res.sendFile(path.join(dir, "public", "merchant.html")); });

app.use(express.static(path.join(dir, "public")));
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? "Server error." : err.message, ...(status < 500 && err.code ? { code: err.code, left: err.left, item: err.item } : {}) });
});
app.listen(PORT, () => console.log(`Elshaaby store running at ${BASE_URL}`));
