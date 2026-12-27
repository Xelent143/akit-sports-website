// AKIT Sports International website: static pages + a thin bridge to the hosted
// configurator plugins and the inquiry backend (provided as a service; settings come from env).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { startDeployWatch } from "./deploy-watch.mjs";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "site");
const STARTED = new Date().toISOString();
const PORT = Number(process.env.PORT || 8080);
const ORIGIN = (process.env.SITE_ORIGIN || "https://akitsports.com").replace(/\/$/, "");
const PLUGIN_HOST = process.env.PLUGIN_HOST || ""; // hosted configurators + inquiry inbox (set in Railway)
if (!/^[a-z0-9.-]+$/i.test(PLUGIN_HOST)) { console.error("PLUGIN_HOST is not set"); process.exit(1); }
const MEDIA_BASE = (process.env.MEDIA_BASE || "").replace(/\/$/, ""); // fonts + theme images (set in Railway)

const TYPES = { ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const SECURITY = { "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000", "x-frame-options": "SAMEORIGIN" };

// Pages served by the hosted configurator plugins, shown inside this site's own header and footer.
const PLUGIN_PAGES = [/^\/catalog(\/[a-z0-9/_-]*)?$/i, /^\/3d-customizer\/[a-z0-9-]+$/i];
const REDIRECTS = new Map([["/design-studio", "/catalog"], ["/products/hockey-sticks/guard-gk50", "/products/hockey-sticks/guard-gk-50"]]);

const frameTemplate = await readFile(join(ROOT, "_plugin-frame.html"), "utf8");
let sitemapCache = null;

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY, ...headers });
  res.end(body);
}
const escapeAttr = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function proxy(req, res, target, { body = null, extraHeaders = {} } = {}) {
  try {
    const headers = { ...extraHeaders };
    for (const name of ["content-type", "accept", "idempotency-key", "x-correlation-id"]) if (req.headers[name]) headers[name] = req.headers[name];
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "";
    if (ip) headers["x-forwarded-for"] = ip;
    const upstream = await fetch(target, { method: req.method, headers, body, redirect: "manual", signal: AbortSignal.timeout(30000) });
    const out = {};
    for (const name of ["content-type", "cache-control", "retry-after", "etag", "last-modified"]) {
      const v = upstream.headers.get(name); if (v) out[name] = v;
    }
    send(res, upstream.status, Buffer.from(await upstream.arrayBuffer()), out);
  } catch {
    send(res, 502, JSON.stringify({ error: "upstream_unavailable" }), { "content-type": "application/json" });
  }
}

async function readBody(req, limit) {
  const chunks = []; let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > limit) throw new Error("too_large"); chunks.push(chunk); }
  return Buffer.concat(chunks);
}

async function fileFor(pathname) {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  if (clean.split("/").some((part) => part.startsWith("_") || part.startsWith("."))) return null;
  for (const candidate of [join(ROOT, clean), join(ROOT, clean, "index.html")]) {
    if (!candidate.startsWith(ROOT)) return null;
    try { if ((await stat(candidate)).isFile()) return candidate; } catch {}
  }
  return null;
}

async function sitemap() {
  if (sitemapCache) return sitemapCache;
  const { readdir } = await import("node:fs/promises");
  const urls = [];
  async function walk(dir, rel) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith("_") || entry.name === "assets") continue;
      if (entry.isDirectory()) await walk(join(dir, entry.name), `${rel}/${entry.name}`);
      else if (entry.name === "index.html") urls.push(rel || "/");
    }
  }
  await walk(ROOT, "");
  urls.push("/catalog");
  sitemapCache = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.sort()
    .map((u) => `  <url><loc>${ORIGIN}${u}</loc></url>`).join("\n")}\n</urlset>\n`;
  return sitemapCache;
}

createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  const path = url.pathname;
  try {
    if (path === "/healthz") return send(res, 200, "ok", { "content-type": "text/plain" });
    if (path === "/version") return send(res, 200, JSON.stringify({ commit: process.env.RAILWAY_GIT_COMMIT_SHA || "unknown", started: STARTED }), { "content-type": "application/json", "cache-control": "no-store" });

    // Inquiry form: forwarded to the hosted inquiry backend (emails + inbox).
    if (path === "/api/inquiries") {
      if (req.method !== "POST") return send(res, 405, "", { allow: "POST" });
      let body;
      try { body = await readBody(req, 4_250_000); } catch { return send(res, 400, JSON.stringify({ error: "invalid_request_size" }), { "content-type": "application/json" }); }
      return proxy(req, res, `https://${PLUGIN_HOST}/api/inquiries`, { body });
    }
    // Visitor statistics beacon: forwarded so the hosted dashboard keeps counting visits.
    if (path === "/_xv") {
      if (req.method !== "POST") return send(res, 405, "", { allow: "POST" });
      let body;
      try { body = await readBody(req, 16_000); } catch { return send(res, 400, "", {}); }
      return proxy(req, res, `https://${PLUGIN_HOST}/_xv`, { body });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "", { allow: "GET, HEAD" });

    // Plugin assets (model thumbnails etc.) come from the plugin host.
    if (path.startsWith("/images/")) return send(res, 301, "", { location: `https://${PLUGIN_HOST}${path}${url.search}` });
    if (path.startsWith("/api/sites/")) return proxy(req, res, `https://${PLUGIN_HOST}${path.replace(/^\/api\/sites\/[^/]+\//, `/api/sites/${PLUGIN_HOST}/`)}${url.search}`);
    // Fonts and theme images live on Cloudflare R2 (never in Git).
    if (path.startsWith("/assets/app/_vinext_fonts/") || path.startsWith("/tenants/")) {
      const rel = path.startsWith("/assets/app/") ? path.slice("/assets/app".length) : path;
      res.writeHead(301, { location: `${MEDIA_BASE}${rel}`, "cache-control": "public, max-age=86400" });
      return res.end();
    }

    if (path === "/robots.txt") return send(res, 200, `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`, { "content-type": "text/plain" });
    if (path === "/sitemap.xml") return send(res, 200, await sitemap(), { "content-type": "application/xml" });

    if (path.length > 1 && path.endsWith("/")) {
      res.writeHead(301, { location: path.replace(/\/+$/, "") + url.search }); return res.end();
    }
    if (REDIRECTS.has(path) || path.startsWith("/plugins/")) {
      res.writeHead(301, { location: REDIRECTS.get(path) || "/catalog" }); return res.end();
    }

    if (PLUGIN_PAGES.some((re) => re.test(path))) {
      const query = new URLSearchParams(url.search); query.set("embed", "1");
      const src = `https://${PLUGIN_HOST}${path}?${query}`;
      const title = path.startsWith("/3d-customizer") ? "3D customizer | AKIT Sports International" : "Custom designs | AKIT Sports International";
      const html = frameTemplate.replaceAll("__SRC__", escapeAttr(src)).replaceAll("__TITLE__", title).replaceAll("__PATH__", escapeAttr(path));
      return send(res, 200, html, { "content-type": TYPES[".html"], "cache-control": "public, max-age=300" });
    }

    const file = await fileFor(path);
    if (!file) {
      const notFound = await readFile(join(ROOT, "404.html")).catch(() => "Page not found");
      return send(res, 404, notFound, { "content-type": TYPES[".html"] });
    }
    const type = TYPES[extname(file)] || "application/octet-stream";
    const cache = file.includes("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300";
    return send(res, 200, req.method === "HEAD" ? null : await readFile(file), { "content-type": type, "cache-control": cache });
  } catch {
    return send(res, 500, "Server error", { "content-type": "text/plain" });
  }
}).listen(PORT, () => { console.log(`AKIT site on :${PORT}`); startDeployWatch(); });
