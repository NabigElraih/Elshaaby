// Payment methods beyond Stripe cards: PayPal (Orders v2) and mada / Visa / Mastercard in Saudi riyals through Moyasar.
// The provider clients take their HTTP function as a parameter, so tests can run them without a network.
import crypto from "node:crypto";
const err = (message, status = 502, detail) => Object.assign(new Error(message), { status, detail });
// The store can only price an order in these currencies, so only these can be charged.
export const PRICED = ["USD", "SAR", "AED", "EGP"];
const PAID_STATES = ["paid", "partially_refunded", "refunded"];

// Saudi mobile numbers arrive as 05xxxxxxxx, 5xxxxxxxx, +9665xxxxxxxx or 009665xxxxxxxx; STC Pay wants 05xxxxxxxx.
export const normalizeSaudiMobile = (v) => { const m = String(v ?? "").replace(/[\s\-().]/g, "").match(/^(?:\+?966|00966|0)?(5\d{8})$/); return m ? "0" + m[1] : null; };
// The confirmation link comes from Moyasar, but it carries a secret, so it is only ever called if it really points at Moyasar's STC Pay endpoint.
const safeStcUrl = (u) => { try { const x = new URL(u); return x.protocol === "https:" && x.host === "api.moyasar.com" && /^\/v1\/stc_pays\/[\w-]+\/proceed$/.test(x.pathname) ? x : null; } catch { return null; } };
export const newConfirmKey = () => crypto.randomBytes(16).toString("hex");
// The return link carries a secret only the buyer has. Some gateways add their own "?id=..." after it, so only the first 32 characters count.
export const keyMatches = (given, real) => {
  if (typeof given !== "string" || typeof real !== "string" || real.length !== 32 || given.length < 32) return false;
  return crypto.timingSafeEqual(Buffer.from(given.slice(0, 32)), Buffer.from(real));
};

export function makeProviders(env = process.env, doFetch = (...a) => globalThis.fetch(...a)) {
  const b64 = (s) => Buffer.from(s).toString("base64");
  const set = (v, d) => new Set(String(v ?? d).toLowerCase().split(/[\s,]+/).filter(Boolean));
  const parse = async (r) => { try { return await r.json(); } catch { return {}; } };

  // ---------------- PayPal ----------------
  const ppBase = String(env.PAYPAL_ENV).toLowerCase() === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const ppOk = new Set([...set(env.PAYPAL_CURRENCIES, "usd")].filter((c) => PRICED.includes(c.toUpperCase()))), ppFallbackWanted = String(env.PAYPAL_FALLBACK_CURRENCY || "USD").toUpperCase(), ppFallback = PRICED.includes(ppFallbackWanted) ? ppFallbackWanted : "USD";
  let ppTok = null;
  async function ppToken() {
    if (ppTok && ppTok.exp > Date.now()) return ppTok.t;
    const r = await doFetch(ppBase + "/v1/oauth2/token", { method: "POST", headers: { Authorization: "Basic " + b64(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`), "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials" });
    const j = await parse(r);
    if (!r.ok || !j.access_token) throw err("PayPal isn't answering right now. Please try another payment method.", 502, j);
    ppTok = { t: j.access_token, exp: Date.now() + Math.max(60, (j.expires_in || 300) - 60) * 1000 }; return ppTok.t;
  }
  async function ppCall(method, p, body, requestId) {
    const r = await doFetch(ppBase + p, { method, headers: { Authorization: "Bearer " + (await ppToken()), "Content-Type": "application/json", ...(requestId ? { "PayPal-Request-Id": requestId } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { ok: r.ok, status: r.status, j: await parse(r) };
  }
  const ppSummary = (j) => {
    const unit = j?.purchase_units?.[0], cap = unit?.payments?.captures?.[0];
    return { status: j?.status, paid: j?.status === "COMPLETED" && cap?.status === "COMPLETED", approved: j?.status === "APPROVED",
      amount: Number(cap?.amount?.value ?? unit?.amount?.value), currency: cap?.amount?.currency_code || unit?.amount?.currency_code, paymentId: cap?.id };
  };
  const paypal = {
    enabled: Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET), currencies: [...ppOk].map((c) => c.toUpperCase()), fallback: ppFallback,
    chargeCurrency: (shown) => (ppOk.has(String(shown).toLowerCase()) ? String(shown).toUpperCase() : ppFallback),
    async create({ q, cur, orderNo, customer: c, returnUrl, cancelUrl, description }) {
      const res = await ppCall("POST", "/v2/checkout/orders", { intent: "CAPTURE",
        purchase_units: [{ reference_id: orderNo, custom_id: orderNo, invoice_id: orderNo, description: String(description || "Order " + orderNo).slice(0, 127), amount: { currency_code: cur, value: q.total.toFixed(2) },
          shipping: { type: "SHIPPING", name: { full_name: c.name }, address: { address_line_1: c.line1, ...(c.line2 ? { address_line_2: c.line2 } : {}), admin_area_2: c.city, postal_code: c.postal, country_code: c.country } } }],
        payment_source: { paypal: { experience_context: { brand_name: "Elshaaby", shipping_preference: "SET_PROVIDED_ADDRESS", user_action: "PAY_NOW", return_url: returnUrl, cancel_url: cancelUrl } } } }, `create-${orderNo}`);
      const link = (res.j.links || []).find((l) => ["payer-action", "approve"].includes(l.rel));
      if (!res.ok || !res.j.id || !link) throw err("PayPal couldn't start this payment. Please try another payment method.", 502, res.j);
      return { url: link.href, ref: res.j.id };
    },
    async status(ref) { const r = await ppCall("GET", `/v2/checkout/orders/${encodeURIComponent(ref)}`); if (!r.ok) throw err("PayPal didn't answer.", 502, r.j); return ppSummary(r.j); },
    async capture(ref, orderNo) {
      const r = await ppCall("POST", `/v2/checkout/orders/${encodeURIComponent(ref)}/capture`, {}, `capture-${orderNo}`); // same request id: safe to repeat
      if (r.ok) return ppSummary(r.j);
      if (r.status === 422) return this.status(ref); // already captured, or not approved yet: ask PayPal where it stands
      throw err("PayPal couldn't complete the payment.", 502, r.j);
    },
    async reconcile(ref, orderNo) { const s = await this.status(ref); return s.approved ? this.capture(ref, orderNo) : s; },
    async refund(captureId, amount, currency, requestId) {
      const r = await ppCall("POST", `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, { amount: { value: amount.toFixed(2), currency_code: currency } }, requestId);
      if (!r.ok) throw err(`PayPal refused the refund: ${r.j.message || r.j.name || r.status}.`, 400, r.j);
      return { id: r.j.id, status: r.j.status };
    },
    async verifyWebhook(headers, rawBody) {
      if (!env.PAYPAL_WEBHOOK_ID) return false;
      let event; try { event = JSON.parse(String(rawBody)); } catch { return false; }
      const h = (k) => headers[k] || headers[k.toLowerCase()];
      const r = await ppCall("POST", "/v1/notifications/verify-webhook-signature", { auth_algo: h("paypal-auth-algo"), cert_url: h("paypal-cert-url"), transmission_id: h("paypal-transmission-id"),
        transmission_sig: h("paypal-transmission-sig"), transmission_time: h("paypal-transmission-time"), webhook_id: env.PAYPAL_WEBHOOK_ID, webhook_event: event });
      return r.ok && r.j.verification_status === "SUCCESS";
    },
  };

  // ---------------- Moyasar (mada, Visa, Mastercard in SAR) ----------------
  const myAuth = () => "Basic " + b64(`${env.MOYASAR_SECRET_KEY}:`);
  async function myCall(method, p, body) {
    const r = await doFetch("https://api.moyasar.com/v1" + p, { method, headers: { Authorization: myAuth(), "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { ok: r.ok, status: r.status, j: await parse(r) };
  }
  const mySummary = (j) => { const pay = (j?.payments || []).find((p) => p.status === "paid"); return { status: j?.status, paid: j?.status === "paid", amount: Number(pay?.amount ?? j?.amount) / 100, currency: pay?.currency || j?.currency, paymentId: pay?.id }; };
  const moyasar = {
    enabled: Boolean(env.MOYASAR_SECRET_KEY), currency: "SAR", chargeCurrency: () => "SAR",
    async create({ q, orderNo, description, successUrl, backUrl, callbackUrl, expiresInMs }) {
      const res = await myCall("POST", "/invoices", { amount: Math.round(q.total * 100), currency: "SAR", description: String(description || "Order " + orderNo).slice(0, 200),
        callback_url: callbackUrl, success_url: successUrl, back_url: backUrl, expired_at: new Date(Date.now() + expiresInMs).toISOString(), metadata: { order_no: orderNo } });
      if (!res.ok || !res.j.id || !res.j.url) throw err("mada payments aren't answering right now. Please try another payment method.", 502, res.j);
      return { url: res.j.url, ref: res.j.id };
    },
    async status(ref) { const r = await myCall("GET", `/invoices/${encodeURIComponent(ref)}`); if (!r.ok) throw err("The payment provider didn't answer.", 502, r.j); return mySummary(r.j); },
    async refund(paymentId, amount) {
      const r = await myCall("POST", `/payments/${encodeURIComponent(paymentId)}/refund`, { amount: Math.round(amount * 100) });
      if (!r.ok) throw err(`The refund was refused: ${r.j.message || r.status}.`, 400, r.j);
      return { id: `${paymentId}:${r.j.refunded ?? ""}`, status: "ok" };
    },
    verifyToken: (token) => Boolean(env.MOYASAR_WEBHOOK_SECRET) && typeof token === "string" && token.length === String(env.MOYASAR_WEBHOOK_SECRET).length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(String(env.MOYASAR_WEBHOOK_SECRET))),
  };
  // ---------------- STC Pay (also through Moyasar) ----------------
  const stcpay = {
    enabled: Boolean(env.MOYASAR_SECRET_KEY && env.MOYASAR_PUBLISHABLE_KEY), currency: "SAR", chargeCurrency: () => "SAR",
    async create({ q, orderNo, mobile, description, callbackUrl }) {
      const res = await myCall("POST", "/payments", { publishable_api_key: env.MOYASAR_PUBLISHABLE_KEY, amount: Math.round(q.total * 100), currency: "SAR", description: String(description || "Order " + orderNo).slice(0, 200),
        callback_url: callbackUrl, metadata: { order_no: orderNo }, source: { type: "stcpay", mobile } });
      const otpUrl = res.j?.source?.transaction_url;
      if (!res.ok || !res.j.id || !safeStcUrl(otpUrl)) throw err("STC Pay isn't answering right now. Please try another payment method.", 502, res.j);
      return { ref: res.j.id, otpUrl };
    },
    async submitOtp(otpUrl, otp) {
      const u = safeStcUrl(otpUrl); if (!u) throw err("This payment can't be confirmed.", 400);
      const r = await doFetch(u.toString(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ otp_value: String(otp) }) }); const j = await parse(r);
      return { ok: r.ok, status: j.status, message: j.source?.message || j.message };
    },
    async status(ref) { const r = await myCall("GET", `/payments/${encodeURIComponent(ref)}`); if (!r.ok) throw err("The payment provider didn't answer.", 502, r.j); const j = r.j; return { status: j.status, paid: j.status === "paid", failed: j.status === "failed", amount: Number(j.amount) / 100, currency: j.currency, paymentId: j.id }; },
  };
  // Apple Pay goes through Stripe's own payment page, which shows the Apple Pay button to devices that can use it. Set APPLE_PAY=false to hide the option.
  const apple = { enabled: String(env.APPLE_PAY ?? "true").toLowerCase() !== "false" };
  const info = () => ({ paypal: { enabled: paypal.enabled, currencies: paypal.currencies, fallback: paypal.fallback }, mada: { enabled: moyasar.enabled, currency: "SAR" }, stc: { enabled: stcpay.enabled, currency: "SAR" }, apple });
  return { paypal, moyasar, stcpay, info };
}

// ---------------- the part of the server that confirms payments ----------------
export function mountPayments(app, ctx) {
  const { providers, express, readOrders, saveOrder, getCatalog, saveCatalog, adjustStock, recordSale, sendOrderEmail, releaseOrderStock, env = process.env } = ctx;
  const EXPIRE_MS = Number(env.PAYMENT_EXPIRE_MS ?? 45 * 60_000), SWEEP_MS = Number(env.PAYMENT_SWEEP_MS ?? 120_000), locks = new Set();
  const tries = new Map();
  const slow = (ip) => { const now = Date.now(), a = (tries.get(ip) || []).filter((t) => now - t < 60_000); a.push(now); tries.set(ip, a); return a.length > 30; };

  // Asks the provider what happened to an order and, if it was paid, completes it. Safe to call any number of times, from anywhere.
  async function reconcile(no) {
    if (locks.has(no)) return readOrders()[no];
    locks.add(no);
    try {
      const o = readOrders()[no];
      if (!o || !o.provider || !o.providerRef || PAID_STATES.includes(o.status) || o.status === "payment_review") return o;
      const P = providers[o.provider]; if (!P?.enabled) return o;
      const info = o.provider === "paypal" ? await P.reconcile(o.providerRef, no) : await P.status(o.providerRef);
      if (!info.paid) {
        if (info.failed && o.provider === "stcpay") { saveOrder({ orderNo: no, status: "failed", failedAt: new Date().toISOString(), stcUrl: undefined }); releaseOrderStock(no); return readOrders()[no]; } // an STC Pay payment that failed is over
        return o;
      }
      if (info.currency !== o.currency || !(Math.abs(info.amount - o.total) <= 0.005)) { // never ship against a payment that doesn't match the order
        console.error(`Payment mismatch for ${no}: provider says ${info.amount} ${info.currency}, order is ${o.total} ${o.currency}`);
        saveOrder({ orderNo: no, status: "payment_review", paymentId: info.paymentId, flag: "amount_mismatch", flagNote: `${o.provider} reports ${info.amount} ${info.currency} but the order is ${o.total} ${o.currency}. Check this payment before shipping or refunding.` });
        return readOrders()[no];
      }
      if (o.released && o.reserved?.length) { saveCatalog(adjustStock(getCatalog(), o.reserved, -1)); saveOrder({ orderNo: no, released: false }); } // paid after the hold expired: take the stock again
      saveOrder({ orderNo: no, status: "paid", paidAt: new Date().toISOString(), paymentId: info.paymentId, stcUrl: undefined });
      recordSale(no); await sendOrderEmail(no);
      return readOrders()[no];
    } finally { locks.delete(no); }
  }

  // The page the buyer lands on after paying calls this. The secret in the link is the only way in; it shows nothing else.
  app.get("/api/pay/confirm", async (req, res) => {
    if (slow(req.ip)) return res.status(429).json({ error: "Too many requests." });
    const o = readOrders()[String(req.query?.order || "")];
    if (!o || !o.confirmKey || !keyMatches(String(req.query?.k || ""), o.confirmKey)) return res.status(404).json({ error: "Order not found." });
    let r = o; try { r = await reconcile(o.orderNo); } catch (e) { console.error("Confirm failed for", o.orderNo, e.message); } // if the provider is slow, the background check finishes it
    res.json({ paid: PAID_STATES.includes(r.status), pending: r.status === "awaiting_payment", review: r.status === "payment_review", name: String(r.name || "").split(" ")[0], email: r.email, orderNo: r.orderNo, total: r.total, currency: r.currency });
  });

  // STC Pay, step 2: the buyer types the code STC Pay texted them. The code goes to Moyasar from here, so the confirmation link never reaches the browser.
  const stcOrder = (req) => { const o = readOrders()[String(req.body?.order || "")]; return o && o.provider === "stcpay" && keyMatches(String(req.body?.k || ""), o.confirmKey) ? o : null; };
  const failStc = (no) => { saveOrder({ orderNo: no, status: "failed", failedAt: new Date().toISOString(), stcUrl: undefined }); releaseOrderStock(no); };
  app.post("/api/pay/stc/otp", async (req, res) => {
    if (slow(req.ip)) return res.status(429).json({ error: "Too many requests." });
    const o = stcOrder(req); if (!o) return res.status(404).json({ error: "Order not found." });
    if (o.status !== "awaiting_payment" || !o.stcUrl) return res.json({ paid: PAID_STATES.includes(o.status), failed: o.status === "failed", pending: false });
    const otp = String(req.body?.otp ?? "").trim(); if (!/^\d{4,8}$/.test(otp)) return res.status(400).json({ error: "Enter the code you received by SMS." });
    if ((o.otpTries || 0) >= 3) { failStc(o.orderNo); return res.json({ paid: false, failed: true, pending: false }); }
    saveOrder({ orderNo: o.orderNo, otpTries: (o.otpTries || 0) + 1 });
    try { await providers.stcpay.submitOtp(o.stcUrl, otp); } catch (e) { console.error("STC Pay code check failed for", o.orderNo, e.message); }
    let r = readOrders()[o.orderNo]; try { r = await reconcile(o.orderNo); } catch (e) { console.error("STC Pay check failed for", o.orderNo, e.message); }
    res.json({ paid: PAID_STATES.includes(r.status), failed: r.status === "failed", pending: r.status === "awaiting_payment", name: String(r.name || "").split(" ")[0], email: r.email, orderNo: r.orderNo, total: r.total, currency: r.currency });
  });
  app.post("/api/pay/stc/cancel", (req, res) => { const o = stcOrder(req); if (!o) return res.status(404).json({ error: "Order not found." }); if (o.status === "awaiting_payment") failStc(o.orderNo); res.json({ ok: true }); });

  // Moyasar tells us a payment changed. We only use the message to know WHICH order to re-check; the answer comes from Moyasar's API.
  app.post("/api/webhook/moyasar", express.raw({ type: "*/*" }), async (req, res) => {
    let body; try { body = JSON.parse(String(req.body)); } catch { return res.status(400).json({ error: "Bad request." }); }
    if (!providers.moyasar.verifyToken(body?.secret_token)) return res.status(401).json({ error: "Not allowed." });
    const invoiceId = body?.data?.invoice_id || (String(body?.type || "").startsWith("invoice") ? body?.data?.id : null), paymentId = body?.data?.id;
    const o = Object.values(readOrders()).find((x) => (x.provider === "moyasar" && invoiceId && x.providerRef === invoiceId) || (x.provider === "stcpay" && paymentId && x.providerRef === paymentId));
    if (o) try { await reconcile(o.orderNo); } catch (e) { console.error("Moyasar webhook check failed", o.orderNo, e.message); }
    res.json({ received: true });
  });
  app.post("/api/webhook/paypal", express.raw({ type: "*/*" }), async (req, res) => {
    let ok = false; try { ok = await providers.paypal.verifyWebhook(req.headers, req.body); } catch (e) { console.error("PayPal webhook verification failed", e.message); }
    if (!ok) return res.status(400).json({ error: "Not verified." });
    let ev = {}; try { ev = JSON.parse(String(req.body)); } catch {}
    const orderId = ev.event_type === "CHECKOUT.ORDER.APPROVED" ? ev.resource?.id : ev.event_type === "PAYMENT.CAPTURE.COMPLETED" ? ev.resource?.supplementary_data?.related_ids?.order_id : null;
    const o = orderId && Object.values(readOrders()).find((x) => x.provider === "paypal" && x.providerRef === orderId);
    if (o) try { await reconcile(o.orderNo); } catch (e) { console.error("PayPal webhook check failed", o.orderNo, e.message); }
    res.json({ received: true });
  });

  // Closed the tab before coming back? This catches those payments, and frees the held stock for unpaid orders.
  async function sweep() {
    for (const o of Object.values(readOrders())) {
      if (o.status !== "awaiting_payment" || !["paypal", "moyasar", "stcpay"].includes(o.provider)) continue;
      try {
        const r = await reconcile(o.orderNo);
        if (r.status === "awaiting_payment" && Date.now() - Date.parse(r.createdAt) > (o.provider === "stcpay" ? Math.min(EXPIRE_MS, 15 * 60_000) : EXPIRE_MS)) { saveOrder({ orderNo: r.orderNo, status: "failed", expiredAt: new Date().toISOString(), stcUrl: undefined }); releaseOrderStock(r.orderNo); }
      } catch (e) { console.error("Payment check failed for", o.orderNo, e.message); }
    }
  }
  const timer = setInterval(() => sweep().catch(() => {}), SWEEP_MS); timer.unref?.();
  return { reconcile, sweep, stop: () => clearInterval(timer) };
}
