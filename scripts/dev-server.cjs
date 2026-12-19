// Local preview of the built site (dist/), served the way Cloudflare Pages serves it:
// /about -> about.html, /articles/x/ -> articles/x/index.html, unknown paths -> 404.html
// Usage: npm run dev   (builds first)   or   node scripts/dev-server.cjs [port]
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, "..", "dist"), port = Number(process.argv[2] || 5173);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };

function resolve(urlPath) {
  const p = path.normalize(decodeURIComponent(urlPath.split("?")[0]));
  const candidates = p.endsWith(path.sep) || p === "/" ? [path.join(p, "index.html")] : [p, p + ".html", path.join(p, "index.html")];
  for (const c of candidates) {
    const f = path.join(root, c);
    if (f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}

http.createServer((req, res) => {
  if (!fs.existsSync(root)) { res.writeHead(500); return res.end("Run: node scripts/build.mjs"); }
  // Optional: preview the Instagram section locally with sample data (MOCK_INSTAGRAM=path/to/sample.json)
  if (req.url.startsWith("/api/instagram") && process.env.MOCK_INSTAGRAM) {
    res.writeHead(200, { "Content-Type": "application/json" });
    return fs.createReadStream(process.env.MOCK_INSTAGRAM).pipe(res);
  }
  // Same as functions/media on Cloudflare: /media/x.mp4 -> images/x.mp4 with byte range support
  const media = /^\/media\/([a-z0-9_-]+\.mp4)$/i.exec(req.url.split("?")[0]);
  if (media) {
    const file = path.join(root, "images", media[1]);
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(file).size;
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (!m) { res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": size, "Accept-Ranges": "bytes" }); return fs.createReadStream(file).pipe(res); }
    const start = m[1] === "" ? Math.max(0, size - Number(m[2])) : Number(m[1]);
    const end = m[1] !== "" && m[2] !== "" ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { "Content-Type": "video/mp4", "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  if (req.url.startsWith("/api/")) { res.writeHead(501, { "Content-Type": "application/json" }); return res.end('{"error":"API routes only run on Cloudflare."}'); }
  const f = resolve(req.url);
  if (!f) {
    res.writeHead(404, { "Content-Type": types[".html"] });
    return fs.createReadStream(path.join(root, "404.html")).pipe(res);
  }
  res.writeHead(200, { "Content-Type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log(`Preview of dist/: http://localhost:${port}`));
