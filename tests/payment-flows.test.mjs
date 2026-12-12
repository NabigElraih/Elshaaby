// What the checkout does when the buyer presses "Place order" with each payment method, and the STC Pay code page.
import vm from "node:vm";
import { boot } from "./storefront.test.mjs";
const FILE = new URL("../public/index.html", import.meta.url).pathname;
let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail((m || "") + " expected " + JSON.stringify(b) + " got " + JSON.stringify(a)); };
const KEY = "0123456789abcdef0123456789abcdef";
const FIELDS = { n: "Mona Hassan", e: "m@x.com", ph: "+249123456", co: "SD", a: "Street 1", apt: "", c: "Omdurman", z: "11111", stcm: "050 123 4567" };
const SAY = { en: { stcBad: "Enter your STC Pay mobile number, starting with 05.", fail: "The payment wasn’t completed and you haven’t been charged. You can try again or choose another method.", bad: "The code has 4 to 8 digits. Please check it.", again: "The payment isn’t confirmed yet. Please try again in a moment.", err: "Something went wrong. Please try again." },
  fr: { stcBad: "Saisissez votre numéro de mobile STC Pay, commençant par 05.", fail: "Le paiement n’a pas abouti et vous n’avez pas été débité. Vous pouvez réessayer ou choisir un autre moyen.", bad: "Le code comporte 4 à 8 chiffres. Vérifiez-le.", again: "Le paiement n’est pas encore confirmé. Réessayez dans un instant.", err: "Une erreur s’est produite. Veuillez réessayer." },
  ar: { stcBad: "أدخل رقم جوال STC Pay الذي يبدأ بـ 05.", fail: "لم تكتمل عملية الدفع ولم يتم خصم أي مبلغ. يمكنك المحاولة مرة أخرى أو اختيار طريقة أخرى.", bad: "الرمز من 4 إلى 8 أرقام. يرجى التحقق منه.", again: "لم يتم تأكيد الدفع بعد. حاول مرة أخرى بعد لحظات.", err: "حدث خطأ ما. يرجى المحاولة مرة أخرى." } };
async function page(lang, reply) { const calls = []; const r = boot(FILE, { lang, protocol: "https:", fetchImpl: async (u, o) => { if (u === "/api/checkout" || u === "/api/orders/cod" || u.startsWith("/api/pay/stc/")) { calls.push({ url: u, body: o?.body ? JSON.parse(o.body) : null }); const x = typeof reply === "function" ? reply(u) : reply; if (x instanceof Error) throw x; return { ok: (x.status || 200) < 400, status: x.status || 200, json: async () => x.body ?? x }; } return Promise.reject(new Error("offline")); } });
  const run = (c) => vm.runInContext(c, r.ctx); run('PAYM={card:true,apple:true,paypal:true,mada:true,stc:true};APPLEOK=true;cart={"15":1};checkout()');
  const place = async (pay, fields = FIELDS) => { run(`ck.pay=${JSON.stringify(pay)}`); await run("placeOrder")({ preventDefault() {}, target: { id: "cf", __fields: fields } }); };
  const otp = async (code) => { run('$("#otp").value=' + JSON.stringify(code)); await run("otpSubmit")({ preventDefault() {} }); };
  return { r, run, calls, place, otp, html: () => run("$('#ck').innerHTML"), toast: () => run("$('#toast').textContent"), err: () => run("$('#otpe').textContent") }; }

for (const [lang, code] of [["en-US", "en"], ["fr-FR", "fr"], ["ar-EG", "ar"]]) {
  const W = SAY[code];
  // ---- each method asks the server for the right provider
  for (const [pay, provider, extra] of [["card", "stripe", {}], ["apple", "stripe", { wallet: "applepay" }], ["mada", "moyasar", {}], ["paypal", "paypal", {}], ["stc", "stcpay", { stcMobile: "050 123 4567" }]]) {
    const P = await page(lang, { url: "https://pay.example/x" }); await P.place(pay); const c = P.calls[0];
    eq(c?.url, "/api/checkout", `${code} ${pay} url`); eq(c?.body?.provider, provider, `${code} ${pay} provider`); eq(c?.body?.wallet, extra.wallet, `${code} ${pay} wallet`); eq(c?.body?.stcMobile, extra.stcMobile, `${code} ${pay} mobile`);
    eq([c?.body?.customer?.name, c?.body?.customer?.country, c?.body?.items?.[0]?.id, c?.body?.currency], ["Mona Hassan", "SD", 15, "SDG"], `${code} ${pay} body`); eq(P.run("location.href"), "https://pay.example/x", `${code} ${pay} should go to the provider's page`);
  }
  const cash = await page(lang, { orderNo: "EL-5", total: 100, currency: "SDG" }); await cash.place("cod"); eq([cash.calls[0].url, cash.calls[0].body.provider], ["/api/orders/cod", undefined], code + " cash");
  const other = await page(lang, { url: "u" }); await other.place("card", { ...FIELDS, stcm: "junk" }); eq(other.calls[0].body.stcMobile, undefined, code + " the phone number is sent only for STC Pay");
  // ---- STC Pay: a bad number never reaches the server
  for (const badNo of ["", "12345", "0401234567", "+971501234567"]) { const P = await page(lang, { otp: true, order: "EL-1", k: KEY }); await P.place("stc", { ...FIELDS, stcm: badNo }); eq(P.calls.length, 0, `${code} bad number "${badNo}" must not be sent`); eq(P.toast(), W.stcBad, `${code} bad number message`); }
  // ---- STC Pay: the code page
  const S = await page(lang, { otp: true, order: "EL-1", k: KEY }); await S.place("stc"); eq(S.run("ck.stc"), { order: "EL-1", k: KEY }, code + " code step"); const h = S.html(); if (!h.includes('id="otpf"') || !h.includes('autocomplete="one-time-code"') || !h.includes("data-stcx") || /undefined|NaN/.test(h)) fail(code + " code page: " + h.slice(0, 200));
  eq(S.run("typeof ck.saved"), "object", code + " the typed details are kept for a retry"); eq(S.run("location.href"), "", code + " no redirect for STC Pay");
  const withReply = async (reply, codeText) => { const P = await page(lang, (u) => (u.startsWith("/api/pay/stc/") ? reply : { otp: true, order: "EL-1", k: KEY })); await P.place("stc"); await P.otp(codeText); return P; };
  let P = await withReply({ paid: true, name: "Mona", orderNo: "EL-1", email: "m@x.com", total: 99.5, currency: "SAR" }, "123456"); eq(P.calls.at(-1), { url: "/api/pay/stc/otp", body: { order: "EL-1", k: KEY, otp: "123456" } }, code + " code request");
  eq([P.run("ck.stc"), P.run("Object.keys(cart).length"), P.run("ck.done.o")], [null, 0, "EL-1"], code + " paid"); if (!P.html().includes("Mona") || !P.html().includes(P.run('money(99.5,"SAR")'))) fail(code + " paid page: " + P.html().slice(0, 160));
  P = await withReply({ paid: false, failed: true }, "000000"); eq([P.run("ck.stc"), P.run("Object.keys(cart).length")], [null, 1], code + " failed keeps the cart"); eq(P.toast(), W.fail, code + " failed message"); if (!P.html().includes('name="pay"')) fail(code + " after a failure the checkout form is shown again");
  P = await withReply({ paid: false, failed: false, pending: true }, "111111"); eq(P.err(), W.again, code + " still pending"); eq(P.run("!!ck.stc"), true, code + " stays on the code page");
  P = await withReply({ status: 400, body: { error: "Enter the code you received by SMS." } }, "12"); eq(P.err(), W.bad, code + " bad code format"); eq(P.run("!!ck.stc"), true);
  P = await withReply(new Error("offline"), "123456"); eq(P.err(), W.err, code + " network error"); eq(P.run("!!ck.stc"), true);
  const spaces = await withReply({ paid: false, pending: true }, "  123456 "); eq(spaces.calls.at(-1).body.otp, "123456", code + " spaces around the code are removed");
}
// ---- Apple Pay is only offered where Apple Pay can be used
for (const [name, g, want] of [["can pay", { ApplePaySession: { canMakePayments: () => true } }, true], ["cannot pay", { ApplePaySession: { canMakePayments: () => false } }, false], ["throws", { ApplePaySession: { canMakePayments: () => { throw new Error("no"); } } }, false], ["absent", {}, false]]) { const r = boot(FILE, { globals: g }); eq([name, r.error === null, vm.runInContext("APPLEOK", r.ctx)], [name, true, want], "Apple Pay detection"); }
console.log(bad ? bad + " payment flow checks failed" : "payment flow checks passed");
