// Merchant accounts, the merchant panel's API, and the admin's merchant management.
// Everything the server provides is passed in through `ctx`, which keeps this file easy to test.
import crypto from "node:crypto";
import { merchantDashboard } from "./dashboard.js";
import * as M from "./merchants.js";
import { cleanProduct, nextId, SHAPES } from "./catalogAdmin.js";

const SHIPPABLE = ["paid", "cod_pending", "cod_paid", "partially_refunded"];
const VISIBLE = [...SHIPPABLE, "refunded"];

export function mountMarketplace(app, ctx) {
  const { store, needAdmin, rawImage, cookieOf, safeEq, sessionSecret, secureCookies, getCatalog, saveCatalog, getSdg, setSdgPrice, readOrders, saveOrder, storeUpload, sweepUploads, encKey, requireApproval, defaultCommission } = ctx;
  const send = (res, status, error, extra = {}) => res.status(status).json({ error, ...extra });
  const newId = (p) => p + crypto.randomBytes(6).toString("hex");
  const COOKIE = "el_merchant", FLAGS = `HttpOnly; SameSite=Strict; Path=/api/merchant${secureCookies ? "; Secure" : ""}`;
  const sig = (v) => crypto.createHmac("sha256", sessionSecret).update("merchant:" + v).digest("hex");
  const DUMMY = M.hashPassword(crypto.randomBytes(8).toString("hex")); // so an unknown email takes as long to reject as a wrong password
  const tries = new Map();
  const tooMany = (k, max, ms) => { const now = Date.now(), a = (tries.get(k) || []).filter((t) => now - t < ms); tries.set(k, a); return a.length >= max; };
  const hit = (k) => tries.set(k, [...(tries.get(k) || []), Date.now()]);

  function merchantFrom(req) { // a signed cookie naming an ACTIVE merchant
    const p = String(cookieOf(req, COOKIE) || "").split("."); if (p.length !== 3) return null;
    const [id, exp, s] = p, v = `${id}.${exp}`;
    if (!(Number(exp) > Date.now()) || !safeEq(s, sig(v))) return null;
    const m = store.read().merchants.find((x) => x.id === id);
    return m && m.status === "active" ? m : null;
  }
  const FIRST_LOGIN_OK = ["/api/merchant/me", "/api/merchant/password", "/api/merchant/logout"];
  const needMerchant = (req, res, next) => {
    const m = merchantFrom(req); if (!m) return send(res, 401, "Please sign in.");
    if (m.mustChangePw && !FIRST_LOGIN_OK.includes(req.path)) return send(res, 403, "Please choose a new password first.", { code: "password" });
    req.merchant = m; next();
  };
  const publicMe = (m) => ({ id: m.id, storeName: m.storeName, email: m.email, commissionPct: m.commissionPct, mustChangePw: !!m.mustChangePw, bank: m.bankSummary || null, bankStorageReady: !!encKey, requireApproval });
  const edit = (id, fn) => { const d = store.read(), m = d.merchants.find((x) => x.id === id); if (!m) return null; fn(m, d); store.write(d); return m; };

  // ---------- merchant sign-in ----------
  app.post("/api/merchant/login", (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase(), pw = String(req.body?.password ?? ""), ipK = "ip:" + req.ip, emK = "em:" + email;
    if (tooMany(ipK, 10, 60_000) || tooMany(emK, 8, 600_000)) return send(res, 429, "Too many attempts. Wait a few minutes and try again.");
    const m = store.read().merchants.find((x) => x.email === email), good = M.verifyPassword(pw, m ? m.pass : DUMMY) && m;
    if (!good) { hit(ipK); hit(emK); return send(res, 401, "Wrong email or password."); }
    if (m.status !== "active") return send(res, 403, "This account is suspended. Please contact the store.");
    const v = `${m.id}.${Date.now() + 8 * 3600_000}`;
    res.setHeader("Set-Cookie", `${COOKIE}=${v}.${sig(v)}; Max-Age=28800; ${FLAGS}`); res.json({ ok: true });
  });
  app.post("/api/merchant/logout", (_req, res) => { res.setHeader("Set-Cookie", `${COOKIE}=; Max-Age=0; ${FLAGS}`); res.json({ ok: true }); });
  app.get("/api/merchant/me", needMerchant, (req, res) => res.json({ merchant: publicMe(req.merchant) }));
  app.post("/api/merchant/password", needMerchant, (req, res) => {
    if (!M.verifyPassword(String(req.body?.current ?? ""), req.merchant.pass)) return send(res, 400, "Your current password is not right.");
    const next = M.checkNewPassword(req.body?.next);
    if (next === String(req.body?.current)) return send(res, 400, "Choose a password you haven't used just now.");
    edit(req.merchant.id, (m) => { m.pass = M.hashPassword(next); m.mustChangePw = false; }); res.json({ ok: true });
  });
  app.put("/api/merchant/bank", needMerchant, (req, res) => {
    if (!encKey) return send(res, 503, "Bank details can't be stored yet. Ask the store owner to finish setting up secure storage.");
    const bank = M.cleanBank(req.body);
    const m = edit(req.merchant.id, (x) => { x.bankEnc = M.encrypt(bank, encKey); x.bankSummary = M.bankSummary(bank); x.bankUpdatedAt = new Date().toISOString(); });
    res.json({ bank: m.bankSummary });
  });

  // ---------- the merchant's own products ----------
  const mine = (m) => getCatalog().products.filter((p) => p.merchantId === m.id);
  app.get("/api/merchant/catalog", needMerchant, (req, res) => { const c = getCatalog(), sdg = getSdg(); res.json({ categories: c.categories, shapes: SHAPES, products: mine(req.merchant).map((p) => ({ ...p, sdg: sdg.prices[p.id] })) }); });
  app.post("/api/merchant/products", needMerchant, (req, res) => {
    const c = getCatalog(); if (mine(req.merchant).length >= 500) return send(res, 400, "You have reached the limit of 500 products.");
    const { sdg, ...rec } = cleanProduct(req.body, c.categories), id = nextId(c.products), status = requireApproval ? "pending" : "approved";
    saveCatalog({ ...c, products: [...c.products, { id, ...rec, merchantId: req.merchant.id, status }] }); setSdgPrice(id, sdg); sweepUploads(); res.json({ id, status });
  });
  app.put("/api/merchant/products/:id", needMerchant, (req, res) => {
    const c = getCatalog(), id = Number(req.params.id), old = c.products.find((p) => p.id === id && p.merchantId === req.merchant.id);
    if (!old) return send(res, 404, "Product not found.");
    const { sdg, ...rec } = cleanProduct(req.body, c.categories);
    saveCatalog({ ...c, products: c.products.map((p) => (p === old ? { id, ...rec, merchantId: old.merchantId, status: old.status } : p)) }); setSdgPrice(id, sdg); sweepUploads(); res.json({ id });
  });
  app.delete("/api/merchant/products/:id", needMerchant, (req, res) => {
    const c = getCatalog(), id = Number(req.params.id);
    if (!c.products.some((p) => p.id === id && p.merchantId === req.merchant.id)) return send(res, 404, "Product not found.");
    saveCatalog({ ...c, products: c.products.filter((p) => p.id !== id) }); sweepUploads(); res.json({ ok: true });
  });
  app.post("/api/merchant/upload", needMerchant, rawImage, (req, res) => { try { res.json({ url: storeUpload(req.body) }); } catch (e) { send(res, e.status || 500, e.message); } });

  // ---------- orders containing the merchant's items ----------
  app.get("/api/merchant/orders", needMerchant, (req, res) => {
    const out = Object.values(readOrders()).filter((o) => o.orderNo && VISIBLE.includes(o.status)).map((o) => M.merchantOrderView(o, req.merchant.id)).filter(Boolean);
    out.sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))); res.json(out.slice(0, 300));
  });
  app.patch("/api/merchant/orders/:no", needMerchant, (req, res) => {
    const o = readOrders()[req.params.no];
    if (!o || !M.merchantOrderView(o, req.merchant.id)) return send(res, 404, "Order not found.");
    if (!SHIPPABLE.includes(o.status) || o.fulfillment === "canceled") return send(res, 400, "This order can't be shipped: it isn't paid, or it was refunded or canceled.");
    const parts = M.updatePart(o.parts || M.partsOf(o.items), req.merchant.id, req.body?.status, req.body?.tracking), upd = { orderNo: o.orderNo, parts }, overall = M.overallFromParts(o, parts);
    if (overall) upd.fulfillment = overall;
    saveOrder(upd); res.json(M.merchantOrderView({ ...o, ...upd }, req.merchant.id));
  });
  app.get("/api/merchant/dashboard", needMerchant, (req, res) => { const { ledger } = store.read();
    res.json(merchantDashboard({ orders: Object.values(readOrders()), products: getCatalog().products, ledger, merchant: req.merchant, days: req.query?.days })); });
  app.get("/api/merchant/balance", needMerchant, (req, res) => {
    const { ledger } = store.read(); res.json({ balances: M.balancesOf(ledger, req.merchant.id), entries: ledger.filter((e) => e.merchantId === req.merchant.id).slice(-200).reverse() });
  });

  // ---------- admin: manage merchants ----------
  const adminView = (m, d, products) => ({ id: m.id, storeName: m.storeName, email: m.email, commissionPct: m.commissionPct, status: m.status, createdAt: m.createdAt, mustChangePw: !!m.mustChangePw, bank: m.bankSummary || null,
    balances: M.balancesOf(d.ledger, m.id), products: products.filter((p) => p.merchantId === m.id).length, pending: products.filter((p) => p.merchantId === m.id && p.status === "pending").length });
  app.get("/api/admin/merchants", needAdmin, (_req, res) => { const d = store.read(), ps = getCatalog().products; res.json(d.merchants.map((m) => adminView(m, d, ps))); });
  app.post("/api/admin/merchants", needAdmin, (req, res) => {
    const input = M.cleanMerchant(req.body, { defaultPct: defaultCommission }), d = store.read();
    if (d.merchants.some((m) => m.email === input.email)) return send(res, 400, "A merchant with this email already exists.");
    const temp = M.tempPassword(), m = { id: newId("m_"), ...input, status: "active", pass: M.hashPassword(temp), mustChangePw: true, createdAt: new Date().toISOString() };
    d.merchants.push(m); store.write(d); res.json({ merchant: adminView(m, d, []), tempPassword: temp });
  });
  app.put("/api/admin/merchants/:id", needAdmin, (req, res) => {
    const cur = store.read().merchants.find((m) => m.id === req.params.id); if (!cur) return send(res, 404, "Merchant not found.");
    const input = M.cleanMerchant({ storeName: req.body?.storeName ?? cur.storeName, email: cur.email, commissionPct: req.body?.commissionPct ?? cur.commissionPct });
    const status = req.body?.status ?? cur.status; if (!["active", "suspended"].includes(status)) return send(res, 400, "Status must be active or suspended.");
    const m = edit(cur.id, (x) => { x.storeName = input.storeName; x.commissionPct = input.commissionPct; x.status = status; }); const d = store.read(); res.json(adminView(m, d, getCatalog().products));
  });
  app.post("/api/admin/merchants/:id/reset-password", needAdmin, (req, res) => {
    const temp = M.tempPassword(); const m = edit(req.params.id, (x) => { x.pass = M.hashPassword(temp); x.mustChangePw = true; });
    if (!m) return send(res, 404, "Merchant not found."); res.json({ tempPassword: temp });
  });
  app.get("/api/admin/merchants/:id/bank", needAdmin, (req, res) => { // reveals the full account number to the admin, who needs it to send the payout
    const m = store.read().merchants.find((x) => x.id === req.params.id); if (!m) return send(res, 404, "Merchant not found.");
    if (!m.bankEnc) return send(res, 404, "This merchant hasn't added bank details yet.");
    if (!encKey) return send(res, 503, "Secure storage is not set up on this server.");
    try { console.log(`[audit] bank details of ${m.id} revealed at ${new Date().toISOString()}`); res.json(M.decrypt(m.bankEnc, encKey)); } catch { send(res, 500, "The stored bank details can't be read. Was the encryption key changed?"); }
  });
  app.get("/api/admin/merchants/:id/ledger", needAdmin, (req, res) => { const d = store.read(); res.json({ balances: M.balancesOf(d.ledger, req.params.id), entries: d.ledger.filter((e) => e.merchantId === req.params.id).slice(-200).reverse() }); });
  app.post("/api/admin/merchants/:id/payouts", needAdmin, (req, res) => {
    const d = store.read(), m = d.merchants.find((x) => x.id === req.params.id); if (!m) return send(res, 404, "Merchant not found.");
    const cur = String(req.body?.currency ?? "").toUpperCase(), amount = Math.round(Number(req.body?.amount) * 100) / 100, bal = M.balancesOf(d.ledger, m.id)[cur];
    if (!bal) return send(res, 400, "This merchant has no balance in that currency.");
    if (!(amount > 0)) return send(res, 400, "Enter the amount that was paid out.");
    if (amount > bal.balance + 0.001) return send(res, 400, `That is more than the balance (${bal.balance} ${cur}).`);
    d.ledger.push({ id: newId("l_"), ...M.payoutEntry(m.id, cur, amount, req.body?.reference, req.body?.note) }); store.write(d); res.json({ balances: M.balancesOf(d.ledger, m.id) });
  });
  app.post("/api/admin/products/:id/approve", needAdmin, (req, res) => {
    const c = getCatalog(), id = Number(req.params.id), p = c.products.find((x) => x.id === id);
    if (!p || !p.merchantId) return send(res, 404, "Merchant product not found.");
    saveCatalog({ ...c, products: c.products.map((x) => (x === p ? { ...x, status: req.body?.approved === false ? "pending" : "approved" } : x)) }); res.json({ id, status: req.body?.approved === false ? "pending" : "approved" });
  });

  // ---------- hooks the order flow calls ----------
  function recordSale(no) { // when an order is paid, every merchant in it earns their share (once)
    const o = readOrders()[no]; if (!o || o.ledgered || !["paid", "cod_paid"].includes(o.status)) return;
    const d = store.read(), entries = M.saleEntries(o, Object.fromEntries(d.merchants.map((m) => [m.id, m])));
    if (entries.length) { d.ledger.push(...entries.map((e) => ({ id: newId("l_"), ...e }))); store.write(d); }
    saveOrder({ orderNo: no, ledgered: true });
  }
  function recordRefund(no) { // takes the refunded share back from each merchant, only for what wasn't counted yet
    const o = readOrders()[no]; if (!o || !o.ledgered) return;
    const done = o.ledgerRefunded || 0, now = o.refunded || 0; if (!(now > done) || !(o.total > 0)) return;
    const d = store.read(), entries = M.refundEntries(d.ledger.filter((e) => e.orderNo === no && e.type === "sale"), (now - done) / o.total);
    if (entries.length) { d.ledger.push(...entries.map((e) => ({ id: newId("l_"), ...e }))); store.write(d); }
    saveOrder({ orderNo: no, ledgerRefunded: now });
  }
  return { recordSale, recordRefund };
}
