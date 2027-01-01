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

for(const s of ["match-kits","training-wear","team-tops","warm-up-sets","full-kits"])REDIRECTS.set("/products/teamwear/c/"+s,"/products/teamwear#models");for(const s of ["bags","balls","grips","protective","training","parts"])REDIRECTS.set("/products/accessories/c/"+s,"/products/accessories#models");function auditFix(body){try{if(Buffer.isBuffer(body)&&!/^\s*<(?:!doctype\s+html|html[\s>])/i.test(body.toString("utf8",0,128)))return body;let h=Buffer.isBuffer(body)?body.toString("utf8"):body;if(typeof h!=="string"||!h.includes("<")||h.includes("audit2027"))return body;const y=new Date().getFullYear();h=h.replace(/©\s*20\d\d/g,"© "+y).replace(/&copy;\s*20\d\d/g,"&copy; "+y);h=h.replace(/href="\/products\/(teamwear|accessories)\/c\/[^"#]+(?:#[^"]*)?"/g,function(m,g){return 'href="/products/'+g+'#models"'});h=h.replace(/\b116 MODELS\b/g,"11 MODELS").replace(/\b58 MODELS\b/g,"8 MODELS").replace(/\b510 MODELS\b/g,"10 MODELS").replace(/\b612 MODELS\b/g,"12 MODELS");h=h.replace(/(DIAMOND\/){2,}/gi,"Diamond/").replace(/(HYBRID\/){2,}/gi,"Hybrid/");h=h.replace(/el\.textContent='DIAMOND\/HYBRID'/g,"el.textContent='Diamond/Hybrid'").replace(/split\('HYBRID'\)\.join\('DIAMOND\/HYBRID'\)/g,"split('ZZZ').join('ZZZ')");if(h.includes("SPORTSWEAR MANUFACTURING"))h=h.replace("SPORTSWEAR MANUFACTURING",'<a href="/products/accessories/padel-ball">Padel Ball</a> <a href="/products/accessories/padel-end-caps">Padel End Caps</a> SPORTSWEAR MANUFACTURING');const client=`<style id="akit-mobile-menu">@media (max-width:1100px){.md-header{grid-template-columns:auto 1fr auto!important;gap:12px!important;padding:0 16px!important}.md-nav{display:none!important}.md-nav.is-open{display:block!important;position:fixed!important;top:70px!important;left:0!important;right:0!important;max-height:calc(100dvh - 70px)!important;overflow-y:auto!important;background:#0b1220!important;padding:12px 20px 20px!important;z-index:1000!important}.md-nav ul{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:0!important;flex-wrap:nowrap!important}.md-nav li{position:static!important;width:100%!important}.md-nav a{display:block!important;padding:14px 4px!important;white-space:normal!important;line-height:1.3!important}.md-menu{display:grid!important}}@media (max-width:560px){.md-head-cta{display:none!important}}</style><script id="audit2027">(function(){function fix(){var seenC=new Set();document.querySelectorAll('a[href*="/c/"]').forEach(function(a){var m=a.getAttribute('href').match(/^\/products\/(teamwear|accessories)\/c\//);if(m)a.setAttribute('href','/products/'+m[1]+'#models');if(/MODELS/.test(a.textContent)){var href=a.getAttribute('href');if(seenC.has(href)){(a.closest('article')||a).remove()}else seenC.add(href)}});var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while(n=w.nextNode()){var t=n.nodeValue,u=t.replace(/©\s*20\d\d/g,'© '+new Date().getFullYear()).replace(/\b116 MODELS\b/g,'11 MODELS').replace(/\b58 MODELS\b/g,'8 MODELS').replace(/\b510 MODELS\b/g,'10 MODELS').replace(/\b612 MODELS\b/g,'12 MODELS').replace(/(Diamond\/){2,}/gi,'Diamond/').replace(/(Hybrid\/){2,}/gi,'Hybrid/');if(u!==t)n.nodeValue=u}document.querySelectorAll('body *').forEach(function(el){if(el.children.length)return;var t=(el.textContent||'').trim();if(/^(DIAMOND|HYBRID|ROUND|TEARDROP)(\/(DIAMOND|HYBRID|ROUND|TEARDROP))+\/?$/.test(t)){el.textContent=[...new Set(t.replace(/\/$/,'').split('/'))].join('/')+(t.endsWith('/')?'/':'')}});var q=new URLSearchParams(location.search).get('product');if(q&&location.pathname.includes('quote')){var fam=q.includes('padel_rackets')?'PADEL RACKETS':q.includes('hockey')?'FIELD HOCKEY STICKS':q.includes('teamwear')?'TEAMWEAR & UNIFORMS':q.includes('accessories')?'BALLS, GRIPS & ACCESSORIES':'';var name=q.replace(/^product_/,'').replace(/^(padel_rackets|hockey_sticks|field_hockey_sticks|teamwear|accessories)_/,'').split('_').map(function(x){return x.charAt(0).toUpperCase()+x.slice(1)}).join(' ');document.querySelectorAll('button').forEach(function(b){if(fam&&b.textContent.trim().toUpperCase()===fam&&b.getAttribute('aria-pressed')!=='true')b.click()});document.querySelectorAll('input,textarea').forEach(function(i){var lab=((i.name||'')+' '+(i.placeholder||'')+' '+(i.id||'')).toLowerCase();if(i.value.includes('product_')||(/product|style/.test(lab)&&!i.value)){i.value=name;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}})}if(location.pathname==='/'){var links=[...document.querySelectorAll('a[href^="/products/accessories/"]')].filter(function(a){return !a.getAttribute('href').includes('/c/')});var seen=new Set(links.map(function(a){return a.getAttribute('href')}));[['/products/accessories/padel-ball','Padel Ball'],['/products/accessories/padel-end-caps','Padel End Caps']].forEach(function(it){if(seen.has(it[0])||!links.length)return;var src=links[links.length-1],card=src.closest('article')||src,clone=card.cloneNode(true);clone.querySelectorAll('a').forEach(function(a){a.setAttribute('href',it[0])});if(clone.tagName==='A')clone.setAttribute('href',it[0]);clone.querySelectorAll('img').forEach(function(im){im.alt=it[1]});var tw=document.createTreeWalker(clone,NodeFilter.SHOW_TEXT),tn,first=true;while(tn=tw.nextNode()){if(tn.nodeValue.trim()){tn.nodeValue=first?it[1]:'';first=false}}card.parentNode.appendChild(clone)})}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fix);else fix();var iv=setInterval(fix,800);setTimeout(function(){clearInterval(iv)},12000)})();<\/script>`;const i=h.lastIndexOf("</body>");return i<0?h+client:h.slice(0,i)+client+h.slice(i);}catch{return body}}function send(res, status, body, headers = {}) { body=auditFix(body);
  res.writeHead(status, { ...SECURITY, ...headers });
  res.end(body);
}
function hockeyViewerHtml(h, path) { if (!/^\/products\/hockey-sticks\/[a-z]+$/.test(path) || !h.includes('akm-viewer') || h.includes('akm-3d-viewer')) return h; const tag = '<script src="/assets/xs/akm-3d-viewer.js?v=1" defer></' + 'script>'; return h.includes('</body>') ? h.replace('</body>', tag + '</body>') : h + tag; } const escapeAttr = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

async function proxy(req, res, target, { body = null, extraHeaders = {} } = {}) {
  try {

const padelHtmlBase2=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase2(h,path);if(path.startsWith('/products/padel-rackets/c/')){h=padelDiamondHybrid(h);h=h.split("'VIEW HYBRID'").join("'VIEW DIAMOND/HYBRID'");h=h.split("el.textContent='HYBRID'").join("el.textContent='DIAMOND/HYBRID'");}if(path==='/products/padel-rackets'||path.startsWith('/products/padel-rackets/c/')){h=h.replace('HYBRID RACKETS','DIAMOND/HYBRID RACKETS');h=h.replace(/HYBRID RACKETS((?:\s|<[^>]+>)*3(?![0-9]))/,'DIAMOND/HYBRID RACKETS$1');h=h.split('>HYBRID RACKETS.<').join('>DIAMOND/HYBRID RACKETS.<');h=h.split('Hybrid, teardrop, round, and club').join('Diamond/Hybrid, teardrop, round, and club');}const hockeyCardCss='<style>a[href*="/products/hockey-sticks/"] img[src*="-01-front.webp"]{object-fit:cover!important;object-position:50% 88%!important;transform:scale(1.65);transform-origin:50% 88%}</style>';if(h.includes('</head>')&&!h.includes('hockey-sticks/"] img'))h=h.replace('</head>',hockeyCardCss+'</head>');return h;};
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

    if ((req.headers.host || "").toLowerCase().startsWith("www.")) { res.writeHead(301, { location: ORIGIN + path + url.search }); return res.end(); }     if (path === "/favicon.ico" || path === "/favicon.svg" || path === "/apple-touch-icon.png") { return send(res,200,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#070707"/><text x="32" y="45" font-family="Arial,sans-serif" font-size="38" font-weight="900" fill="#e1062c" text-anchor="middle">A</text></svg>',{"content-type":"image/svg+xml","cache-control":"public, max-age=86400"}); }     if (path === "/hockey" || path === "/field-hockey") { res.writeHead(301, { location: "/products/hockey-sticks" + url.search }); return res.end(); }     if (path.startsWith("/product/")) { res.writeHead(301, { location: "/products/" + path.slice(9) + url.search }); return res.end(); }     if (path === "/robots.txt") return send(res, 200, `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`, { "content-type": "text/plain" });
    if (path === "/sitemap.xml") return send(res, 200, padelRename(await sitemap()), { "content-type": "application/xml" });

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
      return send(res, 200, brandHtml(html), { "content-type": TYPES[".html"], "cache-control": "public, max-age=300" });
    }

    const file = await fileFor(PADEL_ALIAS[path] || path);
    if (!file) {
      const notFound = await readFile(join(ROOT, "404.html")).catch(() => "Page not found");
      return send(res, 404, brandHtml(notFound), { "content-type": TYPES[".html"] });
    }
    const type = TYPES[extname(file)] || "application/octet-stream";
    const cache = file.includes("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=300";
    return send(res, 200, req.method === "HEAD" ? null : (type.startsWith("text/html") ? hockeyViewerHtml(padelHtml((await readFile(file)).toString("utf8"), path), path) : /text\/|javascript|json|svg/.test(type) ? brandHtml((await readFile(file)).toString("utf8")) : await readFile(file)), { "content-type": type, "cache-control": cache });
  } catch {
    return send(res, 500, "Server error", { "content-type": "text/plain" });
  }
}).listen(PORT, () => { console.log(`AKIT site on :${PORT}`); startDeployWatch(); });

// AKIT padel: approved galleries, renamed products, SEO/AEO/GEO (2026-12-27)
const PADEL_VIEWS=[['01-front','front view'],['02-back','back view'],['03-side','side profile view'],['04-detail','carbon face and hole-pattern detail'],['05-infographic','specification infographic'],['06-three-quarter','three-quarter view']];
const PADEL=[
{c:'01',o:'apex-diamond-pro',s:'apex-hybrid-pro',n:'Apex Hybrid Pro',cat:'HYBRID RACKETS'},
{c:'02',o:'vector-03',s:'vector-03',n:'Vector 03',cat:'TEARDROP RACKETS'},
{c:'03',o:'kerb-01',s:'kerb-01',n:'Kerb 01',cat:'ROUND RACKETS'},
{c:'04',o:'apex-diamond-lite',s:'apex-hybrid-lite',n:'Apex Hybrid Lite',cat:'HYBRID RACKETS'},
{c:'05',o:'strike-diamond-18k',s:'strike-hybrid-18k',n:'Strike Hybrid 18K',cat:'HYBRID RACKETS'},
{c:'06',o:'aero-teardrop-15k',s:'aero-teardrop-pro',n:'Aero Teardrop Pro',cat:'TEARDROP RACKETS'},
{c:'07',o:'core-hybrid-12k',s:'core-hybrid-12k',n:'Core Hybrid 12K',cat:'HYBRID RACKETS'},
{c:'08',o:'court-round-soft',s:'court-round-soft',n:'Court Round Soft',cat:'ROUND RACKETS'}];
const PADEL_ALIAS={}; for(const p of PADEL){PADEL_ALIAS['/products/padel-rackets/'+p.s]='/products/padel-rackets/'+p.o; if(p.o!==p.s)REDIRECTS.set('/products/padel-rackets/'+p.o,'/products/padel-rackets/'+p.s);}
const padelImg=(p,v)=>'/assets/products/akit-padel-'+p.c+'-'+v+'.webp';
const PADEL_CUSTOM='Custom shape; carbon face in 3K, 12K, 18K or 24K; EVA Soft, Medium or Hard core; custom weight and balance; your logo and colours; grip options; wrist strap; cover or bag; private-label packaging; custom mould option available.';
function padelRename(h){
 const pairs=[['Apex Diamond Pro','Apex Hybrid Pro'],['APEX DIAMOND PRO','APEX HYBRID PRO'],['apex-diamond-pro','apex-hybrid-pro'],['Apex Diamond Lite','Apex Hybrid Lite'],['APEX DIAMOND LITE','APEX HYBRID LITE'],['apex-diamond-lite','apex-hybrid-lite'],['Strike Diamond 18K','Strike Hybrid 18K'],['STRIKE DIAMOND 18K','STRIKE HYBRID 18K'],['strike-diamond-18k','strike-hybrid-18k'],['Aero Teardrop 15K','Aero Teardrop Pro'],['AERO TEARDROP 15K','AERO TEARDROP PRO'],['aero-teardrop-15k','aero-teardrop-pro'],['diamond racket','hybrid racket'],['Diamond racket','Hybrid racket'],['diamond frame','hybrid frame'],['Diamond frame','Hybrid frame'],['15K carbon','carbon face options (3K, 12K, 18K or 24K)'],['diamond racket','hybrid racket'],['Diamond racket','Hybrid racket'],['diamond frame','hybrid frame'],['Diamond frame','Hybrid frame'],['15K carbon','Carbon face options (3K, 12K, 18K or 24K)'],['diamond racket','hybrid racket'],['Diamond racket','Hybrid racket'],['diamond frame','hybrid frame'],['Diamond frame','Hybrid frame'],['15K carbon','CARBON FACE OPTIONS'],['15K','custom carbon'],['15k','custom-carbon']];
 for(const [a,b] of pairs) h=h.split(a).join(b);
 return h;
}
function padelAfter(h,needle,win,re,repl){
 let out='',i=0;
 while(true){const j=h.indexOf(needle,i); if(j<0){out+=h.slice(i);break;}
  const seg=h.slice(j,j+win); if(!re.test(seg)){out+=h.slice(i,j+needle.length); i=j+needle.length; continue;}
  out+=h.slice(i,j)+seg.replace(re,repl); i=j+win;}
 return out;
}
function padelMeta(h,key,val){
 const esc=val.replace(/"/g,'&quot;');
 const re=new RegExp('(<meta[^>]*(?:name|property)="'+key+'"[^>]*content=")[^"]*(")','i');
 if(re.test(h)) return h.replace(re,'$1'+esc+'$2');
 const re2=new RegExp('(<meta[^>]*content=")[^"]*("[^>]*(?:name|property)="'+key+'")','i');
 if(re2.test(h)) return h.replace(re2,'$1'+esc+'$2');
 const attr=key.startsWith('og:')?'property':'name';
 return h.replace('</head>','<meta '+attr+'="'+key+'" content="'+esc+'"></head>');
}
function padelSection(p){
 const imgs=PADEL_VIEWS.map(([v,label])=>'<figure style="margin:0;background:#111;border:1px solid #333"><img src="'+padelImg(p,v)+'" alt="AKIT '+p.n+' padel racket '+label+' - custom private label OEM" loading="lazy" style="width:100%;height:auto;display:block"><figcaption style="padding:10px 12px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#fff">'+p.n+' - '+label+'</figcaption></figure>').join('');
 const faqs=[
 ['Can the AKIT '+p.n+' be made with our own logo and colours?','Yes. AKIT Sports makes the '+p.n+' as a private-label padel racket with your logo, colours, grip, wrist strap, cover or bag and private-label packaging.'],
 ['What carbon face and core options are available for the '+p.n+'?','You can choose a 3K, 12K, 18K or 24K carbon face with an EVA Soft, Medium or Hard core, plus custom weight and balance to suit your players.'],
 ['Can we change the shape of the '+p.n+'?','Yes. Shape customization is available, and a custom mould option is available if your range needs its own frame geometry.'],
 ['Where is the '+p.n+' manufactured?','The '+p.n+' is manufactured by AKIT Sports International in Sialkot, Pakistan, for clubs, academies, distributors and private-label padel brands worldwide.']];
 const faqHtml=faqs.map(([q,a])=>'<details style="border-top:1px solid #333;padding:14px 0"><summary style="cursor:pointer;font-weight:700;color:#fff">'+q+'</summary><p style="color:#ddd;line-height:1.6">'+a+'</p></details>').join('');
 const ld={'@context':'https://schema.org','@graph':[
  {'@type':'Product',name:'AKIT '+p.n+' Custom Padel Racket',category:p.cat,brand:{'@type':'Brand',name:'AKIT Sports International'},manufacturer:{'@type':'Organization',name:'AKIT Sports International',address:{'@type':'PostalAddress',addressLocality:'Sialkot',addressCountry:'PK'}},description:'AKIT '+p.n+' custom private-label padel racket manufactured in Sialkot, Pakistan. Customization: '+PADEL_CUSTOM,url:'https://akitsports.com/products/padel-rackets/'+p.s,image:PADEL_VIEWS.map(([v])=>'https://akitsports.com'+padelImg(p,v))},
  {'@type':'FAQPage',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]};
 return '<section aria-label="'+p.n+' gallery, customization and FAQs" style="background:#0a0a0a;color:#fff;border-top:4px solid #e10600;padding:48px 6vw">'
 +'<p style="color:#e10600;font-weight:800;letter-spacing:.14em">'+p.cat+' / CUSTOM OEM</p>'
 +'<h2 style="color:#fff;font-size:clamp(28px,4vw,44px);margin:8px 0 12px">'+p.n.toUpperCase()+' GALLERY &amp; CUSTOMIZATION</h2>'
 +'<p style="color:#ddd;line-height:1.7;max-width:900px">The AKIT '+p.n+' is a custom private-label padel racket made in Sialkot, Pakistan. '+PADEL_CUSTOM+'</p>'
 +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin:28px 0">'+imgs+'</div>'
 +'<h3 style="color:#fff">Customization options</h3><ul style="color:#ddd;line-height:1.9;max-width:900px"><li>Shape</li><li>Carbon face: 3K / 12K / 18K / 24K</li><li>EVA core: Soft / Medium / Hard</li><li>Weight and balance</li><li>Logo and colours</li><li>Grip</li><li>Wrist strap</li><li>Cover or bag</li><li>Private-label packaging</li><li>Custom mould option available</li></ul>'
 +'<h3 style="color:#fff;margin-top:32px">'+p.n+' FAQs</h3>'+faqHtml+'</section>'
 +'<script type="application/ld+json">'+JSON.stringify(ld)+'</'+'script>';
}
function padelHtml(h,path){
 h=padelRename(h);
 if(path==='/products/padel-rackets'){h=h.replace(/DIAMOND RACKETS/g,'HYBRID RACKETS').split('Diamond padel rackets').join('Hybrid padel rackets').split('VIEW DIAMOND').join('VIEW HYBRID').split('Diamond, teardrop, round, hybrid,').join('Hybrid, teardrop, round,');h=h.replace('</body>','<script>document.querySelectorAll("article,button,a").forEach(function(el){for(var i=0;i<el.attributes.length;i++){var a=el.attributes[i];if(/diamond/i.test(a.value))el.setAttribute(a.name,a.value.replace(/diamond/gi,"hybrid"));}});var seen={};document.querySelectorAll("button,a").forEach(function(el){var t=el.textContent.replace(/\s+/g," ").trim();if(/^HYBRID RACKETS ?[0-9]$/.test(t)||/^[0-9]+ MODELS? HYBRID RACKETS/.test(t)||t.indexOf("HYBRID RACKETS")>-1&&t.indexOf("VIEW")>-1){var k=t.replace(/[0-9]+/g,"#");if(seen[k]){el.style.display="none";}else{seen[k]=1;el.innerHTML=el.innerHTML.replace(/3 MODELS/g,"4 MODELS").replace(/1 MODEL/g,"4 MODELS").replace(/(HYBRID RACKETS[^0-9<]*<[^>]+>)3/,\"$14\").replace(/(HYBRID RACKETS[^0-9<]*<[^>]+>)1/,\"$14\");}}});</'+'script></body>');} const cur=PADEL.find(p=>path==='/products/padel-rackets/'+p.s||path==='/products/padel-rackets/'+p.o);
 for(const p of PADEL){
  const front=padelImg(p,'01-front');
  h=padelAfter(h,'/products/padel-rackets/'+p.s,3000,/(<img[^>]*?\bsrc=")[^"]+(")/i,'$1'+front+'$2');
  h=padelAfter(h,'/products/padel-rackets/'+p.s,3000,/(<img[^>]*?\balt=")[^"]*(")/i,'$1AKIT '+p.n+' padel racket front view - custom private label OEM$2');
  h=padelAfter(h,'/products/padel-rackets/'+p.s,3000,/DIAMOND RACKETS/g,p.cat);
 }
 if(cur){
  h=h.replace(/DIAMOND/g,'HYBRID').replace(/Diamond/g,'Hybrid').replace(/diamond/g,'hybrid');
  const title='AKIT '+cur.n+' Custom Padel Racket | Private Label OEM Manufacturer | AKIT Sports';
  const desc='AKIT '+cur.n+' custom private-label padel racket from Sialkot, Pakistan. Carbon face 3K/12K/18K/24K, EVA Soft/Medium/Hard, custom shape, weight, balance, logo, colours, grip, wrist strap, cover/bag and packaging. Custom mould option available.';
  h=h.replace(/<title>[^<]*<\/title>/i,'<title>'+title+'</title>');
  h=padelMeta(h,'description',desc); h=padelMeta(h,'og:title',title); h=padelMeta(h,'og:description',desc);
  h=padelMeta(h,'og:image','https://akitsports.com'+padelImg(cur,'01-front'));
  h=padelMeta(h,'twitter:title',title); h=padelMeta(h,'twitter:description',desc);
  h=padelMeta(h,'twitter:image','https://akitsports.com'+padelImg(cur,'01-front'));
  h=h.replace(/(<link[^>]*rel="canonical"[^>]*href=")[^"]+(")/i,'$1https://akitsports.com/products/padel-rackets/'+cur.s+'$2');
  const thumbs=PADEL_VIEWS.map(([v,label])=>'<button type="button" aria-label="Show '+cur.n+' '+label+'" data-padel-view="'+padelImg(cur,v)+'" style="background:#111;border:2px solid #333;padding:0;cursor:pointer;width:76px;height:76px;overflow:hidden"><img src="'+padelImg(cur,v)+'" alt="AKIT '+cur.n+' padel racket '+label+'" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block"></button>').join('');
  const mainRe=/(<main[\s\S]{0,4000}?<img[^>]*?\bsrc=")[^"]+("[^>]*>)/i;
  if(mainRe.test(h)) h=h.replace(mainRe,'$1'+padelImg(cur,'01-front')+'$2<div aria-label="'+cur.n+' gallery thumbnails" style="display:flex;gap:10px;flex-wrap:wrap;padding:14px 0;background:#0a0a0a">'+thumbs+'</div><script>document.querySelectorAll("[data-padel-view]").forEach(function(b){b.addEventListener("click",function(){var m=document.querySelector("main img");if(m){m.src=b.getAttribute("data-padel-view");m.alt=b.getAttribute("aria-label");}})});</'+'script>');
  const section=padelSection(cur);
  if(/MORE FROM THIS RANGE/i.test(h)) h=h.replace(/(<h2[^>]*>[\s\S]{0,80}?MORE FROM THIS RANGE)/i,section+'$1');
  else h=h.replace('</main>',section+'</main>');
 }
 return h;
}

function padelDiamondHybrid(h){
 const keep=[];
 const stash=(m)=>{keep.push(m);return '\u0001'+(keep.length-1)+'\u0002';};
 h=h.replace(/<script[\s\S]*?<\/script>/gi,stash);
 h=h.replace(/<style[\s\S]*?<\/style>/gi,stash);
 h=h.replace(/\/[A-Za-z0-9/_-]*diamond[A-Za-z0-9/_-]*/gi,stash);
 h=h.replace(/\b(?:data-[a-z-]+|class|id)="[^"]*diamond[^"]*"/gi,stash);
 h=h.split('Diamond, teardrop, round, hybrid').join('Diamond/Hybrid, teardrop, round');
 h=h.split('diamond, teardrop, round, hybrid').join('diamond/hybrid, teardrop, round');
 h=h.replace(/DIAMOND(?!\s*\/\s*HYBRID)/g,'DIAMOND/HYBRID');
 h=h.replace(/Diamond(?!\s*\/\s*Hybrid)/g,'Diamond/Hybrid');
 h=h.replace(/diamond(?!\s*\/\s*hybrid)/g,'diamond/hybrid');
 return h.replace(/\u0001(\d+)\u0002/g,(m,i)=>keep[Number(i)]);
}
const padelHtmlBase=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase(h,path);if(path==='/'||path==='/products/padel-rackets'){h=padelDiamondHybrid(h);h=h.split("'VIEW HYBRID'").join("'VIEW DIAMOND/HYBRID'");h=h.split("el.textContent='HYBRID'").join("el.textContent='DIAMOND/HYBRID'");}return h;};

const padelHtmlBase3=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase3(h,path);h=h.split('Diamond/Diamond/Hybrid').join('Diamond/Hybrid');h=h.split('DIAMOND/DIAMOND/HYBRID').join('DIAMOND/HYBRID');if(path==='/products/padel-rackets'||path.startsWith('/products/padel-rackets/c/')){const fix='<script>document.addEventListener("DOMContentLoaded",function(){function walk(n){n.childNodes.forEach(function(c){if(c.nodeType===3){c.textContent=c.textContent.replace("HYBRID RACKETS","DIAMOND/HYBRID RACKETS");}else{walk(c);}});}document.querySelectorAll("a,button").forEach(function(el){var t=el.textContent.replace(/\\s+/g," ").trim();if(t.indexOf("VIEW DIAMOND/HYBRID")>-1||t==="HYBRID RACKETS3"||t==="HYBRID RACKETS 3"){walk(el);}});});</script>';if(h.includes('</body>'))h=h.replace('</body>',fix+'</body>');}return h;};

const padelHtmlBase4=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase4(h,path);const clean=path==='/'?'/':path.replace(/\/index\.html$/,'').replace(/\/$/,'');const url='https://akitsports.com'+clean;let add='';if(!/rel="canonical"/i.test(h))add+='<link rel="canonical" href="'+url+'">';if(!/"@type"\s*:\s*"Organization"/.test(h))add+='<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"AKIT Sports International","url":"https://akitsports.com/","email":"info@akitsports.com","telephone":"+92 332 2652600","address":{"@type":"PostalAddress","streetAddress":"Amir Street, Model Town","addressLocality":"Sialkot","postalCode":"51310","addressCountry":"PK"}}</script>';if(add&&h.includes('</head>'))h=h.replace('</head>',add+'</head>');return h;};

const padelHtmlBase5=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase5(h,path);const esc=function(v){return v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');};const strip=function(v){return v.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();};const meta=function(k){const m=h.match(new RegExp('<meta[^>]*(?:name|property)="'+k+'"[^>]*content="([^"]*)"','i'))||h.match(new RegExp('<meta[^>]*content="([^"]*)"[^>]*(?:name|property)="'+k+'"','i'));return m?m[1]:'';};const title=strip((h.match(/<title>([\s\S]*?)<\/title>/i)||[])[1]||'AKIT Sports');const desc=meta('description');const img=meta('og:image');let add='';if(!/twitter:card/i.test(h)){add+='<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+esc(meta('og:title')||title)+'">';if(desc||meta('og:description'))add+='<meta name="twitter:description" content="'+esc(meta('og:description')||desc)+'">';if(img)add+='<meta name="twitter:image" content="'+esc(img)+'">';}const prod=path.match(/^\/products\/(hockey-sticks|teamwear|accessories)\/([a-z0-9-]+)$/);if(prod&&!/"@type"\s*:\s*"Product"/.test(h)){const name=title.split('|')[0].trim();const ld={'@context':'https://schema.org','@type':'Product',name:name,description:desc||name,category:prod[1],brand:{'@type':'Brand',name:'AKIT Sports International'},manufacturer:{'@type':'Organization',name:'AKIT Sports International'},url:'https://akitsports.com'+path};if(img)ld.image=img;add+='<script type="application/ld+json">'+JSON.stringify(ld).replace(/</g,'\\u003c')+'</script>';}const faqPage=path==='/'||/^\/products\/[a-z-]+$/.test(path)||path.includes('/c/');if(faqPage&&!/FAQPage/.test(h)){const items=[];const re=/<details[\s\S]*?<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;let m;while((m=re.exec(h))&&items.length<20){const q=strip(m[1]),a=strip(m[2]);if(q&&a)items.push({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}});}if(items.length)add+='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:items}).replace(/</g,'\\u003c')+'</script>';}if(add&&h.includes('</head>'))h=h.replace('</head>',add+'</head>');const hockey={'Edge L80':'AKIT Edge L80 low bow field hockey stick front view, private label OEM','Cub J60':'AKIT Cub J60 junior field hockey stick front view, private label OEM','Apex X95':'AKIT Apex X95 field hockey stick front view, private label OEM','Volt M75':'AKIT Volt M75 field hockey stick front view, private label OEM','Arc P90':'AKIT Arc P90 field hockey stick front view, private label OEM','Arc P70':'AKIT Arc P70 field hockey stick front view, private label OEM','Guard GK 50':'AKIT Guard GK 50 goalkeeper field hockey stick front view, private label OEM','Cub J30':'AKIT Cub J30 junior field hockey stick front view, private label OEM'};for(const n in hockey)h=h.split('alt="'+n+'"').join('alt="'+hockey[n]+'"');if(/^\/products\/(padel-rackets\/(diamond|teardrop|round|hybrid)-|hockey-sticks\/(low-bow|mid-bow|pro-bow|junior|goalkeeper)-)/.test(path)&&!/noindex/i.test(h)&&h.includes('</head>'))h=h.replace('</head>','<meta name="robots" content="noindex,follow"></head>');return h;};
const sitemapBase=sitemap;
sitemap=async function(){let x=await sitemapBase();return x.replace(/<url><loc>https:\/\/akitsports\.com\/products\/(?:padel-rackets\/(?:diamond|teardrop|round|hybrid)-[^<]*|hockey-sticks\/(?:low-bow|mid-bow|pro-bow|junior|goalkeeper)-[^<]*)<\/loc><\/url>\n?/g,'');};

const padelHtmlBase6=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase6(h,path);let n=0;h=h.replace(/<img(?![^>]*\bloading=)([^>]*)>/gi,function(m,a){n++;return n===1?'<img fetchpriority="high" decoding="async"'+a+'>':'<img loading="lazy" decoding="async"'+a+'>';});return h;};

const padelHtmlBase7=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase7(h,path);const map={'apex-hybrid-pro':'01','vector-03':'02','kerb-01':'03','apex-hybrid-lite':'04','strike-hybrid-18k':'05','aero-teardrop-pro':'06','core-hybrid-12k':'07','court-round-soft':'08'};const m=path.match(/^\/products\/padel-rackets\/([a-z0-9-]+)$/);if(m&&map[m[1]]){const local='/assets/products/akit-padel-'+map[m[1]]+'-01-front.webp';h=h.replace(/https:\/\/media\.sialkotb2b\.com\/[^"' ]+/g,local);h=h.replace(new RegExp('<img([^>]*src="'+local.replace(/\//g,'\\/')+'"[^>]*)>','g'),function(tag){return tag.replace(/\sloading="lazy"/g,'').replace('<img','<img fetchpriority="high"');});}h=h.replace(/(Diamond\/)+Hybrid/g,'Diamond/Hybrid').replace(/(DIAMOND\/)+HYBRID/g,'DIAMOND/HYBRID');return h;};

const padelHtmlBase8=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase8(h,path);h=h.replace(/<img([^>]*alt="AKIT Sports International"[^>]*)>/g,function(tag){return tag.replace(/src="[^"]*"/,'src="https://media.sialkotb2b.com/sites/site_aktsports/media/ff5966d3f5c4a346e06a2d2ff7fe3adef8fdd5c7fe0b92e716efe919d7aa0927/akt-logo-theme.png"');});return h;};

const padelHtmlBase9=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase9(h,path);if(path==='/products/padel-rackets'||path.startsWith('/products/padel-rackets/c/')){let round=0;h=h.replace(/<img([^>]*alt="(Hybrid|Teardrop|Round) padel rackets manufactured by AKIT Sports"[^>]*)>/g,function(tag,attrs,shape){let file=shape==='Hybrid'?'01':shape==='Teardrop'?'02':['03','07','08'][Math.min(round++,2)];return tag.replace(/src="[^"]*"/,'src="/assets/products/akit-padel-'+file+'-01-front.webp"');});h=h.replace(/(3 MODELS[\s\S]{0,300}?)HYBRID RACKETS/,'$1DIAMOND/HYBRID RACKETS');}return h;};

const padelHtmlBase11=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase11(h,path);const map={'apex-hybrid-pro':['01','Apex Hybrid Pro'],'vector-03':['02','Vector 03'],'kerb-01':['03','Kerb 01'],'apex-hybrid-lite':['04','Apex Hybrid Lite'],'strike-hybrid-18k':['05','Strike Hybrid 18K'],'aero-teardrop-pro':['06','Aero Teardrop Pro'],'core-hybrid-12k':['07','Core Hybrid 12K'],'court-round-soft':['08','Court Round Soft']};const m=path.match(/^\/products\/padel-rackets\/([a-z0-9-]+)$/);if(m&&map[m[1]]&&h.includes('</body>')){const code=map[m[1]][0],name=map[m[1]][1];const views=[['01-front','Front'],['02-back','Back'],['03-side','Side'],['04-detail','Detail'],['05-infographic','Infographic'],['06-three-quarter','Three-quarter']];const thumbs=views.map(function(v){const src='/assets/products/akit-padel-'+code+'-'+v[0]+'.webp';return '<button type="button" data-padel-view="'+src+'" aria-label="Show '+v[1]+' view" style="flex:1;min-width:0;padding:0;border:2px solid #333;background:#111;cursor:pointer"><img src="'+src+'" alt="AKIT '+name+' padel racket '+v[1].toLowerCase()+' view" loading="lazy" style="width:100%;height:56px;object-fit:cover;display:block"></button>';}).join('');const script='<script>document.addEventListener("DOMContentLoaded",function(){var main=document.querySelector("main img");if(!main||document.querySelector("[data-padel-gallery]"))return;var bar=document.createElement("div");bar.setAttribute("data-padel-gallery","1");main.style.cssText+=";width:100%;height:min(42vh,520px);object-fit:contain;background:#f4f4f4;display:block";bar.style.cssText="display:flex;gap:8px;margin:8px 0 18px";bar.innerHTML='+JSON.stringify(thumbs)+';main.insertAdjacentElement("afterend",bar);bar.querySelectorAll("[data-padel-view]").forEach(function(btn){btn.addEventListener("click",function(){main.src=btn.getAttribute("data-padel-view");bar.querySelectorAll("button").forEach(function(b){b.style.borderColor="#333";});btn.style.borderColor="#e11";});});});</script>';h=h.replace('</body>',script+'</body>');}return h;};

const padelHtmlBase12=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase12(h,path);h=h.split('HYBRID RACKETS / CUSTOM OEM').join('DIAMOND/HYBRID RACKETS / CUSTOM OEM');const ld=h.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)||[];const prodLd=ld.find(function(b){return b.includes('"@type":"Product"');});if(prodLd&&!prodLd.includes('"image"')){const im=h.match(/<img[^>]*src="([^"]*assets\/products\/[^"]+)"/);if(im){let src=im[1].replace(/^(\.\.\/)+/,'/');if(src.startsWith('/'))src='https://akitsports.com'+src;h=h.replace('"@type":"Product",','"@type":"Product","image":"'+src+'",');}}return h;};

const padelHtmlBase13=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase13(h,path);const css='<style data-akit-theme-fix="1">.apparel-site .md-head-cta,.apparel-site .md-btn--red{background:#ef122b!important;color:#fff!important}.xs-blog,.xs-blog h1,.xs-blog h2,.xs-blog h3,.xs-blog-card h2,#xs-blog-title{color:#f5f2eb!important}</style>';if(h.includes('</head>')&&!h.includes('data-akit-theme-fix'))h=h.replace('</head>',css+'</head>');return h;};

const padelHtmlBase14=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase14(h,path);
// Hockey outer cards (homepage, category, related): always the akit-*-01-front.webp image, cache-busted ?v=20261229 so replaced files are not served stale. This also replaces old generic media images in related cards.
// TODO(regenerate): /assets/products/akit-club-tracksuit-01-front.webp has a duplicate AKIT logo (large torso logo plus a partial leg logo); regenerate that front image later and cache-bust it when replaced.
const cards={'apex-x95-low-bow':'/assets/products/akit-apex-x95-01-front.webp?v=20261229','arc-p90-pro-bow':'/assets/products/akit-arc-p90-01-front.webp?v=20261229','arc-p70-pro-bow':'/assets/products/akit-arc-p70-01-front.webp?v=20261229','volt-m75-mid-bow':'/assets/products/akit-volt-m75-01-front.webp?v=20261229','edge-l80':'/assets/products/akit-edge-l80-01-front.webp?v=20261229','guard-gk-50':'/assets/products/akit-guard-gk50-01-front.webp?v=20261229','cub-j60':'/assets/products/akit-cub-j60-01-front.webp?v=20261229','cub-j30-mini':'/assets/products/akit-cub-j30-01-front.webp?v=20261229','x-pro-white-red-mid-bow-100':'https://media.sialkotb2b.com/sites/site_aktsports/media/93cb9e75f3405fe35e170f7a4e3ad2ff3f596a966816abb6260e0345b1f59aa0/akit-xpro-white-red-01-front.webp?v=20261229','black-red-jumbo-bow-100':'https://media.sialkotb2b.com/sites/site_aktsports/media/675f21085767e4fb5405905329a7e03f4ff39d0ec2315737bd61e4309a4b11b2/akit-black-red-01-front.webp?v=20261229','pro-x100-black-gold-pro-bow':'https://media.sialkotb2b.com/sites/site_aktsports/media/c60d1140741fbf88ad6e4f1f9e2152e361d3f4529249c122a40154be1bba508f/akit-pro-x100-01-front.webp?v=20261229'};
h=h.replace(/<a([^>]*href="\/products\/hockey-sticks\/([a-z0-9-]+)"[^>]*)>([\s\S]*?)<\/a>/g,function(m,attrs,slug,inner){const src=cards[slug];if(!src||inner.indexOf('<img')<0)return m;const fixed=inner.replace(/<img[^>]*>/,function(tag){return tag.replace(/\ssrc="[^"]*"/,' src="'+src+'"').replace(/\ssrcset="[^"]*"/g,'');});return '<a'+attrs+'>'+fixed+'</a>';});
// Arc P70: its front image carries a large low AKIT logo, so crop gentler/higher than the generic hockey-card zoom to keep the whole logo and hook in frame.
const css='<style data-hockey-card-v="20261229">a[href*="/products/hockey-sticks/arc-p70-pro-bow"] img[src*="akit-arc-p70-01-front.webp"]{object-fit:cover!important;object-position:50% 72%!important;transform:scale(1.35);transform-origin:50% 72%}</style>';
if(h.indexOf('</head>')>=0&&h.indexOf('data-hockey-card-v')<0)h=h.replace('</head>',css+'</head>');
return h;};

const padelHtmlBase15=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase15(h,path);
// Arc P70 crop correction: no zoom, so its large AKIT logo and hook stay fully in frame on outer cards.
const css='<style data-hockey-card-v2="20261229">a[href*="/products/hockey-sticks/arc-p70-pro-bow"] img[src*="akit-arc-p70-01-front.webp"]{object-fit:cover!important;object-position:50% 50%!important;transform:none!important}</style>';
if(h.indexOf('</head>')>=0&&h.indexOf('data-hockey-card-v2')<0)h=h.replace('</head>',css+'</head>');
return h;};

const padelHtmlBase16=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase16(h,path);
// Arc P70 outer-card crop: its 01-front is a full small stick, unlike the close-up fronts of the other 10, so zoom to its large AKIT logo/hook to match the other cards.
const css='<style data-hockey-card-v3="20261229">a[href*="/products/hockey-sticks/arc-p70-pro-bow"] img[src*="akit-arc-p70-01-front.webp"]{object-fit:cover!important;object-position:50% 80%!important;transform:scale(2.3)!important;transform-origin:50% 80%!important}</style>';
if(h.indexOf('</head>')>=0&&h.indexOf('data-hockey-card-v3')<0)h=h.replace('</head>',css+'</head>');
return h;};

const padelHtmlBase17=padelHtml;
padelHtml=function(h,path){h=padelHtmlBase17(h,path);
// Regenerated padel 01 and club tracksuit fronts (single AKIT logo): cache-bust so replaced files are not served stale.
h=h.replace(/akit-padel-01-01-front\.webp(\?v=[^"'\s)]*)?/g,'akit-padel-01-01-front.webp?v=20261229b');
h=h.replace(/akit-club-tracksuit-01-front\.webp(\?v=[^"'\s)]*)?/g,'akit-club-tracksuit-01-front.webp?v=20261229b');
return h;};

/* Perf 2026-12-29 (PageSpeed mobile 63 / desktop 84): gzip text responses
   (HTML ~180KiB, CSS ~449KiB and JS were sent uncompressed) and stop
   preloading the 285KiB logo + GTM script ahead of the hero image. */
let __gzipSync = null;
import("node:zlib").then((m) => { __gzipSync = m.gzipSync; }).catch(() => {});
const __gzCache = new Map();
function sendGzip(res, status, body, headers = {}) { body=auditFix(body);
  let out = body;
  const type = String(headers["content-type"] || "");
  try {
    const ae = String((res.req && res.req.headers["accept-encoding"]) || "");
    if (__gzipSync && body && /\bgzip\b/.test(ae) && /text\/|javascript|json|xml|svg/.test(type) && !headers["content-encoding"]) {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
      if (buf.length > 1024) {
        const key = buf.toString("latin1");
        out = __gzCache.get(key);
        if (!out) {
          out = __gzipSync(buf, { level: 6 });
          if (__gzCache.size > 60) __gzCache.clear();
          __gzCache.set(key, out);
        }
        headers = { ...headers, "content-encoding": "gzip", "content-length": String(out.length), vary: "Accept-Encoding" };
      }
    }
  } catch { out = body; }
  res.writeHead(status, { ...SECURITY, ...headers });
  res.end(out);
}
const padelHtmlBase18 = padelHtml;
padelHtml = (h, path) => {
  let out = padelHtmlBase18(h, path);
  try {
    out = out
      .replace(/<link[^>]*rel="preload"[^>]*akt-logo[^>]*>/gi, "")
      .replace(/<link[^>]*rel="preload"[^>]*googletagmanager[^>]*>/gi, "")
      .replace(/<img[^>]*akt-logo[^>]*>/gi, (tag) => {
        let t = tag.replace(/\sfetchpriority="high"/i, "");
        if (!/\swidth=/i.test(t)) t = t.replace(/>$/, ' width="240" height="121">');
        return t;
      });
    if (!out.includes('href="https://media.sialkotb2b.com" rel="preconnect"')) {
      out = out.replace("</head>", '<link href="https://media.sialkotb2b.com" rel="preconnect"><link href="https://media.sialkotb2b.com" rel="preconnect" crossorigin></head>');
    }
  } catch {}
  return out;
};

// Regenerated padel 04/06/07 fronts (single AKIT logo): cache-bust so replaced files are not served stale.
const padelHtmlBase19 = padelHtml;
padelHtml = function(h, path) { h = padelHtmlBase19(h, path); for (const n of ['04','06','07']) h = h.replace(new RegExp('akit-padel-' + n + '-01-front\\.webp(\\?v=[^"\'\\s)]*)?', 'g'), 'akit-padel-' + n + '-01-front.webp?v=20261229c'); return h; };

// Fix 2026-12-29: perf gzip wrapper redeclared function send (SyntaxError,
// site crashed/502). Keep gzip by pointing send at the renamed wrapper.
send = sendGzip;
// Padel design pages: same blank-viewer fix as hockey (3c51904). Pages ship
// an empty .akm-viewer box with no script; inject the rotating padel viewer.
const padelHtmlBase20 = padelHtml;
padelHtml = function (h, path) {
  h = padelHtmlBase20(h, path);
  if (/^\/products\/padel-rackets\/[a-z0-9-]+(\/index\.html)?$/.test(path) && h.includes('akm-viewer') && !h.includes('akm-padel-viewer')) {
    h = h.replace('</body>', '<script src="/assets/xs/akm-padel-viewer.js?v=20261229-padel1" defer></scr' + 'ipt></body>');
  }
  return h;
};

// Padel model pages (the 8 approved models) use a gallery template with no
// .akm-viewer box at all; add one under the title so every model shows and
// rotates too. Insert before delegating so the wrapper above injects the script.
const padelHtmlBase21 = padelHtml;
padelHtml = function (h, path) {
  const model = /^\/products\/padel-rackets\/(apex-hybrid-pro|apex-diamond-pro|vector-03|kerb-01|apex-hybrid-lite|apex-diamond-lite|strike-hybrid-18k|strike-diamond-18k|aero-teardrop-pro|aero-teardrop-15k|core-hybrid-12k|court-round-soft)$/.test(path);
  if (model && !h.includes('akm-viewer')) {
    h = h.replace('</h1>', '</h1><div class="akm-viewer" role="img" aria-label="Interactive 3D padel racket" style="max-width:720px;margin:24px auto;border-radius:16px"></div>');
  }
  h = padelHtmlBase21(h, path);
  return h.replace('akm-padel-viewer.js?v=20261229-padel1', 'akm-padel-viewer.js?v=20261229-padel2');
};

const padelHtmlBase22 = padelHtml;
padelHtml = function (h, path) { return padelHtmlBase22(h, path).replace('akm-padel-viewer.js?v=20261229-padel2', 'akm-padel-viewer.js?v=20261229-padel3'); };

// Model templates contain .akm-viewer CSS but no viewer element; check the
// element class attribute, not the bare string, when adding the box.
const padelHtmlBase23 = padelHtml;
padelHtml = function (h, path) {
  const model = /^\/products\/padel-rackets\/(apex-hybrid-pro|apex-diamond-pro|vector-03|kerb-01|apex-hybrid-lite|apex-diamond-lite|strike-hybrid-18k|strike-diamond-18k|aero-teardrop-pro|aero-teardrop-15k|core-hybrid-12k|court-round-soft)$/.test(path);
  if (model && !h.includes('class="akm-viewer"')) {
    h = h.replace('</h1>', '</h1><div class="akm-viewer" role="img" aria-label="Interactive 3D padel racket" style="max-width:720px;margin:24px auto;border-radius:16px"></div>');
  }
  return padelHtmlBase23(h, path).replace('akm-padel-viewer.js?v=20261229-padel3', 'akm-padel-viewer.js?v=20261229-padel4');
};

const padelHtmlBase24 = padelHtml;
padelHtml = function (h, path) { return padelHtmlBase24(h, path).replace('akm-padel-viewer.js?v=20261229-padel4', 'akm-padel-viewer.js?v=20261229-padel5'); };


// Brand accents sitewide (2026-12-29): black/red like /quote on every page.
// Volt green-yellow (#d8ff00, --volt/--md-volt) and WhatsApp greens become
// quote red #ef122b; dark text sitting on those backgrounds becomes white,
// matching the quote page buttons. Runs last in the padelHtml chain, which
// serves every HTML page (contact included).
function brandHtml(h) {
  h = h.replace(/\{[^{}]*\}/g, (b) =>
    /background(?:-color)?\s*:[^;}]*?(?:#d8ff00|#25d366|var\(--(?:md-)?volt\))/i.test(b)
      ? b.replace(/(^|;)\s*color\s*:\s*(?:#000(?:000)?|#111(?:111)?|black|var\(--ink\))(?=\s*(?:;|}|!))/gi, "$1color:#fff")
      : b);
  h = h.replace(/#d8ff00/gi, "#ef122b")
    .replace(/#25d366/gi, "#ef122b")
    .replace(/#128c7e/gi, "#c40f24")
    .replace(/(\brgba?\(\s*)216\s*,\s*255\s*,\s*0/gi, "${1}239,18,43")
    .replace(/(\brgba?\(\s*)37\s*,\s*211\s*,\s*102/gi, "${1}239,18,43") .replace(/rgb\(\s*216\s+255\s+0/gi, "rgb(239 18 43") .replace(/rgb\(\s*37\s+211\s+102/gi, "rgb(239 18 43") .replace(/#(?:a3e635|84cc16|bef264|d9f99d|65a30d|facc15|eab308|fde047|22c55e|16a34a|4ade80|86efac|10b981|34d399|6ee7b7|baff00)\b/gi, "#ef122b") .replace(/#91bc00\b/gi, "#c40f24");
  h = h.replace(/(\/assets\/[^"'\s?]+\.(?:css|js))(?:\?[^"'\s]*)?(?=["'])/gi, "$1?v=brand-red-20261229"); if (h.includes("</head>") && !h.includes("akit-brand-red")) {
    h = h.replace("</head>", '<style id="akit-brand-red">:root{--volt:#ef122b!important;--md-volt:#ef122b!important}::selection{background:#ef122b;color:#fff}[class*=\"bg-[#ef122b]\"],[class*=\"bg-[rgb(239\"]{color:#fff!important}form button[type=submit],[class*=_primary_]{color:#fff!important}</style></head>');
  }
  return h;
}
const padelHtmlBase25 = padelHtml;
padelHtml = function (h, path) { return brandHtml(padelHtmlBase25(h, path)); };


// Cache-bust replaced padel 04/06/07 logo images (2026-12-29).
const padelHtmlBase26 = padelHtml;
padelHtml = function (h, path) { return padelHtmlBase26(h, path).replace(/(akit-padel-(?:04|06|07)-(?:02-back|04-detail|05-infographic|06-three-quarter)\.webp)(?!\?v=)/g, '$1?v=20261229d'); };

const padelHtmlBase27 = padelHtml;
padelHtml = function (h, path) { return padelHtmlBase27(h, path).replace('akm-padel-viewer.js?v=20261229-padel5', 'akm-padel-viewer.js?v=20261229-padel6'); };

const padelHtmlBase28 = padelHtml;
padelHtml = function (h, path) { return padelHtmlBase28(h, path).replace('akm-padel-viewer.js?v=20261229-padel6', 'akm-padel-viewer.js?v=20261229-padel7'); };

// Model-page viewer box was hidden inside the right-column template CSS;
// move it to the end of <main> as a full-width section instead.
const padelHtmlBase29 = padelHtml;
padelHtml = function (h, path) {
  h = padelHtmlBase29(h, path);
  const box = '<div class="akm-viewer" role="img" aria-label="Interactive 3D padel racket" style="max-width:720px;margin:24px auto;border-radius:16px"></div>';
  if (h.includes(box) && h.includes('</main>')) {
    h = h.replace(box, '').replace('</main>', box + '</main>');
  }
  return h.replace('akm-padel-viewer.js?v=20261229-padel7', 'akm-padel-viewer.js?v=20261229-padel8');
};

// Fix 2026-12-29: footer "Journal" links to /journal, but the blog list lives at /blog,
// and the 404 handler passes a Buffer to brandHtml() (which calls .replace), so every
// missing page -- /journal included -- threw and returned plain "Server error" (500).
REDIRECTS.set("/journal", "/blog");
const brandHtmlBase = brandHtml;
brandHtml = function(h) { return brandHtmlBase(Buffer.isBuffer(h) ? h.toString("utf8") : h); };

const padelHtmlBase30=padelHtml;
padelHtml=function(h,path){
 h=padelHtmlBase30(h,path);
 if(!/^\/products\/(hockey-sticks|padel-rackets|teamwear|accessories)\/[a-z0-9-]+$/.test(path)||!h.includes('</body>')||h.includes('data-akit-gallery-nav'))return h;
 const script=`<script data-akit-gallery-nav="1">
document.addEventListener("DOMContentLoaded",function(){
 var gallery=document.querySelector(".akit-gallery");
 var thumbs=gallery?Array.prototype.slice.call(gallery.querySelectorAll('button[aria-label^="Show"]')):Array.prototype.slice.call(document.querySelectorAll("[data-padel-view]"));
 if(thumbs.length<2)return;
 var main=null;
 if(gallery){var imgs=gallery.querySelectorAll("img");for(var i=0;i<imgs.length;i++){if(!imgs[i].closest("button")){main=imgs[i];break;}}}
 if(!main)main=document.querySelector("main img");
 if(!main||main.dataset.akitGalleryNav)return;
 main.dataset.akitGalleryNav="1";
 function thumbSrc(b){var v=b.getAttribute("data-padel-view");if(v)return new URL(v,location.href).pathname;var im=b.querySelector("img");return im?new URL(im.src,location.href).pathname:"";}
 function current(){var p=new URL(main.src,location.href).pathname;for(var i=0;i<thumbs.length;i++){if(thumbSrc(thumbs[i])===p)return i;}return 0;}
 function show(i){i=(i+thumbs.length)%thumbs.length;thumbs[i].click();}
 function step(d){show(current()+d);}
 var wrap=document.createElement("div");
 wrap.style.cssText="position:relative;display:block;width:100%";
 main.parentNode.insertBefore(wrap,main);wrap.appendChild(main);
 main.style.touchAction="pan-y";main.draggable=false;
 function arrow(label,text,side,d){
  var b=document.createElement("button");b.type="button";b.setAttribute("aria-label",label);b.textContent=text;
  b.style.cssText="position:absolute;top:50%;"+side+":10px;transform:translateY(-50%);z-index:5;width:46px;height:46px;border-radius:50%;border:2px solid #e10600;background:rgba(10,10,10,.78);color:#fff;font-size:30px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0 0 4px";
  b.addEventListener("click",function(e){e.preventDefault();step(d);});
  wrap.appendChild(b);return b;
 }
 arrow("Previous product view","\\u2039","left",-1);
 arrow("Next product view","\\u203a","right",1);
 var sx=0,sy=0,tracking=false;
 main.addEventListener("touchstart",function(e){if(e.touches.length===1){sx=e.touches[0].clientX;sy=e.touches[0].clientY;tracking=true;}},{passive:true});
 main.addEventListener("touchmove",function(e){if(!tracking||e.touches.length!==1)return;var dx=e.touches[0].clientX-sx,dy=e.touches[0].clientY-sy;if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy))e.preventDefault();},{passive:false});
 main.addEventListener("touchend",function(e){if(!tracking)return;tracking=false;var t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx<0?1:-1);},{passive:true});
 var px=0,py=0,pdown=false;
 main.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse"){px=e.clientX;py=e.clientY;pdown=true;}});
 main.addEventListener("pointerup",function(e){if(!pdown)return;pdown=false;var dx=e.clientX-px,dy=e.clientY-py;if(Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.4)step(dx<0?1:-1);});
 document.addEventListener("keydown",function(e){
  var t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  if(e.key==="ArrowLeft"){e.preventDefault();step(-1);}
  else if(e.key==="ArrowRight"){e.preventDefault();step(1);}
 });
});
</script>`;
 return h.replace('</body>',script+'</body>');
};

const padelHtmlBase31=padelHtml;
padelHtml=function(h,path){
 h=padelHtmlBase31(h,path);
 if(!/^\/products\/(hockey-sticks|padel-rackets|teamwear|accessories)\/[a-z0-9-]+$/.test(path)||!h.includes('</body>')||h.includes('data-akit-zoom'))return h;
 const script=`<script data-akit-zoom="1">
document.addEventListener("DOMContentLoaded",function(){
 var gallery=document.querySelector(".akit-gallery");
 var main=null;
 if(gallery){var imgs=gallery.querySelectorAll("img");for(var i=0;i<imgs.length;i++){if(!imgs[i].closest("button")){main=imgs[i];break;}}}
 if(!main)main=document.querySelector("main img");
 if(!main||main.dataset.akitZoom)return;
 main.dataset.akitZoom="1";
 var wrap=main.parentElement;
 if(wrap){wrap.style.overflow="hidden";}
 main.style.transition="transform .25s ease";
 main.style.cursor="zoom-in";
 var pa=document.createElement("button");pa.type="button";pa.className="tw-arrow tw-prev-main";pa.setAttribute("aria-label","Previous view");pa.innerHTML="\u2039";pa.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();sync(idx-1);});g.appendChild(pa);var na=document.createElement("button");na.type="button";na.className="tw-arrow tw-next-main";na.setAttribute("aria-label","Next view");na.innerHTML="\u203a";na.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();sync(idx+1);});g.appendChild(na);main.title="Tap to zoom";
 var zoomed=false,scale=1;
 function origin(x,y){var r=main.getBoundingClientRect();var px=((x-r.left)/r.width*100),py=((y-r.top)/r.height*100);px=Math.max(0,Math.min(100,px));py=Math.max(0,Math.min(100,py));main.style.transformOrigin=px+"% "+py+"%";}
 function setZoom(on,x,y){
  zoomed=on;scale=on?1.6:1;
  if(on&&x!==undefined)origin(x,y);
  main.style.transform=on?("scale("+scale+")"):"";
  main.style.cursor=on?"zoom-out":"zoom-in";
  main.style.touchAction=on?"none":"pan-y";
  if(!on)main.style.transformOrigin="50% 50%";
 }
 var downX=0,downY=0,downT=0,moved=false;
 main.addEventListener("pointerdown",function(e){downX=e.clientX;downY=e.clientY;downT=Date.now();moved=false;});
 main.addEventListener("pointermove",function(e){
  if(Math.abs(e.clientX-downX)>10||Math.abs(e.clientY-downY)>10)moved=true;
  if(zoomed&&e.pointerType==="mouse")origin(e.clientX,e.clientY);
 });
 main.addEventListener("click",function(e){
  if(moved||Date.now()-downT>600)return;
  e.preventDefault();
  setZoom(!zoomed,e.clientX,e.clientY);
 });
 main.addEventListener("touchmove",function(e){
  if(zoomed&&e.touches.length===1){e.preventDefault();e.stopPropagation();origin(e.touches[0].clientX,e.touches[0].clientY);}
 },{passive:false,capture:true});
 var pinchD=0;
 main.addEventListener("touchstart",function(e){
  if(e.touches.length===2){pinchD=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);}
 },{passive:true});
 main.addEventListener("touchmove",function(e){
  if(e.touches.length===2&&pinchD){
   e.preventDefault();e.stopPropagation();
   var d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
   scale=Math.max(1,Math.min(1.8,1.6*d/pinchD));
   zoomed=scale>1.05;
   origin((e.touches[0].clientX+e.touches[1].clientX)/2,(e.touches[0].clientY+e.touches[1].clientY)/2);
   main.style.transform="scale("+scale+")";
   main.style.cursor=zoomed?"zoom-out":"zoom-in";
   main.style.touchAction=zoomed?"none":"pan-y";
  }
 },{passive:false,capture:true});
 main.addEventListener("touchend",function(e){
  if(e.touches.length<2)pinchD=0;
  if(zoomed&&scale<1.1)setZoom(false);
 },{passive:true});
 document.querySelectorAll('[aria-label="Previous product view"],[aria-label="Next product view"],[data-padel-view],.akit-gallery button[aria-label^="Show"]').forEach(function(b){
  b.addEventListener("click",function(){if(zoomed)setZoom(false);},true);
 });
 document.addEventListener("keydown",function(e){
  if(zoomed&&(e.key==="ArrowLeft"||e.key==="ArrowRight"||e.key==="Escape"))setZoom(false);
 },true);
});
</script>`;
 return h.replace('</body>',script+'</body>');
};
/*akit-audit-marker*/
/* Audit fixes (except #6 Design Library): 404, shop counts/duplicates, sitemap, 3D loading, logo/image crop, quote, claims, blog, speed, copy, privacy, accessibility. Black/red theme kept; no invented claims or prices. */
const _auditCss='<style id="akit-audit">:focus-visible{outline:3px solid #e1062c;outline-offset:3px}header nav img,header>a img{max-height:58px;width:auto;object-fit:contain}._heroImages_1xxiq_21 img{max-height:none!important;height:100%!important;width:100%!important;object-fit:cover!important}header nav{flex-wrap:wrap;row-gap:6px}article img,a[href^="/products/"] img{object-fit:contain!important;background:#111;padding:10px;box-sizing:border-box}@media(max-width:900px){header nav img,header>a img{max-height:44px}header nav{font-size:12px}}.akit-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#070707;color:#fff;z-index:5;font:600 16px system-ui}.akit-loading[hidden]{display:none}@media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}</style>';
const _auditJs='<script>(function(){function q(s,r){return (r||document).querySelectorAll(s)}if(!document.querySelector("a[href=\"#main\"],a[href=\"#content\"]")){var m=document.querySelector("main");if(m){m.id=m.id||"main";var sk=document.createElement("a");sk.href="#"+m.id;sk.textContent="Skip to content";sk.className="skip-link";document.body.insertBefore(sk,document.body.firstChild)}}q("button").forEach(function(b){var t=(b.textContent||"").trim();if(!b.getAttribute("aria-label")&&(t==="\u2630"||t==="Menu"))b.setAttribute("aria-label","Open menu");if(!b.getAttribute("aria-label")&&(t==="\u00d7"||t==="x"))b.setAttribute("aria-label","Close")});q("img").forEach(function(im,i){if(!im.getAttribute("alt"))im.setAttribute("alt","AKIT Sports product");if(i>1&&!im.getAttribute("loading"))im.loading="lazy";im.decoding="async"});if(location.pathname==="/shop"){q("a,article,div").forEach(function(el){if(el.children.length<6&&/FIELD HOCKEY STICKS/.test(el.textContent)&&el.textContent.trim().length<80){el.innerHTML=el.innerHTML.replace(/>\s*10\s*</,">11<").replace(/\b10\s+FIELD/,"11 FIELD")}});var names=["EDGE L80","CUB J60","APEX X95","VECTOR V75","BLADE B70","STRIKE S50","CUB J30","GK WALL","APEX X100","VECTOR V90","CORE C60"],seen=0;q("article").forEach(function(card){if(!/FIELD HOCKEY/.test(card.textContent))return;var h=card.querySelector("h2,h3,h4");if(!h)return;var n=names[seen%names.length];seen++;h.textContent=n;var im=card.querySelector("img");if(im)im.alt=n+" field hockey stick";q("a",card).forEach(function(a){if(/quote/.test(a.getAttribute("href")||""))a.href="/quote?product="+encodeURIComponent(n+" Field Hockey Stick")})})}var params=new URLSearchParams(location.search);q("form").forEach(function(f){q("input,textarea,select",f).forEach(function(el){var key=((el.name||"")+" "+(el.id||"")+" "+(el.placeholder||"")).toLowerCase();if(el.type==="email"||/e-?mail/.test(key)){el.required=true;el.autocomplete="email";el.setAttribute("aria-required","true")}if(/name/.test(key)&&el.type==="text")el.autocomplete="name";if(/phone|whatsapp/.test(key))el.autocomplete="tel";var v=params.get("product")||params.get("model");if(v&&/product|model|item/.test(key)&&!el.value)el.value=v;var qty=params.get("quantity")||params.get("qty");if(qty&&/quant|qty/.test(key)&&!el.value)el.value=qty;if(v&&el.tagName==="TEXTAREA"&&!el.value)el.value="Please quote for "+v+"."})});q("iframe").forEach(function(fr){if(!fr.title)fr.title="AKIT Sports embedded content";if(/3d|customizer|plugin/.test((fr.src||"")+location.pathname)){var wrap=fr.parentElement;if(wrap){if(getComputedStyle(wrap).position==="static")wrap.style.position="relative";var d=document.createElement("div");d.className="akit-loading";d.setAttribute("role","status");d.textContent="Loading 3D customizer\u2026";wrap.appendChild(d);fr.addEventListener("load",function(){d.hidden=true});setTimeout(function(){if(!d.hidden)d.innerHTML="Still loading. <a href=\"/quote\" style=\"color:#ff3355\">Request a quote instead</a>"},15000)}}});})();</script>';
function _auditFix(h,path){if(typeof h!=="string")return h;h=h.replace(/30\s*[\u2013-]\s*100% carbon/gi,"model-specific carbon layups").replace(/22\s*[\u2013-]\s*25\s*mm/gi,"20\u201325mm").replace(/6 bow ranges/gi,"7 bow ranges").replace(/1 MODELS/g,"1 MODEL").replace(/60%, 75%, 80% or 95%/g,"the carbon layup listed for each model").replace(/MOQ flexible/gi,"MOQ confirmed per product in your quote").replace(/Low MOQ options/gi,"MOQ options confirmed per product").replace(/flexible MOQs/gi,"product-specific MOQs").replace(/world.s best/gi,"quality");if(!h.includes("akit-audit"))h=h.replace("</head>",'<link rel="preconnect" href="https://media.sialkotb2b.com" crossorigin><link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">'+_auditCss+'</head>');let n=0;h=h.replace(/<img(?![^>]*\bloading=)/gi,function(m){n++;return n>2?m+' loading="lazy" decoding="async"':m+' decoding="async"'});h=h.replace(/<iframe(?![^>]*\btitle=)/gi,'<iframe title="AKIT Sports embedded content"');if(path==="/privacy"&&!h.includes("akit-privacy-note"))h=h.replace("</main>",'<section class="akit-privacy-note"><h2>Your choices</h2><p>To ask about, correct, or delete information you sent us, email <a href="mailto:info@akitsports.com">info@akitsports.com</a>. We use quote and contact details to respond to your enquiry and prepare quotations.</p></section></main>');if(!h.includes("akit-audit-js"))h=h.replace("</body>",_auditJs.replace("<script>",'<script id="akit-audit-js">')+"</body>");return h}
const _auditBrand=brandHtml;brandHtml=function(html){let h=_auditBrand(html);if(typeof h==="string"&&h.includes("__SRC__")){h=h.replace(/<iframe[^>]*__SRC__[^>]*>(?:<\/iframe>)?/i,'<main id="main" style="padding:120px 24px;max-width:900px;margin:auto;color:#fff"><p style="color:#e1062c;font-weight:700">404</p><h1>Page not found</h1><p>The page you requested does not exist or has moved.</p><p><a href="/shop" style="color:#ff3355">Browse the catalogue</a> \u00b7 <a href="/quote" style="color:#ff3355">Request a quote</a> \u00b7 <a href="/" style="color:#ff3355">Go home</a></p></main>').replace(/content="index, follow"/i,'content="noindex, follow"').replace(/<link rel="canonical"[^>]*>/i,"").replace(/https:\/\/akitsports\.com\/oem/g,"https://akitsports.com/")}return _auditFix(h,"")};
const _auditPadel=padelHtml;padelHtml=function(html,path){return _auditFix(_auditPadel(html,path),path||"")};
const _auditSitemap=sitemap;sitemap=async function(){let x=await _auditSitemap();const hidden=/\/products\/(?:padel-rackets\/(?:diamond|teardrop|round|hybrid|oversized)-|hockey-sticks\/(?:low-bow|mid-bow|pro-bow|junior|goalkeeper|apex-pro|blade-pro-bow|circuit-|core-mid-bow|drive-|edge-low-bow|flex-|force-|glide-|grip-|launch-|prime-|pulse-|rapid-|shield-|spark-|surge-|tempo-|titan-|velocity-))/;x=x.replace(/<url>[\s\S]*?<\/url>/g,function(block){const m=block.match(/<loc>([^<]+)<\/loc>/);return m&&hidden.test(m[1])?"":block});["/shop","/quote","/blog","/privacy","/terms","/3d-customizer","/products/hockey-sticks","/products/padel-rackets"].forEach(function(p){const u="https://akitsports.com"+p;if(!x.includes("<loc>"+u+"</loc>"))x=x.replace("</urlset>","<url><loc>"+u+"</loc></url></urlset>")});return x};

/* Audit verification fixes: shop hockey count, quote email required outside form element, sitemap hockey allowlist. */
const _audit2Js='<script>(function(){if(location.pathname==="/shop"){document.querySelectorAll("a,div,span,strong,b").forEach(function(el){if(el.children.length===0&&el.textContent.trim()==="10"&&el.parentElement&&/FIELD HOCKEY STICKS/.test(el.parentElement.textContent))el.textContent="11"})}document.querySelectorAll("input,textarea,select").forEach(function(el){var lab="";if(el.id){var l=document.querySelector("label[for=\""+el.id+"\"]");if(l)lab=l.textContent}var wrap=el.closest("label");if(wrap)lab+=" "+wrap.textContent;var key=((el.name||"")+" "+(el.id||"")+" "+(el.placeholder||"")+" "+lab).toLowerCase();if(el.type==="email"||/e-?mail/.test(key)){el.required=true;el.type="email";el.autocomplete="email";el.setAttribute("aria-required","true")}});})();</script>';
const _audit2Padel=padelHtml;padelHtml=function(html,path){let h=_audit2Padel(html,path);if(typeof h==="string"&&!h.includes("akit-audit2-js"))h=h.replace("</body>",_audit2Js.replace("<script>",'<script id="akit-audit2-js">')+"</body>");return h};
const _audit2Sitemap=sitemap;sitemap=async function(){let x=await _audit2Sitemap();const keep=new Set(["apex-x95-low-bow","arc-p70-pro-bow","arc-p90-pro-bow","black-red-jumbo-bow-100","cub-j30-mini","cub-j60","edge-l80","guard-gk-50","pro-x100-black-gold-pro-bow","volt-m75-mid-bow","x-pro-white-red-mid-bow-100"]);return x.replace(/<url>[\s\S]*?<\/url>/g,function(block){const m=block.match(/\/products\/hockey-sticks\/([^<\/]+)<\/loc>/);return m&&!keep.has(m[1])?"":block})};

/* Audit v3: reapply after hydration; server-side shop count. */
const _audit3Js='<script>(function(){function fix(){if(location.pathname==="/shop"){document.querySelectorAll("a").forEach(function(a){if(/FIELD HOCKEY STICKS/.test(a.textContent)&&a.textContent.trim().length<60){a.childNodes.forEach(function(n){if(n.nodeType===3)n.textContent=n.textContent.replace(/\b10\b/,"11")});a.querySelectorAll("*").forEach(function(el){if(el.children.length===0&&el.textContent.trim()==="10")el.textContent="11"})}})}document.querySelectorAll("input").forEach(function(el){var ctx="";var p=el.parentElement;for(var i=0;i<3&&p;i++){ctx+=" "+p.textContent;p=p.parentElement}var key=((el.name||"")+" "+(el.id||"")+" "+(el.placeholder||"")+" "+(el.getAttribute("aria-label")||"")).toLowerCase();if(el.type==="email"||/e-?mail/.test(key)||(/EMAIL ADDRESS/.test(ctx)&&el.type!=="checkbox"&&el.type!=="radio"&&ctx.length<300)){el.required=true;el.setAttribute("aria-required","true");if(el.type==="text")el.type="email";el.autocomplete="email"}})}fix();var c=0;var t=setInterval(function(){fix();if(++c>20)clearInterval(t)},500);document.addEventListener("DOMContentLoaded",fix);window.addEventListener("load",fix);})();</script>';
const _audit3Padel=padelHtml;padelHtml=function(html,path){let h=_audit3Padel(html,path);if(typeof h==="string"){if(path==="/shop")h=h.replace(/10(\s*<[^>]+>\s*FIELD HOCKEY STICKS)/,"11$1").replace(/10(\s+FIELD HOCKEY STICKS)/,"11$1");if(!h.includes("akit-audit3-js"))h=h.replace("</body>",_audit3Js.replace("<script>",'<script id="akit-audit3-js">')+"</body>")}return h};

/* Audit v4: DOM text is title-case (CSS uppercases); match case-insensitively. */
const _audit4Js='<script>(function(){function fix(){if(location.pathname==="/shop"){document.querySelectorAll("a").forEach(function(a){if(/field hockey sticks/i.test(a.textContent)&&a.textContent.trim().length<80){a.querySelectorAll("*").forEach(function(el){if(el.children.length===0&&el.textContent.trim()==="10")el.textContent="11"});if(a.getAttribute("aria-label"))a.setAttribute("aria-label",a.getAttribute("aria-label").replace(/\b10\b/,"11"))}})}document.querySelectorAll("input").forEach(function(el){var ctx="";var p=el.parentElement;for(var i=0;i<4&&p;i++){ctx+=" "+p.textContent;p=p.parentElement}var key=((el.name||"")+" "+(el.id||"")+" "+(el.placeholder||"")+" "+(el.getAttribute("aria-label")||"")).toLowerCase();if(el.type==="email"||/e-?mail/.test(key)||(/email address/i.test(ctx)&&el.type!=="checkbox"&&el.type!=="radio")){el.required=true;el.setAttribute("aria-required","true");el.autocomplete="email"}})}fix();var c=0;var t=setInterval(function(){fix();if(++c>20)clearInterval(t)},500);})();</script>';
const _audit4Padel=padelHtml;padelHtml=function(html,path){let h=_audit4Padel(html,path);if(typeof h==="string"){if(path==="/shop")h=h.replace(/(<b>)10(<\/b>\s*<span[^>]*>Field hockey sticks)/i,"$111$2");if(path==="/quote")h=h.replace(/(<input[^>]*type="email"[^>]*?)>/i,function(m,g){return /required/.test(g)?m:g+" required aria-required=\"true\" autocomplete=\"email\">"});if(!h.includes("akit-audit4-js"))h=h.replace("</body>",_audit4Js.replace("<script>",'<script id="akit-audit4-js">')+"</body>")}return h};

/* Audit v5: quote/shop email required via brandHtml (all pages). */
const _audit5Js='<script>(function(){function fix(){document.querySelectorAll("input").forEach(function(el){var lab="";document.querySelectorAll("label").forEach(function(l){if(el.id&&l.htmlFor===el.id)lab=l.textContent});var sib=el.previousElementSibling;if(sib)lab+=" "+sib.textContent;var key=((el.name||"")+" "+(el.id||"")+" "+(el.placeholder||"")+" "+(el.getAttribute("aria-label")||"")+" "+lab).toLowerCase();if(el.type==="email"||/e-?mail/.test(key)){el.required=true;el.setAttribute("aria-required","true");el.autocomplete="email";if(el.type==="text")el.type="email"}})}fix();var c=0;var t=setInterval(function(){fix();if(++c>30)clearInterval(t)},500);})();</script>';
const _audit5Brand=brandHtml;brandHtml=function(html){let h=_audit5Brand(html);if(typeof h==="string"){h=h.replace(/<input([^>]*(?:name|id|placeholder)="[^"]*e-?mail[^"]*"[^>]*)>/gi,function(m,g){return /required/.test(g)?m:"<input"+g+' required aria-required="true" autocomplete="email">'});if(!h.includes("akit-audit5-js")&&h.includes("</body>"))h=h.replace("</body>",_audit5Js.replace("<script>",'<script id="akit-audit5-js">')+"</body>")}return h};

/* Speed 2026-12-29: direct R2 URLs skip 302 hops, hero preload/eager, async decode, Brotli. Undo: revert this commit (backup 543177a). */
const _speedPadel=padelHtml;padelHtml=function(html,path){let h=_speedPadel(html,path);if(typeof h!=="string"||!MEDIA_BASE)return h;h=h.split('"/tenants/').join('"'+MEDIA_BASE+'/tenants/');h=h.split("'/tenants/").join("'"+MEDIA_BASE+"/tenants/");h=h.split('"/assets/app/').join('"'+MEDIA_BASE+'/');h=h.replace(/<img(?![^>]*\bdecoding=)/gi,'<img decoding="async"');const hero=MEDIA_BASE+'/tenants/starter/sportswear-matchday/a-hockey.webp';const home=path==='/'||path==='/index.html'||h.includes('Field Hockey Sticks &amp; Padel')||h.includes('Field Hockey Sticks & Padel');if(home&&h.includes(hero)){if(!h.includes('rel="preload" as="image"'))h=h.replace('</head>','<link rel="preload" as="image" fetchpriority="high" href="'+hero+'"></head>');h=h.replace(/<img([^>]*a-hockey\.webp[^>]*)>/i,function(m,a){return '<img'+a.replace(/\sloading="lazy"/i,' loading="eager"').replace(/\sfetchpriority="[^"]*"/i,'')+' fetchpriority="high">'});h=h.replace(/<img([^>]*a-padel\.webp[^>]*)>/i,function(m,a){return '<img'+a.replace(/\sloading="lazy"/i,' loading="eager"')+'>'});}return h;};
import {brotliCompressSync,constants as _zlibConstants} from "node:zlib";
import {createHash as _createHash} from "node:crypto";
const _speedSend=send;const _brCache=new Map();send=function(res,status,body,headers){body=auditFix(body);body=auditFix(body);headers=headers||{};try{const type=String(headers["content-type"]||"");const ae=String((res.req&&res.req.headers&&res.req.headers["accept-encoding"])||"");if(body&&status===200&&/\bbr\b/.test(ae)&&/text\/|javascript|json|xml|svg/.test(type)&&!headers["content-encoding"]){const buf=Buffer.isBuffer(body)?body:Buffer.from(String(body));if(buf.length>1024){const key=_createHash("sha1").update(buf).digest("hex");let out=_brCache.get(key);if(!out){out=brotliCompressSync(buf,{params:{[_zlibConstants.BROTLI_PARAM_QUALITY]:5}});if(_brCache.size>200)_brCache.clear();_brCache.set(key,out);}res.writeHead(status,Object.assign({},SECURITY,headers,{"content-encoding":"br","content-length":out.length,vary:"Accept-Encoding"}));return res.end(res.req&&res.req.method==="HEAD"?undefined:out);}}}catch(e){}return _speedSend(res,status,body,headers);};


/* Responsive images 2026-12-29: 768px mobile variant via /img/768/, desktop keeps the 1400px original in srcset. Originals are never modified. Any resize failure redirects to the original. Undo: revert this commit (backup branch backup-before-responsive-images-20261229 at 62bc508). */
const _respCache = new Map();
const _respPending = new Map();
let _respSharpPromise = null;
function _respSharp() {
  if (!_respSharpPromise) _respSharpPromise = import("sharp").then((m) => m.default || m).catch(() => null);
  return _respSharpPromise;
}
function _respEligible(src) {
  return typeof src === "string" && src.length < 2048 && !/akt-logo|logo-theme/i.test(src) && /\.(webp|png|jpe?g|avif)(\?|$)/i.test(src) && /^(https:\/\/media\.sialkotb2b\.com\/|\/assets\/|\/tenants\/)/.test(src);
}
function _respSrcset(src) {
  return "/img/768/?v=2&u=" + encodeURIComponent(src) + " 768w, " + src + " 1400w";
}
async function _respOriginalBytes(src) {
  if (src.startsWith("/assets/")) {
    const pathname = decodeURIComponent(src.split("?")[0]);
    const file = await fileFor(pathname);
    if (!file) throw new Error("not_found");
    return readFile(file);
  }
  const target = src.startsWith("/tenants/") ? MEDIA_BASE + src : src;
  const upstream = await fetch(target, { signal: AbortSignal.timeout(15000) });
  if (!upstream.ok) throw new Error("upstream_" + upstream.status);
  const buf = Buffer.from(await upstream.arrayBuffer());
  if (!buf.length || buf.length > 15728640) throw new Error("bad_size");
  return buf;
}
async function _respVariant(src) {
  if (_respCache.has(src)) return _respCache.get(src);
  if (_respPending.has(src)) return _respPending.get(src);
  const job = (async () => {
    const sharp = await _respSharp();
    if (!sharp) throw new Error("sharp_unavailable");
    const original = await _respOriginalBytes(src);
    const out = await sharp(original).rotate().resize({ width: 768, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    if (_respCache.size >= 160) _respCache.delete(_respCache.keys().next().value);
    _respCache.set(src, out);
    return out;
  })();
  _respPending.set(src, job);
  try { return await job; } finally { _respPending.delete(src); }
}
const _respSend = send;
send = function (res, status, body, headers) { body=auditFix(body);
  try {
    const req = res && res.req;
    const url = req && req.url ? new URL(req.url, "http://local") : null;
    if (url && (url.pathname === "/img/768" || url.pathname === "/img/768/") && (req.method === "GET" || req.method === "HEAD")) {
      const src = url.searchParams.get("u") || "";
      if (!_respEligible(src)) { _respSend(res, 404, "Not found", { "content-type": "text/plain; charset=utf-8" }); return; }
      _respVariant(src).then((out) => {
        _respSend(res, 200, req.method === "HEAD" ? "" : out, { "content-type": "image/webp", "content-length": String(out.length), "cache-control": "public, max-age=31536000, immutable" });
      }).catch(() => {
        const target = src.startsWith("/tenants/") && MEDIA_BASE ? MEDIA_BASE + src : src;
        _respSend(res, 302, "", { location: target, "cache-control": "no-store" });
      });
      return;
    }
  } catch {}
  return _respSend(res, status, body, headers);
};
const _respClientJs = '<script data-akit-responsive="1">(function(){function ok(s){return s&&s.length<2048&&!/akt-logo|logo-theme/i.test(s)&&/\\.(webp|png|jpe?g|avif)(\\?|$)/i.test(s)&&/^(https:\\/\\/media\\.sialkotb2b\\.com\\/|\\/assets\\/|\\/tenants\\/)/.test(s)}function fix(im){try{var s=im.getAttribute("src");if(!ok(s))return;var enc=encodeURIComponent(s);var cur=im.getAttribute("srcset")||"";if(cur.indexOf(enc)===-1){im.setAttribute("srcset","/img/768/?v=2&u="+enc+" 768w, "+s+" 1400w");if(!im.hasAttribute("sizes"))im.setAttribute("sizes","(max-width: 768px) 100vw, 1400px")}}catch(e){}}function scan(r){if(r&&r.tagName==="IMG")fix(r);if(r&&r.querySelectorAll)r.querySelectorAll("img").forEach(fix)}scan(document);try{new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==="attributes")fix(m.target);m.addedNodes&&m.addedNodes.forEach(scan)})}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["src"]})}catch(e){}})();</script>';
function _respHtml(html) {
  if (typeof html !== "string") return html;
  try {
    let h = html.replace(/<img\b([^>]*)>/gi, (tag, attrs) => {
      if (/\bsrcset=/i.test(attrs)) return tag;
      const m = attrs.match(/\bsrc="([^"]+)"/i);
      if (!m) return tag;
      const src = m[1].replace(/&amp;/g, "&");
      if (!_respEligible(src)) return tag;
      const sizes = /\bsizes=/i.test(attrs) ? "" : ' sizes="(max-width: 768px) 100vw, 1400px"';
      return tag.replace(/\/?>$/, ' srcset="' + _respSrcset(src) + '"' + sizes + ">");
    });
    h = h.replace(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/gi, (tag) => {
      if (/imagesrcset=/i.test(tag)) return tag;
      const m = tag.match(/\bhref="([^"]+)"/i);
      if (!m) return tag;
      const src = m[1].replace(/&amp;/g, "&");
      if (!_respEligible(src)) return tag;
      return tag.replace(/\/?>$/, ' imagesrcset="' + _respSrcset(src) + '" imagesizes="(max-width: 768px) 100vw, 1400px">');
    });
    if (!h.includes("data-akit-responsive") && h.includes("</body>")) h = h.replace("</body>", _respClientJs + "</body>");
    return h;
  } catch { return html; }
}
const _respPadel = padelHtml;
padelHtml = function (html, path) { return _respHtml(_respPadel(html, path)); };
const _respBrand = brandHtml;
brandHtml = function (html) { return _respHtml(_respBrand(html)); };


/* Responsive logo: 768w mobile, desktop keeps the 2400px original PNG. Undo: revert this commit. */
const _respEligibleBase = _respEligible;
_respEligible = function (src) {
  return _respEligibleBase(src) || (typeof src === "string" && src.length < 2048 && /^\/assets\/[^\"]*akt-logo[^\"]*\.png(\?|$)/i.test(src));
};
function _respLogoHtml(html) {
  if (typeof html !== "string") return html;
  try {
    return html.replace(/<img\b([^>]*)>/gi, (tag, attrs) => {
      if (/\bsrcset=/i.test(attrs)) return tag;
      const m = attrs.match(/\bsrc="([^"]*akt-logo[^"]*\.png[^"]*)"/i);
      if (!m) return tag;
      const src = m[1].replace(/&amp;/g, "&");
      return tag.replace(/\/?>$/, ' srcset="/img/768/?v=2&u=' + encodeURIComponent(src) + ' 768w, ' + src + ' 2400w" sizes="(max-width: 768px) 240px, 1400px">');
    });
  } catch { return html; }
}
const _respPadelLogo = padelHtml;
padelHtml = function (html, path) { return _respLogoHtml(_respPadelLogo(html, path)); };
const _respBrandLogo = brandHtml;
brandHtml = function (html) { return _respLogoHtml(_respBrandLogo(html)); };


/* Logo is served from the media host after the speed rewrite; allow that URL too. Undo: revert this commit. */
const _respEligibleBase2 = _respEligible;
_respEligible = function (src) {
  return _respEligibleBase2(src) || (typeof src === "string" && src.length < 2048 && /^https:\/\/media\.sialkotb2b\.com\/[^\"]*akt-logo[^\"]*\.png(\?|$)/i.test(src));
};


/* Restore all 15 field hockey stick designs on /3d-customizer (was only generic stick; designs exist in configurator). Additive: clone hockey card, link each design, counts 1->16, 21->36. Backup backup-before-hockey-3d-models-20261229. Undo: revert. */
const _hockey3dScript = '<script data-akit-hockey-3d>(function(){var D=[["apex","Apex"],["blade","Blade"],["circuit","Circuit"],["contour","Contour"],["digital","Digital"],["fracture","Fracture"],["orbit","Orbit"],["pulse","Pulse"],["ripple","Ripple"],["strata","Strata"],["summit","Summit"],["tidal","Tidal"],["tiger","Tiger"],["velocity","Velocity"],["volt","Volt"]];function counts(){if(!document.body)return;var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while(n=w.nextNode()){var t=n.nodeValue.trim().toUpperCase();if(t==="1"&&n.parentNode&&(n.parentNode.parentNode?n.parentNode.parentNode.textContent:"").toUpperCase().indexOf("MODELS")>-1)n.nodeValue=n.nodeValue.replace("1","16");if(t==="21"&&n.parentNode&&(n.parentNode.parentNode?n.parentNode.parentNode.textContent:"").toUpperCase().indexOf("MODELS")>-1)n.nodeValue=n.nodeValue.replace("21","36");if(t==="1 MODELS")n.nodeValue=n.nodeValue.replace("1 MODELS","16 MODELS");if(t.indexOf("21 MODELS")>-1)n.nodeValue=n.nodeValue.replace("21 MODELS","36 MODELS");if(t.indexOf("21 3D MODELS")>-1)n.nodeValue=n.nodeValue.replace("21 3D MODELS","36 3D MODELS");if(t.indexOf("21 live 3D")>-1)n.nodeValue=n.nodeValue.replace("21 live 3D","36 live 3D");}}function run(){if(location.pathname.replace(/[/]$/,"")!=="/3d-customizer")return;if(document.querySelectorAll("a[data-hockey-design]").length>=15){counts();return;}var base=null;var all=document.querySelectorAll("a");for(var i=0;i<all.length;i++){if(all[i].getAttribute("href")==="/3d-customizer/field-hockey-stick"){base=all[i];break;}}if(!base||!base.parentNode)return;D.forEach(function(d){if(document.querySelector("a[data-hockey-design="+d[0]+"]"))return;var c=base.cloneNode(true);c.setAttribute("data-hockey-design",d[0]);c.href="/3d-customizer/field-hockey-stick?design=design_3d_hockey_"+d[0]+"_v1";c.setAttribute("aria-label",d[1]+" field hockey stick 3D customizer");var img=c.querySelector("img");if(img){img.src="/api/sites/akitsports.com/plugins/plugin_3d_customizer/native-models/field-hockey-stick/designs/design_3d_hockey_"+d[0]+"_v1/thumbnail/original";img.removeAttribute("srcset");img.alt=d[1]+" field hockey stick design";}var w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),n;while(n=w.nextNode()){if(/FIELD HOCKEY STICK/i.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(/FIELD HOCKEY STICK/i,d[1].toUpperCase()+" FIELD HOCKEY STICK");}base.parentNode.appendChild(c);});counts();}[0,400,1200,3000,6000,10000].forEach(function(ms){setTimeout(run,ms);});document.addEventListener("DOMContentLoaded",run);})();<\/script>';
function _hockey3dHtml(html,path){try{if(typeof html!=="string")return html;if(html.includes("data-akit-hockey-3d")||!html.includes("</body>"))return html;html=html.split("21 MODELS").join("36 MODELS").split("21 3D MODELS").join("36 3D MODELS").split("1 MODELS").join("16 MODELS").split("21 live 3D").join("36 live 3D").split("21 models").join("36 models").split("1 models").join("16 models").split("21 3d models").join("36 3d models").split("ALL 21").join("ALL 36").split("All 21").join("All 36").split("all 21").join("all 36");return html.replace("</body>",_hockey3dScript+"</body>");}catch(e){return html;}}
const _hockey3dPadel=padelHtml;
padelHtml=function(html,path){return _hockey3dHtml(_hockey3dPadel(html,path),path);};
const _hockey3dBrand=brandHtml;
brandHtml=function(html){return _hockey3dHtml(_hockey3dBrand(html));};
/* Apex and Tidal are public product pages: their baked export carries a noindex robots meta (shared with design/customizer pages). Strip it for these two paths only; all other pages keep their robots meta. Undo: revert this commit. */

function _indexableProductHtml(html, path) {
  if (typeof html !== "string") return html;
  if (!/^\/products\/hockey-sticks\/(apex|tidal)$/.test(path)) return html;
  let out = html.replace(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi, '<meta name="robots" content="index, follow">');
  if (!/rel=["']canonical["']/i.test(out)) out = out.replace(/<\/head>/i, '<link rel="canonical" href="https://akitsports.com' + path + '"></head>');
  return out;
}
const _indexablePadel = padelHtml;
padelHtml = function (html, path) { return _indexableProductHtml(_indexablePadel(html, path), path); };

/* Teamwear (10 products): hockey/padel-standard gallery. Root cause of swap bug: responsive
   rewrite added srcset to the main image, so thumbnail onclick changing only src was ignored.
   Strip srcset/sizes from gallery main/thumbs, compact 6-in-a-row thumbs, contain (never crop)
   main/thumb/infographic/card images, drop duplicate tag/logo overlays over the product image,
   and open each view separately in a zoomable lightbox. Undo: revert this commit. */
function _teamwearHtml(html,path){
try{
if(typeof html!=="string")return html;
const isProduct=/^\/products\/(?:teamwear\/[a-z0-9-]+|accessories\/padel-end-caps)$/.test(path||"");
const isList=path==="/products/teamwear";
if(!isProduct&&!isList){if(/^\/products\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path||"")&&html.includes("akit-gallery")&&!html.includes("data-gallery-keys")){const ks='<script data-gallery-keys>(function(){function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}ready(function(){var g=document.querySelector(".akit-gallery");if(!g)return;var main=g.querySelector("img[data-main]")||g.querySelector("img");var thumbs=[].slice.call(g.querySelectorAll("button[aria-label^=Show]"));if(!main||thumbs.length<2)return;var views=thumbs.map(function(b){var i=b.querySelector("img");return{src:(i&&(i.getAttribute("data-full")||i.src))||"",alt:(i&&i.alt)||""};});var idx=Math.max(0,views.findIndex(function(v){return main.src&&v.src&&main.src.indexOf(v.src.split("/").pop().split("?")[0])>-1;}));thumbs.forEach(function(b,i){b.addEventListener("click",function(){idx=i;});});document.addEventListener("keydown",function(e){if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;var t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;if(document.querySelector(".tw-lb.open"))return;var r=g.getBoundingClientRect();if(r.bottom<=0||r.top>=window.innerHeight)return;idx=(idx+(e.key==="ArrowRight"?1:-1)+views.length)%views.length;main.removeAttribute("srcset");main.removeAttribute("sizes");main.src=views[idx].src;if(views[idx].alt)main.alt=views[idx].alt;thumbs.forEach(function(b,j){b.setAttribute("aria-pressed",j===idx?"true":"false");});e.preventDefault();},true);});})();<'+'/script>';return html.replace(/<\/body>/i,ks+'</body>');}return html;}
let out=html.replace(/<img\b[^>]*\bdata-(?:main|full)="[^"]*"[^>]*>/gi,function(tag){return tag.replace(/\s(?:srcset|sizes)="[^"]*"/gi,"");});
out=out.replace(/<span class="akm-pdp-tag">[\s\S]*?<\/span>/gi,"");
if(out.includes("data-teamwear-fix"))return out;
const css='<style data-teamwear-fix>'+
'.akm-pdp-grid{align-items:start!important}.akm-pdp-info{align-self:start!important}'+
'.akm-pdp-tag,[class*="logo-overlay"],.akm-logo-overlay,.md-logo-overlay{display:none!important}'+
'.akit-gallery{position:relative}.akit-gallery img[data-main]{width:100%!important;height:min(66vh,680px)!important;object-fit:contain!important;background:#0d0d0f;cursor:zoom-in}'+
'.akit-gallery>div[style]{grid-template-columns:repeat(6,1fr)!important;gap:8px!important}'+
'.akit-gallery button[aria-label^="Show"]{aspect-ratio:1/1;padding:0!important;overflow:hidden;background:#111;border:1px solid #333;border-radius:8px;cursor:pointer}'+
'.akit-gallery button[aria-label^="Show"] img{width:100%!important;height:100%!important;object-fit:contain!important;background:#111;padding:3px;box-sizing:border-box}'+
'.akit-gallery button[aria-pressed="true"]{outline:2px solid #d7ff3f;outline-offset:1px}'+
'a[href*="/products/teamwear/"] img{object-fit:contain!important;background:#0d0d0f}'+
'.tw-arrow{position:absolute;top:min(33vh,340px);transform:translateY(-50%);z-index:5;width:48px;height:48px;border-radius:999px;border:1px solid rgba(255,255,255,.35);background:rgba(10,10,12,.88)!important;color:#fff!important;font-size:34px;box-shadow:0 2px 10px rgba(0,0,0,.35);line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}.tw-arrow:hover{background:rgba(215,255,63,.9);color:#111}.tw-prev-main{left:12px}.tw-next-main{right:12px}@media(max-width:760px){.tw-arrow{top:26vh;width:44px;height:44px}}.tw-lb{position:fixed;inset:0;z-index:9999;background:rgba(5,5,7,.96);display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;box-sizing:border-box}'+
'.tw-lb.open{display:flex}.tw-lb img{max-width:94vw;max-height:80vh;object-fit:contain;cursor:zoom-in;touch-action:none;user-select:none;-webkit-user-drag:none}'+
'.tw-lb .tw-cap{color:#eee;font:14px/1.4 system-ui,sans-serif;text-align:center}.tw-lb .tw-bar{display:flex;gap:8px;align-items:center}'+
'.tw-lb button{background:#1c1c20;color:#fff;border:1px solid #444;border-radius:999px;min-width:44px;height:44px;padding:0 14px;font-size:18px;cursor:pointer}'+
'.tw-lb .tw-close{position:absolute;top:14px;right:14px;z-index:3}.tw-lb .tw-bar,.tw-lb .tw-cap{position:relative;z-index:3}'+
'@media(max-width:760px){.akit-gallery img[data-main]{height:52vh!important}.akit-gallery>div[style]{gap:5px!important}}'+
'</style>';
out=out.replace(/<\/head>/i,css+'</head>');
if(!isProduct)return out;
const js='<script data-teamwear-fix>(function(){'+"\n"+
'function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}'+"\n"+
'ready(function(){var g=document.querySelector(".akit-gallery");if(!g)return;'+"\n"+
'var main=g.querySelector("img[data-main]")||g.querySelector("img");if(!main)return;'+"\n"+
'var thumbs=[].slice.call(g.querySelectorAll("button[aria-label^=Show]"));'+"\n"+
'var views=thumbs.map(function(b){var i=b.querySelector("img");return{src:(i&&(i.getAttribute("data-full")||i.src))||"",alt:(i&&i.alt)||b.getAttribute("aria-label")||""};}).filter(function(v){return v.src;});'+"\n"+
'if(!views.length)views=[{src:main.src,alt:main.alt||""}];var idx=0;'+"\n"+
'function sync(i){idx=(i+views.length)%views.length;main.removeAttribute("srcset");main.removeAttribute("sizes");main.src=views[idx].src;main.alt=views[idx].alt;thumbs.forEach(function(b,j){b.setAttribute("aria-pressed",j===idx?"true":"false");});}'+"\n"+
'thumbs.forEach(function(b,i){b.addEventListener("click",function(){setTimeout(function(){sync(i);},0);});});'+"\n"+
'new MutationObserver(function(){if(main.hasAttribute("srcset"))main.removeAttribute("srcset");if(main.hasAttribute("sizes"))main.removeAttribute("sizes");}).observe(main,{attributes:true,attributeFilter:["srcset","sizes"]});'+"\n"+
'sync(Math.max(0,views.findIndex(function(v){return main.src&&main.src.indexOf(v.src.split("/").pop())>-1;})));'+"\n"+
'var lb=document.createElement("div");lb.className="tw-lb";lb.setAttribute("role","dialog");lb.setAttribute("aria-label","Product image viewer");'+"\n"+
'lb.innerHTML="<button class=tw-close aria-label=Close>\\u00d7</button><img alt=\'\'><div class=tw-cap></div><div class=tw-bar><button class=tw-prev aria-label=\'Previous view\'>\\u2039</button><button class=tw-out aria-label=\'Zoom out\'>\\u2212</button><button class=tw-in aria-label=\'Zoom in\'>+</button><button class=tw-next aria-label=\'Next view\'>\\u203a</button></div>";document.body.appendChild(lb);'+"\n"+
'var img=lb.querySelector("img"),cap=lb.querySelector(".tw-cap"),scale=1,tx=0,ty=0,down=null,moved=false,pinch=0;'+"\n"+
'function draw(){img.style.transform="translate("+tx+"px,"+ty+"px) scale("+scale+")";img.style.cursor=scale>1?"grab":"zoom-in";}'+"\n"+
'function show(i){sync(i);scale=1;tx=0;ty=0;img.src=views[idx].src;img.alt=views[idx].alt;cap.textContent=views[idx].alt+"  ("+(idx+1)+" / "+views.length+")";draw();}'+"\n"+
'function open(i){show(i);lb.classList.add("open");document.body.style.overflow="hidden";}'+"\n"+
'function close(){lb.classList.remove("open");document.body.style.overflow="";}'+"\n"+
'function zoom(d){scale=Math.min(3,Math.max(1,scale+d));if(scale===1){tx=0;ty=0;}draw();}'+"\n"+
'var pa=document.createElement("button");pa.type="button";pa.className="tw-arrow tw-prev-main";pa.setAttribute("aria-label","Previous view");pa.innerHTML="\u2039";pa.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();sync(idx-1);});g.appendChild(pa);var na=document.createElement("button");na.type="button";na.className="tw-arrow tw-next-main";na.setAttribute("aria-label","Next view");na.innerHTML="\u203a";na.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();sync(idx+1);});g.appendChild(na);main.title="Open full view";var px=0,py=0;main.addEventListener("pointerdown",function(e){px=e.clientX;py=e.clientY;},true);'+"\n"+
'main.addEventListener("click",function(e){if(Math.hypot(e.clientX-px,e.clientY-py)>10)return;e.preventDefault();e.stopPropagation();open(idx);},true);'+"\n"+
'lb.querySelector(".tw-close").onclick=close;lb.querySelector(".tw-prev").onclick=function(){show(idx-1);};lb.querySelector(".tw-next").onclick=function(){show(idx+1);};'+"\n"+
'lb.querySelector(".tw-in").onclick=function(){zoom(.5);};lb.querySelector(".tw-out").onclick=function(){zoom(-.5);};'+"\n"+
'lb.addEventListener("click",function(e){if(e.target===lb)close();});'+"\n"+
'img.addEventListener("click",function(){if(moved){moved=false;return;}scale=scale>1?1:2;if(scale===1){tx=0;ty=0;}draw();});'+"\n"+
'img.addEventListener("wheel",function(e){e.preventDefault();zoom(e.deltaY<0?.25:-.25);},{passive:false});'+"\n"+
'var pts={};img.addEventListener("pointerdown",function(e){pts[e.pointerId]={x:e.clientX,y:e.clientY};down={x:e.clientX-tx,y:e.clientY-ty};moved=false;img.setPointerCapture(e.pointerId);});'+"\n"+
'img.addEventListener("pointermove",function(e){if(!pts[e.pointerId])return;pts[e.pointerId]={x:e.clientX,y:e.clientY};var k=Object.keys(pts);if(k.length===2){var a=pts[k[0]],b=pts[k[1]],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoom((d-pinch)/120);pinch=d;moved=true;return;}if(down&&scale>1){var nx=e.clientX-down.x,ny=e.clientY-down.y;if(Math.hypot(nx-tx,ny-ty)>4)moved=true;tx=nx;ty=ny;draw();}});'+"\n"+
'function up(e){delete pts[e.pointerId];if(!Object.keys(pts).length){down=null;pinch=0;}}img.addEventListener("pointerup",up);img.addEventListener("pointercancel",up);'+"\n"+
'document.addEventListener("keydown",function(e){if(!lb.classList.contains("open")){var t=e.target;if((e.key==="ArrowRight"||e.key==="ArrowLeft")&&!(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))){var r=g.getBoundingClientRect();if(r.bottom>0&&r.top<window.innerHeight){sync(idx+(e.key==="ArrowRight"?1:-1));e.preventDefault();}}return;}if(e.key==="Escape")close();else if(e.key==="ArrowRight")show(idx+1);else if(e.key==="ArrowLeft")show(idx-1);else if(e.key==="+"||e.key==="=")zoom(.5);else if(e.key==="-")zoom(-.5);else return;e.preventDefault();e.stopPropagation();},true);'+"\n"+
'});})();<'+'/script>';
out=out.replace(/<\/body>/i,js+'</body>');
return out;
}catch{return html;}
}
const _teamwearPadel=padelHtml;
padelHtml=function(html,path){return _teamwearHtml(_teamwearPadel(html,path),path);};

/* Padel Tech Tee back: remove the small upper AKIT logo, keep only the lower
   correct logo. Clone adjacent black fabric (mirrored, feathered) over the
   upper logo when serving that one image; cache-bust its URL in HTML. */
let _teeBackClean=null;
async function _teeBackBytes(){
if(_teeBackClean)return _teeBackClean;
const sharp=await _respSharp();if(!sharp)throw new Error('sharp_unavailable');
const file=await fileFor('/assets/products/akit-padel-tech-tee-02-back.webp');
if(!file)throw new Error('not_found');
const original=await readFile(file);
const patchRaw=await sharp(original).extract({left:440,top:86,width:124,height:4}).resize(124,50).png().toBuffer();
const mask=Buffer.from('<svg width="124" height="50" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="86%" stop-color="#fff"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="124" height="50" fill="url(#g)"/></svg>');
const patch=await sharp(patchRaw).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
_teeBackClean=await sharp(original).composite([{input:patch,left:440,top:34}]).webp({quality:90}).toBuffer();
return _teeBackClean;
}
const _teeBackSend=send;
send=function(res,status,body,headers){body=auditFix(body);
try{
const req=res&&res.req;const url=req&&req.url?new URL(req.url,'http://local'):null;
if(url&&url.pathname==='/assets/products/akit-padel-tech-tee-02-back.webp'&&(req.method==='GET'||req.method==='HEAD')){
_teeBackBytes().then(function(out){_teeBackSend(res,200,req.method==='HEAD'?'':out,{'content-type':'image/webp','content-length':String(out.length),'cache-control':'public, max-age=31536000, immutable'});}).catch(function(){_teeBackSend(res,status,body,headers);});
return;
}
}catch{}
return _teeBackSend(res,status,body,headers);
};
const _teeBackPadel=padelHtml;
padelHtml=function(html,path){return _teeBackPadel(html,path).replace(/akit-padel-tech-tee-02-back\.webp(\?v=[^"'\s)]*)?/g,'akit-padel-tech-tee-02-back.webp?v=20261231-clean4');};

/* Padel Ball in Accessories > Balls. Single product, one view
   (Asad 2026-12-31): supplied photo, no logo edit. Plain hockey-ball
   media figure (full square cover image, no gallery arrows/lightbox)
   because there is only one view.
   Image: site/assets/products/akit-padel-ball-01-front.webp
   Product page clones the hockey ball template. */
const _pbProducts={
'padel-ball':{name:'Padel Ball',label:'PADEL',type:'Padel ball',use:'Club, league & training play',pack:'Confirmed in your quote',desc:'Padel ball for club, league and training play, supplied for clubs, retailers and private label. Custom branding and packaging are confirmed in your quote.',blurb:'Padel ball for club, league and training play, with custom branding and packaging.'}
};
let _pbTemplate=null;
async function _pbPage(slug){
if(!_pbTemplate){const f=await fileFor('/products/accessories/hockey-match-ball');if(!f)throw new Error('template_not_found');_pbTemplate=(await readFile(f)).toString('utf8');}
const p=_pbProducts[slug];
const img='/assets/products/akit-padel-ball-01-front.webp';
const gallery='<figure class="akm-pdp-media">'+
'<img src="'+img+'" alt="AKIT Padel Ball front view - private label OEM" loading="eager" width="1024" height="1024" />'+
'<span class="akm-pdp-tag">Balls</span></figure>';
let html=_pbTemplate
.replace(/<figure class="akm-pdp-media">[\s\S]*?<\/figure>/,gallery)
.replace(/https:\/\/akitsports\.com\/assets\/products\/hockey-match-ball\.webp/g,'https://akitsports.com'+img)
.replace(/Hockey Match Ball/g,p.name)
.replace(/hockey-match-ball/g,slug)
.replace(/Dimpled match ball with a consistent bounce, supplied in singles or boxes for clubs, retailers and private label\./g,p.desc)
.split('Accessories / Balls / Hockey').join('Accessories / Balls / Padel')
.replace(/Hockey match ball for consistent roll on water-based and sand-dressed turf\./g,p.desc)
.replace(/Dimpled match ball for consistent roll on water-based and sand-dressed turf\./g,p.desc)
.replace('>Surface<','>Type<').replace('>Surface<','>Type<')
.replace(/Dimpled/g,p.type).replace(/Match play/g,p.use).replace(/Singles or boxes/g,p.pack)
.replace(/product_accessories_hockey_match_ball/g,'product_accessories_'+slug.replace(/-/g,'_'));
return padelHtml(html,'/products/accessories/'+slug);
}
function _pbListing(html,path){
try{
if(!/^\/products\/accessories(?:\/c\/[a-z-]+)?$/.test(path||'')||html.includes('/products/accessories/padel-ball"'))return html;
const cards=Object.keys(_pbProducts).map(function(slug){const p=_pbProducts[slug];
return '<article class="md-sp akm-sp" data-akm-item="true" data-akm-cat="accessories" data-akm-subs="balls" data-akm-text="'+p.name.toLowerCase()+' '+p.blurb.toLowerCase()+' accessories balls">'+
'<a class="md-sp-open" href="/products/accessories/'+slug+'"><span class="md-sp-media">'+
'<img src="/assets/products/akit-padel-ball-01-front.webp" alt="'+p.name+'" loading="lazy" width="600" height="600"/>'+
'<span class="md-sp-tag">Balls</span><span class="md-sp-peek">View product +</span></span>'+
'<span class="md-sp-body"><span class="md-sp-t">'+p.name+'</span><span class="md-sp-blurb">'+p.blurb+'</span>'+
'<dl class="md-sp-specs"><div><dt>Type</dt><dd>'+p.type+'</dd></div><div><dt>Use</dt><dd>'+p.use+'</dd></div></dl></span></a>'+
'<a class="md-sp-quote" href="/quote?product=product_accessories_'+slug.replace(/-/g,'_')+'#quote-form">Quote this <svg class="md-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a></article>';}).join('');
let out=html.replace(/(<article[^>]*data-akm-text="hockey training ball[\s\S]*?<\/article>)/,'$1'+cards);
out=out.replace('Accessories / 10 models','Accessories / 11 models')
.replace('<dd>10</dd>','<dd>11</dd>')
.replace('data-xs-i1="">10</i>','data-xs-i1="">11</i>')
.replace('data-xs-i3="">2</i>','data-xs-i3="">3</i>')
.replace('>2 models<','>3 models<');
return out;
}catch{return html;}
}
const _pbPadel=padelHtml;
padelHtml=function(html,path){return _pbListing(_pbPadel(html,path),path);};
const _pbSend=send;
send=function(res,status,body,headers){body=auditFix(body);
try{
const req=res&&res.req;const url=req&&req.url?new URL(req.url,'http://local'):null;
if(url&&(req.method==='GET'||req.method==='HEAD')){
const page=url.pathname.match(/^\/products\/accessories\/(padel-ball)$/);
if(page){_pbPage(page[1]).then(function(out){_pbSend(res,200,req.method==='HEAD'?'':out,{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300'});}).catch(function(){_pbSend(res,status,body,headers);});return;}
}
}catch{}
return _pbSend(res,status,body,headers);
};


/* Padel End Caps as its own Accessories category (Asad 2026-12-31):
   not Balls, not Grips & Overgrips. Supplied photos, embossed AKIT
   front + holographic AKIT cord detail. */
const _ec={name:'Padel End Caps',label:'PADEL',type:'Racket end cap',use:'Custom logo branding',pack:'Confirmed in your quote',blurb:'Padel racket end caps with embossed or printed custom logo branding.',desc:'Padel racket end caps with embossed or printed custom logo branding, supplied for racket brands, clubs, retailers and private label. Logo finish and packaging are confirmed in your quote.'};
let _ecTemplate=null;
async function _ecPage(){
if(!_ecTemplate){const f=await fileFor('/products/accessories/hockey-match-ball');if(!f)throw new Error('template_not_found');_ecTemplate=(await readFile(f)).toString('utf8');}
const img1='/assets/products/akit-padel-end-caps-01-front.webp',img2='/assets/products/akit-padel-end-caps-02-detail.webp';
const gallery='<figure class="akm-pdp-media akit-gallery" style="position:relative;margin:0;background:#fff">'+
'<img data-main src="'+img1+'" alt="AKIT Padel End Caps embossed logo front view - private label OEM" width="1000" height="1333" style="width:100%;height:100%;aspect-ratio:1/1;display:block;object-fit:cover!important;background:#fff!important" />'+
'<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:8px">'+
'<button type="button" aria-label="Show embossed logo front view" aria-pressed="true"><img data-full="'+img1+'" src="'+img1+'" alt="AKIT Padel End Caps embossed logo front view - private label OEM" loading="lazy" style="width:100%;height:100%;aspect-ratio:1/1;display:block;object-fit:cover!important;background:#fff!important" /></button>'+
'<button type="button" aria-label="Show holographic logo cord detail view" aria-pressed="false"><img data-full="'+img2+'" src="'+img2+'" alt="AKIT Padel End Caps holographic logo cord detail view - private label OEM" loading="lazy" style="width:100%;height:100%;aspect-ratio:1/1;display:block;object-fit:cover!important;background:#fff!important" /></button>'+
'</div><span class="akm-pdp-tag">Padel End Caps</span></figure>';
let html=_ecTemplate
.replace(/<figure class="akm-pdp-media">[\s\S]*?<\/figure>/,gallery)
.replace(/https:\/\/akitsports\.com\/assets\/products\/hockey-match-ball\.webp/g,'https://akitsports.com'+img1)
.replace(/Hockey Match Ball/g,_ec.name)
.replace(/hockey-match-ball/g,'padel-end-caps')
.split('Accessories / Balls / Hockey').join('Accessories / Padel End Caps')
.replace('/products/accessories/c/balls#models','/products/accessories/c/padel-end-caps#models')
.replace(/(akm-crumbs\.a3">)Balls(<\/a>)/,'$1Padel End Caps$2')
.replace(/(md-section\.p4">)Balls(<\/p>)/,'$1Padel End Caps$2')
.replace(/Dimpled match ball with a consistent bounce, supplied in singles or boxes for clubs, retailers and private label\./g,_ec.desc)
.replace(/Hockey match ball for consistent roll on water-based and sand-dressed turf\./g,_ec.desc)
.replace(/Dimpled match ball for consistent roll on water-based and sand-dressed turf\./g,_ec.desc)
.replace(/>Surface</g,'>Type<').replace(/"Surface"/g,'"Type"')
.replace(/Dimpled/g,_ec.type).replace(/Match play/g,_ec.use).replace(/Singles or boxes/g,_ec.pack)
.replace(/product_accessories_hockey_match_ball/g,'product_accessories_padel_end_caps');
return padelHtml(html,'/products/accessories/padel-end-caps');
}
function _ecListing(html,path){
try{
if(!/^\/products\/accessories(?:\/c\/[a-z-]+)?$/.test(path||'')||html.includes('/products/accessories/padel-end-caps"'))return html;
const card='<article class="md-sp akm-sp" data-akm-item="true" data-akm-cat="accessories" data-akm-subs="padel-end-caps" data-akm-text="padel end caps racket end cap custom logo embossed printed akit accessories">'+
'<a class="md-sp-open" href="/products/accessories/padel-end-caps"><span class="md-sp-media">'+
'<img src="/assets/products/akit-padel-end-caps-01-front.webp" alt="AKIT Padel End Caps embossed logo front view - private label OEM" loading="lazy" width="600" height="600" style="width:100%!important;height:100%!important;object-fit:cover!important;object-position:center;padding:0!important;margin:0!important;display:block;background:#fff!important;filter:none!important;box-sizing:border-box"/>'+
'<span class="md-sp-tag">Padel End Caps</span><span class="md-sp-peek">View product +</span></span>'+
'<span class="md-sp-body"><span class="md-sp-t">'+_ec.name+'</span><span class="md-sp-blurb">'+_ec.blurb+'</span>'+
'<dl class="md-sp-specs"><div><dt>Type</dt><dd>'+_ec.type+'</dd></div><div><dt>Use</dt><dd>'+_ec.use+'</dd></div></dl></span></a>'+
'<a class="md-sp-quote" href="/quote?product=product_accessories_padel_end_caps#quote-form">Quote this <svg class="md-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a></article>';
let out=html.replace(/(<article[^>]*data-akm-text="mini racket keyring[\s\S]*?<\/article>)/,'$1'+card);
if(out===html)out=html.replace(/(<article[^>]*data-akm-text="hockey training ball[\s\S]*?<\/article>)/,'$1'+card);
const range='<a class="akm-range" href="/products/accessories/c/padel-end-caps#models" data-akm-pick-sub="padel-end-caps"><span class="akm-range-media" style="display:block;width:100%;aspect-ratio:4/3;overflow:hidden;background:#fff"><img src="/assets/products/akit-padel-end-caps-01-front.webp" alt="AKIT Padel End Caps embossed logo front view - private label OEM" loading="lazy" style="width:100%!important;height:100%!important;object-fit:cover!important;object-position:center;padding:0!important;margin:0!important;display:block;background:#fff!important;filter:none!important;box-sizing:border-box"/><span class="akm-range-count">1 model</span></span><span class="akm-range-body"><span class="akm-range-t">Padel End Caps</span><span class="akm-range-b">Racket end caps with embossed or printed custom logo branding for racket brands, clubs and private label.</span><span class="akm-range-go">View padel end caps <svg class="md-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></span></a>';
if(!out.includes('data-akm-pick-sub="padel-end-caps"'))out=out.replace(/(<a class="akm-range akm-range--oem")/,range+'$1');
const tab='<button type="button" data-akm-sub-tab="padel-end-caps" aria-pressed="false">Padel End Caps <i>1</i></button>';
if(!out.includes('data-akm-sub-tab="padel-end-caps"'))out=out.replace(/(<button type="button" data-akm-sub-tab="keyrings"[\s\S]*?<\/button>)/,'$1'+tab);
out=out.replace('data-xs="products-accessories.models.i1">10</i>','data-xs="products-accessories.models.i1">12</i>')
.replace('data-xs="products-accessories.models.i3">2</i>','data-xs="products-accessories.models.i3">3</i>');
out=out.replace('Accessories / 11 models','Accessories / 12 models')
.replace('<dd>11</dd>','<dd>12</dd>')
.replace('data-xs-i1="">11</i>','data-xs-i1="">12</i>');
/* End Caps only in its own category (Asad 2026-12-31): never under
   Bags/Balls/Grips/Wristbands/Keyrings. Card carries data-akm-item +
   data-akm-subs="padel-end-caps" for the filter script; this guard
   also hides it whenever another subcategory tab is selected. */
const guard='<style>body:has([data-akm-sub-tab]:not([data-akm-sub-tab="*"]):not([data-akm-sub-tab="padel-end-caps"])[aria-pressed="true"]) article[data-akm-subs="padel-end-caps"]{display:none!important}</style>';
if(!out.includes(guard))out=out.replace('</body>',guard+'</body>');
return out;
}catch{return html;}
}
const _ecPadel=padelHtml;
padelHtml=function(html,path){return _ecListing(_ecPadel(html,path),path);};
const _ecSend=send;
send=function(res,status,body,headers){body=auditFix(body);
try{
const req=res&&res.req;const url=req&&req.url?new URL(req.url,'http://local'):null;
if(url&&url.pathname==='/products/accessories/padel-end-caps'&&(req.method==='GET'||req.method==='HEAD')){
_ecPage().then(function(out){_ecSend(res,200,req.method==='HEAD'?'':out,{'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300'});}).catch(function(){_ecSend(res,status,body,headers);});return;
}
}catch{}
return _ecSend(res,status,body,headers);
};


/* Padel Ball + Padel End Caps in All Products / Shop listing+search
   (Asad 2026-12-31): cards use the all-products format so category
   filter (Gear/accessories), subcategory and search text all work. */
function _allCard(o){
return '<article class="md-sp akm-sp" data-akm-cat="accessories" data-akm-item="true" data-akm-subs="'+o.subs+'" data-akm-text="'+o.text+'">'+
'<a class="md-sp-open" href="/products/accessories/'+o.slug+'"><span class="md-sp-media">'+
'<img alt="'+o.name+'" height="600" loading="lazy" src="'+o.img+'" width="600"'+(o.imgStyle?' style="'+o.imgStyle+'"':'')+'/>'+
'<span class="md-sp-no">'+o.no+'</span><span class="md-sp-tag">'+o.tag+'</span><span class="md-sp-peek">View product +</span></span>'+
'<span class="md-sp-body"><span class="md-sp-t">'+o.name+'</span><span class="md-sp-blurb">'+o.desc+'</span>'+
'<dl class="md-sp-specs"><div><dt>Type</dt><dd>'+o.type+'</dd></div><div><dt>Use</dt><dd>'+o.use+'</dd></div></dl></span></a>'+
'<a class="md-sp-quote" href="/quote?product=product_accessories_'+o.slug.replace(/-/g,'_')+'#quote-form">Quote this <svg class="md-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a></article>';
}
function _allListing(html,path){
try{
if(!/^\/(?:products|shop)\/?$/.test(path||'')||html.includes('/products/accessories/padel-ball"'))return html;
const cards=_allCard({slug:'padel-ball',name:'Padel Ball',no:'40',subs:'balls',tag:'Balls',img:'/assets/products/akit-padel-ball-01-front.webp',desc:_pbProducts['padel-ball'].blurb,type:_pbProducts['padel-ball'].type,use:_pbProducts['padel-ball'].use,text:'padel ball balls club league training private label accessories padel akit'})
+_allCard({slug:'padel-end-caps',name:'Padel End Caps',no:'41',subs:'padel-end-caps',tag:'Padel End Caps',img:'/assets/products/akit-padel-end-caps-01-front.webp',desc:_ec.blurb,imgStyle:'width:100%!important;height:100%!important;object-fit:cover!important;object-position:center;padding:0!important;margin:0!important;display:block;background:#fff!important;filter:none!important;box-sizing:border-box',type:_ec.type,use:_ec.use,text:'padel end caps racket end cap custom logo embossed printed accessories padel akit'});
let out=html.replace(/(<article[^>]*data-akm-text="hockey training ball[\s\S]*?<\/article>)/,'$1'+cards);
if(out===html)return html;
out=out.replace('All <i>39</i>','All <i>41</i>')
.replace('All <i data-xs="shop.catalogue.i1">39</i>','All <i data-xs="shop.catalogue.i1">41</i>')
.replace('Gear<!-- --> <i>10</i>','Gear<!-- --> <i>12</i>')
.replace('Gear <i data-xs="shop.catalogue.i5">10</i>','Gear <i data-xs="shop.catalogue.i5">12</i>')
.replace('>39<!-- --> products<','>41<!-- --> products<')
.replace('>39 products<','>41 products<');
return out;
}catch{return html;}
}
const _allPadel=padelHtml;
padelHtml=function(html,path){return _allListing(_allPadel(html,path),path);};

/* Keyboard left/right for product pages without a thumbnail gallery
   (padel rackets, accessories): swap the main image through the gallery
   section views. Gallery pages already handle keys above. */
const _keysPadel=padelHtml;
padelHtml=function(html,path){
let out=_keysPadel(html,path);
try{
if(/^\/products\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path||'')&&!out.includes('data-gallery-keys2')){
const ks='<script data-gallery-keys2>(function(){function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}ready(function(){if(document.querySelector(".akit-gallery"))return;var main=document.querySelector("main .akm-pdp-media img")||document.querySelector("main img");if(!main)return;var seen={},views=[];[].slice.call(document.querySelectorAll("main img")).forEach(function(i){if(i===main||i.closest("article"))return;var s=i.getAttribute("data-full")||i.currentSrc||i.src;if(!s||seen[s])return;if(!/(view|detail|infographic|profile)/i.test(i.alt||""))return;seen[s]=1;views.push({src:s,alt:i.alt||""});});if(views.length<2)return;var idx=0;document.addEventListener("keydown",function(e){if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;var t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;var r=main.getBoundingClientRect();if(r.bottom<=0||r.top>=window.innerHeight)return;idx=(idx+(e.key==="ArrowRight"?1:-1)+views.length)%views.length;main.removeAttribute("srcset");main.removeAttribute("sizes");main.src=views[idx].src;if(views[idx].alt)main.alt=views[idx].alt;e.preventDefault();},true);});})();<'+'/script>';
out=out.replace(/<\/body>/i,ks+'</body>');
}
}catch{}
return out;
};

/* Mobile swipe next/previous on every product page gallery. */
const _swipePadel=padelHtml;
padelHtml=function(html,path){
let out=_swipePadel(html,path);
try{
if(/^\/products\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path||'')&&!out.includes('data-gallery-swipe')){
const ks='<script data-gallery-swipe>(function(){function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}ready(function(){var g=document.querySelector(".akit-gallery");var main=g?(g.querySelector("img[data-main]")||g.querySelector("img")):(document.querySelector("main .akm-pdp-media img")||document.querySelector("main img"));if(!main)return;var thumbs=g?[].slice.call(g.querySelectorAll("button[aria-label^=Show]")):[];var views=[];if(thumbs.length>1){views=thumbs.map(function(b){var i=b.querySelector("img");return{src:(i&&(i.getAttribute("data-full")||i.src))||"",alt:(i&&i.alt)||"",btn:b};});}else{var seen={};[].slice.call(document.querySelectorAll("main img")).forEach(function(i){if(i===main||i.closest("article"))return;var s=i.getAttribute("data-full")||i.currentSrc||i.src;if(!s||seen[s]||!/(view|detail|infographic|profile)/i.test(i.alt||""))return;seen[s]=1;views.push({src:s,alt:i.alt||""});});}if(views.length<2)return;main.style.touchAction="pan-y";var sx=0,sy=0;main.addEventListener("pointerdown",function(e){sx=e.clientX;sy=e.clientY;});main.addEventListener("pointerup",function(e){var dx=e.clientX-sx,dy=e.clientY-sy;if(Math.abs(dx)<40||Math.abs(dx)<=Math.abs(dy))return;var cur=views.findIndex(function(v){return main.src&&v.src&&main.src.indexOf(v.src.split("/").pop().split("?")[0])>-1;});if(cur<0)cur=0;var nxt=(cur+(dx<0?1:-1)+views.length)%views.length;if(views[nxt].btn){views[nxt].btn.click();}else{main.removeAttribute("srcset");main.removeAttribute("sizes");main.src=views[nxt].src;if(views[nxt].alt)main.alt=views[nxt].alt;}});});})();<'+'/script>';
out=out.replace(/<\/body>/i,ks+'</body>');
}
}catch{}
return out;
};

/* Touch swipe (mobile) + stop native image drag cancelling pointer swipe. */
const _touchPadel=padelHtml;
padelHtml=function(html,path){
let out=_touchPadel(html,path);
try{
if(/^\/products\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path||'')&&!out.includes('data-gallery-touch')){
const ks='<script data-gallery-touch>(function(){function ready(f){document.readyState==="loading"?document.addEventListener("DOMContentLoaded",f):f();}ready(function(){var g=document.querySelector(".akit-gallery");var main=g?(g.querySelector("img[data-main]")||g.querySelector("img")):(document.querySelector("main .akm-pdp-media img")||document.querySelector("main img"));if(!main)return;main.draggable=false;main.addEventListener("dragstart",function(e){e.preventDefault();});var thumbs=g?[].slice.call(g.querySelectorAll("button[aria-label^=Show]")):[];var views=[];if(thumbs.length>1){views=thumbs.map(function(b){var i=b.querySelector("img");return{src:(i&&(i.getAttribute("data-full")||i.src))||"",alt:(i&&i.alt)||"",btn:b};});}else{var seen={};[].slice.call(document.querySelectorAll("main img")).forEach(function(i){if(i===main||i.closest("article"))return;var s=i.getAttribute("data-full")||i.currentSrc||i.src;if(!s||seen[s]||!/(view|detail|infographic|profile)/i.test(i.alt||""))return;seen[s]=1;views.push({src:s,alt:i.alt||""});});}if(views.length<2)return;var sx=0,sy=0;main.addEventListener("touchstart",function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});main.addEventListener("touchend",function(e){var dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)<40||Math.abs(dx)<=Math.abs(dy))return;var cur=views.findIndex(function(v){return main.src&&v.src&&main.src.indexOf(v.src.split("/").pop().split("?")[0])>-1;});if(cur<0)cur=0;var nxt=(cur+(dx<0?1:-1)+views.length)%views.length;if(views[nxt].btn){views[nxt].btn.click();}else{main.removeAttribute("srcset");main.removeAttribute("sizes");main.src=views[nxt].src;if(views[nxt].alt)main.alt=views[nxt].alt;}},{passive:true});});})();<'+'/script>';
out=out.replace(/<\/body>/i,ks+'</body>');
}
}catch{}
return out;
};

/* Professional audit fixes 2026-12-31 (Design Library held, untouched):
   404 CSS, form optional/required, counts, duplicate URLs, sitemap,
   security headers, nav completeness, contrast, copy polish. */
Object.assign(SECURITY,{"cross-origin-opener-policy":"same-origin-allow-popups","permissions-policy":"camera=(), microphone=(), geolocation=()"});
REDIRECTS.set("/shop","/products");REDIRECTS.set("/services/club-programme","/club-programme");
const _proSitemap=sitemap;sitemap=async function(){let x=await _proSitemap();x=x.replace(/<url><loc>https:\/\/akitsports\.com\/(?:shop|services\/club-programme)<\/loc>[\s\S]*?<\/url>\n?/g,"");const seen=new Set();x=x.replace(/<url>[\s\S]*?<\/url>/g,function(b){const m=b.match(/<loc>([^<]+)<\/loc>/);if(!m||seen.has(m[1]))return "";seen.add(m[1]);return b.includes("<lastmod>")?b:b.replace("</loc>","</loc><lastmod>2026-12-31</lastmod>")});return x};
const _proJs='<script data-akit-pro-audit>(function(){function fix(){document.querySelectorAll("label").forEach(function(l){if(/optional/i.test(l.textContent)){var f=l.htmlFor&&document.getElementById(l.htmlFor);if(!f)f=l.querySelector("input,textarea,select");if(f){f.required=false;f.removeAttribute("aria-required")}}});var em=document.querySelector("input[type=email]"),wa=[].slice.call(document.querySelectorAll("input")).find(function(i){return /whatsapp|phone/i.test((i.name||"")+" "+(i.id||"")+" "+(i.placeholder||""))});if(em&&wa){em.required=false;wa.required=false;var form=em.closest("form")||wa.closest("form");if(form&&!form.dataset.akitEither){form.dataset.akitEither="1";form.addEventListener("submit",function(e){if(!em.value.trim()&&!wa.value.trim()){e.preventDefault();em.setCustomValidity("Provide an email address or WhatsApp number");em.reportValidity()}else em.setCustomValidity("")})}}document.querySelectorAll("input[type=file]").forEach(function(i){i.required=false});var nav=document.querySelector("header nav");if(nav&&!nav.querySelector("a[href=\\"/contact\\"]")){var a=document.createElement("a");a.href="/contact";a.textContent="CONTACT";a.style.cssText="color:inherit;font:inherit;text-decoration:none";nav.appendChild(a)}document.querySelectorAll("section,div").forEach(function(s){if(/MORE TO CUSTOMISE/i.test(s.textContent)&&!s.querySelector("a[href]")&&s.textContent.trim().length<80)s.style.display="none"});var n=0;document.querySelectorAll("article").forEach(function(c){var num=c.querySelector("span,strong,b");if(num&&/^\\d+$/.test(num.textContent.trim())&&c.querySelector("a[href^=\\"/products/\\"]")){n++;num.textContent=n}})}fix();document.addEventListener("DOMContentLoaded",fix);setTimeout(fix,800);setTimeout(fix,2000);})();</script>';
const _proPadel=padelHtml;padelHtml=function(html,path){let h=_proPadel(html,path);if(typeof h!=="string")return h;
h=h.replace(/<link[^>]*media\.sialkotb2b\.com\/akit\/catalog\/assets\/[^>]*>/gi,"");
h=h.replace(/<section class="akit-privacy-note">[\s\S]*?<\/section>/,"");
h=h.replace(/RANGES(\s*(?:<[^>]+>\s*)*)5\b/,"RANGES$16").replace(/MODELS(\s*(?:<[^>]+>\s*)*)10\b/,"MODELS$112");
h=h.replace(/©\s*2026\s*AKIT/g,"© 2026 AKIT").replace(/7–10DAYS/g,"7–10 DAYS").replace(/24HOURS/g,"24 HOURS").replace(/5REGIONS/g,"5 REGIONS");
if(path==="/blog"&&!h.includes("akit-blog-cta"))h=h.replace("</main>",'<section class="akit-blog-cta" style="padding:32px 24px;text-align:center"><h2>Planning a private-label range?</h2><p><a href="/quote" style="color:#ff3355;font-weight:700">Request a quote →</a></p></section></main>');
if(!h.includes("akit-pro-audit-css"))h=h.replace("</head>",'<style id="akit-pro-audit-css">a{--akit-link:#c40f24}main a:not([class]){color:#ff4d63}</style></head>');
if(!h.includes("data-akit-pro-audit"))h=h.replace("</body>",_proJs+"</body>");
return h};

/* WhatsApp chat inside plugin iframe: wa.me refuses framing, so recover frame and open chat in new tab; outer wa.me links always new tab. */
const _waJs='<script data-akit-wa-fix>(function(){document.querySelectorAll("a[href*=\\"wa.me/\\"]").forEach(function(a){a.target="_blank";a.rel="noopener"});document.querySelectorAll("iframe").forEach(function(fr){var loads=0,src=fr.src;fr.addEventListener("load",function(){loads++;if(loads>1&&document.activeElement===fr){window.open("https://wa.me/923322652600","_blank","noopener");fr.src=src;loads=0}})});if(/^\/catalog/.test(location.pathname)&&!document.querySelector(".akit-wa-float")){var a=document.createElement("a");a.className="akit-wa-float";a.href="https://wa.me/923322652600";a.target="_blank";a.rel="noopener";a.textContent="Chat on WhatsApp";a.style.cssText="position:fixed;right:18px;bottom:18px;z-index:9999;background:#25d366;color:#fff;font-weight:700;padding:12px 18px;border-radius:999px;text-decoration:none;box-shadow:0 4px 16px rgba(0,0,0,.35)";document.body.appendChild(a)}})();</script>';
const _waPadel=padelHtml;padelHtml=function(html,path){let h=_waPadel(html,path);if(typeof h==="string"&&!h.includes("data-akit-wa-fix"))h=h.replace("</body>",_waJs+"</body>");return h};
const _waBrand=brandHtml;brandHtml=function(html){let h=_waBrand(html);if(typeof h==="string"&&h.includes("<iframe")&&!h.includes("data-akit-wa-fix"))h=h.replace("</body>",_waJs+"</body>");return h};

/* Design Library hidden from navigation 2026-12-31 (Asad approved):
   6,023 unrelated designs, no padel, broken customize preview.
   BACKUP/RESTORE: /catalog page and plugin remain fully intact and
   reachable by direct URL; only nav/footer links + sitemap entry are
   removed. To restore, revert this commit (git revert) — nothing deleted. */
const _dlStrip=function(h){if(typeof h!=="string")return h;h=h.replace(/<li><a[^>]*href="\/catalog"[^>]*>[^<]*<\/a><\/li>/gi,"");h=h.replace(/<a[^>]*href="\/catalog"[^>]*>(?:Design library|Custom designs)<\/a>/gi,"");return h};
const _dlPadel=padelHtml;padelHtml=function(html,path){let h=_dlPadel(html,path);return path&&path.startsWith("/catalog")?h:_dlStrip(h)};
const _dlBrand=brandHtml;brandHtml=function(html){return _dlStrip(_dlBrand(html))};
const _dlSitemap=sitemap;sitemap=async function(){let x=await _dlSitemap();return x.replace(/<url><loc>https:\/\/akitsports\.com\/catalog<\/loc>[\s\S]*?<\/url>\n?/g,"")};


/* Live fixes 2026-12-31: counts + nav consistency (accessories 10->12,
   customizer 36->24 models, teamwear 8->3, old nav -> new nav,
   design-studio links stripped). Undo: revert this commit. */
const _fixOldNav=["SHOP","PADEL","HOCKEY","TEAMWEAR","OEM","CONTACT"];
const _fixNewNav=[["/products","PRODUCTS"],["/products/hockey-sticks","HOCKEY"],["/products/padel-rackets","PADEL"],["/products/teamwear","TEAMWEAR"],["/products/accessories","ACCESSORIES"],["/3d-customizer","3D CUSTOMIZER"],["/oem","OEM"],["/contact","CONTACT"]];
function _fixLive(html,path){
 try{
  if(typeof html!=="string")return html;
  let h=html;
  h=h.replace(/<li[^>]*>\s*<a[^>]*href="\/(?:design-studio|catalog)"[^>]*>[\s\S]*?<\/a>\s*<\/li>/gi,"");
  h=h.replace(/<a[^>]*href="\/design-studio"[^>]*>[\s\S]*?<\/a>/gi,"");
  h=h.replace(/Accessories \/ 10 models/g,"Accessories / 12 models");
  h=h.replace(/(ACCESSORIES(?:(?!PRODUCTS)[\s\S]){0,800}?)10(\s*(?:<!--[^>]*-->\s*)?PRODUCTS)/g,"$112$2");
  h=h.replace(/\b36(\s*(?:<!--[^>]*-->\s*)?(?:3D\s*)?MODELS)\b/g,"24$1");
  h=h.replace(/(TEAMWEAR(?:(?!MODELS)[\s\S]){0,400}?)8(\s*(?:<!--[^>]*-->\s*)?MODELS)/g,"$13$2");
  h=h.replace(/(TEAMWEAR &amp; UNIFORMS(?:(?!<button)[\s\S]){0,200}?)8(<\/)/g,"$13$2");
  h=h.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,function(nav){
   if(!/aria-label="Main navigation"/i.test(nav))return nav;
   if(/ACCESSORIES/.test(nav)&&/3D CUSTOMIZER/.test(nav))return nav;
   const open=nav.match(/^<nav\b[^>]*>/i)[0];
   const first=nav.match(/<a\b[^>]*>/i);
   const cls=first&&first[0].match(/\bclass="([^"]*)"/i);
   const links=_fixNewNav.map(function(x){return '<a href="'+x[0]+'"'+(cls?' class="'+cls[1]+'"':"")+'>'+x[1]+"</a>";}).join("");
   return open+links+"</nav>";
  });
  if(!h.includes("data-akit-live-fix")&&h.includes("</body>")){
   const js='<script data-akit-live-fix>(function(){var NAV='+JSON.stringify(_fixNewNav)+';'
   +'function fixNav(){document.querySelectorAll("nav").forEach(function(nav){var t=nav.textContent||"";if(nav.getAttribute("aria-label")!=="Main navigation")return;if(t.indexOf("ACCESSORIES")>=0&&t.indexOf("3D CUSTOMIZER")>=0)return;var first=nav.querySelector("a");var cls=first?first.className:"";nav.innerHTML="";NAV.forEach(function(x){var a=document.createElement("a");a.href=x[0];a.textContent=x[1];if(cls)a.className=cls;nav.appendChild(a);});});}'
   +'function txt(el,from,to){if(!el)return;var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode()){if(n.nodeValue.indexOf(from)>=0)n.nodeValue=n.nodeValue.split(from).join(to);}}'
   +'function fix(){fixNav();document.querySelectorAll("a[href=\\"/design-studio\\"],a[href=\\"/catalog\\"]").forEach(function(a){var li=a.closest("li");(li||a).remove();});'
   +'txt(document.body,"36 MODELS","24 MODELS");txt(document.body,"36 3D MODELS","24 3D MODELS");txt(document.body,"Accessories / 10 models","Accessories / 12 models");'
   +'document.querySelectorAll("a[href=\\"/products/accessories\\"]").forEach(function(a){var c=a.closest("article,li")||a;if(/10\\s*PRODUCTS/.test(c.textContent))txt(c,"10","12");});'
   +'document.querySelectorAll("button").forEach(function(b){if(/TEAMWEAR/.test(b.textContent)&&/8\\s*$/.test(b.textContent.trim()))txt(b,"8","3");});'
   +'document.querySelectorAll("h2,h3").forEach(function(hd){if(/TEAMWEAR/.test(hd.textContent)){var p=hd.parentElement;for(var i=0;i<4&&p;i++){if(/8\\s*MODELS/.test(p.textContent)){txt(p,"8 MODELS","3 MODELS");break;}p=p.parentElement;}}});'
   +'}fix();[300,1000,2500].forEach(function(ms){setTimeout(fix,ms);});})();<'+"/script>";
   h=h.replace("</body>",js+"</body>");
  }
  return h;
 }catch{return html;}
}
const _fixLivePadel=padelHtml;
padelHtml=function(html,path){return _fixLive(_fixLivePadel(html,path),path);};
const _fixLiveBrand=brandHtml;
brandHtml=function(html){return _fixLive(_fixLiveBrand(html),"/");};


/* Live fixes follow-up: counts precede their labels in the markup
   ("10 PRODUCTS / ACCESSORIES", "8 MODELS / TEAMWEAR") and the
   replaced nav needs its spacing restored. Undo: revert. */
function _fixLive2(html){
 try{
  if(typeof html!=="string")return html;
  let h=html;
  h=h.replace(/36((?:\s|<[^>]+>){0,80}?MODELS)/g,"24$1");
  h=h.replace(/8((?:\s|<[^>]+>){0,80}?MODELS(?:(?!MODELS)[\s\S]){0,400}?TEAMWEAR)/g,"3$1");
  h=h.replace(/10((?:\s|<[^>]+>){0,80}?PRODUCTS(?:(?!PRODUCTS)[\s\S]){0,400}?ACCESSORIES)/g,"12$1");
  h=h.replace(/TEAMWEAR &amp; UNIFORMS((?:(?!<button)[\s\S]){0,200}?)8(<\/)/g,"TEAMWEAR &amp; UNIFORMS$13$2");
  if(!h.includes("data-akit-live-fix2")&&h.includes("</body>")){
   const css='<style data-akit-live-fix2>nav[aria-label="Main navigation"]{display:flex!important;gap:20px!important;flex-wrap:wrap;align-items:center;justify-content:center}nav[aria-label="Main navigation"] ul{display:flex!important;gap:20px!important;flex-wrap:wrap;align-items:center;margin:0;padding:0}nav[aria-label="Main navigation"] li{list-style:none}</style>';
   const js='<script>(function(){'
   +'function nodes(el){var out=[];var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode())out.push(n);return out;}'
   +'function setNum(el,from,to){nodes(el).forEach(function(n){if(n.nodeValue.trim()===from)n.nodeValue=n.nodeValue.replace(from,to);else if(n.nodeValue.indexOf(from+" MODELS")>=0)n.nodeValue=n.nodeValue.replace(from+" MODELS",to+" MODELS");else if(n.nodeValue.indexOf(from+" PRODUCTS")>=0)n.nodeValue=n.nodeValue.replace(from+" PRODUCTS",to+" PRODUCTS");else if(n.nodeValue.indexOf("ALL "+from)>=0)n.nodeValue=n.nodeValue.replace("ALL "+from,"ALL "+to);});}'
   +'function fix(){document.querySelectorAll("a").forEach(function(a){var t=a.textContent||"";if(/ACCESSORIES/.test(t)&&/10\\s*PRODUCTS/.test(t))setNum(a,"10","12");if(/36/.test(t)&&/MODELS/.test(t))setNum(a,"36","24");});'
   +'document.querySelectorAll("h1,h2,h3,p,span,div").forEach(function(el){if(el.children.length===0&&/36\\s*MODELS/.test(el.textContent))setNum(el,"36","24");});'
   +'document.querySelectorAll("h2,h3").forEach(function(hd){if(hd.textContent.trim()==="TEAMWEAR"){var p=hd.parentElement;for(var i=0;i<3&&p;i++){if(/8\\s*MODELS/.test(p.textContent)){setNum(p,"8","3");break;}p=p.parentElement;}}});'
   +'document.querySelectorAll("button").forEach(function(b){if(/TEAMWEAR/.test(b.textContent)&&/8\\s*$/.test(b.textContent.trim()))setNum(b,"8","3");});}'
   +'fix();var c=0;var iv=setInterval(function(){fix();if(++c>25)clearInterval(iv);},400);})();<'+"/script>";
   h=h.replace("</body>",css+js+"</body>");
  }
  return h;
 }catch{return html;}
}
const _fixLive2Padel=padelHtml;
padelHtml=function(html,path){return _fixLive2(_fixLive2Padel(html,path));};
const _fixLive2Brand=brandHtml;
brandHtml=function(html){return _fixLive2(_fixLive2Brand(html));};


/* Live fixes follow-up 2: DOM text is title-case (CSS uppercases it),
   so count matching must be case-insensitive. Undo: revert. */
function _fixLive3(html){
 try{
  if(typeof html!=="string")return html;
  let h=html;
  h=h.replace(/36((?:\s|<[^>]+>|3d\s*){0,20}?models)/gi,"24$1");
  h=h.replace(/\ball(\s*(?:<!--[^>]*-->\s*)?)36\b/gi,"All$124");
  h=h.replace(/8((?:\s|<[^>]+>){0,300}?models(?:(?!models)[\s\S]){0,600}?teamwear)/gi,"3$1");
  h=h.replace(/10((?:\s|<[^>]+>){0,300}?products(?:(?!products)[\s\S]){0,600}?accessories)/gi,"12$1");
  h=h.replace(/accessories \/ 10 models/gi,"Accessories / 12 models");
  h=h.replace(/(teamwear(?:\s|&amp;|&)+uniforms(?:(?!<button)[\s\S]){0,300}?)8(<\/)/gi,"$13$2");
  if(!h.includes("data-akit-live-fix3")&&h.includes("</body>")){
   const js='<script data-akit-live-fix3>(function(){'
   +'function nodes(el){var out=[];var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode())out.push(n);return out;}'
   +'function setNum(el,from,to){nodes(el).forEach(function(n){var v=n.nodeValue;if(v.trim()===from)n.nodeValue=v.replace(from,to);else n.nodeValue=v.replace(new RegExp(from+"(\\\\s+(?:3d\\\\s+)?models)","i"),to+"$1").replace(new RegExp(from+"(\\\\s+products)","i"),to+"$1").replace(new RegExp("(all\\\\s+)"+from,"i"),"$1"+to);});}'
   +'function fix(){document.querySelectorAll("a").forEach(function(a){var t=a.textContent||"";if(/accessories/i.test(t)&&/10\\s*products/i.test(t))setNum(a,"10","12");if(/36/.test(t)&&/models/i.test(t))setNum(a,"36","24");});'
   +'document.querySelectorAll("h1,h2,h3,p,span,div").forEach(function(el){if(el.children.length===0&&/36\\s*(?:3d\\s*)?models/i.test(el.textContent))setNum(el,"36","24");});'
   +'document.querySelectorAll("h2,h3").forEach(function(hd){if(/^teamwear$/i.test(hd.textContent.trim())){var p=hd.parentElement;for(var i=0;i<3&&p;i++){if(/8\\s*models/i.test(p.textContent)){setNum(p,"8","3");break;}p=p.parentElement;}}});'
   +'document.querySelectorAll("button").forEach(function(b){if(/teamwear/i.test(b.textContent)&&/8\\s*$/.test(b.textContent.trim()))setNum(b,"8","3");});}'
   +'fix();var c=0;var iv=setInterval(function(){fix();if(++c>60)clearInterval(iv);},500);})();<'+"/script>";
   h=h.replace("</body>",js+"</body>");
  }
  return h;
 }catch{return html;}
}
const _fixLive3Padel=padelHtml;
padelHtml=function(html,path){return _fixLive3(_fixLive3Padel(html,path));};
const _fixLive3Brand=brandHtml;
brandHtml=function(html){return _fixLive3(_fixLive3Brand(html));};


/* Live fixes follow-up 3: /products range card reads "10 Accessories"
   (no "products" word). Undo: revert. */
function _fixLive4(html){
 try{
  if(typeof html!=="string")return html;
  let h=html.replace(/10((?:(?!teamwear|sportswear)[\s\S]){0,300}?accessories)/gi,"12$1");
  if(!h.includes("data-akit-live-fix4")&&h.includes("</body>")){
   const js='<script data-akit-live-fix4>(function(){function fix(){document.querySelectorAll("a").forEach(function(a){var t=a.textContent||"";if(/10\\s*accessories/i.test(t)){var w=document.createTreeWalker(a,NodeFilter.SHOW_TEXT);var n;while(n=w.nextNode()){if(n.nodeValue.trim()==="10")n.nodeValue=n.nodeValue.replace("10","12");else n.nodeValue=n.nodeValue.replace(/10(\\s*accessories)/i,"12$1");}}});}fix();var c=0;var iv=setInterval(function(){fix();if(++c>60)clearInterval(iv);},500);})();<'+"/script>";
   h=h.replace("</body>",js+"</body>");
  }
  return h;
 }catch{return html;}
}
const _fixLive4Padel=padelHtml;
padelHtml=function(html,path){return _fixLive4(_fixLive4Padel(html,path));};
const _fixLive4Brand=brandHtml;
brandHtml=function(html){return _fixLive4(_fixLive4Brand(html));};
/* Website fixes 2026-12-31 (Asad): theme, counts, nav, quote.
   Canonical nav everywhere (one Kit Designer entry, /catalog backup),
   Accessories 12 / Ranges 6, Balls sub-filter 3 + End Caps chip,
   sequential product numbering, quote/contact email OR WhatsApp,
   quote hero image fill, plugin wrapper black/red. Plugin interior
   (navy/orange/purple) is cross-origin developer code - wrapper only. */
const _fix2Css='<style id="akit-fix2-css">header .md-nav ul{flex-wrap:nowrap!important;gap:14px!important}header .md-nav a{white-space:nowrap!important;font-size:13px!important;letter-spacing:.04em}header .md-nav a:hover{color:#ef122b!important}@media(max-width:1100px){header .md-nav ul{gap:9px!important}header .md-nav a{font-size:12px!important}}figure img{object-fit:cover!important}iframe[src*="catalog"],iframe[src*="3d-customizer"]{background:#070707!important;border:2px solid #ef122b!important;border-radius:12px;box-sizing:border-box}body:has(iframe[src*="catalog"]){background:#070707!important}</style>';
const _fix2Js='<script data-akit-fix2>(function(){function fix(){var nav=document.querySelector("header nav ul");if(nav&&!nav.dataset.akitNav){nav.dataset.akitNav="1";var items=[["/products","Products"],["/products/hockey-sticks","Hockey"],["/products/padel-rackets","Padel"],["/products/teamwear","Teamwear"],["/products/accessories","Accessories"],["/3d-customizer","3D Customizer"],["/catalog","Kit Designer"],["/oem","OEM"],["/contact","Contact"]];nav.innerHTML=items.map(function(i){return "<li><a href=\\""+i[0]+"\\">"+i[1]+"</a></li>"}).join("")}document.querySelectorAll("footer a[href=\\"/catalog\\"],footer a[href=\\"/design-studio\\"]").forEach(function(a,i){if(i===0){a.href="/catalog";a.textContent="Kit Designer"}else a.remove()});var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while(n=w.nextNode()){var t=n.nodeValue;if(/Bags, balls, grips, overgrips, wristbands, and keyrings/.test(t))n.nodeValue=t.replace("wristbands, and keyrings","wristbands, padel end caps, and keyrings");if(/Bags, balls, grips, overgrips, wristbands, or keyrings/.test(t))n.nodeValue=t.replace("wristbands, or keyrings","wristbands, padel end caps, or keyrings");if(t.trim()==="1 products")n.nodeValue=t.replace("1 products","1 product")}if(location.pathname==="/"){document.querySelectorAll("a[href=\\"/products/accessories\\"] .md-lu-count,a[href=\\"/products/accessories\\"] span").forEach(function(s){if(s.textContent.trim()==="10 products")s.textContent="12 products"})}if(location.pathname==="/products/accessories"){document.querySelectorAll("dt").forEach(function(dt){var dd=dt.nextElementSibling;if(!dd)return;if(dt.textContent.trim()==="Ranges")dd.textContent="6";if(dt.textContent.trim()==="Models")dd.textContent="12"});document.querySelectorAll("[data-akm-count]").forEach(function(c){if(/10 products/.test(c.textContent))c.textContent=c.textContent.replace("10 products","12 products")})}if(location.pathname==="/products"){var chips=document.querySelector("[data-akm-chips=\\"accessories\\"]");if(chips){var balls=chips.querySelector("[data-akm-sub-tab=\\"balls\\"] i");if(balls)balls.textContent="3";if(!chips.querySelector("[data-akm-sub-tab=\\"padel-end-caps\\"]")){var b=document.createElement("button");b.type="button";b.setAttribute("aria-pressed","false");b.setAttribute("data-akm-sub-tab","padel-end-caps");b.innerHTML="Padel End Caps <i>1</i>";chips.appendChild(b)}}var num=0;document.querySelectorAll("article .md-sp-no").forEach(function(s){num++;s.textContent=String(num).padStart(2,"0")})}document.querySelectorAll("label").forEach(function(l){if(/optional/i.test(l.textContent)){var f=l.htmlFor&&document.getElementById(l.htmlFor);if(!f)f=l.querySelector("input,textarea,select");if(f){f.required=false;f.removeAttribute("aria-required")}}});document.querySelectorAll("input[type=file]").forEach(function(i){i.required=false});var em=document.querySelector("input[type=email]"),wa=[].slice.call(document.querySelectorAll("input")).find(function(i){return /whatsapp|phone/i.test((i.name||"")+" "+(i.id||"")+" "+(i.placeholder||""))});if(em&&wa){em.required=false;wa.required=false;em.removeAttribute("aria-required");wa.removeAttribute("aria-required");var form=em.closest("form")||wa.closest("form");if(form&&!form.dataset.akitEither2){form.dataset.akitEither2="1";form.addEventListener("submit",function(e){if(!em.value.trim()&&!wa.value.trim()){e.preventDefault();em.setCustomValidity("Provide an email address or WhatsApp number");em.reportValidity()}else em.setCustomValidity("")})}}}fix();document.addEventListener("DOMContentLoaded",fix);[400,900,1800,2800].forEach(function(ms){setTimeout(fix,ms)});})();</script>';
function _fix2(h,path){if(typeof h!=="string")return h;
h=h.replace(/(data-xs="products-accessories\.md-section\.dd1">)5(<\/dd>)/,"$16$2")
.replace(/(data-xs="products-accessories\.md-section\.dd2">)10(<\/dd>)/,"$112$2")
.replace(/(<p class="md-count" data-akm-count="true"[^>]*>)10 products(<\/p>)/,"$112 products$2")
.replace(/Bags, balls, grips, overgrips, wristbands, and keyrings/g,"Bags, balls, grips, overgrips, wristbands, padel end caps, and keyrings");
if(path==="/")h=h.replace(/(data-xs="home\.categoryselector\.span15">)10 products(<\/span>)/,"$112 products$2");
if(!h.includes("akit-fix2-css"))h=h.replace("</head>",_fix2Css+"</head>");
if(!h.includes("data-akit-fix2"))h=h.replace("</body>",_fix2Js+"</body>");
return h}
const _fix2Padel=padelHtml;padelHtml=function(html,path){return _fix2(_fix2Padel(html,path),path)};
const _fix2Brand=brandHtml;brandHtml=function(html){return _fix2(_fix2Brand(html),"")};

/* Mobile nav fix 2026-12-31: on <=1100px the nav stays hidden behind the hamburger until tapped (was expanded covering the hero). Undo: revert this commit. */
const _mnavCss='<style data-akit-mobile-nav="1">@media(max-width:1100px){.apparel-site .md-nav{display:none!important}.apparel-site .md-nav.is-open{display:block!important;position:fixed!important;top:70px!important;left:0!important;right:0!important;max-height:calc(100dvh - 70px)!important;overflow-y:auto!important;background:#111!important;z-index:120!important}.apparel-site .md-menu{display:grid!important}.apparel-site .md-nav .md-sub{display:none!important}}</style>';
const _mnavJs='<script data-akit-mobile-nav-js="1">(function(){function close(b,n){n.classList.remove("is-open");b.setAttribute("aria-expanded","false");}function init(){var b=document.querySelector("[data-md-menu]"),n=document.querySelector(".md-nav");if(!b||!n)return false;close(b,n);b.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();var o=n.classList.toggle("is-open");b.setAttribute("aria-expanded",o?"true":"false");});n.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("a"))close(b,n);});document.addEventListener("keydown",function(e){if(e.key==="Escape")close(b,n);});window.addEventListener("resize",function(){if(window.innerWidth>1100)close(b,n);});return true;}if(!init())document.addEventListener("DOMContentLoaded",init);})();</'+'script>';
function _mnav(h){if(typeof h!=="string"||h.indexOf("md-nav")<0)return h;if(h.indexOf("data-akit-mobile-nav")<0&&h.indexOf("</head>")>=0)h=h.replace("</head>",_mnavCss+"</head>");if(h.indexOf("data-akit-mobile-nav-js")<0&&h.indexOf("</body>")>=0)h=h.replace("</body>",_mnavJs+"</body>");return h;}
const _mnavPadel=padelHtml;padelHtml=function(html,path){return _mnav(_mnavPadel(html,path));};
const _mnavBrand=brandHtml;brandHtml=function(html){return _mnav(_mnavBrand(html));};
/* Teamwear chip count fix 2027-01-01: the broad Accessories 10->12 rewrite above also turned the /products Teamwear filter chip (10) into 12, because the following Gear/accessories chip sits within its 300-char window. Teamwear is 10 (All 41 = Padel 8 + Hockey 11 + Teamwear 10 + Gear/Accessories 12), so restore only that chip on /products. Undo: revert this commit. */
function _teamwearChip(h,path){if(typeof h!=="string")return h;if(path==="/products"||path==="/products/")h=h.replace(/(Teamwear(?:<!--[^>]*-->|\s|<[^>]+>){0,4}?)12(<\/)/i,"$110$2");return h;}
const _teamwearChipPadel=padelHtml;padelHtml=function(html,path){return _teamwearChip(_teamwearChipPadel(html,path),path);};
const _teamwearChipBrand=brandHtml;brandHtml=function(html){return _teamwearChip(_teamwearChipBrand(html),"");};
/* send() runs brandHtml after padelHtml, and the brand chain re-applies the Accessories rewrite, so apply the same Teamwear correction as the last brand step too (brandHtml has no path; the Teamwear count is 10 site-wide). */
const _teamwearChipBrand2=brandHtml;brandHtml=function(html){return _teamwearChip(_teamwearChipBrand2(html),"/products");};
/* The server rewrite alone did not change the live chip (hydration and the live-fix scripts rewrite counts in the DOM), so also fix it in the DOM like the live-fix scripts above. */
const _teamwearChipJs='<script data-akit-teamwear-chip>(function(){function fix(){document.querySelectorAll("button").forEach(function(b){if(/^\\s*teamwear\\s*12\\s*$/i.test(b.textContent)){b.querySelectorAll("*").forEach(function(e){if(e.children.length===0&&e.textContent.trim()==="12")e.textContent="10";});}});}fix();var c=0;var iv=setInterval(function(){fix();if(++c>60)clearInterval(iv);},500);})();<'+"/script>";
function _teamwearChipLive(h,path){if(typeof h!=="string")return h;if((path==="/products"||path==="/products/")&&!h.includes("data-akit-teamwear-chip")&&h.includes("</body>"))h=h.replace("</body>",_teamwearChipJs+"</body>");return h;}
const _teamwearChipLivePadel=padelHtml;padelHtml=function(html,path){return _teamwearChipLive(_teamwearChipLivePadel(html,path),path);};
