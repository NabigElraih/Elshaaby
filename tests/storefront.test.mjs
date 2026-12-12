// Runs the storefront's whole script against a stand-in page (no browser needed) and checks what it renders.
import fs from "node:fs"; import vm from "node:vm";
const FILE = new URL("../public/index.html", import.meta.url).pathname;
export function boot(file, { lang = "en-US", protocol = "https:", search = "", fetchImpl, globals = {} } = {}) {
  const js = fs.readFileSync(file, "utf8").match(/<script>([\s\S]*)<\/script>/)[1], els = {}, logs = [], store = {};
  const el = (id) => els[id] || (els[id] = { id, innerHTML: "", textContent: "", value: "", hidden: false, dataset: {}, style: {}, disabled: false, checked: false, className: "",
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, setAttribute() {}, getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, insertAdjacentHTML() {}, closest() { return null; }, focus() {} });
  const ctx = { FormData: class { constructor(f) { this.m = new Map(Object.entries((f && f.__fields) || {})); } get(k) { return this.m.get(k) ?? null; } [Symbol.iterator]() { return this.m.entries(); } }, console: { log: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push("ERR " + a.join(" ")) }, Intl, URLSearchParams, JSON, Math, Object, Array, String, Number, Date, Promise, parseInt, parseFloat, isNaN, setTimeout: () => 0, clearTimeout() {}, clearInterval() {}, setInterval: () => 0,
    document: { querySelector: (s) => el(s), querySelectorAll: () => [], documentElement: { classList: { add() {}, remove() {}, contains: () => false }, dataset: {}, lang: "", dir: "" }, addEventListener() {}, title: "", createElement: () => el("x") },
    navigator: { language: lang }, location: { protocol, search, pathname: "/", href: "" }, history: { replaceState() {} }, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, fetch: (u, o) => { logs.push("fetch " + u); return fetchImpl ? fetchImpl(u, o) : Promise.reject(new TypeError("Failed to fetch")); }, confirm: () => true };
  Object.assign(ctx, globals); ctx.window = ctx; vm.createContext(ctx); let error = null; try { vm.runInContext(js, ctx); } catch (e) { error = e; }
  return { ctx, els, logs, error };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
  for (const [lang, code] of [["en-US", "en"], ["fr-FR", "fr"], ["ar-EG", "ar"]]) for (const protocol of ["file:", "https:"]) {
    const r = boot(FILE, { lang, protocol }), name = `${code} ${protocol}`;
    if (r.error) fail(name + " script error: " + r.error.message);
    const menu = (r.els["#curMenu"]?.innerHTML || "").replace(/<[^>]+>/g, "|");
    if (!/SDG/.test(menu) || /undefined/.test(menu)) fail(name + " currency menu: " + menu);
    for (const [id, e] of Object.entries(r.els)) for (const v of [e.innerHTML, e.textContent]) if (typeof v === "string" && /undefined|NaN|\[object/.test(v)) { fail(name + " " + id + " -> " + v.slice(0, 80)); break; }
    const fetched = r.logs.filter((l) => l.startsWith("fetch ")).join(",");
    if (protocol === "file:" && fetched) fail(name + " fetched while opened as a file: " + fetched);
    if (protocol === "https:" && !(fetched.includes("/api/config") && fetched.includes("/api/catalog"))) fail(name + " did not ask the server for config/catalog");
    if (r.logs.some((l) => l.startsWith("ERR"))) fail(name + " console errors");
    if (protocol !== "https:") continue;
    const brand = vm.runInContext("t('brand')", r.ctx), title = vm.runInContext("document.title", r.ctx), want = code === "ar" ? "الشعبى" : "Elshaaby";
    if (brand !== want || !title.startsWith(want + " – ")) fail(`${name} store name: logo "${brand}", tab title "${title}", expected "${want}"`);
    if (code !== "ar" && /[\u0600-\u06FF]/.test(brand + title)) fail(name + " Arabic letters in a non-Arabic name");
    const g = r.els["#grid"].innerHTML, c = (re) => (g.match(re) || []).length, disabled = c(/class="add" disabled/g), total = 43 - disabled;
    const open = c(/class="add(?: ico)?" data-v=/g), ico = c(/class="add ico" data-v=/g), direct = c(/data-a="\d+"/g), txt = c(/class="add" data-v="\d+">[^<]/g);
    if (!(direct === 0 && open === total && (code === "ar" ? ico === 0 && txt === total : ico === total && txt === 0))) fail(name + ` card buttons: open ${open}/${total}, icons ${ico}, direct-add ${direct}, text ${txt}`);
    const lab = (id) => (g.match(new RegExp(`class="add ico" data-v="${id}" aria-label="([^"]*)"`)) || [])[1], word = (id) => (g.match(new RegExp(`class="add" data-v="${id}">([^<]*)`)) || [])[1];
    if ((lab(15) || word(15)) !== (code === "en" ? "View" : code === "fr" ? "Voir" : "عرض") || (lab(2) || word(2)) !== (lab(15) || word(15))) fail(name + " card button label");
    const plain = vm.runInContext("view(15);$('#mbox').innerHTML", r.ctx), opts = vm.runInContext("view(2);$('#mbox').innerHTML", r.ctx);
    if (!(/class="primary" data-a="15" data-close/.test(plain) && !/id="addv"/.test(plain))) fail(name + " window of a plain product");
    if (!(/id="addv"/.test(opts) && /fieldset class="optg"/.test(opts) && /disabled/.test(opts))) fail(name + " window of a product with options");
  }
  // products sold by a merchant say so in the product window, in every language, with the name made safe
  for (const [lang, code, word] of [["en-US", "en", "Sold by"], ["fr-FR", "fr", "Vendu par"], ["ar-EG", "ar", "يبيعه"]]) {
    const r = boot(FILE, { lang, protocol: "https:" });
    const html = vm.runInContext(`setCatalog({categories:[{id:"Toys",names:{en:"Toys",fr:"J",ar:"ل"}}],products:[{id:100,cat:"Toys",usd:10,sdg:80000,type:"box",col:"#374675",name:{en:"Puzzle",fr:"Puzzle",ar:"Puzzle"},desc:{en:"d",fr:"d",ar:"d"},spec:{en:"",fr:"",ar:""},merchant:{id:"m_1",name:"Nile <b>Crafts</b>"}},{id:101,cat:"Toys",usd:5,sdg:50000,type:"box",col:"#374675",name:{en:"Ball",fr:"Ball",ar:"Ball"},desc:{en:"d",fr:"d",ar:"d"},spec:{en:"",fr:"",ar:""}}]});view(100);$('#mbox').innerHTML`, r.ctx);
    if (!html.includes(word + " Nile &lt;b&gt;Crafts&lt;/b&gt;") || html.includes("<b>Crafts")) fail(code + " sold-by line: " + (html.match(/class="sub"[^>]*>[^<]*Nile[^<]*/) || [html.slice(0, 80)])[0]);
    if (vm.runInContext("view(101);$('#mbox').innerHTML", r.ctx).includes(word)) fail(code + " store products must not say 'sold by'");
  }
  // merchant-written text is untrusted: nothing a merchant types may become live markup anywhere in the store
  { const EVIL = '<img src=x onerror=alert(1)>', r = boot(FILE, { lang: "en-US", protocol: "https:" });
    const out = vm.runInContext(`setCatalog({categories:[{id:"Toys",names:{en:"Toys",fr:"J",ar:"ل"}}],products:[{id:100,cat:"Toys",usd:10,sdg:80000,type:"box",col:"#374675",name:{en:${JSON.stringify(EVIL + '"Q"')},fr:"x",ar:"x"},desc:{en:${JSON.stringify("<script>alert(2)</script>")},fr:"x",ar:"x"},spec:{en:${JSON.stringify("<b>S</b>")},fr:"x",ar:"x"},options:[{name:{en:${JSON.stringify("<i>Size</i>")},fr:"x",ar:"x"},values:[{en:${JSON.stringify("<u>S</u>")},fr:"x",ar:"x"}]}],merchant:{id:"m",name:${JSON.stringify("<svg onload=1>")}},images:["https://cdn.example.com/a.jpg"]}]});cart={"100|0":1};bar();grid();renderCart();lineHtml?0:0;view(100);[$('#grid').innerHTML,$('#bar').innerHTML,$('#lines').innerHTML,$('#mbox').innerHTML].join("")`, r.ctx);
    if (/<img src=x|<script>|<b>S<|<i>Size|<u>S<|<svg onload/.test(out)) fail("merchant text became markup: " + (out.match(/.{0,30}(<img src=x|<script>|<b>S<|<i>Size|<u>S<|<svg onload).{0,30}/) || [""])[0]);
    if (!/&lt;img src=x onerror=alert\(1\)&gt;/.test(out)) fail("the merchant's product name should still be shown, as text"); }
  { const css = fs.readFileSync(FILE, "utf8"); // every language shows the logo at the same size: 2rem, and 1.6rem on phones
    if (/html\[lang=ar\] \.logo\{font-size/.test(css)) fail("the Arabic logo should not have its own size");
    if (!/\.logo\{font:700 2rem\/1 /.test(css) || !/\.logo\{font-size:1\.6rem\}/.test(css)) fail("logo sizes should be 2rem and 1.6rem on phones"); }
  console.log(bad ? bad + " storefront checks failed" : "storefront checks passed");
}
