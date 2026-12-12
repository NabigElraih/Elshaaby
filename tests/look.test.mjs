// The storefront's look: no-image placeholder on cards, photos when a product has one, and the hero carousel in every language.
import fs from "node:fs"; import vm from "node:vm";
import { boot } from "./storefront.test.mjs";
const FILE = new URL("../public/index.html", import.meta.url).pathname; let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const W = { en: ["No image available", "Shop now", "Bold color, easy fits"], fr: ["Aucune image disponible", "Acheter", "Des couleurs audacieuses, des coupes faciles"], ar: ["لا توجد صورة", "تسوّق الآن", "ألوان جريئة وقصّات مريحة"] };
for (const [lang, code] of [["en-US", "en"], ["fr-FR", "fr"], ["ar-EG", "ar"]]) {
  const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx), [none, shop, first] = W[code];
  const grid = run("$('#grid').innerHTML"); if (!grid.includes(none) || !grid.includes('class="noimg"') || /<svg viewBox="0 0 100/.test(grid) || /undefined|NaN/.test(grid)) fail(code + " cards should show the no-image placeholder: " + grid.slice(0, 150));
  const car = run("$('#car').innerHTML"); if ((car.match(/class="slide/g) || []).length !== 5 || !car.includes(shop) || !car.includes(first) || /undefined|NaN/.test(car) || !car.includes('role="group"') || !car.includes('data-ci="4"')) fail(code + " carousel: " + car.slice(0, 160));
  const SLS = [{ id: "a", kicker: { en: "Sale" }, title: { en: "Big <b>sale</b>", fr: "Gros soldes" }, text: { en: "Up to 50%" }, cta: { en: "Grab it", ar: "خذه" }, link: { type: "product", value: 15 }, img: "/uploads/a.png" }, { id: "b", kicker: {}, title: { en: "Tees" }, text: {}, cta: {}, link: { type: "category", value: "Tees & Co" }, img: "" }, { id: "c", kicker: {}, title: { en: "All" }, text: {}, cta: {}, link: { type: "all" }, img: "" }];
  run("SL=" + JSON.stringify(SLS) + ";cI=0;drawCar()"); const c2 = run("$('#car').innerHTML");
  if ((c2.match(/class="slide/g) || []).length !== 3 || !c2.includes("--im:url(/uploads/a.png)") || (c2.match(/ has"/g) || []).length !== 1) fail(code + " a photo should replace only its own slide: " + c2.slice(0, 200));
  if (c2.includes("<b>sale</b>") || !c2.includes("Big &lt;b&gt;sale&lt;/b&gt;") && code === "en") fail(code + " slide text must be escaped");
  if (!c2.includes('data-v="15"') || !c2.includes('data-c="Tees &amp; Co"') || !c2.includes('data-go="grid"')) fail(code + " the three button targets: " + c2.slice(0, 300));
  const btn = code === "ar" ? "خذه" : code === "en" ? "Grab it" : W[code][1]; if (!c2.includes(btn)) fail(code + " button text should be " + btn + " (own text, else the default)");
  if (code === "fr" && !c2.includes("Gros soldes")) fail("fr headline"); if (code === "ar" && !c2.includes("Big &lt;b&gt;sale&lt;/b&gt;")) fail("ar should fall back to the English headline");
  if (c2.includes("<small></small>") || c2.includes("<p></p>")) fail(code + " empty label or description should not be drawn");
  run("SL=[];drawCar()"); if (run("$('#car').hidden") !== true || run("$('#car').innerHTML") !== "") fail(code + " no slides: the carousel should be hidden");
  run("SL=null;drawCar()"); if ((run("$('#car').innerHTML").match(/class="slide/g) || []).length !== 5 || run("$('#car').hidden") !== false) fail(code + " before the server answers, the built-in slides show");
  run("SL=" + JSON.stringify(SLS) + ";SLS=3;cI=0;drawCar()"); run("carGo(2)"); if (run("cI") !== 2) fail(code + " going to a slide"); run("SL=[SL[0]];drawCar()"); if (run("cI") !== 0) fail(code + " the position resets when slides are removed");
  run('SL=null;P[0].img="/uploads/a.jpg";grid()'); const g2 = run("$('#grid').innerHTML"); if (!g2.includes('<img src="/uploads/a.jpg"') || (g2.match(/class="noimg"/g) || []).length !== run("P.length") - 1) fail(code + " a product with a photo should show it: " + g2.slice(0, 200));
}

// ---- switching language must redraw everything (a stray data-i attribute once stopped it halfway)
{ const src = fs.readFileSync(FILE, "utf8"); const body = src.split("<script>")[0];
  for (const [lang, code] of [["en-US", "en"], ["fr-FR", "fr"], ["ar-EG", "ar"]]) {
    const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx);
    for (const k of new Set([...body.matchAll(/data-i="([^"]+)"/g)].map((m) => m[1]))) if (typeof run(`T.${code}[${JSON.stringify(k)}]`) !== "string") fail(`data-i="${k}" has no ${code} text`);
    for (const [id, what] of [["#car", "carousel"], ["#grid", "cards"], ["#bar", "filters"]]) if (/data-i=/.test(run(`$(${JSON.stringify(id)}).innerHTML`))) fail(`the ${what} must not use data-i (the page translates every data-i element): ` + run(`$(${JSON.stringify(id)}).innerHTML`).match(/.{0,40}data-i=.{0,20}/)?.[0]);
    // a data-i element whose key is unknown must not stop the switch: pretend one exists
    run('document.querySelectorAll=(q)=>q==="[data-i]"?[{dataset:{i:"0"},textContent:"x"}]:[]');
    for (const to of ["fr", "ar", "en", "ar"]) { run(`L=${JSON.stringify(to)};applyLang()`); const car = run("$('#car').innerHTML"), grid = run("$('#grid').innerHTML"); const want = { en: ["Shop now", "No image available"], fr: ["Acheter", "Aucune image disponible"], ar: ["تسوّق الآن", "لا توجد صورة"] }[to];
      if (run("document.documentElement.lang") !== to || run("document.documentElement.dir") !== (to === "ar" ? "rtl" : "ltr")) fail(`${code}→${to}: page language/direction`); if (!car.includes(want[0]) || !grid.includes(want[1])) fail(`${code}→${to}: the carousel and cards must change language at once`); if (run("$('#langCur').textContent") !== { en: "English", fr: "Français", ar: "العربية" }[to]) fail(`${code}→${to}: the language button`); } }
}

// ---- card prices: "From" sits above the amount as its own small label
for (const [lang, code, word] of [["en-US", "en", "From"], ["fr-FR", "fr", "À partir de"], ["ar-EG", "ar", "ابتداءً من"]]) {
  const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx);
  const ranged = run("P.filter(p=>priceParts(p).from).map(p=>p.id)"), plain = run("P.filter(p=>!priceParts(p).from).map(p=>p.id)"); if (!ranged.length || !plain.length) fail(code + " the catalog needs both kinds of price to test with");
  const grid = run("$('#grid').innerHTML"), cards = grid.split("<article").slice(1);
  const n = cards.filter((c) => c.includes('class="pfrom"')).length; if (n !== ranged.length) fail(`${code}: ${ranged.length} products have a price range but ${n} cards show the "From" label`);
  for (const c of cards) { if (c.includes('class="pfrom"')) { if (!c.includes(`<small class="pfrom">${word}</small><span class="pv">`)) fail(code + " from label: " + c.match(/<span class="price">.*?<\/span><\/span>|<span class="price">.{0,160}/)?.[0]); if (/\{a\}|undefined/.test(c)) fail(code + " leftover placeholder"); } else if (!/<span class="price"><span class="pv">[^<]+<\/span><\/span>/.test(c)) fail(code + " plain price: " + c.match(/<span class="price">.{0,120}/)?.[0]); }
  const id = ranged[0]; if (run(`cardPrice(P.find(p=>p.id===${id}))`) !== run(`f("from",{a:priceParts(P.find(p=>p.id===${id})).s})`) || /<|&lt;/.test(run(`cardPrice(P.find(p=>p.id===${id}))`))) fail(code + " the product window keeps the one-line text price");
  for (const cur of ["SDG", "USD", "SAR", "EGP", "AED"]) { run(`setCur(${JSON.stringify(cur)})`); const g = run("$('#grid').innerHTML"); if (/undefined|NaN/.test(g) || (g.match(/class="pfrom"/g) || []).length !== ranged.length) fail(`${code} ${cur}: prices`); }
}

// ---- footer: the payment channels that are switched on
{ const src = fs.readFileSync(FILE, "utf8"); if (!/<footer><div class="pays" id="pays"><\/div><p data-i="foot">/.test(src)) fail("the payment channels must sit outside the translated footer line (it would be wiped when the language changes)");
  for (const [lang, code, T] of [["en-US", "en", { accept: "We accept", cod: "Cash on delivery", md: "mada", pp: "PayPal", stc: "STC Pay", ap: "Apple Pay" }], ["fr-FR", "fr", {}], ["ar-EG", "ar", {}]]) {
    const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx), pays = () => run("$('#pays').innerHTML"), keys = () => [...pays().matchAll(/<span class="pay[^"]*" data-pay="(\w+)"/g)].map((m) => m[1]), tx = (k) => run(`t(${JSON.stringify(k)})`);
    const label = (k) => (pays().match(new RegExp(`<span class="pay[^"]*" data-pay="${k}"[^>]*aria-label="([^"]*)"`)) || [])[1];
    eq(keys(), ["visa", "mc", "cash"], code + " before the server answers: cards and cash"); if (!pays().includes(tx("accept")) || /undefined|NaN/.test(pays())) fail(code + " footer label");
    eq([label("visa"), label("mc"), label("cash")], ["Visa", "Mastercard", tx("cod")], code + " the icons have accessible names");
    const textOnly = () => pays().replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]+>/g, "");
    eq(textOnly(), tx("accept"), code + " channels show no words, only the label above them");
    for (const k of ["visa", "mc", "cash"]) { const m = pays().match(new RegExp(`<span class="pay ico ${k}"[^>]*>(.*?)</span>`)); if (!m || !m[1].startsWith("<svg") || !m[1].includes('aria-hidden="true"')) fail(code + " " + k + " should be a drawn icon"); }
    run("PAYM={card:true,apple:true,paypal:true,mada:true,stc:true};drawPay()"); eq(keys(), ["visa", "mc", "apple", "mada", "stc", "paypal", "cash"], code + " all channels");
    eq(textOnly(), tx("accept"), code + " every channel is an icon"); eq(["apple", "mada", "stc", "paypal"].map(label), [tx("ap"), tx("md"), tx("stc"), tx("pp")], code + " accessible names follow the language"); for (const k of ["apple", "mada", "stc", "paypal"]) if (!new RegExp(`<span class="pay ico ${k}"[^>]*><svg`).test(pays())) fail(code + " " + k + " should be a drawn icon");
    run("PAYM={card:false,apple:true,paypal:true,mada:false,stc:true};drawPay()"); eq(keys(), ["stc", "paypal", "cash"], code + " only what is switched on (Apple Pay needs cards)");
    run("PAYM={card:true,apple:true,paypal:true,mada:true,stc:true};L='fr';applyLang();L='ar';applyLang()"); eq(keys().length, 7, code + " the channels survive a language change"); if (!pays().includes(`<span class="paylbl">${tx("accept")}</span>`) || label("cash") !== tx("cod")) fail(code + " labels follow the language: " + pays().slice(0, 80));
    if (code === "en") { eq(T.accept, "We accept"); } }
}
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) fail((m || "") + " expected " + JSON.stringify(b) + " got " + JSON.stringify(a)); }
{ const src = fs.readFileSync(FILE, "utf8"), css = src.split("<style>")[1].split("</style>")[0];
  if (!/<button class="cartbtn" id="openCart"><svg class="cartic"[^>]*>.*?<\/svg><span class="sr" data-i="cart">Cart<\/span><span class="cntb" id="cnt" hidden>0<\/span><\/button>/.test(src)) fail("the header cart is an icon with a hidden word and a count badge");
  for (const re of [/@media\(max-width:380px\)\{header\{gap:4px/, /@media\(max-width:340px\)\{\.theme\{display:none\}\}/, /footer \.pay svg\{direction:ltr/, /\.car\{height:440px\}/]) if (!re.test(css)) fail("missing small-screen rule " + re);
  if (!/\.nb\{top:auto;bottom:8px/.test(css)) fail("carousel arrows must move below the text on phones"); }

// ---- footer without a server: every channel is shown (a preview); with a server, only what is switched on
{ const keysOf = (r) => [...vm.runInContext("$('#pays').innerHTML", r.ctx).matchAll(/data-pay="(\w+)"/g)].map((m) => m[1]);
  eq(keysOf(boot(FILE, { protocol: "file:" })), ["visa", "mc", "apple", "mada", "stc", "paypal", "cash"], "opened as a file: all seven channels");
  eq(keysOf(boot(FILE, { protocol: "https:" })), ["visa", "mc", "cash"], "with a server that has not said otherwise: cards and cash only");
  const demo = fs.readFileSync(new URL("../../store.html", import.meta.url).pathname, "utf8"); if (!demo.includes('const M={card:true,apple:true,mada:true,stc:true,paypal:true};')) fail("the demo page should show every channel"); }
// the cart badge: hidden when empty, shows the number otherwise, in every language; the word stays for screen readers
for (const [lang, code, word] of [["en-US", "en", "Cart"], ["fr-FR", "fr", "Panier"], ["ar-EG", "ar", "السلة"]]) { const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx);
  run("cart={};renderCart()"); if (run("$('#cnt').hidden") !== true) fail(code + " empty cart: the badge is hidden"); run('cart={"15":2,"16":1};renderCart()'); if (run("$('#cnt').hidden") !== false || String(run("$('#cnt').textContent")) !== "3") fail(code + " badge shows the number of items: " + run("$('#cnt').textContent"));
  run("L=" + JSON.stringify(code) + ";applyLang()"); if (run("document.querySelector('[data-i=cart]')") && !run("t('cart')").includes(word)) fail(code + " the hidden word follows the language"); }
{ const css = fs.readFileSync(FILE, "utf8").split("<style>")[1].split("</style>")[0]; if (!/\.cartbtn\{position:relative;display:grid;place-items:center;width:46px;height:46px/.test(css) || !/\.cartbtn \.sr\{position:absolute/.test(css) || /\.cartbtn \[data-i=cart\]\{display:none\}/.test(css)) fail("cart icon button styles"); }

// ---- filter chips and the sort dropdown
for (const [lang, code] of [["en-US", "en"], ["fr-FR", "fr"], ["ar-EG", "ar"]]) {
  const r = boot(FILE, { lang }), run = (c) => vm.runInContext(c, r.ctx), bar = () => run("$('#bar').innerHTML"), names = run("t('sort')"), el = (o) => ({ target: { closest: () => o } });
  run("{const s=new Set(),m=$('#sortMenu');m.classList={add:c=>s.add(c),remove:c=>s.delete(c),toggle:(c,on)=>{on===undefined?(s.has(c)?s.delete(c):s.add(c)):(on?s.add(c):s.delete(c))},contains:c=>s.has(c)}}"); // the stand-in page's class lists remember nothing, so give the menu one that does
  const html = bar(); if (/<select/.test(html) || /undefined|NaN|&amp;amp;/.test(html)) fail(code + " the sort is a styled dropdown, not a select: " + html.slice(0, 120));
  if (!/<div class="fchips" role="group" aria-label="[^"]+">/.test(html) || (html.match(/class="chip"/g) || []).length !== run("CATS.length") + 1) fail(code + " filter chips");
  if (!html.includes('id="sortBtn" aria-haspopup="listbox" aria-expanded="false"') || !html.includes('role="listbox"') || (html.match(/role="option"/g) || []).length !== 4) fail(code + " sort button and menu");
  for (const [i, v] of ["feat", "lo", "hi", "az"].entries()) if (!html.includes(`data-s="${v}" aria-selected="${v === "feat"}">${names[i]}`)) fail(`${code} sort option ${v}: ${names[i]}`);
  if (!html.includes(`<b id="sortCur">${names[0]}</b>`) || !html.includes(`aria-label="${run("t('sortA')")}: ${names[0]}"`)) fail(code + " the button shows the current choice");
  const names_ = run("CATS.map(c=>catName(c.id))"); for (const n of names_) if (!html.includes(`>${n}</button>`)) fail(code + " category name shown once-escaped: " + n);
  // opening, choosing, closing
  run("sortMenu(true)"); if (run("$('#sortMenu').classList.contains('on')") !== true) fail(code + " the menu opens");
  run("sortClick")(el({ id: "sortBtn", dataset: {} })); if (run("$('#sortMenu').classList.contains('on')") !== false) fail(code + " the button toggles the menu");
  run("sortMenu(true)"); run("sortClick")(el({ dataset: { s: "lo" } })); if (run("sort") !== "lo" || !bar().includes('data-s="lo" aria-selected="true"') || !bar().includes(`<b id="sortCur">${names[1]}</b>`)) fail(code + " choosing 'low to high' updates the button and the menu");
  const ids = () => [...run("$('#grid').innerHTML").matchAll(/data-v="(\d+)"/g)].map((m) => Number(m[1])); const exp = (cmp) => run("P.filter(p=>cat==='All'||p.c===cat)").map((p) => p).sort(cmp).map((p) => p.id);
  const prices = ids().map((id) => run(`lpc(P.find(p=>p.id===${id}),CURR)`)); if (prices.some((x, i) => i && x < prices[i - 1])) fail(code + " low to high really sorts the cards: " + prices.slice(0, 6));
  run("sortClick")(el({ dataset: { s: "hi" } })); const hi = ids().map((id) => run(`lpc(P.find(p=>p.id===${id}),CURR)`)); if (hi.some((x, i) => i && x > hi[i - 1])) fail(code + " high to low really sorts the cards");
  run("sortClick")(el({ dataset: { s: "az" } })); const az = ids().map((id) => run(`pn(P.find(p=>p.id===${id}))`)); const L = { en: "en", fr: "fr", ar: "ar" }[code]; if (az.some((x, i) => i && x.localeCompare(az[i - 1], L) < 0)) fail(code + " A-Z really sorts the cards");
  run("sortMenu(true)"); run("sortClick")(el(null)); if (run("$('#sortMenu').classList.contains('on')") !== false) fail(code + " clicking elsewhere closes the menu");
  run("sort='feat';cat='Toys';bar()"); if (!run("$('#bar').innerHTML").includes('aria-pressed="true" data-c="Toys"') || run("sort") !== "feat") fail(code + " the selected chip");
  run("sort='hi';cat='Toys';bar()"); if (!bar().includes(`<b id="sortCur">${names[2]}</b>`)) fail(code + " the chosen sort survives choosing a category");
}
{ const css = fs.readFileSync(FILE, "utf8").split("<style>")[1].split("</style>")[0]; for (const re of [/\.smenu\{position:absolute;inset-inline-end:0/, /\.smenu\.on\{display:block/, /\.sortbtn\{display:flex;[^}]*white-space:nowrap/, /#bar \.fchips\{flex:1 1 100%;flex-wrap:nowrap;overflow-x:auto/, /\.smenu button\[aria-selected=true\]/]) if (!re.test(css)) fail("missing filter/sort style " + re); }
console.log(bad ? bad + " look checks failed" : "look checks passed");
