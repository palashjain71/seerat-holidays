// Builds the public site into dist/. Cloudflare Pages runs this on every push.
//
//   node scripts/build.mjs
//
// Inputs:  static pages + assets, templates/, content/articles/*.json (written by the webhook)
// Output:  dist/ with every article page, the articles list, sitemap.xml, robots.txt, llms.txt

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPages } from "./lib/pages.mjs";
import { normalize, articlePath, articlePage, indexPage, sitemap, robots, llmsTxt } from "./lib/core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist");
const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const siteUrl = (process.env.SITE_URL || config.siteUrl).replace(/\/$/, "");

// Only these are published. Source, scripts, functions and content JSON never reach dist/.
const PUBLIC = ["index.html", "about.html", "privacy.html", "404.html", "styles.css", "script.js", "_headers", "_redirects", "images"];
// Search engine ownership files dropped in the project root (Google Search Console, Bing Webmaster Tools, IndexNow keys)
for (const f of fs.readdirSync(root)) {
  if (/^google[0-9a-f]+\.html$/i.test(f) || /^BingSiteAuth\.xml$/i.test(f) || /^[0-9a-f]{32}\.txt$/i.test(f)) PUBLIC.push(f);
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

function copy(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      if (/\.md$/i.test(f)) continue; // notes like images/README.md stay private
      copy(path.join(src, f), path.join(dest, f));
    }
  } else fs.copyFileSync(src, dest);
}
for (const p of PUBLIC) {
  const src = path.join(root, p);
  if (fs.existsSync(src)) copy(src, path.join(out, p));
}

// ---------- articles ----------
const write = (rel, text) => {
  const full = path.join(out, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
};
// Pages share their head, menu, footer and trip form from templates/partials
const { expand, buildTours, destinations } = createPages({ root, siteUrl, config });
const template = (name) => expand(fs.readFileSync(path.join(root, "templates", name), "utf8"), name.startsWith("article") ? "/articles/" : "/tours/");
const articleTemplate = template("article.html");
const indexTemplate = template("articles-index.html");
for (const f of ["index", "about", "privacy", "404"]) write(`${f}.html`, expand(fs.readFileSync(path.join(root, `${f}.html`), "utf8"), f === "index" ? "/" : `/${f}`));
buildTours(write, template);
const contentDir = path.join(root, "content/articles");
const files = fs.existsSync(contentDir) ? fs.readdirSync(contentDir).filter((f) => f.endsWith(".json")) : [];

const list = [];
let skipped = 0;
for (const file of files) {
  try {
    // Stored by the webhook as { slug, published_at, updated_at, payload }
    const stored = JSON.parse(fs.readFileSync(path.join(contentDir, file), "utf8"));
    const a = normalize(stored.payload ?? stored, { defaultAuthor: config.name });
    a.slug = stored.slug || a.slug;
    if (!/^[a-z0-9_-]+$/.test(a.slug)) throw new Error(`bad slug "${a.slug}"`);
    if (stored.published_at) a.date = new Date(stored.published_at);
    a.modified = stored.updated_at ? new Date(stored.updated_at) : a.modified || a.date;
    if (a.modified < a.date) a.modified = a.date;

    // Address chosen by the publisher (if any); "/x/y" is written as x/y.html, "/x/y/" as x/y/index.html
    const fileFor = (p) => (p.endsWith("/") ? `${p.slice(1)}index.html` : `${p.slice(1)}.html`);
    if (a.path && fs.existsSync(path.join(out, fileFor(a.path)))) a.path = ""; // never replace an existing page
    write(fileFor(articlePath(a)), articlePage(a, articleTemplate, { siteUrl, config }));
    list.push({ slug: a.slug, path: a.path, title: a.title, description: a.description, date: a.date.toISOString(), modified: a.modified.toISOString(), cover: a.cover });
  } catch (err) {
    // One broken article must never take the whole site down
    skipped++;
    console.warn(`SKIPPED ${file}: ${err.message}`);
  }
}
list.sort((x, y) => y.date.localeCompare(x.date));

write("articles/index.html", indexPage(list, indexTemplate, siteUrl));
write("sitemap.xml", sitemap(list, siteUrl, ["/tours/", ...destinations.map((d) => `/tours/${d.slug}`)]));
write("robots.txt", robots(siteUrl));
write("llms.txt", llmsTxt(list, siteUrl, config, destinations));

console.log(`Built ${list.length} article(s)${skipped ? `, skipped ${skipped}` : ""} into dist/ for ${siteUrl}`);
