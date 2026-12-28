/* AKIT padel design-page viewer: same blank-viewer fix as hockey (3572687).
   Padel pages ship an empty .akm-viewer box and no viewer script; server.mjs
   injects this script. Shows the model front and rotates it (auto + drag). */
(function () {
  var box = document.querySelector('.akm-viewer');
  if (!box || box.dataset.akmPadel) return;
  var m = location.pathname.match(/\/products\/padel-rackets\/([a-z0-9-]+)/i);
  if (!m) return;
  var slug = m[1].toLowerCase();
  var models = {
    'apex-hybrid-pro': '01', 'apex-diamond-pro': '01',
    'vector-03': '02', 'kerb-01': '03',
    'apex-hybrid-lite': '04', 'apex-diamond-lite': '04',
    'strike-hybrid-18k': '05', 'strike-diamond-18k': '05',
    'aero-teardrop-pro': '06', 'aero-teardrop-15k': '06',
    'core-hybrid-12k': '07', 'court-round-soft': '08'
  };
  var art = models[slug]
    ? '/assets/products/akit-padel-' + models[slug] + '-01-front.webp?v=20261229d'
    : '';
  if (!art) {
    var og = document.querySelector('meta[property="og:image"]');
    var img = document.querySelector('main img[src*="-front"], img[src*="-front"]');
    var src = (img && img.getAttribute('src')) || (og && og.getAttribute('content')) || '';
    try { art = new URL(src, location.origin).pathname; } catch (e) { art = src; }
  }
  if (!art || art.indexOf('-front') === -1) art = '/assets/products/akit-padel-' + (slug.indexOf('round') === 0 ? '08' : slug.indexOf('teardrop') === 0 ? '06' : '01') + '-01-front.webp?v=20261229d';
  box.dataset.akmPadel = '1';
  box.style.position = 'relative';
  box.style.overflow = 'hidden';
  box.style.setProperty('background', 'radial-gradient(circle at 50% 38%, #ffffff 0%, #f2eee7 62%, #e7e0d2 100%)', 'important');
  box.style.minHeight = '420px'; box.style.height = 'min(78vh, 560px)';
  box.style.cursor = 'grab';
  box.style.touchAction = 'pan-y';
  var canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'AKIT padel racket - drag to rotate');
  canvas.style.cssText = 'position:absolute !important;inset:0 !important;width:100% !important;height:100% !important;display:block !important;opacity:1 !important;visibility:visible !important;z-index:2 !important'; box.style.setProperty('display', 'block', 'important'); box.style.setProperty('opacity', '1', 'important'); box.style.setProperty('visibility', 'visible', 'important');
  box.appendChild(canvas);
  var hint = document.createElement('div');
  hint.textContent = 'DRAG TO ROTATE';
  hint.style.cssText = 'position:absolute;left:0;right:0;bottom:14px;text-align:center;color:#555;font:700 11px/1 Arial,sans-serif;letter-spacing:.22em;pointer-events:none';
  box.appendChild(hint);
  var ctx = canvas.getContext('2d');
  var sprite = null, angle = 0, dragging = false, lastX = 0, idle = 0;
  function resize() {
    var r = box.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
  }
  function draw() {
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    if (!sprite) return;
    var squash = Math.cos(angle);
    var scale = Math.min(W / sprite.width, H / sprite.height) * 0.92;
    var w = sprite.width * scale * Math.max(0.06, Math.abs(squash));
    var h = sprite.height * scale;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    if (squash < 0) ctx.scale(-1, 1);
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function tick() { resize();
    if (!dragging && ++idle > 90) angle += 0.012;
    draw();
    requestAnimationFrame(tick);
  }
  function prepare(image) {
    var max = 900;
    var s = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
    var w = Math.round(image.naturalWidth * s), h = Math.round(image.naturalHeight * s);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0, w, h);
    var crop = document.createElement('canvas'); crop.width = Math.round(w * 0.46); crop.height = h; crop.getContext('2d').drawImage(c, Math.round(w * 0.27), 0, crop.width, h, 0, 0, crop.width, h); sprite = crop; return; var data;
    try { data = g.getImageData(0, 0, w, h); } catch (e) { sprite = c; return; }
    var px = data.data;
    /* Clear the AKIT logo box printed in the top-left of the front photos. */
    var lx = Math.round(w * 0.22), ly = Math.round(h * 0.14);
    for (var y = 0; y < ly; y++) for (var x = 0; x < lx; x++) px[(y * w + x) * 4 + 3] = 0;
    /* Flood-fill the light studio background in from the edges only, so the
       white AKIT lettering and face stripe on the racket stay intact. */
    var seen = new Uint8Array(w * h);
    var stack = [];
    function light(i) {
      var r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2];
      return Math.min(r, gg, b) > 172 && Math.max(r, gg, b) - Math.min(r, gg, b) < 30;
    }
    function push(i) { if (!seen[i] && light(i)) { seen[i] = 1; stack.push(i); } }
    for (var x2 = 0; x2 < w; x2++) { push(x2); push((h - 1) * w + x2); }
    for (var y2 = 0; y2 < h; y2++) { push(y2 * w); push(y2 * w + w - 1); }
    while (stack.length) {
      var i = stack.pop();
      px[i * 4 + 3] = 0;
      var cx = i % w, cy = (i / w) | 0;
      if (cx > 0) push(i - 1);
      if (cx < w - 1) push(i + 1);
      if (cy > 0) push(i - w);
      if (cy < h - 1) push(i + w);
    }
    g.putImageData(data, 0, 0);
    /* Trim to the racket bounds. */
    var minX = w, minY = h, maxX = 0, maxY = 0;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      if (px[(yy * w + xx) * 4 + 3] > 12) {
        if (xx < minX) minX = xx; if (xx > maxX) maxX = xx;
        if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
      }
    }
    if (maxX <= minX || maxY <= minY) { sprite = c; return; }
    var out = document.createElement('canvas');
    out.width = maxX - minX + 1; out.height = maxY - minY + 1;
    out.getContext('2d').drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    sprite = out;
  }
  var image = new Image();
  image.onload = function () { prepare(image); resize(); draw(); };
  image.onerror = function () { if (image.src.indexOf('akit-padel-01-01-front') === -1) { image.src = '/assets/products/akit-padel-01-01-front.webp?v=20261229d'; } else { hint.textContent = 'AKIT PADEL RACKET'; } };
  image.src = art;
  box.addEventListener('pointerdown', function (e) {
    dragging = true; idle = 0; lastX = e.clientX;
    box.style.cursor = 'grabbing';
    if (box.setPointerCapture) box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    angle += (e.clientX - lastX) * 0.012;
    lastX = e.clientX; idle = 0;
  });
  function endDrag() { dragging = false; idle = 0; box.style.cursor = 'grab'; }
  box.addEventListener('pointerup', endDrag);
  box.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', function () { resize(); draw(); });
  resize();
  requestAnimationFrame(tick);
})();
