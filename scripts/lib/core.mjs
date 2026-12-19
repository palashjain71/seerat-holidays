// Pure article logic shared by the build (Node) and the webhook (Cloudflare Pages Function).
// No Node or browser specific imports here, so it runs in both places.

// Search and AI crawlers we explicitly welcome
export const AI_CRAWLERS = [
  "Googlebot", "Google-Extended", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User",
  "Applebot", "Applebot-Extended", "meta-externalagent", "CCBot", "DuckAssistBot", "YouBot",
];

// ---------- helpers ----------
export const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const slugify = (s = "") =>
  String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").slice(0, 80);

const pick = (obj, ...keys) => keys.map((k) => obj?.[k]).find((v) => v !== undefined && v !== null && v !== "");
const isHindi = (s) => /[ऀ-ॿ]/.test(s);
const human = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

// Strip anything that could run code. Content comes from an outside service, so never trust it.
export function sanitizeHtml(html = "") {
  return String(html)
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"')
    .replace(/<\s*h1(\s[^>]*)?>/gi, "<h2$1>").replace(/<\s*\/\s*h1\s*>/gi, "</h2>"); // page already has the h1
}

// Small Markdown converter for the common cases (headings, lists, bold, links, images, quotes).
export function markdownToHtml(md = "") {
  const inline = (t) =>
    esc(t)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  const out = [];
  let list = null, para = [];
  const flushPara = () => { if (para.length) out.push(`<p>${inline(para.join(" "))}</p>`); para = []; };
  const flushList = () => { if (list) out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.tag}>`); list = null; };
  for (const raw of String(md).split(/\r?\n/)) {
    const line = raw.trim();
    let m;
    if (!line) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      flushPara(); flushList();
      const lvl = Math.max(2, m[1].length); // h1 becomes h2
      out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
    } else if ((m = line.match(/^[-*]\s+(.*)$/)) || (m = line.match(/^\d+[.)]\s+(.*)$/))) {
      flushPara();
      const tag = /^\d/.test(line) ? "ol" : "ul";
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara(); flushList(); out.push(`<blockquote><p>${inline(m[1])}</p></blockquote>`);
    } else { flushList(); para.push(line); }
  }
  flushPara(); flushList();
  return out.join("\n");
}

// ---------- article address ----------
// The publisher may choose where an article lives ("path", or the path part of "target_url" / "permalink").
// Only simple, safe paths with at least two parts are accepted, so an article can never replace a real page.
const RESERVED = new Set(["api", "images", "media", "functions", "scripts", "templates", "content", "deploy", "projects", "tools", "dist"]);
function customPath(p) {
  let raw = pick(p, "path", "target_url", "permalink");
  if (!raw) return "";
  try { raw = new URL(String(raw).trim(), "https://x.invalid").pathname; } catch { return ""; }
  const slash = raw.length > 1 && raw.endsWith("/");
  const parts = raw.split("/").filter(Boolean).map((s) => s.replace(/\.html?$/i, ""));
  if (parts.length < 2 || parts.length > 4 || parts.some((s) => !/^[a-z0-9][a-z0-9_-]*$/.test(s))) return "";
  if (RESERVED.has(parts[0])) return "";
  return "/" + parts.join("/") + (slash ? "/" : "");
}
// Works on a normalized article and on the build's list entries
export const articlePath = (a) => a.path || `/articles/${a.slug}/`;

// ---------- normalise whatever the engine sends ----------
// Accepts the article at the top level, or wrapped as { article: {...} } / { data: {...} }.
export function normalize(payload, { defaultAuthor = "Seerat Holidays" } = {}) {
  const p = payload?.article || payload?.data || payload || {};
  const title = pick(p, "title", "headline", "name");
  if (!title) throw new Error("Missing title in payload.");

  let html = pick(p, "content_html", "html", "body_html", "content");
  const md = pick(p, "content_markdown", "markdown", "body_markdown");
  // Some publishers send Markdown wrapped in a <p> as "HTML". When real Markdown came too, use that.
  const fakeHtml = html && md && !/<(h[1-6]|ul|ol|table|blockquote)\b/i.test(html) && /(^|\n)\s*(#{1,6}\s|[-*]\s|\d+\.\s)|\*\*/.test(md);
  if ((!html || fakeHtml) && md) html = markdownToHtml(md);
  if (!html) throw new Error("Missing article content (content_html or content_markdown).");

  const givenDate = pick(p, "published_at", "publishedAt", "date", "created_at");
  const givenModified = pick(p, "updated_at", "updatedAt", "modified_at", "date_modified");
  const date = new Date(givenDate || Date.now());
  const rawFaq = pick(p, "faq", "faqs") || [];
  const faq = (Array.isArray(rawFaq) ? rawFaq : [])
    .map((f) => ({ q: pick(f, "question", "q"), a: pick(f, "answer", "a") }))
    .filter((f) => f.q && f.a);

  const text = html.replace(/<[^>]+>/g, " ");
  // No description sent? Use the first paragraph (not headings), cut at a word boundary
  const firstPara = (html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] || text).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const autoDesc = firstPara.length > 155 ? firstPara.slice(0, 155).replace(/\s+\S*$/, "") + "…" : firstPara;
  const description = pick(p, "description", "meta_description", "excerpt", "summary") || autoDesc;

  const slug = slugify(pick(p, "slug") || title) ||
    // Hindi or other non Latin titles slugify to "", so fall back to a stable hash of the title
    "article-" + [...String(title)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7).toString(36);

  return {
    title: String(title).trim(),
    slug,
    path: customPath(p),
    description: String(description).trim(),
    html: sanitizeHtml(html),
    author: pick(p, "author", "author_name") || defaultAuthor,
    date: isNaN(date) ? new Date() : date,
    hasGivenDate: Boolean(givenDate) && !isNaN(date),
    modified: givenModified && !isNaN(new Date(givenModified)) ? new Date(givenModified) : null,
    cover: pick(p, "cover_image", "featured_image", "image", "image_url") || "",
    coverAlt: pick(p, "cover_alt", "image_alt") || String(title),
    faq,
    minutes: Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 200)),
  };
}

// ---------- page builders ----------
// a: normalized article with Date objects a.date and a.modified
export function articlePage(a, template, { siteUrl, config }) {
  const url = `${siteUrl}${articlePath(a)}`;
  const hindi = isHindi(a.title + a.html);
  const jsonld = [
    {
      "@context": "https://schema.org", "@type": "Article",
      headline: a.title, description: a.description,
      datePublished: a.date.toISOString(), dateModified: a.modified.toISOString(),
      inLanguage: hindi ? "hi-IN" : "en-IN",
      author: a.author === config.name ? { "@id": `${siteUrl}/#business` } : { "@type": "Person", name: a.author },
      publisher: { "@id": `${siteUrl}/#business` },
      about: { "@id": `${siteUrl}/#business` },
      mainEntityOfPage: url, ...(a.cover ? { image: a.cover } : {}),
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
        { "@type": "ListItem", position: 2, name: "Articles", item: `${siteUrl}/articles/` },
        { "@type": "ListItem", position: 3, name: a.title, item: url },
      ],
    },
    ...(a.faq.length ? [{
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    }] : []),
  ];

  const cover = a.cover
    ? `<figure class="article-cover"><img src="${esc(a.cover)}" alt="${esc(a.coverAlt)}" loading="eager"></figure>`
    : "";
  const faq = a.faq.length
    ? `<section class="article-faq" aria-label="Frequently asked questions">
        <h2 class="heading-5">Frequently asked questions</h2>
        <div class="faq">${a.faq.map((f) => `
          <details><summary class="title-2">${esc(f.q)}<i class="ph ph-plus" aria-hidden="true"></i></summary><p class="body-3 muted">${esc(f.a)}</p></details>`).join("")}
        </div>
      </section>`
    : "";
  const updated = human(a.modified) !== human(a.date)
    ? `<span aria-hidden="true">·</span><span>Updated <time datetime="${a.modified.toISOString()}">${human(a.modified)}</time></span>`
    : "";

  const values = {
    TITLE: esc(a.title), DESCRIPTION: esc(a.description), CANONICAL: url,
    OG_IMAGE: esc(a.cover || `${siteUrl}/images/og.png`),
    DATE_ISO: a.date.toISOString(), MODIFIED_ISO: a.modified.toISOString(), UPDATED_BLOCK: updated,
    LANG: hindi ? "hi" : "en",
    DATE_HUMAN: human(a.date),
    AUTHOR: esc(a.author), READ_MINUTES: String(a.minutes),
    COVER_BLOCK: cover, FAQ_BLOCK: faq, CONTENT: a.html,
    JSONLD: JSON.stringify(jsonld).replace(/</g, "\\u003c"),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in values ? values[k] : m));
}

// list: [{ slug, title, description, date (ISO), modified (ISO), cover }] newest first
export function indexPage(list, template, siteUrl) {
  const body = list.length
    ? `<div class="article-list">${list.map((a) => `
        <a class="article-card" href="${articlePath(a)}">
          ${a.cover ? `<figure class="photo photo-card"><img src="${esc(a.cover)}" alt="" loading="lazy"></figure>` : ""}
          <div class="card-body">
            <p class="caption-5 muted">${human(new Date(a.date))}</p>
            <h2 class="heading-6">${esc(a.title)}</h2>
            <p class="body-6 muted">${esc(a.description)}</p>
            <span class="link button-sm">Read guide <i class="ph ph-arrow-right" aria-hidden="true"></i></span>
          </div>
        </a>`).join("")}
      </div>`
    : `<div class="empty-state">
        <i class="ph ph-notebook" aria-hidden="true"></i>
        <h2 class="heading-6">First guides are on the way</h2>
        <p class="body-6 muted">Until then, ask us anything about your trip on WhatsApp.</p>
        <a class="btn btn-primary button-sm" data-wa="Hi Seerat Holidays, I have a question:" href="#"><i class="ph ph-whatsapp-logo" aria-hidden="true"></i> Ask on WhatsApp</a>
      </div>`;
  return template.replace("{{LIST}}", body).replace(/\{\{SITE_URL\}\}/g, siteUrl);
}

export function robots(siteUrl) {
  return [
    "# Search engines and AI assistants are welcome to read and cite this site.",
    ...AI_CRAWLERS.map((bot) => `User-agent: ${bot}\nAllow: /\n`),
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    "",
    `Sitemap: ${siteUrl}/sitemap.xml`,
    "",
  ].join("\n");
}

// https://llmstxt.org — a plain summary AI tools can read in one request
export function llmsTxt(list, siteUrl, c, destinations = []) {
  return `# ${c.name}

> ${c.summary}

## Key facts

${c.founded ? `- Established: ${c.founded}\n` : ""}- Address: ${c.address}
- Phone and WhatsApp: ${c.phone}
${c.email ? `- Email: ${c.email}\n` : ""}${c.hours ? `- Hours: ${c.hours}\n` : ""}- Google rating: ${c.rating.value} out of 5 from ${c.rating.count} reviews
${(c.facts || []).map((f) => `- ${f}`).join("\n")}
${c.maps ? `- Map: ${c.maps}\n` : ""}
## ${c.offerHeading || "What we offer"}

${c.categories.map((x) => `- ${x}`).join("\n")}

## Official profiles

${Object.entries(c.profiles || {}).map(([k, v]) => `- ${k}: ${v}`).join("\n")}

## Pages

${(c.pages || []).map((p) => `- [${p.name}](${siteUrl}${p.path}): ${p.about}`).join("\n")}

## Destination guides

${destinations.map((d) => `- [${d.name}](${siteUrl}/tours/${d.slug}): ${d.line}. Best months: ${d.best}. Time to keep: ${d.nights}.`).join("\n")}

## Articles
${list.length ? "\n" + list.map((a) => `- [${a.title}](${siteUrl}${articlePath(a)}): ${a.description}`).join("\n") : "\nNo articles published yet."}
`;
}

export function sitemap(list, siteUrl, extra = [], today = new Date().toISOString()) {
  const day = (s) => (s || today).slice(0, 10);
  const urls = [
    { loc: `${siteUrl}/`, lastmod: day() },
    { loc: `${siteUrl}/about`, lastmod: day() },
    ...extra.map((p) => ({ loc: `${siteUrl}${p}`, lastmod: day() })),
    { loc: `${siteUrl}/articles/`, lastmod: day(list.map((a) => a.modified || a.date).sort().pop()) },
    ...list.map((a) => ({ loc: `${siteUrl}${articlePath(a)}`, lastmod: day(a.modified || a.date) })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join("\n")}
</urlset>
`;
}
