// A stand-in browser page, so the admin and merchant pages' scripts can run in tests without a browser.
import fs from "node:fs"; import vm from "node:vm";
export const tick = () => new Promise((r) => setImmediate(r));
export const settle = async () => { for (let i = 0; i < 14; i++) await tick(); };
// `api` maps "METHOD /path" (the part after /api/merchant or /api/admin) to a reply object or a function of the request body.
export function bootPage(file, api) {
  const html = fs.readFileSync(file, "utf8"), shared = [...html.matchAll(/<script src="\/?([\w.-]+\.js)"><\/script>/g)].map((m) => fs.readFileSync(new URL("../public/" + m[1], import.meta.url), "utf8")).join("\n"), js = shared + "\n" + html.match(/<script>([\s\S]*)<\/script>/)[1], els = {}, calls = [], bodies = {}; // scripts the page loads from the store (like the dashboard drawing code) are loaded too
  const el = (id) => els[id] || (els[id] = { id, innerHTML: "", textContent: "", value: "", hidden: false, dataset: {}, style: {}, disabled: false, checked: false, className: "",
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, setAttribute(k, v) { this["attr:" + k] = v; }, getAttribute() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, insertAdjacentHTML() {}, closest() { return null; }, focus() {} });
  const ctx = { console, Intl, URLSearchParams, JSON, Math, Object, Array, String, Number, Date, Promise, Buffer, parseInt, parseFloat, isNaN, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, structuredClone,
    location: { origin: "https://shop.example", protocol: "https:" }, document: { querySelector: (s) => el(s), querySelectorAll: () => [], addEventListener() {}, createElement: () => el("x") }, confirm: () => true, createImageBitmap: async () => ({ width: 10, height: 10 }),
    fetch: async (url, opts = {}) => { const method = opts.method || "GET", key = method + " " + url.replace(/^\/api\/(merchant|admin)/, ""); calls.push(key); const body = opts.body && typeof opts.body === "string" ? JSON.parse(opts.body) : undefined; bodies[key] = body;
      const h = api[key]; if (!h) return { status: 404, ok: false, json: async () => ({ error: "no mock for " + key }) }; const r = typeof h === "function" ? h(body) : h; const status = r.status || 200; return { status, ok: status < 400, json: async () => r.body ?? r }; } };
  ctx.window = ctx; vm.createContext(ctx); let error = null; try { vm.runInContext(js, ctx); } catch (e) { error = e; }
  return { ctx, els, calls, bodies, error, run: (code) => vm.runInContext(code, ctx) };
}
// pretend the user clicked a button with this id and/or data attributes
export const click = (id, dataset = {}) => ({ target: { closest: () => ({ id, dataset, closest: () => null }) } });
