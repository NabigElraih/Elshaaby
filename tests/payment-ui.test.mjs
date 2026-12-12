// The checkout's payment choices (card, mada, PayPal, cash) and the pages shown when a buyer comes back from paying.
import fs from "node:fs"; import vm from "node:vm";
import { boot } from "./storefront.test.mjs";
import { settle } from "./page-stub.mjs";
const FILE = new URL("../public/index.html", import.meta.url).pathname;
let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const LANGS = [["en-US", "en", { card: "Visa or Mastercard", mada: "mada", paypal: "PayPal", wait: "Confirming your payment…", review: "We’re checking your payment" }],
  ["fr-FR", "fr", { card: "Visa ou Mastercard", mada: "mada", paypal: "PayPal", wait: "Confirmation de votre paiement…", review: "Nous vérifions votre paiement" }],
  ["ar-EG", "ar", { card: "فيزا أو ماستركارد", mada: "مدى", paypal: "باي بال", wait: "جارٍ تأكيد الدفع…", review: "نتحقق من دفعتك" }]];
const radios = (html) => [...html.matchAll(/name="pay" value="(\w+)"( checked)?/g)].map((m) => [m[1], !!m[2]]);

for (const [lang, code, W] of LANGS) {
  const note = () => run("$('#chg').textContent");
  // ---- which methods are offered
  const r = boot(FILE, { lang, protocol: "https:" }), run = (c) => vm.runInContext(c, r.ctx), ck = () => run("$('#ck').innerHTML");
  run('cart={"15":1};checkout()'); let h = ck(); eq(radios(h).map((x) => x[0]), ["card", "cod"], code + " default methods"); if (/undefined|NaN/.test(h)) fail(code + " undefined in checkout");
  if (!h.includes(W.card)) fail(code + " card label: " + W.card);
  run('PAYM={card:true,apple:true,paypal:true,mada:true,stc:true};APPLEOK=false;ck.pay="card";renderCk()'); h = ck(); eq(radios(h), [["card", true], ["mada", false], ["stc", false], ["paypal", false], ["cod", false]], code + " all methods, on a device without Apple Pay");
  run('APPLEOK=true;renderCk()'); h = ck(); eq(radios(h).map((x) => x[0]), ["card", "apple", "mada", "stc", "paypal", "cod"], code + " all methods, on an Apple Pay device"); for (const w of ["Apple Pay", W.stc || "STC Pay"]) if (!h.includes(w)) fail(`${code} missing label ${w}`);
  run('PAYM={card:false,apple:true,paypal:false,mada:false,stc:false};APPLEOK=true;renderCk()'); eq(radios(ck()).map((x) => x[0]), ["cod"], code + " Apple Pay needs card payments to be on"); run('PAYM={card:true,apple:true,paypal:true,mada:true,stc:true};APPLEOK=true;ck.pay="card";renderCk()');
  eq(run('$("#stcbox")?1:0'), 1, code + " the phone number box is there when STC Pay is on"); run('ck.pay="stc";syncPay()'); eq(run('$("#stcbox").hidden'), false, code + " box shown for STC Pay"); run('ck.pay="card";syncPay()'); eq(run('$("#stcbox").hidden'), true, code + " box hidden for other methods");
  run('ck.pay="apple";updChg()'); const usdA = run('money(grandIn("USD"),"USD")'); if (!note().includes(usdA)) fail(`${code} apple pay note "${note()}" should mention ${usdA}`);
  run('ck.pay="stc";updChg()'); const sarS = run('money(grandIn("SAR"),"SAR")'); if (!note().includes(sarS)) fail(`${code} stc note "${note()}" should mention ${sarS}`);
  for (const w of [W.card, W.mada, W.paypal]) if (!h.includes(w)) fail(`${code} missing label ${w}`);
  run('ck.pay="mada";updChg()'); const sar = run('money(grandIn("SAR"),"SAR")'); if (!note().includes(sar) || /undefined|NaN/.test(note())) fail(`${code} mada note "${note()}" should mention ${sar}`);
  run('ck.pay="paypal";updChg()'); const usd = run('money(grandIn("USD"),"USD")'); if (!note().includes(usd)) fail(`${code} paypal note "${note()}" should mention ${usd}`);
  run('CURR="EGP";PAYC={pp:["USD","EGP"],ppf:"USD"};ck.pay="paypal";updChg()'); const egp = run('money(grandIn("EGP"),"EGP")'); if (!note().includes(egp)) fail(`${code} paypal in EGP should charge EGP: "${note()}"`);
  run('CURR="SDG";ck.pay="card";updChg()'); if (note() !== "") fail(code + " card shows no extra charge note here"); run('ck.pay="cod";updChg()'); if (note() !== "") fail(code + " cash shows no charge note");
  run('ck.ship="exp";ck.pay="mada";updChg()'); const sarExp = run('money(grandIn("SAR"),"SAR")'); if (!note().includes(sarExp) || sarExp === sar) fail(code + " the note follows the delivery choice");
  // ---- a method that isn't set up can't be the default
  run('PAYM={card:false,paypal:false,mada:true};ck.pay="card";renderCk()'); eq(radios(ck()), [["mada", true], ["cod", false]], code + " without cards"); run('PAYM={card:false,paypal:false,mada:false};ck.pay="card";renderCk()'); eq(radios(ck()), [["cod", true]], code + " cash only");
  // ---- the server's config switches methods on
  const r2 = boot(FILE, { lang, protocol: "https:", fetchImpl: async (u) => (u === "/api/config" ? { ok: true, json: async () => ({ default: "SDG", fallback: "USD", sdg: { prices: {}, shipStd: 1, shipExp: 2, freeOver: 3 }, currencies: {}, payments: { card: true, paypal: { enabled: true, currencies: ["USD"], fallback: "USD" }, mada: { enabled: true, currency: "SAR" } } }) } : Promise.reject(new Error("offline"))) }); await settle();
  eq(vm.runInContext("[PAYM.card,PAYM.paypal,PAYM.mada].join()", r2.ctx), "true,true,true", code + " config enables methods");
  const r3 = boot(FILE, { lang, protocol: "https:", fetchImpl: async (u) => (u === "/api/config" ? { ok: true, json: async () => ({ default: "SDG", fallback: "USD", sdg: { prices: {}, shipStd: 1, shipExp: 2, freeOver: 3 }, currencies: {}, payments: { card: true, paypal: { enabled: false }, mada: { enabled: false } } }) } : Promise.reject(new Error("offline"))) }); await settle();
  eq(vm.runInContext("[PAYM.card,PAYM.paypal,PAYM.mada].join()", r3.ctx), "true,false,false", code + " config keeps them off");
  // ---- coming back from paying
  const KEY = "0123456789abcdef0123456789abcdef", search = `?pay=paypal&order=EL-1&k=${KEY}&token=PP1&PayerID=X`;
  const back = async (reply) => { const urls = []; const b = boot(FILE, { lang, protocol: "https:", search, fetchImpl: async (u) => { if (u.startsWith("/api/pay/confirm")) { urls.push(u); if (reply instanceof Error) throw reply; return { ok: true, json: async () => reply }; } return Promise.reject(new Error("offline")); } }); await settle(); return { urls, html: vm.runInContext("$('#ck').innerHTML", b.ctx), b }; };
  let x = await back({ paid: true, name: "Mona", orderNo: "EL-1", email: "m@x.com", total: 27.5, currency: "USD" });
  eq(x.urls, [`/api/pay/confirm?order=EL-1&k=${KEY}`], code + " confirm request (only the order and our secret are sent)"); if (!x.html.includes("EL-1") || !x.html.includes("Mona") || !x.html.includes("m@x.com") || !x.html.includes(vm.runInContext('money(27.5,"USD")', x.b.ctx)) || /undefined|NaN/.test(x.html)) fail(code + " paid page: " + x.html.slice(0, 160)); if (vm.runInContext("Object.keys(cart).length", x.b.ctx) !== 0) fail(code + " cart should be emptied after paying");
  x = await back({ paid: false, pending: true, orderNo: "EL-1" }); if (!x.html.includes(W.wait) || x.html.includes("EL-1")) fail(code + " pending page: " + x.html.slice(0, 120));
  x = await back({ paid: false, review: true, orderNo: "EL-1" }); if (!x.html.includes(W.review)) fail(code + " review page: " + x.html.slice(0, 120));
  x = await back(new Error("network down")); if (!x.html.includes(W.wait)) fail(code + " network failure should show the waiting page, not an error");
  const none = boot(FILE, { lang, protocol: "https:", search: "?pay=paypal&order=EL-1", fetchImpl: async () => { throw new Error("no"); } }); await settle(); if (none.logs.some((l) => l.includes("/api/pay/confirm"))) fail(code + " without the secret in the link nothing should be asked");
  const canceled = boot(FILE, { lang, protocol: "https:", search: "?canceled=1" }); await settle(); if (canceled.error) fail(code + " canceled return");
}
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) fail((m || "") + " expected " + JSON.stringify(b) + " got " + JSON.stringify(a)); }
// the order is sent to the right provider
const src = fs.readFileSync(FILE, "utf8"); if (!src.includes('provider:{card:"stripe",apple:"stripe",mada:"moyasar",stc:"stcpay",paypal:"paypal"}[ck.pay]')) fail("checkout must send the chosen provider");
console.log(bad ? bad + " payment page checks failed" : "payment page checks passed");
