/* POTENT WORLD: the Room, built to Tony's locked frames (Dec 9).
   #3  the dark wrap-around room: star-dusted space, a ring of light particles, small beings floating on the ring
       with little label cards hung off thin lines to the centre object, soft light pools on a glossy floor.
   #5  Elevate's pink-diamond mouth is the centre object, whole and uncut.
   #7  the beings are light presences (soft glow, gentle float).
   #26 the movement: rings turning at different speeds around her, blocks sliding and popping into place.
   Plain canvas, no libraries. The Keepers' own working scenes (Workers View) are the sprites.            */
(function () {
  "use strict";
  var TAU = Math.PI * 2, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }

  // each Keeper's colourway (from his art)
  var COL = {
    "SUSSURRO": "#58b8ff", "CIFRA": "#ff2fb5", "VÉU": "#8a3cff", "GUARDA": "#ff2a2a", "SOMBRA": "#dbe8ff", "ESCUTA": "#19c9bd",
    "ELO": "#27c8ff", "FUNDO": "#22e27a", "TEMPLO": "#ff8a1f", "SELO": "#dfe8f2", "PORÃO": "#ffb000", "MEMÓRIA": "#f4f7ff",
    "CRIPTA": "#8a4cff", "COFRE": "#ffe2b8", "MOLDE": "#86ffd8", "CONFIDENTE": "#ff5d86", "INÉDITA": "#ffd0ff", "BASTIDOR": "#ffd400"
  };
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(h, a) { var c = rgb(h); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function seeded(n) { var s = n >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function backOut(x) { var c1 = 1.70158, c3 = c1 + 1; x = clamp(x, 0, 1); return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }

  var Room3D = {};
  Room3D.init = function (o) {
    var cv = o.canvas, g = cv.getContext("2d"), K = o.keepers, DOORS = o.doors || [];
    var W = 0, H = 0, DPR = 1, f = 800, D = 9.2, t0 = performance.now(), started = false;
    var yaw = 0, yawT = 0, pitch = 0, pitchT = 0, zoom = 1, zoomT = 1, idle = true;
    var hits = [], hover = null, labelCache = {}, hor_ = 0;
    var mouth = new Image(); mouth.src = o.mouth || "/world/assets/elevate-mouth.png";
    var grif = new Image(); grif.src = o.griffin || "/potent-griffin-icon.png";
    var small = innerWidth < 700;

    /* ---------- the particle ring (the "100-foot screen" galaxy band) ---------- */
    var R0 = 4.4, TILT = 0.05, FLOOR = -2.1, CAMP = 0.3;
    var NP = small ? 3600 : 8200, rnd = seeded(7), P = [];
    var PAL = ["#bcdcff", "#ffffff", "#7fb4ff", "#c8a8ff", "#86ffe6", "#ffd7f0"], buckets = PAL.map(function () { return []; });
    for (var i = 0; i < NP; i++) {
      var r = R0 + (rnd() + rnd() + rnd() - 1.5) * .6, p = { a: rnd() * TAU, r: r, y: (rnd() + rnd() - 1) * 0.1, s: rnd() < .06 ? 1.7 : 1 };
      var b = rnd() < .55 ? 0 : (rnd() < .5 ? 1 : (2 + Math.floor(rnd() * 4))); buckets[b].push(p); P.push(p);
    }
    var STARS = [], NS = small ? 700 : 1500, rs = seeded(21);
    for (i = 0; i < NS; i++) { var u = rs() * TAU, v = Math.acos(1 - 2 * rs()); STARS.push({ x: Math.sin(v) * Math.cos(u), y: Math.cos(v), z: Math.sin(v) * Math.sin(u), ph: rs() * TAU, s: rs() < .1 ? 1.8 : 1 }); }

    /* ---------- the beings ---------- */
    var B = K.map(function (k, idx) { return { name: k[0], job: k[1], i: idx, a0: (idx / K.length) * TAU + .3, rr: R0 + ((idx % 3) - 1) * .42, ph: idx * 1.7, col: COL[k[0]] || "#ffe27a" }; });

    function fit() {
      DPR = Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1);
      W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      small = W < 700; f = Math.max(Math.min(H * 1.05, W * .9), 430); D = small ? 7.6 : 9.2;
    }
    fit(); window.addEventListener("resize", fit);

    /* camera: orbit the centre object. world: x right, y up, z away. returns screen x,y and scale */
    function proj(x, y, z) {
      var c = Math.cos(yaw), s = Math.sin(yaw), x2 = x * c - z * s, zr = x * s + z * c, cp = Math.cos(CAMP + pitch), sp = Math.sin(CAMP + pitch);
      var y2 = y * cp + zr * sp, z2 = -y * sp + zr * cp + D / zoom;           // the camera looks down at the centre a little
      if (z2 < .6) return null;
      var sc = f / z2;
      return { x: W / 2 + x2 * sc, y: H * .5 - y2 * sc, s: sc, z: z2 };
    }

    /* ---------- drawing helpers ---------- */
    function glow(x, y, r, col, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(.45, rgba(col, a * .35)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    function labelCard(name, job) {
      var key = name + "|" + job; if (labelCache[key]) return labelCache[key];
      var c = document.createElement("canvas"), x = c.getContext("2d"), S = 2; x.font = "700 " + 11 * S + "px ui-monospace,Menlo,monospace";
      var w1 = x.measureText(name).width + name.length * 1.6 * S; x.font = "400 " + 9 * S + "px ui-monospace,Menlo,monospace"; var w2 = x.measureText(job).width;
      var w = Math.max(w1, w2) + 20 * S, h = 33 * S; c.width = w; c.height = h;
      x.fillStyle = "rgba(14,18,26,.72)"; x.strokeStyle = "rgba(170,205,235,.55)"; x.lineWidth = S;
      x.beginPath(); x.moveTo(3 * S, .5 * S); x.lineTo(w - 3 * S, .5 * S); x.lineTo(w - .5 * S, 3 * S); x.lineTo(w - .5 * S, h - .5 * S); x.lineTo(3 * S, h - .5 * S); x.lineTo(.5 * S, h - 3 * S); x.lineTo(.5 * S, 3 * S); x.closePath(); x.fill(); x.stroke();
      x.fillStyle = "#eaf4ff"; x.font = "700 " + 11 * S + "px ui-monospace,Menlo,monospace"; x.textBaseline = "top"; try { x.letterSpacing = (1.6 * S) + "px"; } catch (e) { } x.fillText(name, 10 * S, 6 * S);
      x.fillStyle = "rgba(190,215,235,.7)"; x.font = "400 " + 9 * S + "px ui-monospace,Menlo,monospace"; try { x.letterSpacing = "0px"; } catch (e) { } x.fillText(job, 10 * S, 21 * S);
      return (labelCache[key] = { c: c, w: w / S, h: h / S });
    }

    /* ---------- one frame ---------- */
    function frame(now) {
      requestAnimationFrame(frame);
      var room = document.getElementById("room"); if (!room || room.hidden || document.hidden) return;
      if (!started) { started = true; t0 = now; }
      var t = reduce ? 0 : (now - t0) / 1000, ti = (now - t0) / 1000;               // ti = intro clock (runs even if reduced motion)
      yaw += (yawT - yaw) * .1; pitch += (pitchT - pitch) * .1; zoom += (zoomT - zoom) * .12;
      var sway = idle && !reduce ? Math.sin(t * .22) * .12 : 0, Y0 = yaw; yaw = Y0 + sway;
      g.setTransform(DPR, 0, 0, DPR, 0, 0); hits = [];

      // the dark room: near-black with soft green and violet blur far off (as in the frames)
      g.globalCompositeOperation = "source-over"; g.fillStyle = "#020208"; g.fillRect(0, 0, W, H);
      glow(W * .78, H * .12, W * .34, "#5a3cff", .09); glow(W * .2, H * .1, W * .3, "#2a8a6a", .07); glow(W * .5, H * .95, W * .45, "#1f7a4a", .09);

      var hor = H * .5 - (FLOOR * Math.cos(CAMP + pitch) + 60 * Math.sin(CAMP + pitch)) * f / (-FLOOR * Math.sin(CAMP + pitch) + 60 * Math.cos(CAMP + pitch) + D);                            // floor horizon
      hor_ = hor;
      // stars (infinite distance: only the view direction matters)
      var cy = Math.cos(yaw), sy = Math.sin(yaw); g.fillStyle = "#cfe0ff";
      for (var s = 0; s < STARS.length; s++) { var st = STARS[s], zz = st.x * sy + st.z * cy; if (zz < .15) continue; var xx = st.x * cy - st.z * sy;
        var cq = Math.cos(CAMP + pitch), sq = Math.sin(CAMP + pitch), yy = st.y * cq + zz * sq, z3 = -st.y * sq + zz * cq; if (z3 < .15) continue; var px = W / 2 + xx / z3 * f * .95, py = H * .5 - yy / z3 * f * .95; if (px < 0 || px > W || py < 0 || py > hor) continue;
        g.globalAlpha = reduce ? .6 : .35 + .5 * (.5 + .5 * Math.sin(t * 1.3 + st.ph)); g.fillRect(px, py, st.s, st.s); }
      g.globalAlpha = 1;

      // the glossy floor, with soft colour pools
      var fl = g.createLinearGradient(0, hor, 0, H); fl.addColorStop(0, "rgba(8,8,16,0)"); fl.addColorStop(.25, "rgba(10,10,20,.78)"); fl.addColorStop(1, "rgba(4,4,10,.96)");
      g.fillStyle = fl; g.fillRect(0, hor - 2, W, H - hor + 2);
      g.save(); g.beginPath(); g.rect(0, hor, W, H - hor); g.clip(); g.globalCompositeOperation = "lighter";
      var pools = [[.2, .78, "#8a3cff", .16], [.46, .9, "#ff3fb0", .13], [.7, .82, "#22e27a", .12], [.9, .72, "#27c8ff", .1]];
      pools.forEach(function (q, k) { var cx = W * q[0] + Math.sin(yaw * 2 + k) * W * .08; g.save(); g.translate(cx, H * q[1]); g.scale(1, .26); glow(0, 0, W * .22, q[2], q[3]); g.restore(); });
      g.restore();

      // the particle ring, around the centre; inner edge turns faster
      g.globalCompositeOperation = "lighter";
      var ct = Math.cos(TILT), stl = Math.sin(TILT);
      buckets.forEach(function (arr, bi) {
        g.fillStyle = PAL[bi]; g.globalAlpha = bi < 2 ? .7 : .85;
        for (var k = 0; k < arr.length; k++) {
          var p = arr[k], a = p.a + t * .05 * Math.pow(R0 / p.r, 1.3), x = Math.cos(a) * p.r, z0 = Math.sin(a) * p.r, y = p.y + z0 * stl, z = z0 * ct;
          var q = proj(x, y, z); if (!q) continue; if (q.x < -4 || q.x > W + 4 || q.y < -4 || q.y > H + 4) continue; var sz = p.s * clamp(q.s / 110, .55, 1.7); g.fillRect(q.x, q.y, sz, sz);
        }
      });
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";

      // everything that stands up in the room, far to near
      var items = [];
      var ce = proj(0, 0, 0), intro = easeOut(ti / 1.1);
      B.forEach(function (b) {
        var a = b.a0 + t * .035, x = Math.cos(a) * b.rr, z0 = Math.sin(a) * b.rr, y = Math.sin(t * .8 + b.ph) * .11 + z0 * stl, z = z0 * ct, q = proj(x, y, z);
        if (q) items.push({ k: "b", b: b, q: q, x: x, y: y, z: z });
      });
      if (ce) items.push({ k: "e", q: ce });
      var gp = proj(0, -1.15, 0); if (gp) items.push({ k: "g", q: gp });
      DOORS.forEach(function (d, i) {
        var ang = (i / (DOORS.length - 1) - .5) * 4.0, x = Math.sin(ang) * 15, z = Math.cos(ang) * 15, q = proj(x, FLOOR + 1.25, z);   // a far arc behind the ring
        if (q) items.push({ k: "d", d: d, i: i, q: q });
      });
      items.sort(function (A, Bq) { return Bq.q.z - A.q.z; });

      // thin lines from each being's card to Elevate (drawn under the sprites)
      if (ce) { g.lineWidth = 1; B.forEach(function () { }); items.forEach(function (it) { if (it.k !== "b") return; var pop = clamp((ti - .5 - it.b.i * .07) / .5, 0, 1); if (pop <= 0) return;
        var q = it.q; g.strokeStyle = rgba(it.b.col, .16 * pop * clamp(1.3 - q.z / 22, .2, 1)); g.beginPath(); g.moveTo(q.x, q.y + q.s * .55); g.lineTo(ce.x, ce.y); g.stroke(); }); }

      items.forEach(function (it) {
        var q = it.q;
        if (it.k === "b") drawBeing(it, t, ti);
        else if (it.k === "e") drawElevate(q, t, ti);
        else if (it.k === "g") { var pop = backOut((ti - .9) / .5); if (grif.complete && grif.naturalWidth && pop > 0) { var sz = q.s * .5 * pop; g.globalAlpha = .9; g.drawImage(grif, q.x - sz / 2, q.y - sz / 2, sz, sz); g.globalAlpha = 1; hits.push({ x: q.x, y: q.y, r: sz * .6, act: "elevate" }); } }
        else drawDoor(it, t, ti);
      });

      yaw = Y0;
    }

    function drawBeing(it, t, ti) {
      var b = it.b, q = it.q, pop = backOut((ti - .5 - b.i * .07) / .6); if (pop <= 0) return;
      var size = q.s * 1.05 * pop, fade = clamp(1.25 - q.z / 21, .35, 1), spr = o.sprite ? o.sprite(b.i) : null;
      // light-presence aura
      g.globalCompositeOperation = "lighter"; glow(q.x, q.y, size * .78, b.col, .34 * fade * pop); g.globalCompositeOperation = "source-over";
      // floor reflection
      var fy = 2 * FLOOR - it.y, rq = proj(it.x, fy, it.z);
      if (rq && spr) { var rh = size, ry = rq.y; if (ry - rh / 2 > hor_) { g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = .14 * fade; g.translate(rq.x, ry); g.scale(1, -1); g.drawImage(spr, -rh / 2, -rh / 2, rh, rh); g.restore(); } }
      g.globalAlpha = fade; g.globalCompositeOperation = "screen"; if (spr) g.drawImage(spr, q.x - size / 2, q.y - size / 2, size, size); else { glow(q.x, q.y, size * .25, "#ffffff", .9); } g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      // the little card hung off the line
      if (size > 44) { var lc = labelCard(b.name, b.job), cw = lc.w * clamp(size / 150, .62, 1), ch = lc.h * clamp(size / 150, .62, 1), cx = q.x - cw / 2, cyy = q.y + size * .5 + 4;
        g.globalAlpha = clamp((ti - .9 - b.i * .07) / .4, 0, 1) * clamp(fade * 1.1, 0, 1); g.drawImage(lc.c, cx, cyy, cw, ch); g.globalAlpha = 1; }
    }

    function drawElevate(q, t, ti) {
      var pop = backOut((ti - .1) / .8), size = q.s * 1.5 * pop; if (pop <= 0) return; var breathe = 1 + .03 * Math.sin(t * 1.6);
      g.globalCompositeOperation = "lighter"; glow(q.x, q.y, size * 1.5, "#ff5fc8", .3); glow(q.x, q.y, size * .9, "#ffffff", .12); g.globalCompositeOperation = "source-over";
      // floor light under her
      g.save(); g.globalCompositeOperation = "lighter"; var fq = proj(0, FLOOR, 0); if (fq) { g.translate(fq.x, fq.y); g.scale(1, .22); glow(0, 0, size * 1.6, "#ff5fc8", .26); } g.restore();
      // the rings: different speeds, blocks that slide in and pop (#26)
      var R = size * .62, cx = q.x, cy = q.y; g.save(); g.translate(cx, cy);
      g.strokeStyle = "rgba(190,230,255,.75)"; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, R * 1.12, 0, TAU); g.globalAlpha = .55 * easeOut((ti - .3) / .6); g.stroke(); g.globalAlpha = 1;
      // segmented block ring (counter-clockwise)
      var nb = 24, bl = easeOut((ti - .4) / 1.1); g.rotate(-t * .35);
      for (var i = 0; i < nb; i++) { var a = i / nb * TAU, slide = clamp((ti - .4 - i * .025) / .55, 0, 1), rr = R * (1.5 - .38 * easeOut(slide)) ; g.save(); g.rotate(a); g.translate(rr, 0); g.globalAlpha = slide * (i % 3 === 0 ? 1 : .6);
        g.strokeStyle = "#bfeaff"; g.lineWidth = 1.4; var bw = R * .1 * (i % 3 === 0 ? 1.5 : 1), bh = R * .17; g.strokeRect(-bw / 2, -bh / 2, bw, bh); g.restore(); }
      g.globalAlpha = 1; g.rotate(t * .35);
      // dashed arc (clockwise, fast)
      g.save(); g.rotate(t * .9); g.setLineDash([R * .1, R * .06]); g.strokeStyle = "rgba(255,232,150,.85)"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, R * 1.3, .2, TAU * .72); g.globalAlpha = easeOut((ti - .6) / .6); g.stroke(); g.restore();
      // fine dotted ring with a travelling bright arc
      g.save(); g.setLineDash([1.5, 5]); g.strokeStyle = "rgba(220,240,255,.7)"; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, R * 1.02, 0, TAU); g.stroke(); g.setLineDash([]);
      g.rotate(-t * 1.3); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R * 1.02, 0, .6); g.stroke(); g.restore();
      // outer thin tick ring (slow clockwise)
      g.save(); g.rotate(t * .12); g.strokeStyle = "rgba(150,200,235,.5)"; g.lineWidth = 1; for (i = 0; i < 60; i++) { var ta = i / 60 * TAU, l = i % 5 === 0 ? R * .08 : R * .035; g.beginPath(); g.moveTo(Math.cos(ta) * R * 1.62, Math.sin(ta) * R * 1.62); g.lineTo(Math.cos(ta) * (R * 1.62 + l), Math.sin(ta) * (R * 1.62 + l)); g.globalAlpha = easeOut((ti - .8) / .6); g.stroke(); } g.restore();
      g.restore();
      // her face: the mouth, whole, never cropped
      if (mouth.complete && mouth.naturalWidth) { var mw = size * .98 * breathe, mh = mw * mouth.naturalHeight / mouth.naturalWidth; g.drawImage(mouth, q.x - mw / 2, q.y - mh / 2, mw, mh); }
      var lc = labelCard("ELEVATE", "at the center"), k = clamp(size / 170, .7, 1.2); g.globalAlpha = easeOut((ti - 1) / .5); g.drawImage(lc.c, q.x - lc.w * k / 2, q.y + size * .5 + R * .75, lc.w * k, lc.h * k); g.globalAlpha = 1;
      hits.push({ x: q.x, y: q.y, r: R * 1.1, act: "elevate" });
    }

    function drawDoor(it, t, ti) {
      var q = it.q, pop = easeOut((ti - 1 - it.i * .06) / .6); if (pop <= 0) return; var w = q.s * 1.45 * pop, h = q.s * 2.5 * pop, x = q.x - w / 2, y = q.y - h / 2, fade = clamp(1.2 - q.z / 26, .25, 1);
      g.save(); g.globalAlpha = fade * .9; var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "rgba(217,177,59,.0)"); gr.addColorStop(1, "rgba(217,177,59,.12)");
      g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(q.x, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fillStyle = gr; g.fill();
      g.strokeStyle = "rgba(255,226,122,.85)"; g.lineWidth = 1.6; g.shadowColor = "rgba(255,226,122,.8)"; g.shadowBlur = 12; g.stroke(); g.shadowBlur = 0;
      g.fillStyle = "rgba(255,226,122,.5)"; g.font = "600 " + clamp(q.s * .13, 8, 12) + "px ui-monospace,Menlo,monospace"; g.textAlign = "center"; var tx = it.d.n.length > 18 ? it.d.n.slice(0, 16) + "…" : it.d.n; g.fillText(tx, q.x, y + h + clamp(q.s * .2, 10, 16)); g.restore();
      hits.push({ x: q.x, y: q.y, r: Math.max(w, h) * .55, act: "door", u: it.d.u, rect: [x, y, w, h] });
    }

    /* ---------- hands: drag to turn, wheel, keys ---------- */
    var drag = null, moved = false;
    function hitAt(px, py) { for (var i = hits.length - 1; i >= 0; i--) { var h = hits[i]; if (h.rect) { var r = h.rect; if (px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3]) return h; } else if ((px - h.x) * (px - h.x) + (py - h.y) * (py - h.y) <= h.r * h.r) return h; } return null; }
    cv.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, yaw: yawT, pitch: pitchT }; moved = false; idle = false; try { cv.setPointerCapture(e.pointerId); } catch (x) { } });
    cv.addEventListener("pointermove", function (e) {
      var r = cv.getBoundingClientRect();
      if (drag) { var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; yawT = clamp(drag.yaw - dx * .004, -1.9, 1.9); pitchT = clamp(drag.pitch + dy * .0016, -.25, .25); }
      else { var h = hitAt(e.clientX - r.left, e.clientY - r.top); cv.style.cursor = h ? "pointer" : "grab"; }
    });
    function up(e) { if (!drag) return; var r = cv.getBoundingClientRect(); if (!moved) { var h = hitAt(e.clientX - r.left, e.clientY - r.top); if (h) { if (h.act === "door" && o.onDoor) o.onDoor(h.u); else if (h.act === "elevate" && o.onElevate) o.onElevate(); } } drag = null; }
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", function () { drag = null; });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); zoomT = clamp(zoomT - e.deltaY * .0006, .8, 1.5); idle = false; }, { passive: false });
    window.addEventListener("keydown", function (e) { var rm = document.getElementById("room"), ins = document.getElementById("inside"); if (!rm || rm.hidden || (ins && !ins.hidden)) return;
      if (e.key === "ArrowLeft") { yawT = clamp(yawT - .18, -1.9, 1.9); idle = false; } if (e.key === "ArrowRight") { yawT = clamp(yawT + .18, -1.9, 1.9); idle = false; } });
    requestAnimationFrame(frame);
    return { turn: function (d) { yawT = clamp(yawT + d, -1.9, 1.9); idle = false; }, refit: fit };
  };
  window.Room3D = Room3D;
})();
