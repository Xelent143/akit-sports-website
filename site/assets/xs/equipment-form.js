// AKIT equipment enquiry form (Contact and Quote pages): product families, spec fields and submission.
(function () {
  var FAMILIES = [["hockey","Field hockey sticks"],["indoor-hockey","Indoor hockey sticks"],["padel","Padel rackets"],["bags","Bags"],["accessories","Balls, grips & accessories"],["teamwear","Teamwear & uniforms"],["club-merch","Club merchandise"],["other","Other"]];
  var CLS = { success: "_success_1xxiq_51", kicker: "_kicker_1xxiq_9", primary: "_primary_1xxiq_15", error: "_error_1xxiq_48" };
  var COMPANY = "AKIT Sports International", WHATSAPP = "https://wa.me/923322652600";
  function label(f) { for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i][0] === f) return FAMILIES[i][1]; return "Other equipment"; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sel(name, text, opts) { return '<label>' + esc(text) + '<select name="' + name + '"><option value="">Not decided — please advise</option>' + opts.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select></label>"; }
  function inp(name, text, ph) { return '<label>' + esc(text) + '<input name="' + name + '" maxlength="80" placeholder="' + esc(ph) + '"/></label>'; }
  function spec(f) {
    var h = "";
    if (f === "padel") h += sel("shape", "Racket shape", ["Round","Teardrop","Diamond"]) + sel("face", "Face material", ["Fiberglass","Carbon","Hybrid / mixed construction"]) + sel("core", "Core preference", ["Soft feel","Medium feel","Firm feel"]);
    if (f === "hockey" || f === "indoor-hockey") h += sel("bow", "Bow profile", ["Mid bow","Low bow","Pro bow","Extreme low","Junior","Goalkeeper"]) + inp("carbon", "Carbon preference (optional)", "e.g. 75%, or recommend a layup") + inp("length", "Stick length / player group (optional)", "e.g. 36.5 in senior / junior range");
    if (f === "teamwear" || f === "club-merch") h += '<label>Garments / items (optional)<input name="garments" maxlength="120" placeholder="e.g. shirts, shorts, socks, jackets"/></label><label>Sizes (optional)<input name="sizes" maxlength="120" placeholder="e.g. youth to adult XXL"/></label>';
    h += inp("weight", "Weight / balance (optional)", f === "padel" ? "e.g. target weight in grams" : "Target weight or balance preference");
    h += sel("branding", "Branding", ["AKIT branding","My brand / logo","Club colours and crest","Unbranded"]);
    h += inp("budget", "Target budget per unit (optional)", "Amount and currency");
    return h;
  }
  function placeholder(f) { return f === "padel" ? "e.g. round padel racket" : f === "hockey" || f === "indoor-hockey" ? "e.g. Apex X95, low bow" : f === "teamwear" || f === "club-merch" ? "e.g. sublimated match kit" : "Product or order reference"; }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); }

  function setup(form) {
    var mode = location.pathname.indexOf("/quote") === 0 ? "quote" : "contact";
    var family = "hockey", buttons = form.querySelectorAll('[role="group"] button'), sending = false, attempt = { fp: "", key: "" };
    var specBox = mode === "quote" ? form.querySelectorAll("fieldset")[0].querySelectorAll("div[class*=_fields_]")[1] : null;
    var params = new URLSearchParams(location.search), pre = params.get("product");
    if (pre && form.elements.product) { var famIdx = pre.indexOf("padel") >= 0 ? 2 : pre.indexOf("teamwear") >= 0 ? 5 : pre.indexOf("accessories") >= 0 ? 4 : pre.indexOf("bags") >= 0 ? 3 : 0; family = FAMILIES[famIdx][0]; Array.prototype.forEach.call(buttons, function (x, j) { x.setAttribute("aria-pressed", j === famIdx ? "true" : "false"); }); if (specBox) specBox.innerHTML = spec(family); form.elements.product.value = pre.replace(/^product_/, "").replace(/^(padel_rackets|hockey_sticks|field_hockey_sticks|teamwear|accessories)_/, "").split("_").map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); }).join(" ").slice(0, 120); form.elements.product.placeholder = placeholder(family); }
    Array.prototype.forEach.call(buttons, function (b, i) {
      b.addEventListener("click", function () {
        family = FAMILIES[i][0];
        Array.prototype.forEach.call(buttons, function (x, j) { x.setAttribute("aria-pressed", j === i ? "true" : "false"); });
        if (form.elements.product) { form.elements.product.value = ""; form.elements.product.placeholder = placeholder(family); }
        if (specBox) specBox.innerHTML = spec(family);
      });
    });
    function showError(msg) {
      var p = form.querySelector("." + CLS.error);
      if (!p) { p = document.createElement("p"); p.className = CLS.error; p.setAttribute("role", "alert"); var s = form.querySelector("div[class*=_submit_]"); s.parentNode.insertBefore(p, s); }
      p.textContent = msg;
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault(); if (sending) return;
      var d = new FormData(form), get = function (k) { return String(d.get(k) || "").trim(); };
      if (!get("email") && !get("phone")) return showError("Add an email address or WhatsApp number so we can reply.");
      if (get("phone") && !/^[+0-9][0-9 ()-]{5,39}$/.test(get("phone"))) return showError("Enter a valid phone number with country code, or leave the phone field blank and use email.");
      var preferred = get("preferredContact") || "email";
      if (!get(preferred === "email" ? "email" : "phone")) return showError("Add your " + (preferred === "email" ? "email address" : "WhatsApp number") + ", or change the preferred reply method.");
      var details = [["Product family", label(family)],["Enquiry", get("enquiry")],["Supply route", get("route")],["Racket shape", get("shape")],["Face material", get("face")],["Core preference", get("core")],["Bow profile", get("bow")],["Carbon preference", get("carbon")],["Stick length / player group", get("length")],["Weight / balance", get("weight")],["Garments / items", get("garments")],["Sizes", get("sizes")],["Branding", get("branding")],["Destination", get("country")],["Target delivery", get("delivery")],["Target unit budget", get("budget")]].filter(function (x) { return x[1]; });
      var message = details.map(function (x) { return x[0] + ": " + x[1]; }).concat(["", get("message")]).join("\n");
      var product = get("product"), quantity = Number(get("quantity")), contact = { name: get("name") }, request = { subject: (mode === "quote" ? "Equipment RFQ" : "Equipment enquiry") + ": " + (product || label(family)), message: message, preferredContact: preferred };
      ["email","phone","company","country"].forEach(function (k) { if (get(k)) contact[k] = get(k); });
      if (product) request.productReferences = [product];
      if (quantity > 0) request.quantity = quantity;
      var payload = { kind: mode, source: { key: mode === "quote" ? "website_rfq" : "website_contact", path: mode === "quote" ? "/quote" : "/contact" }, contact: contact, request: request, consent: true, website: get("website") };
      var fp = JSON.stringify(payload); if (attempt.fp !== fp) attempt = { fp: fp, key: "inquiry:web:" + uuid() };
      sending = true; var btn = form.querySelector("button[type=submit]"), old = btn.textContent; btn.textContent = "Sending…"; btn.disabled = true;
      fetch("/api/inquiries", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": attempt.key }, body: fp })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 429) throw new Error("too_many_requests"); if (!r.ok) throw new Error("failed"); return j; }); })
        .then(function (j) {
          var ref = (j && (j.id || (j.inquiry && j.inquiry.id))) || "";
          var box = document.createElement("div"); box.className = CLS.success; box.setAttribute("role", "status");
          box.innerHTML = '<span class="' + CLS.kicker + '">REQUEST RECEIVED</span><h3>Thank you. Let’s take the next step.</h3><p>' + esc(COMPANY) + " has received your " + (mode === "quote" ? "equipment brief" : "message") + ". Keep this reference when sharing artwork or following up.</p><code>" + esc(ref) + '</code><a class="' + CLS.primary + '" href="' + WHATSAPP + "?text=" + encodeURIComponent("Hello AKIT, I am following up on request " + ref + ".") + '" target="_blank" rel="noreferrer">Continue on WhatsApp ↗</a>';
          form.replaceWith(box);
        })
        .catch(function (e) {
          sending = false; btn.textContent = old; btn.disabled = false;
          showError(e && e.message === "too_many_requests" ? "Please wait a few minutes before sending another request." : "Your request could not be sent. Please try again, or contact us on WhatsApp. Your details remain in the form.");
        });
    });
  }
  function init() { var f = document.querySelectorAll("form[data-akit-equipment]"); for (var i = 0; i < f.length; i++) setup(f[i]); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
