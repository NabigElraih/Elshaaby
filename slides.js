// The hero carousel at the top of the store. Slides are stored in data/slides.json and edited from the admin ("Carousel").
import crypto from "node:crypto";
const bad = (m) => Object.assign(new Error(m), { status: 400 });
export const MAX_SLIDES = 8, LANGS = ["en", "fr", "ar"];
const D = [
  ["s1", ["New season", "Nouvelle saison", "موسم جديد"], ["Bold color, easy fits", "Des couleurs audacieuses, des coupes faciles", "ألوان جريئة وقصّات مريحة"], ["Oversized tees, cargo pants and puffer jackets in this season’s brightest shades.", "T-shirts oversize, pantalons cargo et doudounes dans les teintes les plus vives de la saison.", "تيشيرتات واسعة وبناطيل كارجو وجاكيتات منفوخة بأزهى ألوان الموسم."]],
  ["s2", ["Street edit", "Streetwear", "إطلالة الشارع"], ["Sneaker drop is live", "La sortie des baskets est là", "وصلت أحذية السنيكرز"], ["Chunky soles and fresh colorways that go with everything.", "Semelles épaisses et nouveaux coloris qui vont avec tout.", "نعال سميكة وألوان جديدة تناسب كل شيء."]],
  ["s3", ["Summer ready", "Prêt pour l’été", "جاهزة للصيف"], ["Dresses that move", "Des robes qui bougent", "فساتين تتحرك معك"], ["Light fabrics, vivid prints and styles for every plan.", "Tissus légers, imprimés éclatants et looks pour tous les programmes.", "أقمشة خفيفة وطبعات زاهية وتصاميم لكل مناسبة."]],
  ["s4", ["Denim days", "Journées denim", "أيام الدنيم"], ["Layer it up", "Superposez", "طبقات بأناقة"], ["Trucker jackets, wide-leg jeans and the accessories to finish the look.", "Vestes en jean, jeans larges et les accessoires pour finir le look.", "جاكيتات دنيم وبناطيل واسعة وإكسسوارات تكمل الإطلالة."]],
  ["s5", ["Finishing touches", "Dernières touches", "لمسات أخيرة"], ["Bags and shades", "Sacs et lunettes", "حقائب ونظارات"], ["Crossbody minis, tinted sunglasses and small things that make the outfit.", "Mini sacs bandoulière, lunettes teintées et les petits détails qui font la tenue.", "حقائب كروس صغيرة ونظارات ملوّنة وتفاصيل صغيرة تصنع الفرق."]],
];
const tx = (a) => ({ en: a[0], fr: a[1], ar: a[2] });
export const DEFAULTS = { secs: 5.5, slides: D.map(([id, k, t, p]) => ({ id, on: true, kicker: tx(k), title: tx(t), text: tx(p), cta: tx(["", "", ""]), link: { type: "all" }, img: "" })) };

const LIMIT = { kicker: 40, title: 80, text: 220, cta: 30 }, NAME = { kicker: "small label", title: "headline", text: "description", cta: "button text" };
const clean = (v) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
// ctx: { categoryIds:Set, productIds:Set, imgOk(url):boolean }
export function cleanSlides(body, ctx) {
  const secs = Number(body?.secs ?? DEFAULTS.secs); if (!(secs >= 3 && secs <= 15)) throw bad("Choose between 3 and 15 seconds per slide.");
  const list = body?.slides; if (!Array.isArray(list)) throw bad("The slides are missing."); if (list.length > MAX_SLIDES) throw bad(`Add at most ${MAX_SLIDES} slides.`);
  const seen = new Set();
  const slides = list.map((s, i) => { const n = i + 1; s = s && typeof s === "object" ? s : {};
    let id = /^[\w-]{1,24}$/.test(String(s.id ?? "")) ? String(s.id) : "s" + crypto.randomBytes(4).toString("hex"); while (seen.has(id)) id += "x"; seen.add(id);
    const out = { id, on: s.on === true };
    for (const f of ["kicker", "title", "text", "cta"]) { out[f] = {}; for (const l of LANGS) { const v = clean(s[f]?.[l]); if (v.length > LIMIT[f]) throw bad(`Slide ${n}: the ${NAME[f]} is too long (${LIMIT[f]} characters at most).`); out[f][l] = v; } }
    if (!out.title.en) throw bad(`Slide ${n} needs an English headline.`);
    const ty = s.link?.type; out.link = { type: "all" };
    if (ty === "category") { const v = clean(s.link.value); if (!ctx.categoryIds.has(v)) throw bad(`Slide ${n}: choose a category that exists.`); out.link = { type: "category", value: v }; }
    else if (ty === "product") { const v = Number(s.link.value); if (!Number.isInteger(v) || !ctx.productIds.has(v)) throw bad(`Slide ${n}: choose a product that exists.`); out.link = { type: "product", value: v }; }
    const img = clean(s.img); if (img && !(/^\/uploads\/[\w.-]+$/.test(img) && ctx.imgOk(img))) throw bad(`Slide ${n}: the photo is missing. Upload it again.`);
    out.img = img; return out; });
  return { secs: Math.round(secs * 10) / 10, slides };
}
// What shoppers get: only active slides, and a link or photo that no longer works quietly becomes "all products" / the colourful background.
export function publicSlides(data, ctx) {
  return { secs: data.secs, slides: data.slides.filter((s) => s.on).map((s) => { const l = s.link || {}; const ok = (l.type === "category" && ctx.categoryIds.has(l.value)) || (l.type === "product" && ctx.productIds.has(l.value));
    return { id: s.id, kicker: s.kicker, title: s.title, text: s.text, cta: s.cta, link: ok ? { type: l.type, value: l.value } : { type: "all" }, img: s.img && ctx.imgOk(s.img) ? s.img : "" }; }) };
}
