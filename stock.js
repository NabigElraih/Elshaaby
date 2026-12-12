// Stock rules, kept free of dependencies so they can be tested on their own.
// A tracked product keeps a number per option combination: key "" when it has no options, otherwise the chosen value
// positions joined by dots, e.g. "0.2" = first value of the first option, third value of the second option.
const bad = (m, extra) => Object.assign(new Error(m), { status: 400, ...extra });
export const stockKey = (line) => (line.sel || []).join(".");

// Refuses an order that asks for more than is in stock.
export function checkStock(lines, products) {
  for (const l of lines) {
    const p = products[l.id];
    if (!p?.tracked) continue;
    const have = p.stock?.[stockKey(l)] ?? 0;
    if (l.qty > have) throw bad(`Only ${have} of "${p.name}" left.`, { code: "stock", left: have, item: p.name });
  }
}

// Returns a new catalog with stock taken away (sign -1, when an order is placed) or given back (sign +1).
export function adjustStock(catalog, lines, sign) {
  const products = catalog.products.map((p) => {
    const mine = lines.filter((l) => l.id === p.id);
    if (!p.tracked || !mine.length) return p;
    const stock = { ...p.stock };
    for (const l of mine) { const k = stockKey(l); stock[k] = Math.max(0, (stock[k] ?? 0) + sign * l.qty); }
    return { ...p, stock };
  });
  return { ...catalog, products };
}
