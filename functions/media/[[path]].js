// Cloudflare Pages Function: serves videos with HTTP range support.
//
//   GET /media/hero-class.mp4  ->  /images/hero-class.mp4, answering "Range: bytes=…" with 206 Partial Content
//
// Why: iPhone Safari refuses to play a <video> unless the server answers range requests,
// and static assets on Pages were returning the whole file (200) instead. Chrome and Android don't mind.

const TYPES = { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };

export async function onRequest({ request, env, params }) {
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405 });

  const name = [].concat(params?.path || []).join("/");
  const ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase();
  if (!/^[a-z0-9_-]+\.(mp4|webm|mov)$/i.test(name) || !TYPES[ext]) return new Response("Not found", { status: 404 });

  const asset = await env.ASSETS.fetch(new URL(`/images/${name}`, request.url));
  if (!asset.ok) return new Response("Not found", { status: 404 });

  const buf = await asset.arrayBuffer();
  const size = buf.byteLength;
  const base = {
    "Content-Type": TYPES[ext],
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=604800",
    "X-Content-Type-Options": "nosniff",
  };

  const m = /^bytes=(\d*)-(\d*)$/.exec((request.headers.get("range") || "").trim());
  if (!m || (m[1] === "" && m[2] === "")) {
    return new Response(request.method === "HEAD" ? null : buf, { status: 200, headers: { ...base, "Content-Length": String(size) } });
  }

  let start, end;
  if (m[1] === "") {               // "bytes=-500": the last 500 bytes
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  }

  const headers = { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) };
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers });
}
