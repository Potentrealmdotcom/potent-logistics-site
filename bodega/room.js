/* POTENT Bodega: the Room (plain canvas, own perspective, no libraries; same standard as the World Room).
   Built to the locked Bodega frame (#13, the Nike virtual store): the locked dark presentation (black void, electric-yellow horizon): a metal rail with garments hanging on real hangers, soft floor glow,
   sideways glide, a motion ghost behind the piece you pass, and a pill bar at the bottom (Store / Clothing / Caps / Bags / Shoes) that moves to category walls in the SAME room:
   rail (clothing), pegboard (caps), display cubes (bags), shelf (shoes). Tap a piece and it pulls forward big and centred with its name under it and the product card
   (views, size buttons, Add to Cart through the shop's own bag). Every piece is its REAL photo (Tony's accuracy rule: never a stand-in); a photo that fails stays a labelled blank. */
(function () {
  "use strict";
  var IMG_BASE = "https://voice.potentworld.online/static/bodega/";
  var BAG_KEY = "potent-bodega-bag";
  var SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
  var NO_SIZE = ["hat", "bag", "accessory", "jewelry", "sandals"];      // families that have no XS-XXL run (the locked size row is for clothing)
  var cv = document.getElementById("stage"), g = cv.getContext("2d"), pillsEl = document.getElementById("pills"), subsEl = document.getElementById("subs"), labelEl = document.getElementById("label"), hintEl = document.getElementById("hint"), infoEl = document.getElementById("info");
  var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
  var W = 0, H = 0, DPR = 1, FOC = 0, DEPTH = 5.2, RAILY = 0, WIDE = false;
  var WALLS = {      // per wall: columns spacing SP, rows per column R, piece half-size, where the first row starts (world units below the rail line)
    rail: { SP: 1.55, R: 1, hw: .62, hh: .82, wy: 0, rowGap: 0 },
    pegs: { SP: 1.0, R: 2, hw: .38, hh: .34, wy: -.15, rowGap: .95 },
    cubes: { SP: 1.5, R: 1, hw: .46, hh: .46, wy: .15, rowGap: 0 },
    shelf: { SP: 1.45, R: 2, hw: .46, hh: .36, wy: .05, rowGap: 1.05 }
  };
  var models = {}, mvWrap = document.createElement("div"), mvPool = {}, mvReady = false;
  mvWrap.style.cssText = "position:fixed;inset:0;pointer-events:none;overflow:hidden"; document.body.insertBefore(mvWrap, document.getElementById("label"));
  var layer = document.createElement("canvas"), lg = layer.getContext("2d"); layer.width = 8; layer.height = 8;
  var pull = null, panel = document.getElementById("pull"), data = null, tab = 0, rail = null, cam = 0, camT = 0, vel = 0, hits = [], imgs = {}, soft = [], dragging = null, lastT = performance.now(), moved = 0, t0 = performance.now(), size = null, added = false;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function W_() { return WALLS[rail.wall]; }
  function cols() { return Math.max(1, Math.ceil(rail.items.length / W_().R)); }
  function camMax() { return (cols() - 1) * W_().SP; }

  function fit() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; WIDE = W >= 820; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    FOC = Math.min(Math.max(W * 1.05, Math.min(W * 1.9, H * .95)), H * 1.25); RAILY = H * .34;
  }
  window.addEventListener("resize", fit); fit();

  function photoPath(it, n) { return (it.img && n > 0) ? it.img.replace(/\/\d+\.jpg$/, "/" + n + ".jpg") : it.img; }
  function srcOf(it, n) { var pth = photoPath(it, n); return (pth && pth.indexOf("img/") === 0) ? IMG_BASE + pth : (pth || ""); }
  function img(it, n) {     // a real photo, loaded once. Failure leaves a clearly-labelled blank, never a different picture.
    n = n || 0; var k = it.handle + "#" + n; if (imgs[k]) return imgs[k];
    var o = { el: new Image(), ok: false, soft: null }; o.el.onload = function () { o.ok = true; }; o.el.onerror = function () { o.err = true; };
    o.el.src = srcOf(it, n); return (imgs[k] = o);
  }
  // The photo with its edges feathered away, so no rectangle shows: each piece is a softly lit photo, never a boxed card.
  function softOf(o) {
    if (o.soft) return o.soft; var w = o.el.naturalWidth, h = o.el.naturalHeight; if (!w || !h) return null;
    var sc = Math.min(1, 640 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w * sc)); c.height = Math.max(2, Math.round(h * sc));
    var x = c.getContext("2d"); x.drawImage(o.el, 0, 0, c.width, c.height); x.globalCompositeOperation = "destination-in";
    var gh = x.createLinearGradient(0, 0, c.width, 0); gh.addColorStop(0, "rgba(0,0,0,0)"); gh.addColorStop(.14, "#000"); gh.addColorStop(.86, "#000"); gh.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gh; x.fillRect(0, 0, c.width, c.height);
    var gv = x.createLinearGradient(0, 0, 0, c.height); gv.addColorStop(0, "rgba(0,0,0,0)"); gv.addColorStop(.10, "#000"); gv.addColorStop(.88, "#000"); gv.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gv; x.fillRect(0, 0, c.width, c.height);
    o.soft = c; soft.push(o); if (soft.length > 70) { soft.shift().soft = null; } return c;
  }
  function items() { return rail.items; }

  // a piece is a plane in 3D: x along the wall, hung from the rail / peg / sitting on a cube or shelf, turned by `yaw` about its vertical axis. Drawn as perspective strips so the turn is true.
  // o: {pull 0..1, photo n, wy row offset (world units below the rail line), kind, shift px}
  function drawPiece(it, x, yaw, alpha, tint, o) {
    o = o || {}; var wl = WALLS[rail.wall], pe = o.pull || 0, hw = wl.hw, hh = wl.hh, wy = o.wy || 0, N = 18, i;
    var tgtH = WIDE ? H * .5 : H * .3, Zp = Math.max(1.6, Math.min(DEPTH, FOC * hh * 2 / tgtH));
    if (pe) { hw = hw * (rail.wall === "rail" ? 1 : 1.5); hh = hh * (rail.wall === "rail" ? 1 : 1.5); Zp = Math.max(1.6, Math.min(DEPTH, FOC * hh * 2 / tgtH)); }
    var Z0 = DEPTH + (Zp - DEPTH) * pe, top0 = RAILY + wy * (FOC / DEPTH), top1 = (WIDE ? H * .2 : H * .13), shift = (o.shift || 0) * pe;
    var im = img(it, o.photo || 0), c = Math.cos(yaw), s = Math.sin(yaw), strips = [];
    for (i = 0; i <= N; i++) { var u = i / N * 2 - 1, X = x + u * hw * c, Z = Z0 + u * hw * s; if (Z < .8) return null; var k = FOC / Z; strips.push({ sx: W / 2 + X * k + shift, k: k }); }
    var mid = strips[N >> 1], kk = mid.k, top = top0 + (top1 - top0) * pe;
    if (!pe) top = RAILY + wy * kk;       // un-pulled pieces sit at their place in the room, scaled by depth
    var pad = rail.wall === "rail" ? .2 : .06, y0 = top + pad * kk, hgt = hh * 2 * kk;
    g.save(); g.globalAlpha = alpha;
    // soft floor shadow (the locked frame's faint pool under each garment)
    var fy = Math.max(top + (hh * 2 + pad + .1) * kk, H * .8 * (1 - pe) + (top + hgt + pad * kk + 8) * pe);
    if (rail.wall === "rail" || rail.wall === "pegs") { fy = (rail.wall === "rail") ? H * .8 : top + hgt + pad * kk + 6; }
    var sw0 = hw * kk * (rail.wall === "rail" ? 1.1 : .9) * Math.abs(c) + 16, sg = g.createRadialGradient(mid.sx, fy, 2, mid.sx, fy, sw0);
    sg.addColorStop(0, "rgba(255,255,255,.18)"); sg.addColorStop(1, "rgba(255,255,255,0)");
    if (rail.wall === "rail" || pe) { g.save(); g.fillStyle = sg; g.beginPath(); g.ellipse(mid.sx, fy, sw0, 10 + kk * .035, 0, 0, 6.283); g.fill(); g.restore(); }
    // the hanger (rail) or peg (pegboard): drawn first so the garment overlaps it
    if (rail.wall === "rail" && pe < .35) {
      var hx = mid.sx, hy = top - 2, ar = kk * .3 * Math.abs(c) + 2;
      g.strokeStyle = "#bbb"; g.lineWidth = Math.max(1, kk * .012); g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, hy + kk * .06); g.stroke();
      g.strokeStyle = "#d8d8d8"; g.lineWidth = Math.max(2, kk * .028); g.lineCap = "round"; g.beginPath(); g.moveTo(hx - ar, y0 + kk * .12); g.lineTo(hx, hy + kk * .07); g.lineTo(hx + ar, y0 + kk * .12); g.stroke();
    } else if (rail.wall === "pegs" && pe < .35) {
      g.fillStyle = "#FFFF00"; g.beginPath(); g.arc(mid.sx, top, Math.max(2, kk * .03), 0, 6.283); g.fill(); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(mid.sx - 1, top + 2, 2, kk * .08);
    }
    var has3d = !!(o.skip), drawn = has3d, src = (!has3d && im.ok) ? softOf(im) : null;
    if (src) {      // the strips go onto a scratch layer first (source-over, so their seams never double-darken), then the layer is multiplied onto the wall once
      var lx = Math.floor(Math.min(strips[0].sx, strips[N].sx)) - 2, lw = Math.ceil(Math.abs(strips[N].sx - strips[0].sx)) + 6, ly = Math.floor(y0) - 2, lh = Math.ceil(hgt) + 4;
      if (lw > 0 && lh > 0 && lw < 4000 && lh < 4000) {
        if (layer.width < lw || layer.height < lh) { layer.width = Math.max(layer.width, lw); layer.height = Math.max(layer.height, lh); }
        lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, layer.width, layer.height);
        for (i = 0; i < N; i++) { var a = strips[i], b = strips[i + 1], sw = Math.max(1, b.sx - a.sx + .7); try { lg.drawImage(src, src.width * i / N, 0, src.width / N, src.height, a.sx - lx, y0 - ly, sw, hgt); drawn = true; } catch (e) { } }
        var mx = lx + lw / 2, my = ly + lh / 2, mg = g.createRadialGradient(mx, my, 4, mx, my, Math.max(lw, lh) * .62); mg.addColorStop(0, "rgba(255,253,248,1)"); mg.addColorStop(.5, "rgba(236,233,226,.92)"); mg.addColorStop(1, "rgba(0,0,0,0)"); var mR = Math.max(lw, lh) * .62; g.fillStyle = mg; g.fillRect(mx - mR, my - mR, mR * 2, mR * 2); g.globalCompositeOperation = "multiply"; g.drawImage(layer, 0, 0, lw, lh, lx, ly, lw, lh); g.globalCompositeOperation = "source-over";   // lit mist behind the piece (locked #15): the photo's white becomes the haze, the garment keeps its true colour
      }
    }
    if (!drawn && !has3d) {
      g.strokeStyle = "rgba(255,255,255,.3)"; g.setLineDash([4, 4]); g.strokeRect(strips[0].sx, y0, strips[N].sx - strips[0].sx, hgt); g.setLineDash([]);
      g.fillStyle = "#bbb"; g.font = "600 " + Math.max(10, kk * .05) + "px Helvetica,Arial"; g.textAlign = "center"; g.fillText(im.err ? "photo unavailable" : "loading photo", mid.sx, y0 + hgt / 2);
    }
    if (tint) { g.globalCompositeOperation = "multiply"; g.globalAlpha = alpha * .5; g.fillStyle = tint; g.fillRect(strips[0].sx, y0, strips[N].sx - strips[0].sx, hgt); }
    g.restore();
    return { x0: strips[0].sx, x1: strips[N].sx, y0: y0, y1: y0 + hgt, k: kk, cx: mid.sx };
  }

  var stars = []; for (var si = 0; si < 90; si++) stars.push({ x: Math.random(), y: Math.random() * .78, r: Math.random() * 1.2 + .3, a: Math.random() * .5 + .15 });
  function drawBackdrop() {
    var peg = rail.wall === "pegs", fl = H * .8;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    var gr = g.createRadialGradient(W / 2, H * .45, 10, W / 2, H * .45, Math.max(W, H) * .75); gr.addColorStop(0, "rgba(255,255,255,.10)"); gr.addColorStop(.5, "rgba(255,255,255,.03)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff"; stars.forEach(function (st) { g.globalAlpha = st.a; g.fillRect(((st.x * W - cam * 8) % W + W) % W, st.y * H, st.r, st.r); }); g.globalAlpha = 1;
    if (peg) { var step = 22, ox = (-cam * FOC / DEPTH * .9) % step; g.fillStyle = "rgba(255,255,255,.14)"; for (var x = ox - step; x < W + step; x += step) for (var y = step; y < fl; y += step) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.283); g.fill(); } }
    // floor: dark glossy plane with a thin electric-yellow horizon line
    var fg = g.createLinearGradient(0, fl, 0, H); fg.addColorStop(0, "rgba(255,255,255,.10)"); fg.addColorStop(.15, "rgba(255,255,255,.04)"); fg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = fg; g.fillRect(0, fl, W, H - fl);
    g.fillStyle = "#FFFF00"; g.globalAlpha = .55; g.fillRect(0, fl - 1, W, 1.5); g.globalAlpha = 1;
    if (rail.wall === "rail") {   // the metal rail
      var rg = g.createLinearGradient(0, RAILY - 5, 0, RAILY + 3); rg.addColorStop(0, "#fff"); rg.addColorStop(.4, "#9a9a9a"); rg.addColorStop(1, "#333"); g.fillStyle = rg; g.fillRect(0, RAILY - 5, W, 8);
      var sh = g.createLinearGradient(0, RAILY + 3, 0, RAILY + 24); sh.addColorStop(0, "rgba(255,255,255,.12)"); sh.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = sh; g.fillRect(0, RAILY + 3, W, 21);
    }
    if (rail.wall === "shelf") {
      var wl = WALLS.shelf, kk = FOC / DEPTH;
      for (var rr = 0; rr < wl.R; rr++) { var by = RAILY + (wl.wy + rr * wl.rowGap + hhShelf(wl) * 2 + .08) * kk;
        var bg = g.createLinearGradient(0, by - 4, 0, by + 8); bg.addColorStop(0, "#fff"); bg.addColorStop(1, "#3a3a3a"); g.fillStyle = bg; g.fillRect(0, by - 4, W, 12); g.fillStyle = "rgba(255,255,0,.5)"; g.fillRect(0, by + 8, W, 1.5); }
    }
  }
  function hhShelf(wl) { return wl.hh; }
  // display cubes (bags): a white block under each piece, front face + top + side
  function drawCube(x) {
    var wl = WALLS.cubes, Z = DEPTH, k = FOC / Z, cx = W / 2 + x * k, w = 1.0 * k, top = RAILY + (wl.wy + wl.hh * 2 + .06) * k, hgt = .85 * k, d = .22 * k;
    g.save(); g.fillStyle = "#16161a"; g.fillRect(cx - w / 2, top, w, hgt);
    g.fillStyle = "#2a2a30"; g.beginPath(); g.moveTo(cx - w / 2, top); g.lineTo(cx - w / 2 + d, top - d * .6); g.lineTo(cx + w / 2 + d, top - d * .6); g.lineTo(cx + w / 2, top); g.closePath(); g.fill();
    g.fillStyle = "#0b0b0d"; g.beginPath(); g.moveTo(cx + w / 2, top); g.lineTo(cx + w / 2 + d, top - d * .6); g.lineTo(cx + w / 2 + d, top + hgt - d * .6); g.lineTo(cx + w / 2, top + hgt); g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,255,0,.55)"; g.lineWidth = 1.2; g.strokeRect(cx - w / 2, top, w, hgt); g.restore();
  }


  // TRUE 3D: when Chat's .glb for a piece is in bodega/models/ (listed in models/index.json) the piece's slot on the rail shows that model in place of the photo card.
  // The model is a <model-viewer> laid over the canvas at the slot's box; the pulled piece becomes a drag-to-turn model. No model = the real photo, as before.
  function has3(it) { return !!(mvReady && models[it.handle]); }
  function viewerFor(it) {
    var v = mvPool[it.handle]; if (v) return v;
    v = document.createElement("model-viewer"); v.setAttribute("src", "models/" + encodeURIComponent(it.handle) + ".glb"); v.setAttribute("alt", it.title); v.setAttribute("interaction-prompt", "none"); v.setAttribute("shadow-intensity", "1"); v.setAttribute("environment-image", "neutral"); v.setAttribute("loading", "lazy");
    v.style.cssText = "position:absolute;background:transparent;pointer-events:none;--poster-color:transparent;display:none"; mvWrap.appendChild(v); return (mvPool[it.handle] = v);
  }
  function syncModels(list, one, now) {
    if (!mvReady) return; var used = {};
    (list || []).forEach(function (h) { var it = items()[h.i]; if (!models[it.handle]) return; used[it.handle] = 1; place(viewerFor(it), h.b, false); });
    if (one && one.box && models[one.it.handle]) { used[one.it.handle] = 1; var v = viewerFor(one.it); place(v, one.box, one.p > .95); }
    Object.keys(mvPool).forEach(function (k) { if (!used[k]) { mvPool[k].style.display = "none"; if (Object.keys(mvPool).length > 14) { mvWrap.removeChild(mvPool[k]); delete mvPool[k]; } } });
  }
  function place(v, b, live) {
    v.style.display = "block"; v.style.left = b.x0 + "px"; v.style.top = b.y0 + "px"; v.style.width = Math.max(10, b.x1 - b.x0) + "px"; v.style.height = Math.max(10, b.y1 - b.y0) + "px";
    if (live) { v.setAttribute("camera-controls", ""); v.setAttribute("auto-rotate", ""); v.setAttribute("ar", ""); v.setAttribute("ar-modes", "webxr scene-viewer quick-look"); v.setAttribute("ar-scale", "fixed"); v.setAttribute("ar-placement", "floor"); if (!v.querySelector(".arbtn")) { var ab = document.createElement("button"); ab.slot = "ar-button"; ab.className = "arbtn"; ab.textContent = "SEE IT IN YOUR SPACE"; ab.style.cssText = "position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:10px 14px;background:#FFFF00;color:#000;border:0;font:700 11px ui-monospace,monospace;letter-spacing:.2em;pointer-events:auto;cursor:pointer"; v.appendChild(ab); } v.style.pointerEvents = "auto"; } else { v.removeAttribute("camera-controls"); v.removeAttribute("ar"); v.removeAttribute("auto-rotate"); v.style.pointerEvents = "none"; }
  }
  function loadModels() {
    fetch("models/index.json").then(function (r) { return r.ok ? r.json() : { handles: [] }; }).then(function (j) {
      (j.handles || []).forEach(function (h) { models[h] = 1; }); if (!(j.handles || []).length) return;
      var go = function () { mvReady = true; };
      if (window.customElements && window.customElements.get("model-viewer")) return go();
      var sc = document.createElement("script"); sc.type = "module"; sc.src = "https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js"; document.head.appendChild(sc);
      var tries = 0, iv = setInterval(function () { tries++; if (window.customElements && window.customElements.get("model-viewer")) { clearInterval(iv); go(); } else if (tries > 60) clearInterval(iv); }, 150);      // viewer script never loads = photos stay
    }).catch(function () { });
  }

  function posOf(i) { var wl = W_(); return { col: Math.floor(i / wl.R), row: i % wl.R }; }
  function frame(now) {
    var dt = Math.min(.05, (now - lastT) / 1000); lastT = now; var wl = W_(), SP = wl.SP;
    if (!dragging) { camT = clamp(camT + vel * dt, 0, camMax()); vel *= Math.pow(.02, dt); if (Math.abs(vel) < .02) vel = 0; }
    cam += (camT - cam) * (1 - Math.pow(.0009, dt) * (reduce ? 0 : 1)) * (reduce ? 1 : 1);
    if (Math.abs(cam - camT) < .0005) cam = camT;
    drawBackdrop(); hits = [];
    if (pull) { pull.p = clamp(pull.p + dt * 3.2 * pull.dir, 0, 1); if (pull.dir < 0 && pull.p <= 0) { pull = null; panel.hidden = true; } else pull.tilt += (0 - pull.tilt) * (1 - Math.pow(.001, dt)); }
    var list = items(), n = list.length, nc = cols(), speed = (camT - cam) / Math.max(dt, .001);
    var first = Math.max(0, Math.floor(cam / SP) - 5), last = Math.min(nc - 1, Math.ceil(cam / SP) + 5), centre = clamp(Math.round(cam / SP), 0, nc - 1);
    if (rail.wall === "cubes") for (var cc = first; cc <= last; cc++) drawCube(cc * SP - cam);
    var order = []; for (var c2 = first; c2 <= last; c2++) for (var r2 = 0; r2 < wl.R; r2++) { var ii = c2 * wl.R + r2; if (ii < n) order.push(ii); }
    order.sort(function (a, b) { return Math.abs(posOf(b).col * SP - cam) - Math.abs(posOf(a).col * SP - cam); });
    order.forEach(function (i) {
      var ps = posOf(i), dx = ps.col * SP - cam, yaw = clamp(dx * .42, -1.25, 1.25), a = 1 - clamp((Math.abs(dx) - 3.2) / 2.2, 0, 1), sway = reduce || rail.wall !== "rail" ? 0 : Math.sin((now - t0) / 1400 + i) * .015, wy = wl.wy + ps.row * wl.rowGap, box;
      if (rail.wall === "rail" && i === centre && !reduce && Math.abs(speed) > .7) {      // the motion ghost behind the piece you are gliding past (locked frame: the orange jacket's red trail)
        var gh = clamp(speed * .035, -.3, .3); drawPiece(list[i], dx - gh * 1.6, yaw + sway, .5, "rgba(255,255,0,1)", { wy: wy }); drawPiece(list[i], dx - gh, yaw + sway, .55, "rgba(255,255,0,1)", { wy: wy });
      }
      if (pull && pull.i === i) return;
      box = drawPiece(list[i], dx, yaw + sway, a * (pull ? 1 - pull.p * .85 : 1), null, { wy: wy, skip: has3(list[i]) }); if (box) hits.push({ i: i, b: box });
    });
    if (pull) {
      var pit = list[pull.i], e = pull.p * pull.p * (3 - 2 * pull.p), pps = posOf(pull.i), shiftPx = WIDE ? -W * .16 : 0;
      var pb = drawPiece(pit, (pps.col * SP - cam) * (1 - e), pull.tilt * e, 1, null, { pull: e, photo: pull.photo, wy: wl.wy + pps.row * wl.rowGap, shift: shiftPx, skip: has3(pit) });
      hits = pb ? [{ i: pull.i, b: pb, pulled: true }] : [];
      if (pb && e > .6) { g.save(); g.globalAlpha = (e - .6) / .4; g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "700 " + (WIDE ? 18 : 14) + "px 'Helvetica Neue',Arial"; var tt = pit.title; if (tt.length > 46) tt = tt.slice(0, 44) + "…"; g.fillText(tt, pb.cx, pb.y1 + 26); g.restore(); }
    }
    syncModels(pull ? null : hits, pull ? { it: list[pull.i], box: hits[0] && hits[0].b, p: pull.p } : null, now);
    if (pull) labelEl.innerHTML = ""; else if (wl.R === 1) { var cur = list[centre]; labelEl.innerHTML = cur ? "<b>" + esc(cur.title) + "</b> · $" + esc(Number(cur.price).toFixed(2)) + " · " + (centre + 1) + " of " + n : ""; }
    else labelEl.innerHTML = "<b>" + esc(rail.label) + "</b> · " + n + (n === 1 ? " piece" : " pieces") + " · tap one to pull it forward";
    requestAnimationFrame(frame);
  }

  function go(c) { camT = clamp(c * W_().SP, 0, camMax()); vel = 0; }
  function isApparel(it) { return NO_SIZE.indexOf(it.family) < 0; }
  function pullOff(i) {
    var it = items()[i], wl = W_(); pull = { i: i, p: 0, dir: 1, photo: 0, tilt: 0 }; vel = 0; camT = cam = posOf(i).col * wl.SP; size = null; added = false;
    var n = Math.max(1, it.photos || 1); for (var k = 0; k < n && k < 10; k++) img(it, k);      // warm every real photo of this piece
    panel.hidden = false; hintEl.style.opacity = 0; buildPanel();
  }
  function buildPanel() {
    var it = items()[pull.i], n = Math.max(1, it.photos || 1), sz = document.getElementById("sizes"), vw = document.getElementById("views"), add = document.getElementById("add"), cart = panel.querySelector(".cart");
    panel.querySelector(".pt").textContent = it.title; panel.querySelector(".pp").textContent = "$" + Number(it.price).toFixed(2);
    panel.querySelector(".go").href = "index.html#/p/" + encodeURIComponent(it.handle); panel.querySelector(".try").href = "index.html?tryon=1#/p/" + encodeURIComponent(it.handle);
    vw.hidden = n < 2; vw.innerHTML = ""; for (var k = 0; k < n && k < 10; k++) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("data-v", k); b.setAttribute("aria-label", "View " + (k + 1)); var im = document.createElement("img"); im.alt = ""; im.src = srcOf(it, k); b.appendChild(im); vw.appendChild(b); }
    sz.hidden = !isApparel(it); sz.classList.remove("need"); sz.innerHTML = SIZES.map(function (s) { return '<button type="button" data-s="' + s + '" aria-pressed="false">' + s + "</button>"; }).join("");
    add.className = "add"; add.disabled = !!it.sold; add.textContent = it.sold ? "SOLD OUT" : "ADD TO CART"; cart.hidden = true; paintViews();
  }
  function paintViews() {
    var it = items()[pull.i], n = Math.max(1, it.photos || 1); panel.querySelector(".pn").textContent = n > 1 ? (pull.photo + 1) + " of " + Math.min(n, 10) + " · drag or pick a view to turn" : "1 of 1";
    [].slice.call(document.getElementById("views").children).forEach(function (b, k) { b.setAttribute("aria-pressed", k === pull.photo ? "true" : "false"); });
  }
  function flip(d) { if (!pull) return; var n = Math.min(10, Math.max(1, items()[pull.i].photos || 1)); pull.photo = (pull.photo + d + n) % n; pull.tilt = d * .5; paintViews(); }
  function putBack() { if (pull) pull.dir = -1; }
  function addToCart() {
    var it = items()[pull.i]; if (it.sold) return;
    if (isApparel(it) && !size) { var sz = document.getElementById("sizes"); sz.classList.add("need"); return; }
    var bag = []; try { bag = JSON.parse(localStorage.getItem(BAG_KEY) || "[]"); if (!Array.isArray(bag)) bag = []; } catch (e) { bag = []; }
    var f = bag.filter(function (x) { return x.handle === it.handle; })[0]; if (f) { f.qty = (Number(f.qty) || 0) + 1; if (size) f.size = size; } else { var row = { handle: it.handle, qty: 1 }; if (size) row.size = size; bag.push(row); }
    try { localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch (e) { }
    added = true; var add = document.getElementById("add"); add.className = "add done"; add.textContent = "✓ Added to cart"; panel.querySelector(".cart").hidden = false;
  }
  panel.querySelector(".back").addEventListener("click", putBack);
  panel.addEventListener("click", function (e) {
    var s = e.target.closest("button[data-s]"); if (s) { size = s.dataset.s; [].slice.call(s.parentNode.children).forEach(function (b) { b.setAttribute("aria-pressed", b === s ? "true" : "false"); }); s.parentNode.classList.remove("need"); if (added) { added = false; var a = document.getElementById("add"); a.className = "add"; a.textContent = "ADD TO CART"; } return; }
    var v = e.target.closest("button[data-v]"); if (v && pull) { var k = +v.dataset.v; pull.tilt = (k > pull.photo ? .5 : -.5); pull.photo = k; paintViews(); return; }
    if (e.target.id === "add") addToCart();
  });
  function openItem(i) { location.href = "index.html#/p/" + encodeURIComponent(items()[i].handle); }

  // tabs: Store / Clothing / Caps / Bags / Shoes. Clothing carries its own rails (Tees, Hoodies, ...) as small chips above the bar.
  function railsOf(t) { return t.rails ? t.rails.map(function (k) { return data.rails.filter(function (r) { return r.key === k; })[0]; }).filter(Boolean) : []; }
  function storeRail() { var it = []; data.rails.forEach(function (r) { if (r.items.length) it.push(r.items[0]); }); return { key: "store", label: "Store", wall: "rail", items: it }; }
  function setTab(k, sub) {
    if (pull) { pull = null; panel.hidden = true; }
    tab = k; var t = data.TABS[k], rs = railsOf(t);
    rail = t.key === "store" ? storeRail() : (rs[sub || 0] ? Object.assign({}, rs[sub || 0], { wall: t.wall }) : rs[0]); if (t.key !== "store" && !rail.wall) rail.wall = t.wall;
    cam = camT = 0; vel = 0; infoEl.hidden = true;
    [].slice.call(pillsEl.querySelectorAll("button[data-t]")).forEach(function (b, j) { b.setAttribute("aria-pressed", j === k ? "true" : "false"); });
    subsEl.hidden = rs.length < 2; subsEl.innerHTML = rs.length < 2 ? "" : rs.map(function (r, j) { return '<button type="button" data-r="' + j + '" aria-pressed="' + (j === (sub || 0)) + '">' + esc(r.label) + ' <span style="opacity:.5">' + r.items.length + "</span></button>"; }).join("");
  }
  function setRail(k) { setTab(k); }      // kept for the page's own test hook: a rail index in the old numbering maps to its tab

  // input: drag, wheel, keys. A tap on the centre piece pulls it forward; a tap on a side piece glides to it.
  cv.addEventListener("pointerdown", function (e) {
    if (pull) { pull.sx = e.clientX; pull.moved = 0; } cv.setPointerCapture(e.pointerId); dragging = { x: e.clientX, cam0: camT, t: performance.now(), lx: e.clientX, lt: performance.now() }; moved = 0; cv.classList.add("drag"); hintEl.style.opacity = 0; infoEl.hidden = true; });
  cv.addEventListener("pointermove", function (e) {
    if (pull && pull.sx != null) { var ddx = e.clientX - pull.sx; pull.moved = Math.max(pull.moved, Math.abs(ddx)); pull.tilt = clamp(ddx / 260, -.6, .6); if (Math.abs(ddx) > 70) { flip(ddx < 0 ? 1 : -1); pull.sx = e.clientX; } return; }
    if (!dragging) return; var dx = e.clientX - dragging.x; moved = Math.max(moved, Math.abs(dx)); var k = W_().SP / (FOC / DEPTH * 1.0);
    camT = clamp(dragging.cam0 - dx * k * 1.15, 0, camMax()); var now = performance.now(), dtm = (now - dragging.lt) / 1000; if (dtm > 0) { vel = clamp(-(e.clientX - dragging.lx) * k * 1.15 / dtm, -14, 14); dragging.lx = e.clientX; dragging.lt = now; }
  });
  function up(e) {
    if (pull) { var m = pull.moved || 0; pull.sx = null; dragging = null; cv.classList.remove("drag"); if (m < 6) { var inside = hits.some(function (h) { return e.clientX >= h.b.x0 && e.clientX <= h.b.x1 && e.clientY >= h.b.y0 && e.clientY <= h.b.y1; }); if (!inside) putBack(); } return; }
    if (!dragging) return; var wasTap = moved < 6; dragging = null; cv.classList.remove("drag");
    if (wasTap) { vel = 0; var px = e.clientX, py = e.clientY, hit = null; hits.forEach(function (h) { if (px >= h.b.x0 && px <= h.b.x1 && py >= h.b.y0 && py <= h.b.y1) hit = h; }); if (hit) { var centre = clamp(Math.round(cam / W_().SP), 0, cols() - 1); if (posOf(hit.i).col === centre) pullOff(hit.i); else go(posOf(hit.i).col); } }
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", function () { dragging = null; cv.classList.remove("drag"); });
  cv.addEventListener("wheel", function (e) { e.preventDefault(); if (pull) return; camT = clamp(camT + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .004, 0, camMax()); hintEl.style.opacity = 0; }, { passive: false });
  addEventListener("keydown", function (e) {
    var c = clamp(Math.round(camT / W_().SP), 0, cols() - 1);
    if (pull) { if (e.key === "Escape") putBack(); else if (e.key === "ArrowRight") flip(1); else if (e.key === "ArrowLeft") flip(-1); else if (e.key === "Enter" && e.target === document.body) openItem(pull.i); return; }
    if (e.key === "Enter") { pullOff(c * W_().R); return; }
    if (e.key === "ArrowRight") go(c + 1); else if (e.key === "ArrowLeft") go(c - 1);
    else if (e.key === "ArrowDown" && tab < data.TABS.length - 1) setTab(tab + 1); else if (e.key === "ArrowUp" && tab > 0) setTab(tab - 1);
  });

  Promise.all([fetch("catalog.json").then(function (r) { return r.json(); }), fetch("families.json").then(function (r) { return r.json(); })]).then(function (a) {
    data = window.BodegaRoomData.build(a[0], a[1]); data.TABS = window.BodegaRoomData.TABS;
    pillsEl.innerHTML = data.TABS.map(function (t, i) { return '<button type="button" data-t="' + i + '" aria-pressed="' + (i === 0) + '">' + esc(t.label) + "</button>"; }).join("") + '<button type="button" class="i" id="infoBtn" aria-label="About this store">i</button><a class="machine" href="vault.html">THE MACHINE</a>';
    pillsEl.addEventListener("click", function (e) { var b = e.target.closest("button[data-t]"); if (b) { setTab(+b.dataset.t); return; } if (e.target.id === "infoBtn") infoEl.hidden = !infoEl.hidden; });
    subsEl.addEventListener("click", function (e) { var b = e.target.closest("button[data-r]"); if (b) setTab(tab, +b.dataset.r); });
    setTab(0); loadModels();
    window.__room = { data: data, setTab: setTab, setRail: setRail, go: go, pullOff: pullOff, view: function () { return { tab: tab, rail: rail.key, wall: rail.wall, n: rail.items.length }; } };
    requestAnimationFrame(frame);
  }).catch(function () { labelEl.textContent = "The Room could not load. Open the shop instead."; });
})();
