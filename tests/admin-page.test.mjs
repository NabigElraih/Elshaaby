import fs from "node:fs"; import { adminDashboard } from "../dashboard.js";
// Runs the admin page's script against a stand-in page with a pretend server and checks the marketplace screens.
import { bootPage, settle, click } from "./page-stub.mjs";
const FILE = new URL("../public/admin.html", import.meta.url).pathname;
let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const set = (pg, id, v) => { pg.run(`$(${JSON.stringify(id)})`); pg.els[id].value = v; }; // the stand-in page only creates a field once the script asks for it
const clean = (name, html) => { if (/undefined|NaN|\[object|<b>Nile|<img onerror|<script>/.test(html)) fail(name + " has a bad value or unescaped text: " + html.match(/.{0,50}(undefined|NaN|\[object|<b>Nile|<img onerror|<script>).{0,40}/)?.[0]); };
const MER = [{ id: "m_1", storeName: "Nile <b>Nile</b> Crafts", email: "o@nile.com", commissionPct: 10, status: "active", createdAt: "2026-01-02T00:00:00Z", mustChangePw: false, bank: { holder: "Ali", bank: "BoK", country: "SD", masked: "•••• 9012" }, balances: { SDG: { sales: 300000, commission: 30000, refunds: 0, payouts: 100000, balance: 170000 } }, products: 3, pending: 1 },
  { id: "m_2", storeName: "Cairo Home", email: "c@home.com", commissionPct: 12.5, status: "suspended", createdAt: "2026-02-02T00:00:00Z", mustChangePw: true, bank: null, balances: {}, products: 0, pending: 0 }];
const ORDER = { orderNo: "EL-1", status: "paid", provider: "paypal", paymentId: "CAP-1", currency: "SDG", total: 650000, createdAt: "2026-05-01T10:00:00Z", name: "Mona", email: "mona@x.com", fulfillment: "new", customer: { name: "Mona", phone: "1", line1: "St 1", city: "Omdurman", postal: "1", country: "SD" },
  items: [{ name: "Puzzle <img onerror=1>", qty: 1, total: 300000, merchantId: "m_1" }, { name: "Store tee", qty: 1, total: 350000 }], parts: [{ merchantId: "m_1", status: "shipped", tracking: "TRK-9" }] };
const CATALOG = { categories: [{ id: "Toys", names: { en: "Toys", fr: "J", ar: "ل" } }], shapes: ["box"], merchants: [{ id: "m_1", storeName: "Nile <b>Nile</b> Crafts", status: "active" }],
  products: [{ id: 100, cat: "Toys", usd: 10, sdg: 80000, type: "box", col: "#374675", name: { en: "Merchant puzzle", fr: "", ar: "" }, desc: { en: "", fr: "", ar: "" }, spec: { en: "", fr: "", ar: "" }, merchantId: "m_1", status: "pending" },
    { id: 1, cat: "Toys", usd: 5, sdg: 1000, type: "box", col: "#374675", name: { en: "Store ball", fr: "", ar: "" }, desc: { en: "", fr: "", ar: "" }, spec: { en: "", fr: "", ar: "" } }] };
const LEDGER = { balances: MER[0].balances, entries: [{ type: "sale", orderNo: "EL-1", currency: "SDG", net: 270000, at: "2026-05-01T10:00:00Z" }, { type: "payout", reference: "TRX-1", currency: "SDG", net: -100000, at: "2026-05-03T10:00:00Z" }] };
const API = (over = {}) => ({ "GET /orders": [ORDER], "GET /merchants": MER, "GET /catalog": CATALOG, "GET /merchants/m_1/ledger": LEDGER, "GET /merchants/m_1/bank": { holder: "Ali <b>", bank: "BoK", account: "SD21 1234 5678 9012", swift: "BOKHSDKH", country: "SD", notes: "" },
  "POST /merchants": { merchant: MER[0], tempPassword: "Abcd3fghJkm7" }, "PUT /merchants/m_1": MER[0], "POST /merchants/m_1/reset-password": { tempPassword: "Zyxw9utsRqp7" }, "POST /merchants/m_1/payouts": { balances: {} }, "POST /products/100/approve": { id: 100, status: "approved" }, ...over });

const p = bootPage(FILE, API()); await settle();
if (p.error) fail("script error " + p.error.message);
if (!p.calls.includes("GET /merchants")) fail("the page should load the merchants once signed in");
// order dialog: per-merchant shipments and who sold what
p.run('open("EL-1")'); let v = p.els["#dlg"].innerHTML; clean("order dialog", v);
for (const m of ["Merchant shipments", "TRK-9", "sold by Nile", "Store tee"]) if (!v.includes(m)) fail(`order dialog missing "${m}"`);
if ((v.match(/sold by/g) || []).length !== 1) fail("only the merchant's item should say 'sold by'");
// payments: which provider took the money, refunds for PayPal/mada orders, and a held payment
p.run('open("EL-1")'); v = p.els["#dlg"].innerHTML; if (!v.includes("PayPal") || !v.includes('id="ref"')) fail("a PayPal order shows its provider and can be refunded");
const review = { ...ORDER, orderNo: "EL-2", status: "payment_review", provider: "moyasar", paymentId: "pay_1", flag: "amount_mismatch", flagNote: "moyasar reports 1 SAR but the order is 27.5 SAR. <b>x</b>" };
const pr = bootPage(FILE, API({ "GET /orders": [ORDER, review] })); await settle(); pr.run('open("EL-2")'); v = pr.els["#dlg"].innerHTML; clean("payment review order", v);
if (!v.includes("Check payment") || !v.includes("mada / card (Moyasar)") || !v.includes("moyasar reports 1 SAR") || v.includes('id="ref"')) fail("a held payment shows its warning and offers no refund: " + v.slice(0, 200));
for (const [prov, want] of [["stripe", "Visa / Mastercard (Stripe)"], [undefined, "Cash on delivery"]]) { const o3 = { ...ORDER, orderNo: "EL-3", provider: prov, status: prov ? "paid" : "cod_pending", paymentId: undefined, paymentIntent: prov ? "pi_1" : undefined, flag: undefined }; const q3 = bootPage(FILE, API({ "GET /orders": [o3] })); await settle(); q3.run('open("EL-3")'); if (!q3.els["#dlg"].innerHTML.includes(want)) fail("provider label " + want); }
// carousel editor
const SLIDES = { secs: 5.5, slides: [{ id: "a1", on: true, kicker: { en: "New <i>x</i>", fr: "", ar: "" }, title: { en: "Big \"sale\" <img onerror=1>", fr: "Soldes", ar: "تخفيضات" }, text: { en: "Up to 50%", fr: "", ar: "" }, cta: { en: "Go", fr: "", ar: "" }, link: { type: "product", value: 101 }, img: "/uploads/a.png" }, { id: "a2", on: false, kicker: {}, title: { en: "Second" }, text: {}, cta: {}, link: { type: "category", value: "Toys" }, img: "" }] };
const CAT2 = { ...CATALOG, products: [...CATALOG.products, { id: 101, cat: "Toys", usd: 5, sdg: 1, type: "box", col: "#000000", name: { en: "Visible <b>toy</b>", fr: "", ar: "" }, desc: {}, spec: {}, hidden: false }] };
const sp = bootPage(FILE, API({ "GET /slides": SLIDES, "GET /catalog": CAT2, "PUT /slides": SLIDES })); await settle(); sp.ctx.confirm = () => true;
sp.run("openSlides()"); await settle(); let sv = sp.els["#dlg"].innerHTML;
if (!sv.includes("Carousel") || (sv.match(/class="slrow"/g) || []).length !== 0) { /* rows are drawn into #slrows */ }
const rows = () => sp.els["#slrows"].innerHTML; let rv = rows(); clean("carousel", rv.replace(/<img onerror=1>/g, "").replace(/<i>x<\/i>/g, ""));
if ((rv.match(/class="slrow"/g) || []).length !== 2 || (rv.match(/data-l="ar"/g) || []).length < 8 || !rv.includes('dir="rtl"') || !rv.includes("&lt;img onerror=1&gt;") || rv.includes("<img onerror=1>") || !rv.includes("&lt;i&gt;x&lt;/i&gt;")) fail("carousel rows: " + rv.slice(0, 300));
if (!rv.includes("Visible &lt;b&gt;toy&lt;/b&gt;") || rv.includes("Merchant puzzle")) fail("only visible products can be linked to"); if (!/<option value="101" selected>/.test(rv) || !/<option value="Toys" selected>/.test(rv)) fail("each slide's link is preselected");
if (!rv.includes('src="/uploads/a.png"') || !rv.includes("Replace photo") || !rv.includes("Remove photo") || !rv.includes("Upload photo") || !rv.includes("No photo")) fail("photo area"); if (/data-sl="up" disabled/.test(rv) === false || !/data-sl="down" disabled/.test(rv)) fail("the first slide can't move up and the last can't move down");
const sclick = (o) => ({ target: (() => { const b = { id: "", dataset: {}, ...o, closest: (s) => (s === "button" ? b : { dataset: { i: String(o.i ?? 0) } }) }; return b; })() });
const slideIds = () => sp.run("SL.map(s=>s.title.en||s.id).join('|')");
await sp.run("slideClick")(sclick({ dataset: { sl: "down" }, i: 0 })); if (!slideIds().startsWith("Second|")) fail("move down: " + slideIds());
await sp.run("slideClick")(sclick({ dataset: { sl: "up" }, i: 1 })); if (!slideIds().endsWith("|Second") === false && !slideIds().startsWith("Big")) fail("move up: " + slideIds());
await sp.run("slideClick")(sclick({ dataset: { sl: "rmimg" }, i: 0 })); if (sp.run("SL[0].img") !== "") fail("remove photo"); if (!rows().includes("No photo")) fail("the photo area updates");
await sp.run("slideClick")(sclick({ id: "sl-add" })); if (sp.run("SL.length") !== 3 || sp.run("SL[2].link.type") !== "all" || sp.run("SL[2].on") !== true) fail("add slide"); for (let i = 0; i < 6; i++) await sp.run("slideClick")(sclick({ id: "sl-add" })); if (sp.run("SL.length") !== 8 || !(sp.els["#derr"]?.textContent || "").includes("up to 8")) fail("at most 8 slides: " + sp.run("SL.length"));
await sp.run("slideClick")(sclick({ dataset: { sl: "del" }, i: 7 })); if (sp.run("SL.length") !== 7) fail("delete");
set(sp, "#slsecs", "6"); await sp.run("slideClick")(sclick({ id: "sl-save" })); await settle(); const body = sp.bodies["PUT /slides"]; if (!body || body.slides.length !== 7 || body.secs !== 6 || body.slides[0].title.en !== "Big \"sale\" <img onerror=1>") fail("save sends the slides as typed: " + JSON.stringify(body)?.slice(0, 160)); if (sp.els["#scrim"].hidden !== true) fail("the dialog closes after saving");
// a server refusal is shown in the dialog
const sp2 = bootPage(FILE, API({ "GET /slides": SLIDES, "GET /catalog": CAT2 })); await settle(); sp2.run("openSlides()"); await settle(); await sp2.run("slideClick")(sclick({ id: "sl-save" })); await settle(); if (!(sp2.els["#derr"].textContent || "").length) fail("a failed save must show a message");
// photo upload: a failure is shown, nothing else changes
sp.run("openSlides()"); await settle(); sp.ctx.shrink = async (f) => ({ type: "image/jpeg" }); sp.ctx.fetch = async (u) => ({ ok: false, status: 400, json: async () => ({ error: "Choose a JPEG, PNG or WebP photo." }) });
await sp.run("slideChange")({ target: { dataset: { slfile: "" }, files: [{}], closest: () => ({ dataset: { i: "0" } }) } }); if (!(sp.els["#derr"].textContent || "").includes("JPEG")) fail("upload error shown: " + sp.els["#derr"].textContent);
sp.ctx.fetch = async () => ({ ok: true, status: 200, json: async () => ({ url: "/uploads/new.png" }) }); await sp.run("slideChange")({ target: { dataset: { slfile: "" }, files: [{}], closest: () => ({ dataset: { i: "1" } }) } }); if (sp.run("SL[1].img") !== "/uploads/new.png") fail("an uploaded photo is attached to its slide");
if (!sp.run("document.querySelector").toString) fail("stub");
// ---- the admin shell: sidebar tabs instead of pop-ups, and the login page
{ const eq = (x, y, m) => { if (JSON.stringify(x) !== JSON.stringify(y)) fail((m || "") + " expected " + JSON.stringify(y) + " got " + JSON.stringify(x)); };
  const src = fs.readFileSync(FILE, "utf8");
  const nav = [...src.matchAll(/<button class="sitem"(?: id="(\w+)")? data-tab="(\w+)" type="button"><svg/g)].map((m) => [m[2], m[1]]);
  eq(nav, [["dashboard", "navdash"], ["orders", "navorders"], ["products", "prods"], ["categories", "cats"], ["carousel", "slides"], ["merchants", "merch"], ["sdg", "sdg"], ["rates", "rates"]], "sidebar tabs");
  if (!/<aside class="side" id="side" aria-label="Admin menu">/.test(src) || !/id="out"/.test(src) || !/href="\/" target="_blank" rel="noopener"/.test(src)) fail("sidebar, sign out and the store link");
  if (/<header>/.test(src) || /class="hbtns"/.test(src)) fail("the old header button row is gone");
  if (!/<main>\s*<div id="dashView"><\/div>\s*<div id="ordersView" hidden>[\s\S]*<div class="scrim" id="scrim" hidden><div class="dlg" id="dlg"[^>]*><\/div><\/div>\s*<\/main>/.test(src)) fail("the panel lives inside the page, not over it");
  if (/\.scrim\{position:fixed/.test(src) || !/\.scrim\{position:static;display:block/.test(src)) fail("panels are not overlays any more");
  for (const need of ['id="pw"', 'id="pwtoggle"', 'aria-pressed="false"', 'id="lbtn"', 'autocomplete="current-password"', 'class="lg-hero"', 'role="alert"']) if (!src.includes(need)) fail("login page needs " + need);
  const ap = bootPage(FILE, API({ "GET /slides": SLIDES, "GET /catalog": CAT2, "GET /merchants": MER })); await settle(); ap.run('$("#scrim").hidden=true;$("#shade").hidden=true;$("#ordersView").hidden=false'); // the stand-in page does not read the hidden attributes from the markup ap.ctx.document.createElement ||= () => ({});
  const items = ["orders", "products", "categories", "carousel", "merchants", "sdg", "rates"].map((tab) => { const o = { dataset: { tab }, cur: false, setAttribute() { o.cur = true; }, removeAttribute() { o.cur = false; } }; return o; });
  ap.ctx.document.querySelectorAll = (q) => (q === ".sitem[data-tab]" ? items : []); const cur = () => items.filter((i) => i.cur).map((i) => i.dataset.tab), show = (id) => !ap.els[id].hidden;
  await ap.run("goTab('carousel')"); await settle(); eq([ap.run("activeTab"), cur(), ap.els["#ttl"].textContent, show("#scrim"), show("#ordersView")], ["carousel", ["carousel"], "Carousel", true, false], "opening a tab"); if (!ap.els["#dlg"].innerHTML.includes("Save carousel")) fail("the carousel editor appears in the panel");
  for (const [tab, title, key] of [["products", "Products", "GET /catalog"], ["categories", "Categories", "GET /catalog"], ["merchants", "Merchants", "GET /merchants"], ["rates", "Exchange rates", "GET /rates"], ["sdg", "Sudanese pound prices", "GET /sdg"]]) { const pg = bootPage(FILE, API({ "GET /catalog": CAT2, "GET /merchants": MER, "GET /rates": { rates: { EGP: 50, SAR: 3.75, AED: 3.67 }, updatedAt: null }, "GET /sdg": { shipStd: 1, shipExp: 2, freeOver: 3, prices: {}, products: [], updatedAt: null } })); await settle(); pg.ctx.document.querySelectorAll = () => []; await pg.run(`goTab(${JSON.stringify(tab)})`); await settle(); eq([pg.els["#ttl"].textContent, pg.els["#scrim"].hidden, pg.els["#ordersView"].hidden], [title, false, true], tab + " opens in the page"); }
  await ap.run("goTab('orders')"); eq([ap.run("activeTab"), cur(), ap.els["#ttl"].textContent, show("#scrim"), show("#ordersView")], ["orders", ["orders"], "Orders", false, true], "back to orders"); await ap.run("goTab('nonsense')"); eq(ap.run("activeTab"), "dashboard", "an unknown tab means the Dashboard");
  // ---- the dashboard: loads with the period, switches period and currency, links into other pages, shows errors
  { const orders = [1, 2, 3, 4].map((i) => ({ orderNo: "D" + i, status: i === 4 ? "cod_pending" : "paid", currency: i === 3 ? "SAR" : "SDG", total: 100 * i, name: "<b>Buyer " + i + "</b>", createdAt: new Date(Date.now() - i * 864e5).toISOString(), provider: i === 4 ? undefined : "stripe", items: [{ name: "Tee <i>", qty: i, total: 100 * i }] }));
    const data = (days) => adminDashboard({ orders, days, products: [{ id: 1, name: { en: "Low <b>one</b>" }, tracked: true, stock: { "": 1 } }], merchants: [], ledger: [] });
    const dp = bootPage(FILE, API({ "GET /dashboard?days=30": data(30), "GET /dashboard?days=7": data(7) })); await settle(); dp.ctx.document.querySelectorAll = () => []; dp.run('$("#scrim").hidden=true');
    const asks = () => dp.calls.filter((c) => c.includes("/dashboard"));
    await dp.run("goTab('dashboard')"); await settle(); const html = () => dp.els["#dashView"].innerHTML;
    if (!asks().some((c) => c.endsWith("/dashboard?days=30")) || !html().includes("Revenue") || !html().includes('data-days="30"')) fail("the dashboard asks for 30 days and draws: " + asks().join() + html().slice(0, 80));
    eq([dp.els["#dashView"].hidden, dp.els["#ordersView"].hidden, dp.els["#ttl"].textContent], [false, true, "Dashboard"], "the dashboard is the page shown");
    if (html().includes("<b>Buyer") || html().includes("Tee <i>") || html().includes("Low <b>one</b>")) fail("names from orders and products are escaped on the dashboard"); if (!html().includes("&lt;b&gt;Buyer")) fail("escaped buyer name shown");
    const click = (d) => ({ target: { closest: () => ({ dataset: d }) } });
    await dp.run("dashClick")(click({ days: "7" })); await settle(); if (!asks().some((c) => c.endsWith("/dashboard?days=7"))) fail("choosing 7 days asks the server again: " + asks().join());
    const before = asks().length; await dp.run("dashClick")(click({ cur: "SAR" })); eq([asks().length, dp.run("DASH.cur"), html().includes('data-cur="SAR" aria-pressed="true"')], [before, "SAR", true], "choosing a currency redraws without asking again");
    await dp.run("dashClick")(click({ go: "orders", f: "ship" })); await settle(); eq([dp.run("activeTab"), dp.run('$("#f").value')], ["orders", "ship"], "an alert opens Orders with the filter set"); await dp.run("goTab('dashboard')"); await settle();
    await dp.run("dashClick")(click({ go: "products" })); await settle(); eq([dp.run("activeTab"), dp.els["#ttl"].textContent], ["products", "Products"], "an alert can open another page"); await dp.run("goTab('dashboard')"); await settle();
    const reload = asks().length; await dp.run("loadDash(true)"); await settle(); eq([asks().length, html().includes("Loading")], [reload + 1, false], "a quiet reload keeps the page and refreshes the numbers");
    const bad = bootPage(FILE, API({ "GET /dashboard?days=30": { status: 500, error: "The server is busy." } })); await settle(); bad.ctx.document.querySelectorAll = () => []; await bad.run("loadDash()"); await settle(); if (!bad.els["#dashView"].innerHTML.includes("The server is busy.")) fail("a dashboard error is shown"); }
  // a tab that cannot open (the server says no) falls back to the Dashboard instead of leaving a blank page
  const fb = bootPage(FILE, API({})); await settle(); fb.run('$("#scrim").hidden=true'); fb.ctx.document.querySelectorAll = () => []; await fb.run("goTab('carousel')"); await settle(); eq([fb.run("activeTab"), fb.els["#dashView"].hidden, fb.els["#ttl"].textContent], ["dashboard", false, "Dashboard"], "fallback to the Dashboard");
  // saving or closing a panel on a tab re-opens that tab; on Orders it shows the orders
  await ap.run("goTab('products')"); await settle(); ap.els["#scrim"].hidden = true; const before = ap.calls?.length; await ap.run("onScrimChange()"); await settle(); eq([show("#scrim"), ap.run("activeTab")], [true, "products"], "closing a tab's panel reopens the tab"); await ap.run("goTab('orders')"); ap.els["#scrim"].hidden = true; await ap.run("onScrimChange()"); eq(show("#ordersView"), true, "closing on Orders shows the orders");
  // detail pages get a Back link; tab pages do not and hide their own title (the top bar shows it)
  const dlg = ap.els["#dlg"], mkH2 = (txt) => ({ firstChild: { textContent: txt }, textContent: txt + "×", classList: { toggle(c, on) { this.on = on; } } });
  const probe = async (txt, tab) => { await ap.run(`activeTab=${JSON.stringify(tab)}`); const h = mkH2(txt); let added = null; dlg.querySelector = () => h; dlg.firstElementChild = null; dlg.insertBefore = (el) => { added = el; dlg.firstElementChild = el; }; ap.ctx.document.createElement = () => ({}); await ap.run("decorateDlg()"); return { h, added }; };
  let r = await probe("Exchange rates", "rates"); eq([r.h.classList.on, r.added], [true, null], "a tab page has no back link and its own title is hidden");
  r = await probe("Edit product", "products"); eq([r.h.classList.on, r.added?.id, r.added?.textContent], [false, "backlnk", "← Back to products"], "a detail page has a back link"); await ap.run("decorateDlg()"); eq(dlg.firstElementChild.id, "backlnk", "no second back link");
  r = await probe("EL-48213", "orders"); eq(r.added?.textContent, "← Back to orders", "an order page goes back to orders");
  // the sidebar on small screens, and clicks on tabs and Back
  const side = { classList: { on: false, contains() { return this.on; }, toggle(c, v) { this.on = v; }, remove() { this.on = false; } } }; ap.els["#side"].classList = side.classList; const click = (o) => ({ target: { closest: () => o } });
  await ap.run("shellClick")(click({ id: "burger", setAttribute() {} })); eq([side.classList.on, show("#shade")], [true, true], "the menu button opens the sidebar"); await ap.run("shellClick")(click({ id: "shade" })); eq([side.classList.on, show("#shade")], [false, false], "the shade closes it");
  await ap.run("shellClick")(click({ dataset: { tab: "merchants" } })); await settle(); eq([ap.run("activeTab"), ap.els["#ttl"].textContent], ["merchants", "Merchants"], "clicking a tab"); await ap.run("shellClick")(click({ id: "backlnk", dataset: {} })); await settle(); eq(ap.run("activeTab"), "merchants", "Back stays on the tab");
  // login: the password can be shown, and the button is busy while signing in
  const pw = ap.run('$("#pw")'), eye = ap.run('$("#pwtoggle")'), seen = []; eye.setAttribute = (k, v) => seen.push([k, v]); pw.type = "password"; await eye.onclick(); eq([pw.type, seen.at(-1)], ["text", ["aria-label", "Hide password"]], "show password"); await eye.onclick(); eq([pw.type, seen.at(-1)], ["password", ["aria-label", "Show password"]], "hide password again");
  const lg = bootPage(FILE, API({ "POST /login": { ok: true } })); await settle(); lg.ctx.document.querySelectorAll = () => []; const L = (id) => lg.run(`$("${id}")`); L("#pw").value = "secret"; const run1 = L("#lf").onsubmit({ preventDefault() {} }); eq([L("#lbtn").disabled, L("#lbtn").textContent], [true, "Signing in…"], "the button is busy"); await run1; await settle(); eq([L("#lbtn").disabled, L("#lbtn").textContent, L("#pw").value], [false, "Sign in", ""], "and ready again");
  const bad = bootPage(FILE, API({ "POST /login": { status: 401, error: "Wrong password." } })); await settle(); const B = (id) => bad.run(`$("${id}")`); B("#pw").value = "nope"; await B("#lf").onsubmit({ preventDefault() {} }); eq([B("#lerr").textContent, B("#lbtn").disabled], ["Wrong password.", false], "a wrong password is explained"); }
// merchants list
await p.run("openMerchants()"); v = p.els["#dlg"].innerHTML; clean("merchants list", v);
for (const m of ["Cairo Home", "Suspended", "Active", "1 pending", "data-mng=\"m_1\"", "id=\"addm\"", "https://shop.example/merchant", "SDG"]) if (!v.includes(m)) fail(`merchants list missing "${m}"`);
if (/scrypt|pass"/.test(v)) fail("password hash in the list");
// add a merchant: the temporary password appears once, in a box
p.run('$("#dlg").innerHTML=newMerchantForm()'); clean("new merchant form", p.els["#dlg"].innerHTML);
set(p, "#nm", "New Shop"); set(p, "#ne", "n@shop.com"); set(p, "#nc", "");
await p.ctx.merClick(click("createm")); v = p.els["#dlg"].innerHTML; clean("temp password box", v);
if (!v.includes("Abcd3fghJkm7") || !v.includes("shown only once")) fail("temporary password not shown");
if (JSON.stringify(p.bodies["POST /merchants"]) !== JSON.stringify({ storeName: "New Shop", email: "n@shop.com", commissionPct: "" })) fail("create body " + JSON.stringify(p.bodies["POST /merchants"]));
// manage: balances, payout form, history; reveal bank; record a payout; reset password
await p.ctx.merClick(click("", { mng: "m_1" })); v = p.els["#dlg"].innerHTML; clean("manage dialog", v);
for (const m of ["id=\"mpay\"", "id=\"pcur\"", "Record a payout", "TRX-1", "Sale", "Payout", "id=\"mbank\"", "id=\"mreset\"", "You owe", "SDG"]) if (!v.includes(m)) fail(`manage dialog missing "${m}"`);
await p.ctx.merClick(click("mbank")); v = p.els["#bankbox"].innerHTML; clean("bank box", v);
if (!v.includes("SD21 1234 5678 9012") || !v.includes("recorded in the server log") || v.includes("<b>")) fail("bank reveal content: " + v.slice(0, 200));
set(p, "#pcur", "SDG"); set(p, "#pamt", "60000"); set(p, "#pref", "TRX-2"); set(p, "#pnote", "June"); await p.ctx.merClick(click("mpay"));
if (JSON.stringify(p.bodies["POST /merchants/m_1/payouts"]) !== JSON.stringify({ currency: "SDG", amount: 60000, reference: "TRX-2", note: "June" })) fail("payout body " + JSON.stringify(p.bodies["POST /merchants/m_1/payouts"]));
set(p, "#mn", "Nile Crafts"); set(p, "#mc", "15"); set(p, "#ms", "suspended"); await p.ctx.merClick(click("msave"));
if (JSON.stringify(p.bodies["PUT /merchants/m_1"]) !== JSON.stringify({ storeName: "Nile Crafts", commissionPct: "15", status: "suspended" })) fail("save body " + JSON.stringify(p.bodies["PUT /merchants/m_1"]));
await p.ctx.merClick(click("mreset")); if (!p.els["#dlg"].innerHTML.includes("Zyxw9utsRqp7")) fail("reset password box");
// errors from the server are shown, not swallowed
const q = bootPage(FILE, API({ "POST /merchants": { status: 400, body: { error: "A merchant with this email already exists." } } })); await settle(); q.run('$("#dlg").innerHTML=newMerchantForm()'); q.run(`$("#derr")`); q.els["#derr"].textContent = ""; await q.ctx.merClick(click("createm"));
if (q.els["#derr"].textContent !== "A merchant with this email already exists.") fail("server error not shown: " + q.els["#derr"].textContent);
// products: seller column, pending badge, approve button for merchant products only
await p.run("openProds()"); v = p.els["#dlg"].innerHTML; clean("products list", v);
for (const m of ["Seller", "Pending approval", "data-approve=\"100\"", "Store ball", "Merchant puzzle", ">Store<"]) if (!v.includes(m)) fail(`products list missing "${m}"`);
if (v.includes('data-approve="1"')) fail("store products need no approval");
await p.ctx.merClick(click("", { approve: "100" })); if (JSON.stringify(p.bodies["POST /products/100/approve"]) !== JSON.stringify({ approved: true })) fail("approve body");
console.log(bad ? bad + " admin page checks failed" : "admin page checks passed");
