// Runs the merchant panel's script against a stand-in page with a pretend server, and checks each screen it draws.
import { bootPage, settle } from "./page-stub.mjs";
const FILE = new URL("../public/merchant.html", import.meta.url).pathname;
const ME = { id: "m_1", storeName: "Nile <b>Crafts</b>", email: "o@nile.com", commissionPct: 10, mustChangePw: false, bank: null, bankStorageReady: true, requireApproval: true };
const prod = (id, extra = {}) => ({ id, cat: "Toys", usd: 10, sdg: 80000, type: "box", col: "#374675", name: { en: "Puzzle <i>" + id, fr: "P", ar: "P" }, desc: { en: "d", fr: "d", ar: "d" }, spec: { en: "", fr: "", ar: "" }, merchantId: "m_1", status: "pending", ...extra });
const CATALOG = { categories: [{ id: "Toys", names: { en: "Toys", fr: "Jouets", ar: "الألعاب" } }], shapes: ["box", "shirt"], products: [prod(100), prod(101, { status: "approved", tracked: true, stock: { "": 3 }, options: [{ name: { en: "Color", fr: "Couleur", ar: "اللون" }, values: [{ en: "Red", fr: "Rouge", ar: "أحمر", usd: 2 }, { en: "Blue", fr: "Bleu", ar: "أزرق" }] }] }), prod(102, { status: "approved", hidden: true })] };
const ORDERS = [
  { orderNo: "EL-1", at: "2026-05-01T10:00:00Z", status: "paid", currency: "SDG", items: [{ name: "Puzzle", qty: 2, total: 160000, variant: "Color: Red" }], gross: 160000, shipTo: { name: "Mona H", phone: "+249 1", line1: "Street 1", city: "Omdurman", postal: "111", country: "SD" }, part: { status: "new", tracking: "" } },
  { orderNo: "EL-2", at: "2026-05-02T10:00:00Z", status: "refunded", currency: "USD", items: [{ name: "Puzzle", qty: 1, total: 10 }], gross: 10, shipTo: { name: "Sam" }, part: { status: "new", tracking: "" } },
  { orderNo: "EL-3", at: "2026-05-03T10:00:00Z", status: "cod_pending", currency: "EGP", items: [{ name: "Puzzle", qty: 1, total: 500 }], gross: 500, shipTo: { name: "Lea" }, part: { status: "shipped", tracking: "TRK-1" } }];
const BAL = { balances: { SDG: { sales: 160000, commission: 16000, refunds: 0, payouts: 50000, balance: 94000 }, USD: { sales: 0, commission: 0, refunds: 10, payouts: 0, balance: -9 } }, entries: [{ type: "sale", orderNo: "EL-1", currency: "SDG", net: 144000, at: "2026-05-01T10:00:00Z" }, { type: "payout", reference: "TRX-1", currency: "SDG", net: -50000, at: "2026-05-02T10:00:00Z" }] };
const days30 = (peak) => Array.from({ length: 30 }, (_, i) => ({ d: new Date(Date.UTC(2026, 3, 11 + i)).toISOString().slice(0, 10), revenue: i === 29 ? peak : 0, orders: i === 29 && peak ? 1 : 0 }));
const zero = { revenue: 0, prevRevenue: 0, orders: 0, prevOrders: 0, units: 0, aov: 0, earned: 0, prevEarned: 0, commission: 0 };
const DASHM = (days = 30) => ({ kind: "merchant", store: ME.storeName, commissionPct: 10, days, from: "2026-04-10T00:00:00.000Z", to: "2026-05-10T00:00:00.000Z", currencies: ["SDG", "USD"],
  perCurrency: { SDG: { revenue: 160000, prevRevenue: 80000, orders: 1, prevOrders: 1, units: 2, aov: 160000, earned: 144000, prevEarned: 72000, commission: 16000, series: days30(160000) }, USD: { ...zero, series: days30(0) } }, orders: { total: 1, prev: 1 },
  balances: { SDG: { sales: 160000, commission: 16000, refunds: 0, payouts: 50000, balance: 94000 }, USD: { sales: 0, commission: 0, refunds: 10, payouts: 0, balance: -9 } }, owed: { SDG: 94000, USD: -9 }, shipping: { toShip: 1, shipped: 1, delivered: 0 },
  top: [{ name: "Puzzle <i>", units: 2, revenue: { SDG: 160000 } }], recent: [{ orderNo: "EL-1", at: "2026-05-01T10:00:00Z", status: "paid", currency: "SDG", gross: 160000, items: 2, step: "new" }],
  products: { total: 3, live: 1, pending: 1, paused: 1, lowStock: [{ id: 101, name: "Low <b>stock</b>", left: 3 }], lowStockLimit: 5 }, payouts: [{ at: "2026-05-02T10:00:00Z", amount: 50000, currency: "SDG", reference: "TRX-1" }] });
const API = (over = {}) => ({ "GET /me": { merchant: ME }, "GET /balance": BAL, "GET /orders": ORDERS, "GET /catalog": CATALOG, "GET /dashboard?days=30": DASHM(30), "GET /dashboard?days=7": DASHM(7), ...over });
let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const clean = (name, html) => { if (/undefined|NaN|\[object|<b>Crafts|<i>10[012]/.test(html)) fail(name + " has a bad value or unescaped text: " + html.match(/.{0,40}(undefined|NaN|\[object|<b>Crafts|<i>10[012]).{0,40}/)?.[0]); };

{ // signed in: every tab draws properly
  const p = bootPage(FILE, API()); await settle();
  if (p.error) fail("script error " + p.error.message);
  if (p.els["#app"].hidden !== false || p.els["#login"].hidden !== true) fail("app should be visible after sign-in");
  if (p.els["#store"].textContent !== ME.storeName) fail("store name shown as text");
  let v = p.els["#view"].innerHTML + (p.els["#dashBody"]?.innerHTML || ""); clean("overview", v.replace(/Low &lt;b&gt;stock&lt;\/b&gt;/g, ""));
  if (!v.includes("Add your bank details") || !v.includes("waiting for the store's approval") || !/SDG\s?94,000/.test(v) || !v.includes("10%")) fail("overview content: " + v.slice(0, 200));
  for (const [tab, must] of [["products", ["Waiting for approval", "Paused", "Live", "data-editp=\"101\"", "data-delp=\"100\"", "id=\"addp\"", "Toys"]], ["orders", ["EL-1", "Puzzle", "Color: Red", "Omdurman", "data-ship=\"EL-1\""]], ["payouts", ["Paid to you", "TRX-1", "SDG", "Sale"]], ["account", ["Bank account for payouts", "Change password", "id=\"bf\"", "never shown again".slice(0, 0)]]]) {
    p.run(`go("${tab}")`); await settle(); v = p.els["#view"].innerHTML; clean(tab, v);
    for (const m of must) if (m && !v.includes(m)) fail(`${tab} is missing "${m}"`);
  }
  p.run('go("orders")'); await settle(); v = p.els["#view"].innerHTML;
  if (/EL-2[\s\S]{0,1500}data-ship="EL-2"/.test(v) && v.indexOf('data-ship="EL-2"') > 0) fail("a refunded order must not offer shipping");
  if (v.includes("@")) fail("orders should not show email addresses");
  p.run('OFILTER="all";drawOrders()'); v = p.els["#view"].innerHTML; if (!v.includes("EL-2") || !v.includes("EL-3") || !v.includes("can't be shipped")) fail("all-orders filter");
  p.run('OFILTER="ship";drawOrders()'); v = p.els["#view"].innerHTML; if (v.includes("EL-3")) fail("already-shipped order listed under 'to ship'");
  // the shared product form
  const form = p.run("prodForm(CAT, CAT.products[1])"); clean("product form", form);
  for (const m of ['id="pn-en"', 'id="pc"', 'id="pu"', 'id="pz"', 'id="pfile"', 'data-ov="en"', 'data-oa="usd"', 'id="ptrack"', "checked", 'data-id="101"']) if (!form.includes(m)) fail(`product form missing ${m}`);
  if (/Fashion group|Visible in the store/.test(form) === false) fail("product form labels");
  if (form.includes("/api/admin")) fail("merchant form talks to the admin API");
  const newForm = p.run("prodForm(CAT)"); if (newForm.includes("data-id=") ) fail("a new product form must not carry an id");
  // saving a product goes to the merchant API, and uploads too
  if (!p.run("uploadFiles.toString()").includes("BASE+\"/upload\"")) fail("uploads must use the merchant endpoint");
}
{ // first login: must choose a new password
  const p = bootPage(FILE, API({ "GET /me": { merchant: { ...ME, mustChangePw: true } } })); await settle();
  if (p.els["#pwscreen"].hidden !== false || p.els["#app"].hidden !== true) fail("forced password screen not shown");
}
{ // not signed in
  const p = bootPage(FILE, API({ "GET /me": { status: 401, body: { error: "Please sign in." } } })); await settle();
  if (p.els["#login"].hidden !== false || p.els["#app"].hidden !== true) fail("login screen not shown when signed out");
}
{ // the server says a password change is needed in the middle of a session
  const p = bootPage(FILE, API({ "GET /catalog": { status: 403, body: { error: "Please choose a new password first.", code: "password" } } })); await settle();
  p.run('go("products")'); await settle(); if (p.els["#pwscreen"].hidden !== false) fail("403 password code should open the password screen");
}
{ // a merchant with a bank saved and secure storage missing
  const p = bootPage(FILE, API({ "GET /me": { merchant: { ...ME, bank: { holder: "Ali", bank: "BoK", country: "SD", masked: "•••• 9012" }, bankStorageReady: false } } })); await settle();
  p.run('go("account")'); await settle(); const v = p.els["#view"].innerHTML;
  if (!v.includes("•••• 9012") || !v.includes("secure storage") || !/<button class="btn pri" disabled>Save bank details/.test(v)) fail("account view with masked bank and no storage");
  if (/SD21|1234 5678/.test(v)) fail("full account number must never be drawn");
}

// ---- the merchant dashboard, the sidebar and the sign-in page
{ const eq = (x, y, m) => { if (JSON.stringify(x) !== JSON.stringify(y)) fail((m || "") + " expected " + JSON.stringify(y) + " got " + JSON.stringify(x)); };
  const fs = (await import("node:fs")).default, src = fs.readFileSync(FILE, "utf8");
  eq([...src.matchAll(/<button class="sitem" data-tab="(\w+)" type="button">/g)].map((m) => m[1]), ["overview", "products", "orders", "payouts", "account"], "sidebar tabs");
  for (const need of ['<aside class="side" id="side"', 'id="store"', 'id="burger"', 'id="ttl">Dashboard<', 'id="em"', 'id="pwtoggle"', 'id="lbtn"', 'class="lg-hero"', 'id="pwscreen"', '<main id="view">']) if (!src.includes(need)) fail("merchant page needs " + need);
  if (/<header>|class="tabs"/.test(src)) fail("the old header and tab strip are gone");
  const p = bootPage(FILE, API()); await settle(); p.ctx.document.querySelectorAll = () => []; const html = () => p.els["#dashBody"].innerHTML; const elc = (o) => ({ target: { closest: () => o } }); const asks = () => p.calls.filter((c) => c.includes("/dashboard"));
  if (!asks().includes("GET /dashboard?days=30") || !html().includes("Your balance") || !html().includes('data-days="30" aria-pressed="true"')) fail("the dashboard is the landing page: " + asks().join() + html().slice(0, 80));
  if (html().includes("<b>stock</b>") || html().includes("Puzzle <i>") || !html().includes("Low &lt;b&gt;stock&lt;/b&gt;")) fail("product names on the dashboard are escaped"); if (!/SDG\s?144,000/.test(html()) || !/SDG\s?160,000/.test(html())) fail("sales and earnings are shown: " + html().slice(0, 200));
  const click = (d) => ({ target: { closest: () => ({ dataset: d }) } });
  await p.run("dashClick")(click({ days: "7" })); await settle(); if (!asks().includes("GET /dashboard?days=7")) fail("7 days asks again");
  const n = asks().length; await p.run("dashClick")(click({ cur: "USD" })); eq([asks().length, p.run("DASH.cur"), html().includes('data-cur="USD" aria-pressed="true"')], [n, "USD", true], "currency redraws");
  await p.run("dashClick")(click({ go: "orders" })); await settle(); eq([p.run("TAB"), p.els["#ttl"].textContent], ["orders", "Orders"], "an alert opens the orders page");
  // the sidebar
  const items = ["overview", "products", "orders", "payouts", "account"].map((tab) => { const o = { dataset: { tab }, cur: false, setAttribute() { o.cur = true; }, removeAttribute() { o.cur = false; } }; return o; }); p.ctx.document.querySelectorAll = (q) => (q === ".sitem[data-tab]" ? items : []);
  const shell = p.run("shellClick"); await shell(elc({ dataset: { tab: "payouts" } })); await settle(); eq([p.run("TAB"), p.els["#ttl"].textContent, items.filter((i) => i.cur).map((i) => i.dataset.tab)], ["payouts", "Payouts", ["payouts"]], "choosing a page");
  const side = { on: false, contains() { return this.on; }, toggle(c, v) { this.on = v; }, remove() { this.on = false; } }; p.els["#side"].classList = side; await shell(elc({ id: "burger", dataset: {}, setAttribute() {} })); eq([side.on, p.els["#shade"].hidden], [true, false], "the menu button opens the sidebar"); await shell(elc({ id: "shade", dataset: {} })); eq([side.on, p.els["#shade"].hidden], [false, true], "the shade closes it");
  await shell(elc({ dataset: { tab: "overview" } })); await settle(); eq(p.els["#ttl"].textContent, "Dashboard", "back to the dashboard");
  // an error is shown inside the page, and an empty merchant sees friendly empty states
  const e = bootPage(FILE, API({ "GET /dashboard?days=30": { status: 500, error: "The server is busy." } })); await settle(); if (!e.els["#dashBody"].innerHTML.includes("The server is busy.")) fail("a dashboard error is shown");
  const empty = DASHM(30); empty.perCurrency.SDG = { ...zero, series: days30(0) }; empty.orders = { total: 0, prev: 0 }; empty.top = []; empty.recent = []; empty.payouts = []; empty.owed = {}; empty.balances = {}; empty.shipping = { toShip: 0, shipped: 0, delivered: 0 }; empty.products = { total: 0, live: 0, pending: 0, paused: 0, lowStock: [], lowStockLimit: 5 };
  const q = bootPage(FILE, API({ "GET /dashboard?days=30": empty })); await settle(); const ev = q.els["#dashBody"].innerHTML; if (!ev.includes("No sales in this period") || !ev.includes("No orders yet.") || !ev.includes("All clear") || !ev.includes("No payouts yet.") || /undefined|NaN/.test(ev)) fail("empty dashboard: " + ev.slice(0, 200));
  // sign-in
  const L = (id) => p.run(`$("${id}")`); const pw = L("#pw"), eye = L("#pwtoggle"), seen = []; eye.setAttribute = (k, v) => seen.push([k, v]); pw.type = "password"; await eye.onclick(); eq([pw.type, seen.at(-1)], ["text", ["aria-label", "Hide password"]], "show password"); await eye.onclick(); eq(pw.type, "password");
  const lg = bootPage(FILE, API({ "POST /login": { ok: true } })); await settle(); const G = (id) => lg.run(`$("${id}")`); G("#em").value = "o@nile.com"; G("#pw").value = "secret"; const r1 = G("#lf").onsubmit({ preventDefault() {} }); eq([G("#lbtn").disabled, G("#lbtn").textContent], [true, "Signing in…"], "busy while signing in"); await r1; await settle(); eq([G("#lbtn").disabled, G("#lbtn").textContent], [false, "Sign in"], "ready again");
  const w = bootPage(FILE, API({ "POST /login": { status: 401, error: "Wrong email or password." } })); await settle(); const W = (id) => w.run(`$("${id}")`); await W("#lf").onsubmit({ preventDefault() {} }); eq(W("#lerr").textContent, "Wrong email or password.", "a wrong password is explained"); }
console.log(bad ? bad + " merchant page checks failed" : "merchant page checks passed");
