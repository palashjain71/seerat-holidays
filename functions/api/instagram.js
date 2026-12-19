// Cloudflare Pages Function: latest Instagram posts for the homepage.
//
//   GET /api/instagram  ->  { username, profileUrl, posts: [{ id, url, image, width, height, alt, isVideo, isReel, date }] }
//
// Source: a Behold.so JSON feed (Behold handles Instagram login and token renewal).
// The feed is fetched at most once every 6 hours and cached at Cloudflare, so the
// free Behold plan (1,200 feed loads a month) is never exhausted however many people visit.
//
// Environment variable (Cloudflare Pages > Settings > Variables and Secrets):
//   BEHOLD_FEED_URL   e.g. https://feeds.behold.so/AbCdEf123   (not secret; plain text is fine)
//   SITE_ORIGIN       optional, default https://seeratholidays.com (sent to Behold for its domain whitelist)

const CACHE_SECONDS = 6 * 60 * 60;   // how long Cloudflare keeps the feed
const BROWSER_SECONDS = 10 * 60;     // how long a visitor's browser keeps it
const MAX_POSTS = 12;

const json = (status, obj, cacheSeconds = 0) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": cacheSeconds ? `public, max-age=${BROWSER_SECONDS}, s-maxage=${cacheSeconds}` : "no-store",
    },
  });

// Only ever hand the page URLs we trust, so a bad feed can never inject a script or tracking link
const isImageUrl = (u) => /^https:\/\/([a-z0-9-]+\.)*behold\.pictures\//i.test(u || "");
const isPostUrl = (u) => /^https:\/\/(www\.)?instagram\.com\//i.test(u || "");

function clean(feed) {
  const posts = (Array.isArray(feed?.posts) ? feed.posts : [])
    .map((p) => {
      const size = p?.sizes?.medium || p?.sizes?.large || p?.sizes?.small || p?.sizes?.full;
      if (!size || !isImageUrl(size.mediaUrl) || !isPostUrl(p.permalink)) return null;
      const text = String(p.altText || p.prunedCaption || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      return {
        id: String(p.id || ""),
        url: p.permalink,
        image: size.mediaUrl,
        width: Number(size.width) || 700,
        height: Number(size.height) || 700,
        alt: text ? text.slice(0, 140) : "Instagram post from Seerat Holidays",
        isVideo: p.mediaType === "VIDEO",
        isReel: Boolean(p.isReel),
        isCarousel: p.mediaType === "CAROUSEL_ALBUM",
        date: p.timestamp || null,
      };
    })
    .filter(Boolean)
    .slice(0, MAX_POSTS);
  const username = /^[A-Za-z0-9._]{1,30}$/.test(feed?.username || "") ? feed.username : "seeratholidays";
  return { username, profileUrl: `https://www.instagram.com/${username}/`, posts };
}

export async function onRequestGet({ request, env, waitUntil }) {
  const feedUrl = env.BEHOLD_FEED_URL || "";
  if (!/^https:\/\/feeds\.behold\.so\/[A-Za-z0-9_-]+\/?$/.test(feedUrl)) {
    return json(404, { error: "Instagram feed not configured. Set BEHOLD_FEED_URL." });
  }

  // Serve from Cloudflare's cache when we can (works on the custom domain)
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(new URL("/api/instagram", request.url).toString(), { method: "GET" });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const origin = env.SITE_ORIGIN || "https://seeratholidays.com";
  let feed;
  try {
    const r = await fetch(feedUrl, {
      headers: { Accept: "application/json", Origin: origin, Referer: `${origin}/` },
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
    });
    if (!r.ok) return json(502, { error: `Instagram feed unavailable (${r.status}).` });
    feed = await r.json();
  } catch {
    return json(502, { error: "Instagram feed unavailable." });
  }

  const body = clean(feed);
  if (!body.posts.length) return json(200, body, 15 * 60); // empty feed: check again sooner, don't cache for 6 hours

  const res = json(200, body, CACHE_SECONDS);
  if (cache) {
    const put = cache.put(cacheKey, res.clone());
    if (typeof waitUntil === "function") waitUntil(put); else await put;
  }
  return res;
}
