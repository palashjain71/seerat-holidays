// Shared page parts (templates/partials) and the destination pages built from content/destinations.json.
import fs from "node:fs";
import path from "node:path";
import { esc } from "./core.mjs";

export function createPages({ root, siteUrl, config }) {
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const destinations = JSON.parse(read("content/destinations.json"));
  const homeFaq = JSON.parse(read("content/home-faq.json"));
  const group = (g) => destinations.filter((d) => d.group === g);
  const ld = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

  const poster = (d) => `
          <a class="poster" href="/tours/${d.slug}"><img src="/images/posters/${d.slug}.svg" width="480" height="600" alt="Illustrated poster of ${esc(d.name)}" loading="lazy"><span class="poster-name heading-6">${esc(d.name)}</span><span class="body-6 muted">${esc(d.line)}</span></a>`;
  const faqHtml = (list) => list.map(([q, a]) => `
          <details><summary class="title-2">${esc(q)}<i class="ph ph-plus" aria-hidden="true"></i></summary><p class="body-3 muted">${esc(a)}</p></details>`).join("");
  const faqLd = (list) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl + p })) });
  const footLinks = (g) => group(g).map((d) => `<li><a href="/tours/${d.slug}">${esc(d.name)}</a></li>`).join("");

  const business = {
    "@context": "https://schema.org", "@type": "TravelAgency", "@id": `${siteUrl}/#business`,
    name: config.name, url: `${siteUrl}/`, description: config.summary, slogan: "Always keep smiling",
    logo: `${siteUrl}/images/logo.png`, image: `${siteUrl}/images/og.png`,
    telephone: config.phone.replace(/ /g, ""), email: config.email,
    // Hours, map link and rating stay out until hours are confirmed and the Google listing is open again (see PROJECT-STATUS.md)
    address: { "@type": "PostalAddress", streetAddress: config.postal.street, addressLocality: config.postal.city, addressRegion: config.postal.region, postalCode: config.postal.code, addressCountry: "IN" },
    geo: { "@type": "GeoCoordinates", latitude: config.geo.lat, longitude: config.geo.lng },
    knowsAbout: destinations.map((d) => `${d.name} tours`),
    hasOfferCatalog: { "@type": "OfferCatalog", name: "Travel services", itemListElement: config.categories.map((c) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: c } })) },
    sameAs: Object.values(config.profiles),
  };
  const homeLd = [business, { "@context": "https://schema.org", "@type": "WebSite", "@id": `${siteUrl}/#website`, url: `${siteUrl}/`, name: config.name, publisher: { "@id": `${siteUrl}/#business` }, inLanguage: "en-IN" }, faqLd(homeFaq)];

  const values = {
    SITE_URL: siteUrl,
    FOOT_INDIA: footLinks("india"), FOOT_WORLD: footLinks("world"),
    DEST_OPTIONS: ["india", "world"].map((g) => `<optgroup label="${g === "india" ? "India" : "International"}">${group(g).map((d) => `<option>${esc(d.name)}</option>`).join("")}</optgroup>`).join(""),
    HOME_POSTERS: ["kerala", "kashmir", "dubai", "himachal", "thailand", "andaman", "bali", "rajasthan"].map((s) => poster(destinations.find((d) => d.slug === s))).join(""),
    HOME_FAQ: faqHtml(homeFaq), HOME_JSONLD: ld(homeLd),
  };
  const fill = (t, v) => t.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? v[k] : m));

  // Puts the shared parts in, fills the common values and marks the current page in the menu
  const expand = (html, current = "") => {
    let t = html.replace(/\r\n/g, "\n").replace(/^[ \t]*<!-- include:(\w+) -->[ \t]*$/gm, (_, n) => read(`templates/partials/${n}.html`).trimEnd());
    t = fill(t, values);
    if (current.length > 1) t = t.split(`title-4" href="${current}"`).join(`title-4 active" aria-current="page" href="${current}"`);
    return t;
  };

  function buildTours(write, template) {
    write("tours/index.html", fill(template("tours-index.html"), {
      INDIA: group("india").map(poster).join(""), WORLD: group("world").map(poster).join(""),
      ROWS: destinations.map((d) => `<tr><th scope="row"><a href="/tours/${d.slug}">${esc(d.name)}</a></th><td>${esc(d.best)}</td><td>${esc(d.nights)}</td></tr>`).join(""),
      JSONLD: ld([{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Tour packages", url: `${siteUrl}/tours/`, about: { "@id": `${siteUrl}/#business` }, mainEntity: { "@type": "ItemList", itemListElement: destinations.map((d, i) => ({ "@type": "ListItem", position: i + 1, name: d.name, url: `${siteUrl}/tours/${d.slug}` })) } }, crumbs([["Home", "/"], ["Tours", "/tours/"]])]),
    }));
    const tpl = template("destination.html");
    for (const d of destinations) {
      const same = group(d.group), at = same.indexOf(d);
      const related = [1, 2, 3, 4].map((n) => same[(at + n) % same.length]);
      const short = d.places.slice(0, 2).map(([n]) => n.replace(/ \(.*\)/, "")).join(", ");
      const desc = `Plan a ${d.name} trip with Seerat Holidays, Delhi. Best months, ${d.nights} and places like ${short}. Get a quote on WhatsApp.`;
      write(`tours/${d.slug}.html`, fill(tpl, {
        NAME: esc(d.name), SLUG: d.slug, LINE: esc(d.line), BEST: esc(d.best), NIGHTS: esc(d.nights), INTRO: esc(d.intro), TIP: esc(d.tip), DESC: esc(desc),
        PLACES: d.places.map(([n, w]) => `<div><dt class="heading-6">${esc(n)}</dt><dd class="body-3 muted">${esc(w)}</dd></div>`).join(""),
        FAQ: faqHtml(d.faq), RELATED: related.map(poster).join(""),
        JSONLD: ld([
          { "@context": "https://schema.org", "@type": "Service", name: `${d.name} tour packages`, serviceType: "Tour package", description: d.intro, url: `${siteUrl}/tours/${d.slug}`, provider: { "@id": `${siteUrl}/#business` } },
          { "@context": "https://schema.org", "@type": "TouristDestination", name: d.name, description: d.intro, url: `${siteUrl}/tours/${d.slug}`, includesAttraction: d.places.map(([n, w]) => ({ "@type": "TouristAttraction", name: n, description: w })) },
          crumbs([["Home", "/"], ["Tours", "/tours/"], [d.name, `/tours/${d.slug}`]]), faqLd(d.faq)]),
      }));
    }
  }
  return { expand, buildTours, destinations };
}
