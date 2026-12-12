// Source of the customer emails. The @@colour@@ markers are filled in by themes/apply-theme.mjs, which writes ../emailTemplates.js. Edit THIS file, then run the tool again.
// Pure functions (no dependencies) that build the customer emails in English, French and Arabic.
const S = {
  en: { brand: "Elshaaby", subj: "Your Elshaaby order {no} is confirmed", subjCod: "We’ve received your order {no}", hi: "Thank you, {n}!",
    paid: "Your payment was received and we’re getting your order ready. We’ll email you again when it ships.",
    cod: "We’ve received your order. You’ll pay in cash when it arrives, so please have {t} ready.",
    no: "Order number", items: "Your items", sub: "Subtotal", disc: "Discount", ship: "Shipping", free: "Free", tot: "Total",
    to: "Shipping to", dl: "Delivery", std: "Standard delivery (5–7 business days)", exp: "Express delivery (1–2 business days)",
    help: "Questions? Just reply to this email.", helpAt: "Questions? Write to {e}.", foot: "Thanks for shopping with Elshaaby.",
    rSubj: "Your refund for order {no}", rHi: "Your refund is on its way",
    rBody: "We’ve refunded {a} to your original payment method for order {no}. It can take 5–10 business days to appear on your statement." },
  fr: { brand: "Elshaaby", subj: "Votre commande Elshaaby {no} est confirmée", subjCod: "Nous avons bien reçu votre commande {no}", hi: "Merci, {n} !",
    paid: "Votre paiement a bien été reçu et nous préparons votre commande. Nous vous écrirons de nouveau à son expédition.",
    cod: "Nous avons bien reçu votre commande. Vous paierez en espèces à la livraison, prévoyez donc {t}.",
    no: "Numéro de commande", items: "Vos articles", sub: "Sous-total", disc: "Réduction", ship: "Livraison", free: "Offerte", tot: "Total",
    to: "Adresse de livraison", dl: "Mode de livraison", std: "Livraison standard (5 à 7 jours ouvrés)", exp: "Livraison express (1 à 2 jours ouvrés)",
    help: "Une question ? Répondez simplement à cet e-mail.", helpAt: "Une question ? Écrivez-nous à {e}.", foot: "Merci d’avoir choisi Elshaaby.",
    rSubj: "Votre remboursement pour la commande {no}", rHi: "Votre remboursement est en route",
    rBody: "Nous avons remboursé {a} sur votre moyen de paiement d’origine pour la commande {no}. Il peut s’écouler 5 à 10 jours ouvrés avant qu’il apparaisse sur votre relevé." },
  ar: { brand: "الشعبى", subj: "تم تأكيد طلبك {no} من الشعبى", subjCod: "استلمنا طلبك {no}", hi: "شكرًا لك يا {n}!",
    paid: "تم استلام دفعتك ونقوم بتجهيز طلبك. سنراسلك مرة أخرى عند شحنه.",
    cod: "استلمنا طلبك. ستدفع نقدًا عند الاستلام، لذا يرجى تجهيز مبلغ {t}.",
    no: "رقم الطلب", items: "منتجاتك", sub: "المجموع الفرعي", disc: "الخصم", ship: "الشحن", free: "مجاني", tot: "الإجمالي",
    to: "عنوان الشحن", dl: "التوصيل", std: "توصيل عادي (من 5 إلى 7 أيام عمل)", exp: "توصيل سريع (من 1 إلى 2 يوم عمل)",
    help: "لديك سؤال؟ ما عليك سوى الرد على هذه الرسالة.", helpAt: "لديك سؤال؟ راسلنا على {e}.", foot: "شكرًا لتسوقك من الشعبى.",
    rSubj: "استرداد المبلغ للطلب {no}", rHi: "استرداد مبلغك في الطريق",
    rBody: "تم استرداد {a} إلى وسيلة الدفع الأصلية للطلب {no}. قد يستغرق ظهوره في كشف حسابك من 5 إلى 10 أيام عمل." },
};
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const pick = (lang) => S[lang] ? lang : "en";

export function fmt(n, lang = "en", currency = "usd") {
  try { return new Intl.NumberFormat(lang === "ar" ? "ar-u-nu-latn" : lang, { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: Number.isInteger(+n) ? 0 : 2, maximumFractionDigits: 2 }).format(n); }
  catch { return `${currency.toUpperCase()} ${Number(n).toFixed(2)}`; }
}

function shell(lang, title, body, cfg) {
  const rtl = lang === "ar", al = rtl ? "right" : "left", t = S[lang];
  const help = cfg.supportEmail ? fill(t.helpAt, { e: esc(cfg.supportEmail) }) : t.help;
  return `<!DOCTYPE html><html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}"><body style="margin:0;background:@@paper@@;font-family:Arial,Helvetica,sans-serif;color:@@ink@@">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:@@paper@@;background-image:linear-gradient(180deg,@@tile@@,@@paper@@)"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid @@line@@">
<tr><td style="background:@@c1@@;background-image:linear-gradient(90deg,@@c1@@,@@c2@@ 50%,@@c1@@);padding:22px;text-align:center;font:700 28px Georgia,'Times New Roman',serif;letter-spacing:2px;color:@@bandink@@">${esc(t.brand)}</td></tr>
<tr><td style="height:3px;line-height:3px;font-size:0;background:@@c2@@;background-image:linear-gradient(90deg,#FFFFFF,@@c1@@ 50%,#FFFFFF)">&nbsp;</td></tr>
<tr><td style="padding:28px 26px;text-align:${al}"><h1 style="margin:0 0 12px;font:700 26px Georgia,serif">${esc(title)}</h1>${body}
<p style="margin:26px 0 0;color:@@muted@@;font-size:13px">${help}<br>${esc(t.foot)}</p></td></tr></table></td></tr></table></body></html>`;
}

export function buildConfirmation(o, lang, cfg = {}) {
  lang = pick(lang || o.lang); const t = S[lang], cur = o.currency || cfg.currency || "usd", m = (n) => fmt(n, lang, cur), cod = o.status === "cod_pending";
  const first = String(o.name || "").trim().split(" ")[0], c = o.customer || {};
  const addr = [c.name || o.name, c.line1, c.line2, [c.city, c.postal].filter(Boolean).join(" "), c.country].filter(Boolean);
  const row = (a, b, bold) => `<tr><td style="padding:5px 0;${bold ? "font-weight:700;font-size:17px;border-top:1px solid @@line@@;" : "color:@@muted@@;"}">${a}</td><td style="padding:5px 0;text-align:${lang === "ar" ? "left" : "right"};${bold ? "font-weight:700;font-size:17px;border-top:1px solid @@line@@;" : ""}">${b}</td></tr>`;
  const items = (o.items || []).map((i) => row(`${esc(i.qty)} × ${esc(i.name)}${i.variant ? `<br><span style="color:@@muted@@;font-size:12px">${esc(i.variant[lang] || i.variant.en)}</span>` : ""}`, i.total != null ? m(i.total) : "")).join("");
  const totals = [o.subtotal != null ? row(t.sub, m(o.subtotal)) : "", o.discount ? row(t.disc, "−" + m(o.discount)) : "",
    o.shipping != null ? row(t.ship, o.shipping ? m(o.shipping) : t.free) : "", row(t.tot, m(o.total), true)].join("");
  const body = `<p style="margin:0 0 18px;line-height:1.6">${esc(cod ? fill(t.cod, { t: m(o.total) }) : t.paid)}</p>
<p style="margin:0 0 18px;padding:12px 14px;background:@@tile@@"><span style="color:@@muted@@">${esc(t.no)}</span><br><strong style="font-size:18px;letter-spacing:1px">${esc(o.orderNo)}</strong></p>
<h3 style="margin:18px 0 6px;font:700 18px Georgia,serif;color:@@heading@@">${esc(t.items)}</h3>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}${totals}</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px"><tr>
<td valign="top" style="padding-top:12px"><h3 style="margin:0 0 6px;font:700 18px Georgia,serif;color:@@heading@@">${esc(t.to)}</h3><div style="line-height:1.5">${addr.map(esc).join("<br>")}</div></td>
${o.ship ? `<td valign="top" style="padding-top:12px"><h3 style="margin:0 0 6px;font:700 18px Georgia,serif;color:@@heading@@">${esc(t.dl)}</h3><div>${esc(o.ship === "exp" ? t.exp : t.std)}</div></td>` : ""}</tr></table>`;
  const subject = fill(cod ? t.subjCod : t.subj, { no: o.orderNo });
  const text = [fill(t.hi, { n: first }), "", cod ? fill(t.cod, { t: m(o.total) }) : t.paid, "", `${t.no}: ${o.orderNo}`, "",
    ...(o.items || []).map((i) => `${i.qty} x ${i.name}${i.variant ? " (" + (i.variant[lang] || i.variant.en) + ")" : ""}${i.total != null ? "  " + m(i.total) : ""}`), "", `${t.tot}: ${m(o.total)}`, "", t.foot].join("\n");
  return { subject, html: shell(lang, fill(t.hi, { n: esc(first) }), body, cfg), text };
}

export function buildRefund(o, amount, lang, cfg = {}) {
  lang = pick(lang || o.lang); const t = S[lang], a = fmt(amount, lang, o.currency || cfg.currency || "usd");
  const msg = fill(t.rBody, { a, no: o.orderNo });
  return { subject: fill(t.rSubj, { no: o.orderNo }), html: shell(lang, t.rHi, `<p style="margin:0;line-height:1.6">${esc(msg)}</p>`, cfg), text: `${t.rHi}\n\n${msg}\n\n${t.foot}` };
}
