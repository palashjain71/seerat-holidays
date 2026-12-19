// Switch the site to its real domain in one go.
//   node scripts/set-domain.mjs https://www.yourdomain.com
// Replaces the old domain in site.config.json and the source pages. sitemap, robots.txt, llms.txt
// and article pages are generated from site.config.json on the next build.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const next = (process.argv[2] || "").replace(/\/$/, "");
if (!/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(next)) {
  console.error("Usage: node scripts/set-domain.mjs https://www.yourdomain.com");
  process.exit(1);
}

const configPath = path.join(root, "site.config.json");
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const prev = config.siteUrl.replace(/\/$/, "");
if (prev === next) { console.log(`Already using ${next}`); process.exit(0); }

const skip = new Set(["dist", "scripts", "functions", "deploy", "content", "node_modules", ".git", ".wrangler"]);
let changed = 0;
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (!skip.has(entry.name)) walk(full); continue; }
    if (!/\.(html|xml|txt|json)$/.test(entry.name)) continue;
    const text = fs.readFileSync(full, "utf8");
    if (text.includes(prev)) {
      fs.writeFileSync(full, text.split(prev).join(next));
      changed++;
      console.log("updated", path.relative(root, full));
    }
  }
})(root);

console.log(`\n${prev} -> ${next} in ${changed} files.`);
