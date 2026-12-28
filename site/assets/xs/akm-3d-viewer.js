/* AKIT hockey design viewer.
   The static design pages ship an empty .akm-viewer (the original Next.js
   canvas script was stripped in the snapshot), so nothing rendered.
   This restores a visible, rotatable model using the exact design artwork
   served by the 3D customizer plugin, fitted whole inside the frame. */
(function () {
  var m = location.pathname.match(/^\/products\/hockey-sticks\/([a-z]+)\/?$/);
  if (!m) return;
  var slug = m[1];
  var box = document.querySelector('.akm-viewer');
  if (!box || box.dataset.akm3d) return;
  box.dataset.akm3d = '1';
  var src = '/api/sites/akitsports.com/plugins/plugin_3d_customizer/native-models/field-hockey-stick/designs/design_3d_hockey_' + slug + '_v1/thumbnail/original';
  var canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', slug + ' field hockey stick design, drag to rotate');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none';
  if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  box.insertBefore(canvas, box.firstChild);
  var hint = box.querySelector('.akm-hint');
  if (hint) { hint.textContent = 'Drag to rotate \u00b7 Scroll to zoom'; hint.style.zIndex = '2'; }
  var angle = 0, zoom = 1, dragging = false, lastX = 0, auto = true, spin = 0;
  var img = new Image(), art = null;
  img.onload = function () {
    /* Key out the artwork's grey studio background so the stick sits on the
       page background instead of a grey square. */
    try {
      var c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      for (var i = 0; i < p.length; i += 4) {
        var r = p[i], g = p[i + 1], b = p[i + 2];
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx - mn < 18 && mx > 165 && mx < 242) p[i + 3] = Math.max(0, (242 - mx) * 4 - 120);
      }
      x.putImageData(d, 0, 0); art = c;
    } catch (e) { art = img; }
    draw();
  };
  img.onerror = function () {
    canvas.remove();
    if (hint) hint.textContent = 'Open the 3D customizer to view this design';
  };
  img.src = src;
  function draw() {
    var w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    var x = canvas.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, h);
    if (!art) {
      x.fillStyle = '#8a8378'; x.font = '600 14px system-ui,sans-serif';
      x.textAlign = 'center'; x.fillText('Loading 3D model\u2026', w / 2, h / 2);
      return;
    }
    /* Fit the WHOLE stick inside the frame (contain, never cropped). */
    var pad = 28, fit = Math.min((w - pad * 2) / art.width, (h - pad * 2) / art.height) * zoom;
    var dw = art.width * fit, dh = art.height * fit;
    var cos = Math.cos(angle);
    x.save();
    x.fillStyle = 'rgba(60,50,35,.18)';
    x.beginPath();
    x.ellipse(w / 2, h / 2 + dh * 0.46, dw * 0.34 * Math.abs(cos) + 30, 16, 0, 0, Math.PI * 2);
    x.fill();
    x.translate(w / 2, h / 2);
    x.scale(Math.max(Math.abs(cos), 0.06) * (cos < 0 ? -1 : 1), 1);
    x.globalAlpha = 0.82 + 0.18 * Math.abs(cos);
    x.drawImage(art, -dw / 2, -dh / 2, dw, dh);
    x.restore();
  }
  function tick() {
    if (spin) { angle += spin; if (Math.abs(angle % (Math.PI * 2)) < 0.03 && spin > 0) spin = 0; draw(); }
    else if (auto && !dragging) { angle = Math.sin(Date.now() / 2400) * 0.45; draw(); }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  canvas.addEventListener('pointerdown', function (e) {
    dragging = true; auto = false; spin = 0; lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    angle += (e.clientX - lastX) * 0.012; lastX = e.clientX; draw();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    canvas.addEventListener(t, function () { dragging = false; canvas.style.cursor = 'grab'; });
  });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault(); auto = false;
    zoom = Math.min(2.2, Math.max(0.6, zoom * (e.deltaY < 0 ? 1.08 : 0.92))); draw();
  }, { passive: false });
  box.querySelectorAll('button').forEach(function (btn) {
    var label = (btn.getAttribute('aria-label') || btn.textContent || '').toLowerCase();
    btn.style.position = 'relative'; btn.style.zIndex = '3';
    if (label.indexOf('rotate') > -1) btn.addEventListener('click', function () { auto = false; spin = 0.045; });
    if (label.indexOf('zoom in') > -1) btn.addEventListener('click', function () { zoom = Math.min(2.2, zoom * 1.2); draw(); });
    if (label.indexOf('zoom out') > -1) btn.addEventListener('click', function () { zoom = Math.max(0.6, zoom / 1.2); draw(); });
  });
  window.addEventListener('resize', draw);
  draw();
})();
