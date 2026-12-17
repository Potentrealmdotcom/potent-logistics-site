/* POTENT Bodega: the Machine and the room behind it (G113). Plain canvas, own projection, no libraries.
   Built only from Tony's locked spec (Nov 14 + Nov 20): a vending machine (not a soda machine) stocked with his real items; spend $50 or more and the way behind it opens;
   behind it, a curved virtual gallery; STOP at an item and CLICK for the detail pop-up (full art, price, info); the Jester is the walker.
   The gate is checked on the server (bodega-vault). Nothing here moves money. Items without a photo show a labelled gap, never another picture. */
(function () {
  "use strict";
  var IMG_BASE = "https://voice.potentworld.online/static/bodega/";
  var cv = document.getElementById("stage"), g = cv.getContext("2d"), msg = document.getElementById("msg"), jline = document.getElementById("jline"), det = document.getElementById("detail");
  var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
  var W = 0, H = 0, DPR = 1, F = 0, t0 = performance.now(), last = t0;
  // The machine's real stock, exactly as Tony listed it. A price appears only where he stated one.
  var STOCK = [
    { n: "GRABBA", d: "10-pack", p: "$50" }, { n: "MOON ROCKS", d: "", p: "" },
    { n: "POWER BAND", d: "bracelet", p: "$50" }, { n: "STUDDED BELT", d: "", p: "$50" },
    { n: "GLASSES", d: "", p: "" }, { n: "HATS", d: "", p: "" }, { n: "ACCESSORIES", d: "", p: "" }, { n: "POTENT MISFITS", d: "the smoke line", p: "" }
  ];
  var phase = "machine", open = 0, opening = false, gate = { open: false, checked: false }, walk = 0, walkT = 0, vel = 0, dragging = null, moved = 0, ex = [], hits = [], jester = { ok: false };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fit() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); F = Math.min(W * .9, H * 1.05); }
  addEventListener("resize", fit); fit();

  // the Jester's art is not in the build yet: a slot is ready (bodega/assets/jester.webp). Until it lands the walker is a labelled marker, never a made-up character.
  var ji = new Image(); ji.onload = function () { jester.ok = true; }; ji.src = "assets/jester.webp";

  // exhibits: the Potent Misfits catalog items (real photos); text is Tony's own catalog copy, nothing added
  // Tony's own art pieces (gallery-art.json) hang first, shown whole: never stretched, cropped or recolored. No price, no invented copy.
  var artPieces = fetch("gallery-art.json").then(function (r) { return r.json(); }).catch(function () { return []; });
  Promise.all([fetch("catalog.json").then(function (r) { return r.json(); }), fetch("families.json").then(function (r) { return r.json(); }), artPieces]).then(function (a) {
    var arts = (a[2] || []).map(function (p) { return { handle: p.handle, title: p.title, price: "", desc: "", img: p.img, src: p.img, art: true, im: null }; });
    ex = arts.concat(a[0].filter(function (p) { return a[1][p.handle] && a[1][p.handle].family === "jar"; }).map(function (p) { return { handle: p.handle, title: p.title, price: p.price, desc: p.description || "", img: p.images && p.images[0] || "", im: null }; }));
    ex.forEach(function (e) { e.im = new Image(); e.im.onload = function () { e.ok = true; }; e.im.onerror = function () { e.err = true; }; if (e.img) e.im.src = e.art ? e.img : IMG_BASE + e.img; });
  }).catch(function () { });

  function pass() { try { var j = JSON.parse(sessionStorage.getItem("pw_pass") || "null"); return j && j.pass || ""; } catch (e) { return ""; } }
  function ticket() { try { return localStorage.getItem("bodegaVault") || ""; } catch (e) { return ""; } }
  function check() {
    var h = { "content-type": "application/json" }, p = pass(); if (p) h.authorization = "Bearer " + p;
    return fetch("/.netlify/functions/bodega-vault", { method: "POST", headers: h, body: JSON.stringify({ action: "check", ticket: ticket() }) }).then(function (r) { return r.json(); }).then(function (j) { gate = { open: !!(j && j.open), checked: true, dollars: j && j.gateDollars || 50 }; }).catch(function () { gate = { open: false, checked: true, dollars: 50, err: true }; });
  }
  function say(t) { msg.textContent = t; }
  function jsay(t) { if (!t) { jline.hidden = true; return; } jline.hidden = false; jline.innerHTML = "<b>THE JESTER</b>" + esc(t); }

  // ---------- the machine ----------
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawMachine(T) {
    g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
    var bg = g.createRadialGradient(W / 2, H * .55, 20, W / 2, H * .55, Math.max(W, H) * .7); bg.addColorStop(0, "#1a1610"); bg.addColorStop(1, "#050505"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var mw = Math.min(W * .86, H * .62), mh = Math.min(H * .84, mw * 1.65), mx = (W - mw) / 2, my = (H - mh) / 2 + 6;
    // behind the machine: the way through, lit warm, revealed as the two doors slide apart
    var sl = open * mw * .5, dw = mw / 2;
    g.save(); rr(mx, my, mw, mh, 20); g.clip();
    var warm = g.createLinearGradient(0, my, 0, my + mh); warm.addColorStop(0, "#3a2c12"); warm.addColorStop(1, "#FFFF00"); g.fillStyle = warm; g.fillRect(mx, my, mw, mh);
    g.restore();
    // glossy body
    var body = g.createLinearGradient(mx, 0, mx + mw, 0); body.addColorStop(0, "#0b0b0b"); body.addColorStop(.2, "#26231d"); body.addColorStop(.5, "#0d0c0a"); body.addColorStop(.8, "#26231d"); body.addColorStop(1, "#0b0b0b");
    g.save(); rr(mx, my, mw, mh, 20); g.clip();
    [[mx - sl, -1], [mx + mw - dw + sl, 1]].forEach(function (d) {
      var x = d[0]; g.fillStyle = body; g.fillRect(x, my, dw, mh);
      var sh = g.createLinearGradient(x, my, x + dw, my + mh); sh.addColorStop(0, "rgba(255,255,255,.16)"); sh.addColorStop(.35, "rgba(255,255,255,0)"); sh.addColorStop(.7, "rgba(255,255,255,.05)"); g.fillStyle = sh; g.fillRect(x, my, dw, mh);
    });
    // glass window with the real stock (both halves share one window; it parts with the doors)
    var gx = mx + mw * .08, gy = my + mh * .09, gw = mw * .84, gh = mh * .58, cols = 2, rows = 4, tw = gw / cols, th = gh / rows;
    g.save(); g.beginPath(); g.rect(mx - sl, my, dw, mh); g.rect(mx + mw - dw + sl, my, dw, mh); g.clip();
    g.fillStyle = "rgba(255,244,214,.06)"; rr(gx, gy, gw, gh, 12); g.fill(); g.strokeStyle = "rgba(255,255,0,.7)"; g.lineWidth = 1.5; rr(gx, gy, gw, gh, 12); g.stroke();
    STOCK.forEach(function (s, i) { var c = i % cols, r = (i / cols) | 0, x = gx + c * tw, y = gy + r * th; g.strokeStyle = "rgba(244,240,230,.15)"; g.strokeRect(x + 6, y + 6, tw - 12, th - 12);
      g.fillStyle = "#f4f0e6"; g.textAlign = "center"; g.font = "700 " + Math.max(10, mw * .03) + "px Helvetica,Arial"; g.fillText(s.n, x + tw / 2, y + th * .46);
      g.fillStyle = "#FFFF00"; g.font = "600 " + Math.max(9, mw * .026) + "px Helvetica,Arial"; g.fillText((s.d + (s.d && s.p ? " · " : "") + s.p) || " ", x + tw / 2, y + th * .72); });
    g.restore();
    // slot + coin plate
    g.fillStyle = "#050505"; rr(mx + mw * .14, my + mh * .72, mw * .72, mh * .09, 8); g.fill(); g.fillStyle = "#FFFF00"; g.font = "700 " + Math.max(10, mw * .028) + "px Helvetica,Arial"; g.textAlign = "center";
    g.fillText("WALLET COINS · SPEND $50 OR MORE", mx + mw / 2, my + mh * .775);
    g.restore();
    // rim light that travels slowly down the glass
    var rim = (T * .12) % 1; g.save(); rr(mx, my, mw, mh, 20); g.clip(); var lg = g.createLinearGradient(mx, my + rim * mh - 60, mx + mw, my + rim * mh + 60); lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(.5, "rgba(255,255,255," + (reduce ? 0 : .07) + ")"); lg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = lg; g.fillRect(mx, my, mw, mh); g.restore();
    g.strokeStyle = "rgba(255,255,0,.55)"; g.lineWidth = 2; rr(mx, my, mw, mh, 20); g.stroke();
    hits = [{ k: "machine", x0: mx, y0: my, x1: mx + mw, y1: my + mh }];
  }

  // ---------- the curved gallery ----------
  var R = 6, CAMH = 1.1;      // ring radius and eye height (world units); the walker moves around the inside of the ring
  function drawGallery(T) {
    g.fillStyle = "#0a0907"; g.fillRect(0, 0, W, H);
    var n = Math.max(ex.length, 1), span = 3.4 / R, yaw = walk * span * (n - 1) + 0;    // camera yaw follows the walker; exhibits are spaced evenly on the arc
    var cy = H * .48, i, a, N = 60, pts = [];
    function wy(Y, a2) { return cy - F * (Y - CAMH) / (R * Math.cos(a2)); }
    var fl = g.createLinearGradient(0, cy, 0, H); fl.addColorStop(0, "#1b1710"); fl.addColorStop(1, "#050403"); g.fillStyle = fl; g.fillRect(0, cy, W, H - cy);
    // curved floor line and ceiling line
    [[0, "#FFFF00"], [3.2, "#8a8a00"]].forEach(function (l) { g.beginPath(); for (i = 0; i <= N; i++) { var a2 = -1.15 + 2.3 * i / N, x = W / 2 + F * Math.tan(a2), y = wy(l[0], a2); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokeStyle = l[1]; g.lineWidth = 2; g.stroke(); });
    hits = [];
    ex.forEach(function (e, k) {
      var c = (k - (n - 1) / 2) * span - (walk - .5) * span * (n - 1), hw = .55 / R, strips = 14, j, any = false, xs = [];
      if (Math.abs(c) > 1.2) return;
      var yT = 2.3, yB = .55; if (e.art && e.ok) { var fh = 2 * hw * R * e.im.naturalHeight / e.im.naturalWidth, cm = (yT + yB) / 2; yT = cm + fh / 2; yB = cm - fh / 2; }
      for (j = 0; j <= strips; j++) { a = c - hw + 2 * hw * j / strips; xs.push({ x: W / 2 + F * Math.tan(a), t: wy(yT, a), b: wy(yB, a), a: a }); }
      for (j = 0; j < strips; j++) { var s0 = xs[j], s1 = xs[j + 1], sw = s1.x - s0.x + .6;
        if (e.ok) { try { g.drawImage(e.im, e.im.naturalWidth * j / strips, 0, e.im.naturalWidth / strips, e.im.naturalHeight, s0.x, s0.t, sw, s0.b - s0.t); any = true; } catch (er) { } } else { g.fillStyle = "#1c1912"; g.fillRect(s0.x, s0.t, sw, s0.b - s0.t); } }
      var mid = xs[strips >> 1]; if (!any) { g.fillStyle = "#9c957f"; g.font = "600 12px Helvetica,Arial"; g.textAlign = "center"; g.fillText(e.err ? "photo unavailable" : "loading photo", mid.x, (mid.t + mid.b) / 2); }
      g.strokeStyle = "rgba(255,255,0,.7)"; g.lineWidth = 1.5; g.strokeRect(xs[0].x, Math.min(xs[0].t, xs[strips].t), xs[strips].x - xs[0].x, Math.max(xs[0].b, xs[strips].b) - Math.min(xs[0].t, xs[strips].t));
      g.fillStyle = "#f4f0e6"; g.font = "700 11px Helvetica,Arial"; g.textAlign = "center"; g.fillText(e.title.length > 26 ? e.title.slice(0, 25) + "…" : e.title, mid.x, mid.b + 18);
      hits.push({ k: "item", i: k, x0: xs[0].x, x1: xs[strips].x, y0: Math.min(xs[0].t, xs[strips].t), y1: Math.max(xs[0].b, xs[strips].b), near: Math.abs(c) < .09 });
    });
    // the walker (the Jester), seen from behind-and-below, at the bottom centre of the view
    var wh = H * .3, wx = W / 2, wyb = H * .94, bob = reduce || Math.abs(vel) < .02 ? 0 : Math.sin(T * 9) * 4;
    if (jester.ok) { var sc = wh / ji.naturalHeight; g.drawImage(ji, wx - ji.naturalWidth * sc / 2, wyb - wh + bob, ji.naturalWidth * sc, wh); }
    else { g.strokeStyle = "rgba(255,255,0,.8)"; g.setLineDash([6, 5]); g.strokeRect(wx - wh * .22, wyb - wh + bob, wh * .44, wh); g.setLineDash([]); g.fillStyle = "#FFFF00"; g.font = "700 11px Helvetica,Arial"; g.textAlign = "center"; g.fillText("THE JESTER", wx, wyb - wh / 2 + bob); g.fillStyle = "#9c957f"; g.font = "600 10px Helvetica,Arial"; g.fillText("art owed", wx, wyb - wh / 2 + 16 + bob); }
  }

  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now; var T = (now - t0) / 1000;
    if (opening) { open = Math.min(1, open + dt * (reduce ? 3 : .8)); if (open >= 1) { opening = false; phase = "gallery"; say(ex.length ? "Drag or use the arrows to walk. Stop at a piece and click it." : "Nothing is hung behind the machine yet."); jsay("This way."); } }
    if (phase === "gallery") { if (!dragging) { walkT = clamp(walkT + vel * dt, 0, 1); vel *= Math.pow(.03, dt); if (Math.abs(vel) < .01) vel = 0; } walk += (walkT - walk) * (1 - Math.pow(.002, dt)); drawGallery(T); } else drawMachine(T);
    requestAnimationFrame(frame);
  }

  function tryOpen() {
    if (opening || phase !== "machine") return;
    if (!gate.checked) { say("One moment."); return; }
    if (!gate.open) { say("The way behind the machine opens once you have spent $" + (gate.dollars || 50) + " or more in it. Wallet-coin checkout is not switched on yet."); return; }
    opening = true; say(""); jsay("");
  }
  function showDetail(e) {
    document.getElementById("dt").textContent = e.title; document.getElementById("dp").textContent = e.art ? "" : "$" + Number(e.price).toFixed(2); document.getElementById("dd").textContent = e.desc;
    var art = document.getElementById("dart"); art.innerHTML = e.ok ? '<img alt="' + esc(e.title) + '" src="' + esc(e.art ? e.img : IMG_BASE + e.img) + '"' + (e.art ? ' style="border-radius:0"' : "") + ">" : '<div class="blank">photo not available yet</div>'; det.hidden = false;
  }
  cv.addEventListener("pointerdown", function (e) { cv.setPointerCapture(e.pointerId); dragging = { x: e.clientX, w0: walkT, lx: e.clientX, lt: performance.now() }; moved = 0; });
  cv.addEventListener("pointermove", function (e) { if (!dragging || phase !== "gallery") return; var dx = e.clientX - dragging.x; moved = Math.max(moved, Math.abs(dx)); var per = Math.max(1, (ex.length - 1)) * W * .45; walkT = clamp(dragging.w0 - dx / per, 0, 1); var now = performance.now(), dtm = (now - dragging.lt) / 1000; if (dtm > 0) { vel = clamp(-(e.clientX - dragging.lx) / per / dtm, -2, 2); dragging.lx = e.clientX; dragging.lt = now; } });
  cv.addEventListener("pointerup", function (e) {
    var tap = dragging && moved < 6; dragging = null; if (!tap) return;
    if (phase === "machine") { tryOpen(); return; }
    var hit = null; hits.forEach(function (h) { if (h.k === "item" && e.clientX >= h.x0 && e.clientX <= h.x1 && e.clientY >= h.y0 && e.clientY <= h.y1) hit = h; });
    if (hit) { if (hit.near) showDetail(ex[hit.i]); else { walkT = ex.length > 1 ? clamp(hit.i / (ex.length - 1), 0, 1) : 0; vel = 0; } }
  });
  addEventListener("keydown", function (e) {
    if (e.key === "Escape") { det.hidden = true; return; }
    if (phase === "machine" && (e.key === "Enter" || e.key === " ")) { tryOpen(); return; }
    if (phase !== "gallery") return; var stepW = ex.length > 1 ? 1 / (ex.length - 1) : 1;
    if (e.key === "ArrowRight") walkT = clamp(Math.round(walkT / stepW + 1) * stepW, 0, 1); else if (e.key === "ArrowLeft") walkT = clamp(Math.round(walkT / stepW - 1) * stepW, 0, 1);
    else if (e.key === "Enter") { var k = Math.round(walkT / stepW); if (ex[k]) showDetail(ex[k]); }
  });
  document.getElementById("dx").addEventListener("click", function () { det.hidden = true; });
  window.__vault = { stock: STOCK, state: function () { return { phase: phase, gate: gate, ex: ex.length }; } };
  say("Tap the machine."); check().then(function () { say(gate.open ? "The machine is ready. Tap it." : "Tap the machine."); });
  requestAnimationFrame(frame);
})();
