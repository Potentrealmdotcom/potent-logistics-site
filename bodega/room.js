/* POTENT Bodega: the Room (plain canvas, own perspective, no libraries; same standard as the World Room).
   The main room, built to the locked Bodega frame (#13): a light studio, a rail, pieces hung on it, glide-along browsing, a pill bar to jump rails.
   Every hanging piece is its REAL photo on a card that is a plane in 3D space (Tony's accuracy rule: never a stand-in). A real model can replace a card in the same slot later.
   Not in this file yet, by order: the vending machine, the rack pull-off interaction, the secret room. */
(function () {
  "use strict";
  var IMG_BASE = "https://voice.potentworld.online/static/bodega/";
  var cv = document.getElementById("stage"), g = cv.getContext("2d"), pillsEl = document.getElementById("pills"), labelEl = document.getElementById("label"), hintEl = document.getElementById("hint");
  var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
  var W = 0, H = 0, DPR = 1, SP = 1.55, FOC = 0, DEPTH = 5.2, RAILY = 0;      // SP = spacing between pieces along the rail
  var pull = null, panel = document.getElementById("pull"), data = null, rail = 0, cam = 0, camT = 0, vel = 0, hits = [], imgs = {}, dragging = null, lastT = performance.now(), moved = 0, t0 = performance.now();
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function fit() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    FOC = Math.min(Math.max(W * 1.05, Math.min(W * 1.9, H * .95)), H * 1.25); RAILY = H * .34;
  }
  window.addEventListener("resize", fit); fit();

  function photoPath(it, n) { return (it.img && n > 0) ? it.img.replace(/\/\d+\.jpg$/, "/" + n + ".jpg") : it.img; }
  function img(it, n) {     // a real photo, loaded once. Failure leaves a clearly-labelled blank card, never a different picture.
    n = n || 0; var k = it.handle + "#" + n; if (imgs[k]) return imgs[k];
    var o = { el: new Image(), ok: false }; o.el.onload = function () { o.ok = true; }; o.el.onerror = function () { o.err = true; };
    var pth = photoPath(it, n); o.el.src = (pth && pth.indexOf("img/") === 0) ? IMG_BASE + pth : (pth || ""); return (imgs[k] = o);
  }
  function items() { return data.rails[rail].items; }

  // a card is a plane in 3D: x along the rail, hung from the rail, turned by `yaw` about its vertical axis. Drawn as perspective strips so the turn is true.
  function drawCard(it, x, yaw, alpha, tint, o) {
    o = o || {}; var pe = o.pull || 0, Zp = Math.max(1.6, Math.min(DEPTH, FOC * 1.64 / (H * .46))), Z0 = DEPTH + (Zp - DEPTH) * pe + (o.zc || 0), hw = .62, hh = .82, N = 18, top = RAILY + (H * .2 - RAILY) * pe, im = img(it, o.photo || 0), c = Math.cos(yaw), s = Math.sin(yaw), strips = [], i;
    for (i = 0; i <= N; i++) { var u = i / N * 2 - 1, X = x + u * hw * c, Z = Z0 + u * hw * s; if (Z < .8) return null; var k = FOC / Z; strips.push({ sx: W / 2 + X * k, k: k }); }
    var drawn = false, sh = Math.min(strips[0].k, strips[N].k) * .02;
    g.save(); g.globalAlpha = alpha;
    // soft floor shadow
    var mid = strips[N >> 1], fy = top + (hh * 2 + .12) * mid.k;
    g.fillStyle = "rgba(0,0,0,.10)"; g.beginPath(); g.ellipse(mid.sx, fy, hw * mid.k * .9 * Math.abs(c) + 14, 10 + mid.k * .03, 0, 0, 6.283); g.fill();
    // hanger hook + bar
    if (!(o.pull > .35)) { g.strokeStyle = "#8a6f4a"; g.lineWidth = Math.max(1, mid.k * .012); g.beginPath(); g.moveTo(mid.sx, top - 2); g.lineTo(mid.sx, top + mid.k * .12); g.stroke(); }
    for (i = 0; i < N; i++) {
      var a = strips[i], b = strips[i + 1], y0a = top + .16 * a.k, y0b = top + .16 * b.k, ha = hh * 2 * a.k, hb = hh * 2 * b.k;
      var sw = Math.max(1, b.sx - a.sx + .6);
      if (im.ok) { try { g.drawImage(im.el, im.el.naturalWidth * i / N, 0, im.el.naturalWidth / N, im.el.naturalHeight, a.sx, y0a, sw, (ha + hb) / 2); drawn = true; } catch (e) { } }
      else { g.fillStyle = "#f6f5f2"; g.fillRect(a.sx, y0a, sw, (ha + hb) / 2); }
    }
    if (!drawn) { g.fillStyle = "#999"; g.font = "600 " + Math.max(10, mid.k * .05) + "px Helvetica,Arial"; g.textAlign = "center"; g.fillText(im.err ? "photo unavailable" : "loading photo", mid.sx, top + .16 * mid.k + hh * mid.k); }
    if (tint) { g.globalCompositeOperation = "multiply"; g.fillStyle = tint; g.fillRect(strips[0].sx, top + .16 * strips[0].k, strips[N].sx - strips[0].sx, hh * 2 * mid.k); }
    g.restore();
    return { x0: strips[0].sx, x1: strips[N].sx, y0: top + .16 * strips[0].k, y1: top + .16 * mid.k + hh * 2 * mid.k, k: mid.k };
  }

  function drawBackdrop() {
    g.fillStyle = "#e9e7e2"; g.fillRect(0, 0, W, H);
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(.6, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(0,0,0,.06)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(0,0,0,.07)"; var step = 26, ox = (-cam * FOC / DEPTH * .35) % step;       // dotted wall, drifting a little slower than the rail (parallax)
    for (var x = ox - step; x < W + step; x += step) for (var y = step; y < H * .74; y += step) g.fillRect(x, y, 1.4, 1.4);
    var fy = H * .70, fg = g.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, "rgba(0,0,0,.05)"); fg.addColorStop(1, "rgba(0,0,0,.0)"); g.fillStyle = fg; g.fillRect(0, fy, W, H - fy);
    // the rail
    g.fillStyle = "#c9c9c9"; g.fillRect(0, RAILY - 4, W, 3); g.fillStyle = "#555"; g.fillRect(0, RAILY - 1, W, 2); g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(0, RAILY + 1, W, 5);
  }

  function frame(now) {
    var dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    if (!dragging) { camT = clamp(camT + vel * dt, 0, (items().length - 1) * SP); vel *= Math.pow(.02, dt); if (Math.abs(vel) < .02) vel = 0; }
    cam += (camT - cam) * (1 - Math.pow(.0009, dt) * (reduce ? 0 : 1) * 1) * (reduce ? 1 : 1);
    if (Math.abs(cam - camT) < .0005) cam = camT;
    drawBackdrop(); hits = [];
    if (pull) { pull.p = clamp(pull.p + dt * 3.2 * pull.dir, 0, 1); if (pull.dir < 0 && pull.p <= 0) { pull = null; panel.hidden = true; } else pull.tilt += (0 - pull.tilt) * (1 - Math.pow(.001, dt)); }
    var list = items(), speed = (camT - cam) / Math.max(dt, .001), n = list.length;
    var first = Math.max(0, Math.floor(cam / SP) - 5), last = Math.min(n - 1, Math.ceil(cam / SP) + 5);
    // draw far to near so the centre piece sits on top
    var order = []; for (var i = first; i <= last; i++) order.push(i); order.sort(function (a, b) { return Math.abs(b * SP - cam) - Math.abs(a * SP - cam); });
    var centre = clamp(Math.round(cam / SP), 0, n - 1);
    order.forEach(function (i) {
      var dx = i * SP - cam, yaw = clamp(dx * .42, -1.25, 1.25), a = 1 - clamp((Math.abs(dx) - 3.2) / 2.2, 0, 1), sway = reduce ? 0 : Math.sin((now - t0) / 1400 + i) * .015;
      var box;
      if (i === centre && !reduce && Math.abs(speed) > .7) {      // the motion ghost behind the piece you are gliding past
        var gh = clamp(speed * .035, -.3, .3); drawCard(list[i], dx - gh * 1.6, yaw + sway, .18, "rgba(255,70,40,1)"); drawCard(list[i], dx - gh, yaw + sway, .22, "rgba(255,70,40,1)");
      }
      if (pull && pull.i === i) return;
      box = drawCard(list[i], dx, yaw + sway, a * (pull ? 1 - pull.p * .8 : 1)); if (box) hits.push({ i: i, b: box });
    });
    if (pull) {
      var pit = list[pull.i], e = pull.p * pull.p * (3 - 2 * pull.p), n = Math.min(8, Math.max(1, pit.photos || 1)), step = 6.2832 / n, R = 1.55, faces = [], k;
      if (pull.sx == null) { pull.spin += pull.sv * dt; pull.sv *= Math.pow(.05, dt); var tg = Math.round(pull.spin / step) * step; pull.spin += (tg - pull.spin) * (1 - Math.pow(.0008, dt)); }
      for (k = 0; k < n; k++) { var ph = k * step - pull.spin, cs = Math.cos(ph); if (n > 1 && cs <= .05) continue; faces.push({ k: k, ph: ph, cs: cs }); }
      faces.sort(function (a, b) { return a.cs - b.cs; }); hits = [];
      faces.forEach(function (f) {
        var x = (pull.i * SP - cam) * (1 - e) + R * Math.sin(f.ph) * e, bx = drawCard(pit, x, f.ph * e, 1, null, { pull: e, photo: f.k, zc: R * (1 - f.cs) * e });
        if (bx && f.cs > .9) { hits = [{ i: pull.i, b: bx, pulled: true }]; var T = (now - t0) / 1000;      // a slow glossy sweep across the face you are looking at
          g.save(); g.beginPath(); g.rect(bx.x0, bx.y0, bx.x1 - bx.x0, bx.y1 - bx.y0); g.clip(); var sx = bx.x0 + ((T * .35 + pull.spin * .5) % 1.6 - .3) * (bx.x1 - bx.x0), gr2 = g.createLinearGradient(sx - 70, bx.y0, sx + 70, bx.y1);
          gr2.addColorStop(0, "rgba(255,255,255,0)"); gr2.addColorStop(.5, "rgba(255,255,255,.22)"); gr2.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr2; g.fillRect(bx.x0, bx.y0, bx.x1 - bx.x0, bx.y1 - bx.y0); g.restore(); }
      });
      pull.photo = ((Math.round(pull.spin / step) % n) + n) % n; if (pull.painted !== pull.photo) { pull.painted = pull.photo; paintPanel(); }
    }
    var cur = list[centre];
    if (pull) { labelEl.innerHTML = ""; } else labelEl.innerHTML = "<b>" + esc(cur.title) + "</b> · $" + esc(Number(cur.price).toFixed(2)) + " · " + (centre + 1) + " of " + n;
    requestAnimationFrame(frame);
  }

  function go(i) { camT = clamp(i * SP, 0, (items().length - 1) * SP); vel = 0; }
  function pullOff(i) {
    var it = items()[i]; pull = { i: i, p: 0, dir: 1, photo: 0, tilt: 0, spin: 0, sv: 0, painted: 0 }; vel = 0; camT = cam = i * SP;
    var n = Math.max(1, it.photos || 1); for (var k = 0; k < n && k < 8; k++) img(it, k);      // warm every real photo of this piece
    panel.hidden = false; hintEl.style.opacity = 0; paintPanel();
  }
  function paintPanel() {
    var it = items()[pull.i], n = Math.min(8, Math.max(1, it.photos || 1));
    panel.querySelector(".pt").textContent = it.title; panel.querySelector(".pp").textContent = "$" + Number(it.price).toFixed(2);
    panel.querySelector(".pn").textContent = "Photo " + (pull.photo + 1) + " of " + n + (n > 1 ? " · drag to spin it" : "");
    panel.querySelector(".go").href = "index.html#/p/" + encodeURIComponent(it.handle); panel.querySelector(".try").href = "index.html?tryon=1#/p/" + encodeURIComponent(it.handle);
  }
  function flip(d) { if (!pull) return; pull.sx = null; pull.sv = d * 5; }
  function putBack() { if (pull) pull.dir = -1; }
  panel.querySelector(".back").addEventListener("click", putBack);
  function openItem(i) { location.href = "index.html#/p/" + encodeURIComponent(items()[i].handle); }
  function setRail(k) {
    if (pull) { pull = null; panel.hidden = true; }
    rail = k; cam = camT = 0; vel = 0;
    [].slice.call(pillsEl.children).forEach(function (b, j) { b.setAttribute("aria-pressed", j === k ? "true" : "false"); });
  }

  // input: drag, wheel, keys. A tap on the centre piece opens it; a tap on a side piece glides to it.
  cv.addEventListener("pointerdown", function (e) {
    if (pull) { pull.sx = e.clientX; pull.moved = 0; pull.spin0 = pull.spin; pull.sv = 0; pull.lt = 0; } cv.setPointerCapture(e.pointerId); dragging = { x: e.clientX, cam0: camT, t: performance.now(), lx: e.clientX, lt: performance.now() }; moved = 0; cv.classList.add("drag"); hintEl.style.opacity = 0; });
  cv.addEventListener("pointermove", function (e) {
    if (pull && pull.sx != null) { var ddx = e.clientX - pull.sx, tn = performance.now(); pull.moved = Math.max(pull.moved, Math.abs(ddx)); var ns = pull.spin0 - ddx / 170; if (pull.lt) pull.sv = (ns - pull.spin) / Math.max(.008, (tn - pull.lt) / 1000) * .6 + pull.sv * .4; pull.spin = ns; pull.lt = tn; return; }
    if (!dragging) return; var dx = e.clientX - dragging.x; moved = Math.max(moved, Math.abs(dx)); var k = SP / (FOC / DEPTH * 1.0);
    camT = clamp(dragging.cam0 - dx * k * 1.15, 0, (items().length - 1) * SP); var now = performance.now(), dtm = (now - dragging.lt) / 1000; if (dtm > 0) { vel = clamp(-(e.clientX - dragging.lx) * k * 1.15 / dtm, -14, 14); dragging.lx = e.clientX; dragging.lt = now; }
  });
  function up(e) {
    if (pull) { var m = pull.moved || 0; pull.sx = null; dragging = null; cv.classList.remove("drag"); if (m < 6) { var inside = hits.some(function (h) { return e.clientX >= h.b.x0 && e.clientX <= h.b.x1 && e.clientY >= h.b.y0 && e.clientY <= h.b.y1; }); if (!inside) putBack(); } return; }
    if (!dragging) return; var wasTap = moved < 6; dragging = null; cv.classList.remove("drag");
    if (wasTap) { vel = 0; var px = e.clientX, py = e.clientY, hit = null; hits.forEach(function (h) { if (px >= h.b.x0 && px <= h.b.x1 && py >= h.b.y0 && py <= h.b.y1) hit = h; }); if (hit) { var centre = clamp(Math.round(cam / SP), 0, items().length - 1); if (hit.i === centre) pullOff(hit.i); else go(hit.i); } }
    else vel *= 1;
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", function () { dragging = null; cv.classList.remove("drag"); });
  cv.addEventListener("wheel", function (e) { e.preventDefault(); if (pull) return; camT = clamp(camT + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .004, 0, (items().length - 1) * SP); hintEl.style.opacity = 0; }, { passive: false });
  addEventListener("keydown", function (e) {
    var c = clamp(Math.round(camT / SP), 0, items().length - 1);
    if (pull) { if (e.key === "Escape") putBack(); else if (e.key === "ArrowRight") flip(1); else if (e.key === "ArrowLeft") flip(-1); else if (e.key === "Enter") openItem(pull.i); return; }
    if (e.key === "Enter") { pullOff(c); return; }
    if (e.key === "ArrowRight") go(c + 1); else if (e.key === "ArrowLeft") go(c - 1); else if (e.key === "Enter") openItem(c);
    else if (e.key === "ArrowDown" && rail < data.rails.length - 1) setRail(rail + 1); else if (e.key === "ArrowUp" && rail > 0) setRail(rail - 1);
  });

  Promise.all([fetch("catalog.json").then(function (r) { return r.json(); }), fetch("families.json").then(function (r) { return r.json(); })]).then(function (a) {
    data = window.BodegaRoomData.build(a[0], a[1]);
    pillsEl.innerHTML = data.rails.map(function (r, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(r.label) + " " + '<span style="opacity:.5;font-weight:500">' + r.items.length + "</span></button>"; }).join("");
    pillsEl.addEventListener("click", function (e) { var b = e.target.closest("button[data-i]"); if (b) setRail(+b.dataset.i); });
    window.__room = { data: data, setRail: setRail, go: go, pullOff: pullOff };
    requestAnimationFrame(frame);
  }).catch(function () { labelEl.textContent = "The Room could not load. Open the shop instead."; });
})();
