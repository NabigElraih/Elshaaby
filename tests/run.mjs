// Runs every test file and fails if any of them does.  Use: npm test
import { readdirSync } from "node:fs"; import { spawnSync } from "node:child_process";
const dir = new URL(".", import.meta.url).pathname; let failed = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".test.mjs")).sort()) {
  const r = spawnSync(process.execPath, [dir + f], { encoding: "utf8" }), out = (r.stdout + r.stderr).split("\n").filter((l) => l && !l.startsWith("[audit]")).join("\n");
  const bad = r.status !== 0 || /FAIL|[1-9]\d* (?:storefront|merchant page|admin page) checks failed|[1-9]\d* failed/.test(out);
  console.log((bad ? "✗ " : "✓ ") + f.padEnd(28) + (out.split("\n").filter((l) => /passed|failed/i.test(l)).pop() || "")); if (bad) { failed++; console.log(out.split("\n").slice(0, 12).map((l) => "    " + l).join("\n")); }
}
console.log(failed ? `\n${failed} test file(s) failed` : "\nAll tests passed"); process.exit(failed ? 1 : 0);
