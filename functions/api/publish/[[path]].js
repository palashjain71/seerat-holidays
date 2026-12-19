// Cloudflare Pages Function: webhook for aeogeoengine (or any publisher).
//
//   POST   /api/publish            body = article JSON  -> saves content/articles/<slug>.json in GitHub
//   DELETE /api/publish/<slug>                          -> removes it
//   (a POST whose "event" contains "delete"/"unpublish" also removes the article)
//
// Each change is a GitHub commit, which makes Cloudflare Pages rebuild the site (about a minute).
//
// Auth, any one of:
//   Authorization: Bearer <WEBHOOK_SECRET>
//   X-Webhook-Secret: <WEBHOOK_SECRET>
//   X-Signature: sha256=<hex HMAC-SHA256 of the raw body with WEBHOOK_SECRET>
//
// Environment variables (Cloudflare Pages > Settings > Variables and Secrets):
//   WEBHOOK_SECRET   secret, 24+ characters, shared with aeogeoengine
//   GITHUB_TOKEN     secret, fine grained token with Contents: Read and write on this repo only
//   GITHUB_REPO      e.g. yourname/seerat-holidays
//   GITHUB_BRANCH    optional, default "main"

import { normalize, slugify, articlePath } from "../../../scripts/lib/core.mjs";

const MAX_BODY = 5 * 1024 * 1024;

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });

// Constant time string compare
function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function hmacHex(secret, body) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, body);
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const SECRET_HEADERS = ["x-webhook-secret", "x-api-key", "x-auth-token", "x-access-token", "x-webhook-token", "x-secret", "api-key"];

async function authorized(request, secret, raw) {
  const h = request.headers;
  const bearer = (h.get("authorization") || "").replace(/^(Bearer|Token)\s+/i, "").trim();
  if (bearer && safeEqual(bearer, secret)) return true;
  // Publishers name this header differently; accept the common ones
  for (const name of SECRET_HEADERS) {
    const v = (h.get(name) || "").trim();
    if (v && safeEqual(v, secret)) return true;
  }
  const sig = (h.get("x-signature") || h.get("x-hub-signature-256") || h.get("x-webhook-signature") || "").replace(/^sha256=/, "");
  if (sig && safeEqual(sig.toLowerCase(), await hmacHex(secret, raw))) return true;
  return false;
}

// UTF-8 safe base64 (GitHub contents API)
function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function fromBase64(b64) {
  const bin = atob(String(b64).replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function github(env) {
  const api = env.GITHUB_API || "https://api.github.com"; // override only for local tests
  const base = `${api}/repos/${env.GITHUB_REPO}/contents`;
  const branch = env.GITHUB_BRANCH || "main";
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "seerat-holidays-webhook",
  };
  const fail = async (what, r) => { throw new Error(`GitHub ${what} failed (${r.status}): ${(await r.text()).slice(0, 200)}`); };
  return {
    async get(p) {
      const r = await fetch(`${base}/${p}?ref=${encodeURIComponent(branch)}`, { headers });
      if (r.status === 404) return null;
      if (!r.ok) await fail("read", r);
      const j = await r.json();
      return { sha: j.sha, text: fromBase64(j.content) };
    },
    async put(p, text, sha, message) {
      const r = await fetch(`${base}/${p}`, {
        method: "PUT", headers,
        body: JSON.stringify({ message, content: toBase64(text), branch, ...(sha ? { sha } : {}) }),
      });
      if (!r.ok) await fail("write", r);
    },
    async del(p, sha, message) {
      const r = await fetch(`${base}/${p}`, { method: "DELETE", headers, body: JSON.stringify({ message, sha, branch }) });
      if (!r.ok) await fail("delete", r);
    },
  };
}

// Two publishes racing on the same file make GitHub reject the second (stale sha). Retry once.
async function withRetry(fn) {
  try { return await fn(); }
  catch (err) {
    if (/\((409|422)\)/.test(err.message)) return await fn();
    throw err;
  }
}

export async function onRequest({ request, env, params }) {
  const secret = env.WEBHOOK_SECRET || "";
  if (secret.length < 24 || !env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return json(500, { error: "Webhook is not configured. Set WEBHOOK_SECRET (24+ characters), GITHUB_TOKEN and GITHUB_REPO." });
  }
  // Connection checks: some publishers test the address with GET, HEAD or OPTIONS before saving it.
  // Nothing is read or written here. A secret, if sent, is still checked so a wrong one is reported.
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const sent = ["authorization", ...SECRET_HEADERS].some((n) => request.headers.get(n));
    if (sent && !(await authorized(request, secret, new ArrayBuffer(0)))) return json(401, { error: "Invalid secret." });
    return json(200, { ok: true, service: "article webhook", authenticated: sent, usage: "POST article JSON to publish, DELETE /api/publish/<slug> to remove." });
  }
  if (!["POST", "PUT", "DELETE"].includes(request.method)) {
    return json(405, { error: "Use POST to publish or DELETE /api/publish/<slug> to remove." });
  }

  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return json(413, { error: "Body over 5 MB." });
  if (!(await authorized(request, secret, raw))) return json(401, { error: "Invalid or missing secret." });

  const gh = github(env);
  const origin = new URL(request.url).origin;

  // ----- work out whether this is a delete -----
  let payload = null, deleteSlug = null;
  const pathSlug = [].concat(params?.path || [])[0];
  if (request.method === "DELETE") {
    deleteSlug = slugify(decodeURIComponent(pathSlug || ""));
    if (!deleteSlug) return json(400, { error: "Add the slug: DELETE /api/publish/<slug>" });
  } else {
    try { payload = JSON.parse(new TextDecoder().decode(raw)); }
    catch { return json(400, { error: "Body is not valid JSON." }); }
    // Test / ping payloads from the publisher's "verify connection" button: confirm, publish nothing
    const kind = String(payload?.event || payload?.type || payload?.action || "");
    const inner = payload?.article || payload?.data || payload || {};
    const hasArticle = ["title", "headline", "name", "content_html", "html", "body_html", "content", "content_markdown", "markdown", "body_markdown", "slug"].some((k) => inner?.[k]);
    if (!/delete|unpublish/i.test(kind) && (/test|ping|verif|connect|handshake/i.test(kind) || payload?.test === true || !hasArticle)) {
      return json(200, { ok: true, action: "verified", message: "Webhook connected. Nothing was published." });
    }
    if (/delete|unpublish/i.test(payload?.event || payload?.type || "")) {
      deleteSlug = slugify((payload.article || payload.data || payload)?.slug || "");
      if (!deleteSlug) return json(400, { error: "Delete event has no slug." });
    }
  }

  try {
    if (deleteSlug) {
      const filePath = `content/articles/${deleteSlug}.json`;
      return await withRetry(async () => {
        const existing = await gh.get(filePath);
        if (!existing) return json(404, { error: `No article with slug "${deleteSlug}".` });
        await gh.del(filePath, existing.sha, `Delete article: ${deleteSlug}`);
        return json(200, { ok: true, action: "deleted", slug: deleteSlug, live_in: "about 1 minute" });
      });
    }

    // Validate now so the engine gets a clear error instead of a silently skipped build
    let a;
    try { a = normalize(payload); }
    catch (err) { return json(422, { error: err.message }); }

    const filePath = `content/articles/${a.slug}.json`;
    return await withRetry(async () => {
      const existing = await gh.get(filePath);
      const prev = existing ? JSON.parse(existing.text) : null;
      const now = new Date().toISOString();
      // Re-publishing keeps the original date unless the engine sends one
      const published_at = a.hasGivenDate ? a.date.toISOString() : prev?.published_at || now;
      const updated_at = a.modified ? a.modified.toISOString() : prev ? now : published_at;
      const stored = { slug: a.slug, published_at, updated_at, received_at: now, payload };
      await gh.put(filePath, JSON.stringify(stored, null, 2) + "\n", existing?.sha, `${prev ? "Update" : "Publish"} article: ${a.title}`.slice(0, 120));
      return json(prev ? 200 : 201, {
        ok: true, action: prev ? "updated" : "published", slug: a.slug,
        url: `${origin}${articlePath(a)}`, live_in: "about 1 minute",
      });
    });
  } catch (err) {
    return json(502, { error: err.message });
  }
}
