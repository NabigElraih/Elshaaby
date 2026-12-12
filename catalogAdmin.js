// Validation for the admin catalog editor (categories and products). No dependencies, so it is easy to test.
import { SHAPES } from "./seed.js";
const bad = (m) => Object.assign(new Error(m), { status: 400 });
export { SHAPES };

// What kind of picture is this? Looks at the first bytes of the file, never at its name or declared type.
export function detectImageType(b) {
  if (!b || b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}
const IMG_RE = /^(https:\/\/[^\s"'<>\\]{1,480}|\/uploads\/[a-f0-9]{24}\.(jpg|png|webp))$/;

// Option groups such as Size or Color. Values are typed as comma-separated lists, one list per language.
export function cleanOptions(arr) {
  if (arr == null || arr === "") return [];
  if (!Array.isArray(arr) || arr.length > 3) throw bad("A product can have up to 3 option groups.");
  return arr.map((g) => {
    const name = text3(g?.name, "option name", 40, true);
    const split = (s) => String(s ?? "").split(/[,،\n]/).map((x) => x.trim().slice(0, 40)).filter(Boolean);
    const en = split(g?.values?.en);
    if (!en.length) throw bad(`Enter the values for "${name.en}" in English, separated by commas.`);
    if (en.length > 20) throw bad("An option can have at most 20 values.");
    const fr = split(g?.values?.fr), ar = split(g?.values?.ar);
    for (const [l, v] of [["French", fr], ["Arabic", ar]]) if (v.length && v.length !== en.length) throw bad(`The ${l} values for "${name.en}" need the same number of items as the English ones (${en.length}).`);
    // optional price changes, one number per value, in the same order (USD, and fixed SDG pounds)
    const nums = (s, label, max) => { const list = String(s ?? "").split(/[,،\n]/).map((x) => x.trim()).filter((x) => x !== ""); if (!list.length) return en.map(() => 0);
      if (list.length !== en.length) throw bad(`The ${label} price changes for "${name.en}" need one number per value (${en.length}), or leave them empty.`);
      return list.map((x) => { const n = Number(x); if (!Number.isFinite(n) || Math.abs(n) > max) throw bad(`"${x}" is not a valid price change for "${name.en}".`); return n; }); };
    const usd = nums(g?.usd, "US dollar", 100000), sdg = nums(g?.sdg, "Sudanese pound", 1e10);
    return { name, values: en.map((e, i) => ({ en: e, fr: fr[i] || e, ar: ar[i] || e, ...(usd[i] ? { usd: Math.round(usd[i] * 100) / 100 } : {}), ...(sdg[i] ? { sdg: Math.round(sdg[i]) } : {}) })) };
  });
}

// Every combination of option values, as stock keys ("" when the product has no options).
export function combosOf(options = []) {
  let out = [[]];
  for (const g of options) out = out.flatMap((c) => g.values.map((_, i) => [...c, i]));
  return out.map((c) => c.join("."));
}
export function comboLabel(options = [], key = "") {
  if (!options.length) return "this product";
  return key.split(".").map((v, i) => `${options[i].name.en}: ${options[i].values[+v].en}`).join(", ");
}

const LANGS = ["en", "fr", "ar"];
// {en, fr, ar} text. French and Arabic fall back to the English text when left empty.
function text3(o, label, max, required) {
  const out = {};
  for (const l of LANGS) out[l] = String(o?.[l] ?? "").trim().slice(0, max);
  if (required && !out.en) throw bad(`Enter the ${label} in English.`);
  for (const l of ["fr", "ar"]) if (!out[l]) out[l] = out.en;
  return out;
}
const slug = (s) => String(s).replace(/[^A-Za-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("").slice(0, 24) || "Category";

export function cleanProduct(b = {}, categories = []) {
  const cat = String(b.cat || "");
  if (!categories.some((c) => c.id === cat)) throw bad("Choose a category.");
  const usd = Number(b.usd); if (!(usd > 0 && usd < 1e6)) throw bad("Enter the price in US dollars.");
  const sdg = Math.round(Number(b.sdg)); if (!(sdg > 0 && sdg < 1e11)) throw bad("Enter the fixed price in Sudanese pounds.");
  const images = [...new Set([...(Array.isArray(b.images) ? b.images : []), ...(b.img ? [b.img] : [])].map((s) => String(s).trim()).filter(Boolean))];
  if (images.length > 5) throw bad("Add at most 5 photos.");
  if (images.some((u) => !IMG_RE.test(u))) throw bad("A photo must be an uploaded photo or an address that starts with https:// and has no spaces.");
  const options = cleanOptions(b.options);
  // a price change must never push a price to zero or below
  const low = (f) => options.reduce((s, g) => s + Math.min(...g.values.map((v) => v[f] || 0)), 0);
  if (usd + low("usd") <= 0) throw bad("A price change would make the US dollar price zero or less.");
  if (sdg + low("sdg") <= 0) throw bad("A price change would make the Sudanese pound price zero or less.");
  const rec = {
    cat, usd: Math.round(usd * 100) / 100, sdg,
    type: SHAPES.includes(b.type) ? b.type : "box",
    col: /^#[0-9a-fA-F]{6}$/.test(String(b.col)) ? String(b.col) : "#374675",
    hidden: !!b.hidden,
    name: text3(b.name, "name", 120, true), desc: text3(b.desc, "description", 600, false), spec: text3(b.spec, "short detail", 80, false),
  };
  if (cat === "Fashion" && ["Men", "Women", "Kids"].includes(b.g)) rec.g = b.g;
  if (images.length) { rec.images = images; rec.img = images[0]; }
  if (options.length) rec.options = options;
  if (b.tracked) { // stock counting: one whole number per option combination
    const keys = combosOf(options);
    if (keys.length > 100) throw bad("There are too many option combinations to count stock for (the limit is 100). Use fewer values or turn stock counting off.");
    const stock = {};
    for (const k of keys) { const v = Number(b.stock?.[k]); if (b.stock?.[k] === "" || !Number.isInteger(v) || v < 0 || v > 1e6) throw bad(`Enter the stock for ${comboLabel(options, k)} as a whole number (0 or more). If you changed the options, press "Update the list" first.`); stock[k] = v; }
    rec.tracked = true; rec.stock = stock;
  }
  return rec;
}

// Replaces the whole category list. Existing ids are kept; new categories get a unique id made from their English name.
export function buildCategories(list, catalog) {
  if (!Array.isArray(list) || !list.length || list.length > 40) throw bad("Add at least one category.");
  const known = new Set(catalog.categories.map((c) => c.id)), used = new Set(), out = [];
  for (const it of list) {
    const names = text3(it?.names, "category name", 60, true);
    let id = known.has(it?.id) ? it.id : null;
    if (!id) { const base = slug(names.en); id = base; let i = 2; while (known.has(id) || used.has(id)) id = base + i++; }
    if (used.has(id)) throw bad("A category appears twice.");
    used.add(id); out.push({ id, names });
  }
  for (const c of catalog.categories) {
    if (!used.has(c.id) && catalog.products.some((p) => p.cat === c.id)) throw bad(`"${c.names.en}" still has products. Move or delete them first.`);
  }
  return out;
}
export const nextId = (products) => Math.max(99, ...products.map((p) => p.id)) + 1;
