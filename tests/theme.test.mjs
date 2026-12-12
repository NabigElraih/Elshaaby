// Themes: every theme file is complete and readable (WCAG AA), the applied theme matches its file on every page,
// applying a theme twice changes nothing, and the storefront uses theme colours instead of fixed ones.
import fs from "node:fs"; import path from "node:path";
import { parseTheme, applyToStore, applyToPanel, applyToEmail } from "../themes/apply-theme.mjs";
const root = new URL("..", import.meta.url).pathname, read = (f) => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const fail = (m) => { bad++; console.log("FAIL", m); };
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const PAIRS = [["ink", "bg", 7], ["ink", "surface", 7], ["muted", "bg", 4.5], ["muted", "surface", 4.5], ["ink", "tile", 4.5], ["brand-text", "surface", 4.5], ["brand-text", "bg", 4.5], ["cta-ink", "cta1", 4.5], ["cta-ink", "cta2", 4.5], ["accent-ink", "accent", 4.5], ["burgundy", "surface", 4.5]];

// ---- every theme file: complete, and readable in each of its modes
const names = fs.readdirSync(path.join(root, "themes")).filter((f) => f.endsWith(".css")).map((f) => f.slice(0, -4));
if (names.length < 6) fail("expected the six theme files, found " + names.join(", "));
const themes = {};
for (const n of names) { let th; try { th = parseTheme(read(`themes/${n}.css`)); } catch (e) { fail(`${n}: ${e.message}`); continue; } themes[n] = th;
  for (const [mode, v] of [["light", th.light], ["dark", th.dark]]) for (const [fg, bg, min] of PAIRS) { const r = ratio(v[fg], v[bg]); if (r < min) fail(`${n} ${mode}: ${fg} ${v[fg]} on ${bg} ${v[bg]} is ${r.toFixed(2)}:1, needs ${min}`); }
  if (!th.font) fail(n + ": missing the google-fonts line"); }

// ---- the applied theme: exactly one theme file matches the storefront, and every page and the emails agree with it
const idx = read("public/index.html"), applied = Object.keys(themes).filter((n) => applyToStore(idx, themes[n]) === idx);
if (applied.length !== 1) fail("the storefront should match exactly one theme file, matches: " + (applied.join(", ") || "none"));
else { const th = themes[applied[0]];
  if (applyToPanel(read("public/admin.html"), th) !== read("public/admin.html")) fail(`admin page does not match ${applied[0]}`);
  if (applyToPanel(read("public/merchant.html"), th) !== read("public/merchant.html")) fail(`merchant page does not match ${applied[0]}`);
  const src = read("themes/emailTemplates.src.js"); if (applyToEmail(src, th) !== read("emailTemplates.js")) fail(`emails do not match ${applied[0]}`);
  const demo = path.join(root, "..", "store.html"); if (fs.existsSync(demo) && applyToStore(fs.readFileSync(demo, "utf8"), th) !== fs.readFileSync(demo, "utf8")) fail("the preview page does not match " + applied[0]);
  if (!/Poppins|[A-Z]/.test(th.font)) fail("font"); console.log("applied theme:", applied[0]); }
// a different theme really does change the colours everywhere (and swapping back restores them exactly)
if (applied.length === 1) for (const other of Object.keys(themes).filter((n) => n !== applied[0])) { const t2 = applyToStore(idx, themes[other]); if (t2 === idx || !t2.includes(themes[other].light.bg) || applyToStore(t2, themes[applied[0]]) !== idx) fail("switching to " + other + " and back must be exact"); const e2 = applyToEmail(read("themes/emailTemplates.src.js"), themes[other]); if (/@@/.test(e2) || !e2.includes(themes[other].light.cta1) || !e2.includes(themes[other].light.bg)) fail("emails for " + other)}

// ---- the storefront uses theme colours, not fixed ones; the design pieces are there
const css = idx.split("<style>")[1].split("</style>")[0].replace(/:root(?::not\(\[data-theme="light"\]\)|\[data-theme="dark"\])?\{--bg[\s\S]*?color-scheme:(?:dark|light)/g, "");
const fixed = [...new Set((css.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).map((h) => h.toUpperCase()))].filter((h) => !["#FFF", "#FFFFFF", "#000", "#2E7D4F", "#C0392B", "#F0B43C"].includes(h));
if (fixed.length) fail("fixed colours in the storefront styles (use theme variables): " + fixed.join(", "));
for (const [re, what] of [[/id="car"/, "the hero carousel"], [/class="noimg"/, "the no-image placeholder"], [/\.card\{background:linear-gradient\(145deg,var\(--c1\)/, "gradient glass cards"], [/backdrop-filter:blur\(16px\)/, "card blur"], [/\.marquee\{direction:ltr;background:var\(--gloss\)/, "the scrolling bar using the theme"]]) if (!re.test(idx)) fail("storefront is missing " + what);
if (/const SH=|function artG/.test(idx)) fail("the old drawn product pictures should be gone");
// every colour variable that is used is defined
for (const f of ["public/index.html", "public/admin.html", "public/merchant.html"]) { const t = read(f), defined = new Set([...t.matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1])), used = new Set([...t.matchAll(/var\(--([\w-]+)\s*[,)]/g)].map((m) => m[1])), missing = [...used].filter((u) => !defined.has(u)); if (missing.length) fail(`${f} uses variables it never defines: ${missing.join(", ")}`); }
console.log(bad ? bad + " theme checks failed" : "theme checks passed");
