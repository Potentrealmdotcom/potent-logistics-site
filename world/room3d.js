/* POTENT WORLD: the Room, rebuilt to the audited locked frames (Dec 11 triple-check, #3 = the immersive space).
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
    var R0 = 6.2, FLOOR = -1.7, ARC = 1.85, EYE = 0;   // first person: you stand at the centre, the band wraps ~180 degrees in front of you
    var NP = small ? 3600 : 8200, rnd = seeded(7), P = [];
    var PAL = ["#bcdcff", "#ffffff", "#7fb4ff", "#c8a8ff", "#86ffe6", "#ffd7f0"], buckets = PAL.map(function () { return []; });
    for (var i = 0; i < NP; i++) {
      var aa = (rnd() + rnd() - 1) * ARC, r = R0 + (rnd() + rnd() + rnd() - 1.5) * .5, p = { a: aa, r: r, y: .55 - .24 * aa * aa + (rnd() + rnd() - 1) * .26, s: rnd() < .06 ? 1.7 : 1 };
      var b = rnd() < .55 ? 0 : (rnd() < .5 ? 1 : (2 + Math.floor(rnd() * 4))); buckets[b].push(p); P.push(p);
    }
    var STARS = [], NS = small ? 700 : 1500, rs = seeded(21);
    for (i = 0; i < NS; i++) { var u = rs() * TAU, v = Math.acos(1 - 2 * rs()); STARS.push({ x: Math.sin(v) * Math.cos(u), y: Math.abs(Math.cos(v)), z: Math.sin(v) * Math.sin(u), ph: rs() * TAU, s: rs() < .1 ? 1.8 : 1 }); }

    /* ---------- the beings ---------- */
    var B = K.map(function (k, idx) { return { name: k[0], job: k[1], i: idx, a0: ((idx + .5) / K.length - .5) * 2 * 1.5 + Math.sin(idx * 2.3) * .04, rr: R0 + ((idx % 3) - 1) * .45, yb: .45 - .24 * Math.pow(((idx + .5) / K.length - .5) * 3, 2) + (((idx * 7) % 5) - 2) * .1, ph: idx * 1.7, col: COL[k[0]] || "#ffe27a" }; });

    function fit() {
      DPR = Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1);
      W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      small = W < 700; f = Math.max(Math.min(H * 1.05, W * .9), 430); D = 0;
    }
    fit(); window.addEventListener("resize", fit);

    /* first-person camera, cylindrical: you stand in the middle, turn to look, and the band wraps past both edges. returns screen x,y, scale s, depth z */
    function proj(x, y, z) {
      var c = Math.cos(yaw), s = Math.sin(yaw), x2 = x * c - z * s, z2 = x * s + z * c, d = Math.sqrt(x2 * x2 + z2 * z2), ang = Math.atan2(x2, z2);
      if (d < .5 || Math.abs(ang) > 2.0) return null;
      var fh = W / 2.7 * zoom, fv = f * zoom;
      return { x: W / 2 + ang * fh, y: H * .5 - ((y - EYE) / d + pitch) * fv, s: fv / d, z: d };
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

    /* ---------- the audited pieces: cube stack, chat panel, text panel, hands ---------- */
    function quad(pts, fill, stroke, lw) { if (pts.some(function (q) { return !q; })) return false; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } return true; }
    function panelPts(cx, cy, cz, hw, hh) {   // a flat panel facing you at (cx,cz), width 2hw along the tangent, height 2hh
      var dd = Math.sqrt(cx * cx + cz * cz) || 1, tx = cz / dd, tz = -cx / dd;
      return [proj(cx - tx * hw, cy + hh, cz - tz * hw), proj(cx + tx * hw, cy + hh, cz + tz * hw), proj(cx + tx * hw, cy - hh, cz + tz * hw), proj(cx - tx * hw, cy - hh, cz - tz * hw)];
    }
    function drawCubes(t, ti) {   // the green wireframe 3x3 stack, centre-foreground, with a few label cards wired to it
      var pop = backOut((ti - .7) / .7); if (pop <= 0) return; var cc = [0, -.55, 4.3], u = .13 * pop, a = t * .2, ca = Math.cos(a), sa = Math.sin(a), E = [];
      g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(60,255,140,.8)"; g.lineWidth = 1.1; g.shadowColor = "rgba(40,255,120,.7)"; g.shadowBlur = 6;
      for (var ix = -1; ix <= 1; ix++) for (var iy = -1; iy <= 1; iy++) for (var iz = -1; iz <= 1; iz++) {
        var V = []; for (var c = 0; c < 8; c++) { var lx = (ix + ((c & 1) ? .42 : -.42)) * u, ly = (iy + ((c & 2) ? .42 : -.42)) * u, lz = (iz + ((c & 4) ? .42 : -.42)) * u;
          V.push(proj(cc[0] + lx * ca - lz * sa, cc[1] + ly, cc[2] + lx * sa + lz * ca)); }
        [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(function (e) { var A = V[e[0]], Bq = V[e[1]]; if (A && Bq) { g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(Bq.x, Bq.y); g.stroke(); } });
      }
      g.restore();
      var cq = proj(cc[0], cc[1], cc[2]); if (!cq) return;
      [[-1.5, .5], [1.6, .1], [-1.2, -.6]].forEach(function (c, k) {   // empty dark cards on thin lines (no invented words)
        var p0 = proj(c[0] * .35, cc[1] + c[1] * .3, cc[2]), p1 = proj(c[0] * .8, cc[1] + c[1] * .5, cc[2] - .3); if (!p0 || !p1) return;
        g.globalAlpha = clamp((ti - 1.2 - k * .1) / .4, 0, 1); g.strokeStyle = "rgba(190,230,255,.4)"; g.lineWidth = 1; g.beginPath(); g.moveTo(cq.x, cq.y); g.lineTo(p1.x, p1.y); g.stroke();
        var w = cq.s * .4, h = w * .3; g.fillStyle = "rgba(14,18,26,.78)"; g.strokeStyle = "rgba(170,205,235,.5)"; g.fillRect(p1.x - w / 2, p1.y - h / 2, w, h); g.strokeRect(p1.x - w / 2 + .5, p1.y - h / 2 + .5, w, h);
        g.fillStyle = "rgba(190,215,235,.35)"; g.fillRect(p1.x - w * .4, p1.y - h * .18, w * .55, 2); g.fillRect(p1.x - w * .4, p1.y + h * .1, w * .35, 2); g.globalAlpha = 1;
      });
    }
    function drawChat(t, ti) {   // the plain grey floating chat panel below the stack
      var pop = easeOut((ti - 1) / .6); if (pop <= 0) return; var P4 = panelPts(0, -1.0 + Math.sin(t * .6) * .02, 4.1, .42, .14); g.globalAlpha = pop;
      if (quad(P4, "rgba(70,74,84,.78)", "rgba(190,200,215,.35)", 1)) { var a = P4[0], b = P4[1], d = P4[3], rows = [[.2, .55], [.45, .8], [.7, .4]];
        g.fillStyle = "rgba(210,216,226,.5)"; rows.forEach(function (rw, k) { var y = a.y + (d.y - a.y) * (.22 + k * .27), x0 = a.x + (b.x - a.x) * rw[0], x1 = a.x + (b.x - a.x) * (rw[0] + rw[1] * .55); g.fillRect(x0, y, Math.max(2, x1 - x0), Math.max(2, (d.y - a.y) * .09)); }); }
      g.globalAlpha = 1;
    }
    function drawTextPanel(t, ti) {   // the tall text panel at the right edge, streaming lines
      var pop = easeOut((ti - 1.1) / .6); if (pop <= 0) return; var cx = Math.sin(1.22) * 5.4, cz = Math.cos(1.22) * 5.4, P4 = panelPts(cx, .3, cz, .4, 1.0); g.globalAlpha = pop * .9;
      if (quad(P4, "rgba(16,20,30,.72)", "rgba(170,205,235,.35)", 1)) { var tl = P4[0], tr = P4[1], bl = P4[3]; g.fillStyle = "rgba(190,215,235,.38)";
        for (var k = 0; k < 18; k++) { var f1 = .05 + k * .052, wv = .35 + .55 * Math.abs(Math.sin(k * 2.1 + Math.floor(t * .6 + k) * .9)); g.fillRect(tl.x + (tr.x - tl.x) * .12, tl.y + (bl.y - tl.y) * f1, (tr.x - tl.x) * .76 * wv, Math.max(1.5, (bl.y - tl.y) * .012)); } }
      g.globalAlpha = 1;
    }
    function drawHand(x0, y0, sgn, t, k) {   // a purple silhouette entering from the bottom, like the viewer's own hands
      var s = Math.min(W, H) * .0014 + .0, sc = clamp(Math.min(W * .9, H) / 520, .55, 1.5), sw = Math.sin(t * .9 + k) * 4;
      g.save(); g.translate(x0, y0 + sw); g.scale(sgn * sc, sc); g.rotate(sgn * -.18);
      var gr = g.createLinearGradient(0, -150, 0, 40); gr.addColorStop(0, "rgba(70,36,130,.38)"); gr.addColorStop(1, "rgba(14,6,30,.8)"); g.fillStyle = gr; g.strokeStyle = "rgba(160,110,230,.22)"; g.lineWidth = 1.3;
      g.beginPath(); g.ellipse(0, -10, 34, 46, 0, 0, TAU); g.fill(); g.stroke();
      [[-24, -48, -.28, 54], [-8, -62, -.08, 62], [10, -60, .1, 58], [26, -46, .28, 46]].forEach(function (f) { g.save(); g.translate(f[0], f[1]); g.rotate(f[2]); g.beginPath(); g.moveTo(-8, 0); g.lineTo(-7, -f[3] + 7); g.arc(0, -f[3] + 7, 7, Math.PI, 0); g.lineTo(8, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); });
      g.save(); g.translate(-30, -2); g.rotate(-.9); g.beginPath(); g.moveTo(-9, 0); g.lineTo(-8, -38); g.arc(0, -38, 8, Math.PI, 0); g.lineTo(9, 0); g.closePath(); g.fill(); g.stroke(); g.restore();
      g.restore();
    }

    /* ---------- one frame ---------- */
    function frame(now) {
      requestAnimationFrame(frame);
      var room = document.getElementById("room"); if (!room || room.hidden || document.hidden) return;
      if (!started) { started = true; t0 = now; }
      var t = reduce ? 0 : (now - t0) / 1000, ti = (now - t0) / 1000;               // ti = intro clock (runs even if reduced motion)
      yaw += (yawT - yaw) * .1; pitch += (pitchT - pitch) * .1; zoom += (zoomT - zoom) * .12;
      var sway = idle && !reduce ? Math.sin(t * .22) * .1 : 0, Y0 = yaw; yaw = Y0 + sway;
      g.setTransform(DPR, 0, 0, DPR, 0, 0); hits = [];

      // pure black void (the moment arrives in purple light: a wash that settles over the first seconds, then lets the black through)
      g.globalCompositeOperation = "source-over"; g.fillStyle = "#010103"; g.fillRect(0, 0, W, H);
      var wash = clamp(1 - ti / 3.2, 0, 1); if (wash > 0) { g.fillStyle = "rgba(120,40,200," + (.32 * wash) + ")"; g.fillRect(0, 0, W, H); }
      var fv = f * zoom, hor = H * .5 - pitch * fv; hor_ = hor;

      // stars, only above the horizon
      var cy = Math.cos(yaw), sy = Math.sin(yaw), fh = W / 2.7 * zoom; g.fillStyle = "#cfe0ff";
      for (var s = 0; s < STARS.length; s++) { var st = STARS[s], zz = st.x * sy + st.z * cy; if (zz < .05) continue; var xx = st.x * cy - st.z * sy, dd = Math.sqrt(xx * xx + zz * zz), an = Math.atan2(xx, zz); if (Math.abs(an) > 1.9) continue;
        var px = W / 2 + an * fh, py = H * .5 - (st.y / dd + pitch) * fv * .8; if (py > hor - 2) continue; g.globalAlpha = reduce ? .5 : .25 + .45 * (.5 + .5 * Math.sin(t * 1.3 + st.ph)); g.fillRect(px, py, st.s, st.s); }
      g.globalAlpha = 1;

      // the glossy black floor: mirror-dark, gets lighter near the horizon where it picks up the band
      var fl = g.createLinearGradient(0, hor, 0, H); fl.addColorStop(0, "rgba(14,14,26,.9)"); fl.addColorStop(.2, "rgba(8,8,16,.92)"); fl.addColorStop(1, "rgba(2,2,6,.98)");
      g.fillStyle = fl; g.fillRect(0, hor, W, H - hor);

      // the ribbon: thousands of tiny lights, ~180 degrees, mid-height, and its reflection in the floor
      g.globalCompositeOperation = "lighter"; var shim = reduce ? 1 : .9 + .1 * Math.sin(t * .7);
      buckets.forEach(function (arr, bi) {
        g.fillStyle = PAL[bi];
        for (var k = 0; k < arr.length; k++) {
          var p = arr[k], x = Math.sin(p.a) * p.r, z = Math.cos(p.a) * p.r, q = proj(x, p.y, z); if (!q) continue;
          var sz = p.s * clamp(q.s / 120, .6, 1.6);
          if (q.x > -4 && q.x < W + 4 && q.y > -4 && q.y < H + 4) { g.globalAlpha = (bi < 2 ? .7 : .85) * shim; g.fillRect(q.x, q.y, sz, sz); }
          if ((k & 1) === 0) { var rq = proj(x, 2 * FLOOR - p.y, z); if (rq && rq.y > hor && rq.y < H) { g.globalAlpha = .17 * shim; g.fillRect(rq.x, rq.y, sz, sz * .8); } }
        }
      });
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";

      // everything that floats in the void, far to near
      var items = [], cE = [0, 1.15, 5.2], intro = easeOut(ti / 1.1);
      var ce = proj(cE[0], cE[1], cE[2]);
      B.forEach(function (b) {
        var a = b.a0 + Math.sin(t * .1 + b.ph) * .03, x = Math.sin(a) * b.rr, z = Math.cos(a) * b.rr, y = b.yb + Math.sin(t * .8 + b.ph) * .1, q = proj(x, y, z);
        if (q) items.push({ k: "b", b: b, q: q, x: x, y: y, z: z });
      });
      if (ce) items.push({ k: "e", q: ce });
      var gp = proj(0, -.2, 5.2); if (gp) items.push({ k: "g", q: gp });
      var cu = proj(0, -.55, 4.3); if (cu) items.push({ k: "cube", q: cu });
      var ch = proj(0, -1.0, 4.1); if (ch) items.push({ k: "chat", q: ch });
      var tp = proj(Math.sin(1.22) * 5.4, .3, Math.cos(1.22) * 5.4); if (tp) items.push({ k: "txt", q: tp });
      DOORS.forEach(function (d, i) {
        var ang = (i / (DOORS.length - 1) - .5) * 3.0, x = Math.sin(ang) * 11.5, z = Math.cos(ang) * 11.5, q = proj(x, FLOOR + 1.25, z);   // far arc behind the band
        if (q) items.push({ k: "d", d: d, i: i, q: q });
      });
      items.sort(function (A, Bq) { return Bq.q.z - A.q.z; });

      items.forEach(function (it) {
        var q = it.q;
        if (it.k === "b") drawBeing(it, t, ti);
        else if (it.k === "e") drawElevate(q, t, ti);
        else if (it.k === "cube") drawCubes(t, ti);
        else if (it.k === "chat") drawChat(t, ti);
        else if (it.k === "txt") drawTextPanel(t, ti);
        else if (it.k === "g") { var pop = backOut((ti - .9) / .5); if (grif.complete && grif.naturalWidth && pop > 0) { var sz = q.s * .5 * pop; g.globalAlpha = .9; g.drawImage(grif, q.x - sz / 2, q.y - sz / 2, sz, sz); g.globalAlpha = 1; hits.push({ x: q.x, y: q.y, r: sz * .6, act: "elevate" }); } }
        else drawDoor(it, t, ti);
      });

      // the viewer's own hands, silhouetted, reaching in from the bottom
      var hp = easeOut((ti - 1.4) / .8); if (hp > 0) { g.globalAlpha = hp; drawHand(W * .27, H + 10, 1, t, 0); drawHand(W * .73, H + 10, -1, t, 2); g.globalAlpha = 1; }
      yaw = Y0;
    }

    function drawBeing(it, t, ti) {
      var b = it.b, q = it.q, pop = backOut((ti - .5 - b.i * .07) / .6); if (pop <= 0) return;
      var size = q.s * .78 * pop, fade = clamp(1.25 - q.z / 21, .35, 1), spr = o.sprite ? o.sprite(b.i) : null;
      // light-presence aura
      g.globalCompositeOperation = "lighter"; glow(q.x, q.y, size * .78, b.col, .34 * fade * pop); g.globalCompositeOperation = "source-over";
      // floor reflection
      var fy = 2 * FLOOR - it.y, rq = proj(it.x, fy, it.z);
      if (rq && spr) { var rh = size, ry = rq.y; if (ry - rh / 2 > hor_) { g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = .14 * fade; g.translate(rq.x, ry); g.scale(1, -1); g.drawImage(spr, -rh / 2, -rh / 2, rh, rh); g.restore(); } }
      g.globalAlpha = fade; g.globalCompositeOperation = "screen"; if (spr) g.drawImage(spr, q.x - size / 2, q.y - size / 2, size, size); else { glow(q.x, q.y, size * .25, "#ffffff", .9); } g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      // the little card hung off the line
      if (size > 44) { var lc = labelCard(b.name, b.job), cw = lc.w * clamp(size / 150, .62, 1), ch = lc.h * clamp(size / 150, .62, 1), cx = q.x - cw / 2, gap = Math.max(12, size * .24), cyy = q.y + size * .5 + gap;
        g.globalAlpha = clamp((ti - .9 - b.i * .07) / .4, 0, 1) * clamp(fade * 1.1, 0, 1); g.strokeStyle = "rgba(190,220,240,.45)"; g.lineWidth = 1; g.beginPath(); g.moveTo(q.x, q.y + size * .45); g.lineTo(q.x, cyy); g.stroke(); g.drawImage(lc.c, cx, cyy, cw, ch); g.globalAlpha = 1; }
    }

    function drawElevate(q, t, ti) {
      var pop = backOut((ti - .1) / .8), size = q.s * 1.0 * pop; if (pop <= 0) return; var breathe = 1 + .03 * Math.sin(t * 1.6);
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
      if (drag) { var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; yawT = clamp(drag.yaw - dx * .004, -1.1, 1.1); pitchT = clamp(drag.pitch + dy * .0016, -.25, .25); }
      else { var h = hitAt(e.clientX - r.left, e.clientY - r.top); cv.style.cursor = h ? "pointer" : "grab"; }
    });
    function up(e) { if (!drag) return; var r = cv.getBoundingClientRect(); if (!moved) { var h = hitAt(e.clientX - r.left, e.clientY - r.top); if (h) { if (h.act === "door" && o.onDoor) o.onDoor(h.u); else if (h.act === "elevate" && o.onElevate) o.onElevate(); } } drag = null; }
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", function () { drag = null; });
    cv.addEventListener("wheel", function (e) { e.preventDefault(); zoomT = clamp(zoomT - e.deltaY * .0006, .8, 1.5); idle = false; }, { passive: false });
    window.addEventListener("keydown", function (e) { var rm = document.getElementById("room"), ins = document.getElementById("inside"); if (!rm || rm.hidden || (ins && !ins.hidden)) return;
      if (e.key === "ArrowLeft") { yawT = clamp(yawT - .18, -1.1, 1.1); idle = false; } if (e.key === "ArrowRight") { yawT = clamp(yawT + .18, -1.1, 1.1); idle = false; } });
    requestAnimationFrame(frame);
    return { turn: function (d) { yawT = clamp(yawT + d, -1.1, 1.1); idle = false; }, refit: fit };
  };
  window.Room3D = Room3D;
})();
