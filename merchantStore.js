// A small JSON-file store for merchants and the money ledger (swap for a real database in production).
import fs from "node:fs";
import path from "node:path";
export function makeStore(dir) {
  const FILE = path.join(dir, "data", "merchants.json");
  const read = () => { try { const j = JSON.parse(fs.readFileSync(FILE, "utf8")); return { merchants: j.merchants || [], ledger: j.ledger || [] }; } catch { return { merchants: [], ledger: [] }; } };
  const write = (d) => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); const tmp = FILE + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(d, null, 2)); fs.renameSync(tmp, FILE); };
  const byId = () => Object.fromEntries(read().merchants.map((m) => [m.id, m]));
  return { read, write, byId };
}
