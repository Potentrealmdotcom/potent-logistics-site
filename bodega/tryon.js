/* POTENT Bodega — "Try it on" screen. Layers on top of the detail view; if this file fails to load, the Bodega works exactly as before.
   Photo is optional-to-keep: it stays in this browser tab's memory, is sent once per try-on, and is never saved by POTENT. */
(function () {
  "use strict";
  var ENDPOINT = "/.netlify/functions/bodega-tryon";
  // Body-type + height picker. Model images are held for Tony's sign-off, so the list is empty and the picker stays hidden.
  // When approved, drop entries like { body: "athletic", height: "tall", src: "img/models/athletic-tall.jpg" } here and it appears.
  var MODELS = [];
  // FINAL consent wording — approved by Tony, Dec 9, 2026, word for word. Do not edit without his say-so.
  var CONSENT = "Your photo is used only to show you this piece on you. We don't save it.";

  var photo = null; // data URL kept in memory only, shared across pieces so buyers can go pick by pick

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1280, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad image")); };
      img.src = url;
    });
  }

  // Locked #14 (editorial page): big headline left, the full-length figure centre, name / price / Add to Bag right. The figure arrives by the pixel-block transition of the locked frame.
  function editorial(product, src) {
    var old = document.getElementById("tryonEd"); if (old) old.remove();
    var ov = document.createElement("div"); ov.id = "tryonEd"; ov.className = "tryon-ed";
    ov.innerHTML = '<button type="button" class="ted-x" aria-label="Close">×</button><div class="ted-h">' + esc(product.title) + '</div><canvas class="ted-c"></canvas><div class="ted-r"><div class="ted-n">' + esc(product.title) + '</div><div class="ted-p">$' + Number(product.price || 0).toFixed(2) + '</div><button type="button" class="btn btn-primary ted-add">Add to Bag</button></div>';
    document.body.appendChild(ov);
    ov.querySelector(".ted-x").onclick = function () { ov.remove(); };
    ov.querySelector(".ted-add").onclick = function () { var b = document.getElementById("addToBagBtn"); if (b) b.click(); ov.remove(); };
    var cv = ov.querySelector(".ted-c"), im = new Image();
    im.onload = function () {
      var h = Math.min(window.innerHeight * .78, im.height), w = Math.round(im.width * h / im.height); cv.width = w; cv.height = Math.round(h); var g = cv.getContext("2d");
      var N = 14, cols = N, rows = Math.max(2, Math.round(N * h / w)), cw = w / cols, ch = h / rows, cells = [], i;
      for (i = 0; i < cols * rows; i++) cells.push(i); cells.sort(function () { return Math.random() - .5; });
      var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
      var done = 0, per = Math.ceil(cells.length / (reduce ? 1 : 24));
      (function step() { for (var k = 0; k < per && done < cells.length; k++, done++) { var c = cells[done], cx = (c % cols) * cw, cy = Math.floor(c / cols) * ch; g.drawImage(im, cx * im.width / w, cy * im.height / h, cw * im.width / w, ch * im.height / h, cx, cy, cw + .5, ch + .5); } if (done < cells.length) requestAnimationFrame(step); })();
    };
    im.src = src;
  }

  function mount(product, host, getIndex) {
    if (!host || !product) return;
    host.innerHTML =
      '<button type="button" class="btn btn-block tryon-open" id="tryonOpen">TRY IT ON</button>' +
      '<div class="tryon-panel" id="tryonPanel" hidden>' +
        '<p class="tryon-consent">' + esc(CONSENT) + "</p>" +
        '<div class="tryon-row"><label class="btn tryon-pick" for="tryonFile">' + (photo ? "CHANGE PHOTO" : "ADD YOUR PHOTO") + "</label>" +
        '<input id="tryonFile" type="file" accept="image/jpeg,image/png,image/webp" hidden /></div>' +
        (MODELS.length ? '<div class="tryon-models" id="tryonModels"></div>' : "") +
        '<div class="tryon-stage" id="tryonStage" aria-live="polite"></div>' +
        '<button type="button" class="btn btn-primary btn-block" id="tryonGo"' + (photo ? "" : " disabled") + ">SHOW ME ON YOU</button>" +
      "</div>";
    var open = host.querySelector("#tryonOpen"), panel = host.querySelector("#tryonPanel"), file = host.querySelector("#tryonFile"),
        go = host.querySelector("#tryonGo"), stage = host.querySelector("#tryonStage");
    function show(src, cls) {
      stage.innerHTML = '<img class="tryon-img ' + (cls || "") + '" alt="' + esc(product.title) + ' on you" src="' + src + '" />';
    }
    function msg(t) { stage.innerHTML = '<p class="tryon-msg">' + esc(t) + "</p>"; }
    if (photo) show(photo);
    open.addEventListener("click", function () { panel.hidden = !panel.hidden; });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0]; if (!f) return;
      shrink(f).then(function (d) { photo = d; show(d); go.disabled = false; host.querySelector(".tryon-pick").textContent = "CHANGE PHOTO"; })
        .catch(function () { msg("That photo wouldn't open. Try a JPG or PNG."); });
    });
    go.addEventListener("click", function () {
      if (!photo) return;
      go.disabled = true; stage.classList.add("is-working"); msg("Putting it on you…");
      var idx = typeof getIndex === "function" ? Number(getIndex()) || 0 : 0;
      fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle: product.handle, imageIndex: idx, photo: photo }) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (o) {
          if (o.j && o.j.ok) { show(o.j.image, "tryon-glitch"); editorial(product, o.j.image); }
          else if (o.s === 503) msg("Try-on isn't switched on yet. Check back soon.");
          else msg((o.j && o.j.error) || "Couldn't fit that one. Try again.");
        })
        .catch(function () { msg("No connection. Try again."); })
        .then(function () { stage.classList.remove("is-working"); go.disabled = false; });
    });
  }
  window.BodegaTryOn = { mount: mount };
})();
