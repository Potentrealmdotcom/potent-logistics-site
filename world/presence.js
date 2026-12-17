/* ƏLEVATE · Presence: the World's visual features, each built to its locked frame (Dec 11 triple-check). Plain canvas, no libraries.
   #7  light presence: a thin translucent neural-web orb of white filaments over a desk in a warm room.
   #8  projection room: the wall tablet's 3D dollhouse of the house + garage (two cars), temperature readout, thermostat; "show me the garage" goes full screen.
   #9/#23 hand control: the particle humanoid (blue point-cloud head and shoulders, orange face-core), profile to front-on; pinch / drag turns it.
   #10 godmode: the purple war room, desks in a row, every monitor a circular HUD. (The source shows NO on-screen number, so none is drawn.)
   #22 AR minimap: the orbital network map, a ringed central node with thin white/red trajectories out to tiny labelled nodes.
   #26 movement: a glass display with a cyan ring of rectangular segments that turn and pop into place.
   #24 wall display = world/nexus.js (already built). Honest feeds: nothing here invents a number; unconnected readouts show a dash. */
(function () {
  "use strict";
  var TAU = Math.PI * 2, cv = document.getElementById("c"), g = cv.getContext("2d"), W = 0, H = 0, DPR = 1, t0 = performance.now(), say = document.getElementById("say"), act = document.getElementById("act");
  var reduce = false; try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { }
  var ptr = { x: 0, y: 0, down: false, dx: 0, dy: 0, moved: 0 }, yaw = 0, yawV = 0, cur = 0;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function fit() { DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); g.setTransform(DPR, 0, 0, DPR, 0, 0); }
  addEventListener("resize", fit); fit();
  cv.addEventListener("pointerdown", function (e) { ptr.down = true; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", function (e) { if (!ptr.down) { ptr.x = e.clientX; ptr.y = e.clientY; return; } ptr.dx = e.clientX - ptr.x; ptr.dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved += Math.abs(ptr.dx); yawV = ptr.dx * .012; yaw += yawV; });
  cv.addEventListener("pointerup", function (e) { ptr.down = false; if (ptr.moved < 6 && stages[cur].tap) stages[cur].tap(e.clientX, e.clientY); });

  /* ---------- #7 light presence ---------- */
  var web = []; for (var i = 0; i < 280; i++) { var th = Math.acos(rnd(-1, 1)), ph = rnd(0, TAU); web.push({ x: Math.sin(th) * Math.cos(ph), y: Math.cos(th), z: Math.sin(th) * Math.sin(ph), len: rnd(.55, 1), curl: rnd(-.35, .35), ph: rnd(0, TAU), w: rnd(.4, 1) }); }
  function orb(t) {
    var g2 = g; g2.fillStyle = "#0a0608"; g2.fillRect(0, 0, W, H);
    var lamp = g2.createRadialGradient(W * .1, H * .32, 5, W * .1, H * .32, W * .55); lamp.addColorStop(0, "rgba(255,90,90,.45)"); lamp.addColorStop(1, "rgba(255,90,90,0)"); g2.fillStyle = lamp; g2.fillRect(0, 0, W, H);
    var dy = H * .64, desk = g2.createLinearGradient(0, dy, 0, H); desk.addColorStop(0, "#3a2414"); desk.addColorStop(1, "#150c06"); g2.fillStyle = desk; g2.fillRect(0, dy, W, H - dy);
    g2.fillStyle = "rgba(255,255,255,.06)"; g2.fillRect(0, dy, W, 2);
    var cx = W / 2 + Math.sin(t * .5) * 8, cy = H * .46 + Math.sin(t * .9) * 10, R = Math.min(W, H) * .17, rot = t * .25 + yaw * .3, c = Math.cos(rot), s = Math.sin(rot);
    g2.save(); g2.globalCompositeOperation = "lighter"; g2.lineCap = "round";
    var glow = g2.createRadialGradient(cx, cy, 2, cx, cy, R * 1.5); glow.addColorStop(0, "rgba(255,255,255,.9)"); glow.addColorStop(.12, "rgba(255,210,235,.45)"); glow.addColorStop(1, "rgba(255,150,200,0)"); g2.fillStyle = glow; g2.beginPath(); g2.arc(cx, cy, R * 1.5, 0, TAU); g2.fill();
    web.forEach(function (w) {
      var x = w.x * c + w.z * s, z = -w.x * s + w.z * c, y = w.y, L = R * w.len * (1 + .06 * Math.sin(t * 1.3 + w.ph)), ex = cx + x * L, ey = cy + (y * .55 + Math.abs(x) * .35 * w.len) * L * .8 + (z * .12) * L;
      var mx = cx + x * L * .5 + (-y) * L * w.curl, my = cy + y * L * .4 + x * L * w.curl * .6;
      g2.strokeStyle = "rgba(235,240,255," + (.16 + .2 * w.w) * (.6 + .4 * (z + 1) / 2) + ")"; g2.lineWidth = .8; g2.beginPath(); g2.moveTo(cx, cy); g2.quadraticCurveTo(mx, my, ex, ey); g2.stroke();
      g2.fillStyle = "rgba(255,255,255,.5)"; g2.fillRect(ex, ey, 1.3, 1.3);
    }); g2.restore();
    g2.save(); g2.globalAlpha = .12; g2.translate(0, dy * 2 - cy * .15); g2.scale(1, -.35); g2.translate(0, -dy); g2.restore();
  }

  /* ---------- #8 projection room ---------- */
  var garageFull = false, gz = 0;
  function iso(x, y, z, ox, oy, k) { return [ox + (x - y) * k, oy + (x + y) * k * .5 - z * k]; }
  function box(x, y, z, w, d, h, ox, oy, k, top, left, right) {
    var p = function (a, b, c) { return iso(a, b, c, ox, oy, k); }, A = p(x, y, z + h), B = p(x + w, y, z + h), C = p(x + w, y + d, z + h), D = p(x, y + d, z + h), E = p(x + w, y, z), F = p(x + w, y + d, z), G2 = p(x, y + d, z);
    function poly(pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach(function (q, i) { i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); }
    poly([D, C, F, G2], left); poly([B, C, F, E], right); poly([A, B, C, D], top);
  }
  function projection(t) {
    g.fillStyle = "#101214"; g.fillRect(0, 0, W, H);
    var tw = Math.min(W * .8, H * .95), th = tw * .5, tx = W / 2 - tw / 2, ty = H * .1;
    g.fillStyle = "#1b1d20"; g.beginPath(); g.roundRect ? g.roundRect(tx - 12, ty - 12, tw + 24, th + 24, 18) : g.rect(tx - 12, ty - 12, tw + 24, th + 24); g.fill();
    g.fillStyle = "#050506"; g.fillRect(tx, ty, tw, th);
    gz += ((garageFull ? 1 : 0) - gz) * .08;
    g.save(); g.beginPath(); g.rect(tx, ty, tw, th); g.clip();
    var k = tw * .045 * (1 + gz * .9), ox0 = tx + tw * .42, oy0 = ty + th * .34, oxT = tx + tw / 2 - (10.6 - 2.5) * k, oyT = ty + th / 2 - (10.6 + 2.5) * k * .5 + k * .3, ox = ox0 + (oxT - ox0) * gz, oy = oy0 + (oyT - oy0) * gz;
    // house floor + rooms (cutaway: floors with low walls)
    var rooms = [[0, 0, 5, 4, "#c9a574"], [5, 0, 3, 4, "#d8c3a0"], [0, 4, 4, 3, "#bfa07a"], [4, 4, 4, 3, "#e4d6bc"]];
    rooms.forEach(function (r) { box(r[0], r[1], 0, r[2], r[3], .15, ox, oy, k, r[4], "#8a7658", "#6f5d44"); });
    [[0, 0, 8, .2], [0, 0, .2, 7], [4, 0, .2, 4], [0, 4, 8, .2]].forEach(function (w) { box(w[0], w[1], .15, w[2], w[3], .9, ox, oy, k, "#f1ede4", "#c9c3b5", "#a9a393"); });
    // garage with two black cars
    box(8.4, 0, 0, 4.4, 5, .15, ox, oy, k, "#bdbdbd", "#8a8a8a", "#6c6c6c");
    [[9, .8], [11, .8]].forEach(function (c) { box(c[0], c[1], .15, 1.5, 3.4, .55, ox, oy, k, "#0e0e10", "#050506", "#1a1a1d"); box(c[0] + .15, c[1] + .9, .7, 1.2, 1.6, .35, ox, oy, k, "#16161a", "#08080a", "#1d1d21"); });
    box(8.4, 0, .15, 4.4, .2, 1.1, ox, oy, k, "#e9e6df", "#bdb8aa", "#9b9588");
    // blue sensor dots (pulse); the green/yellow ones are device markers in the frame
    [[1.5, 1.2], [3.2, 2.6], [6.4, 1.8], [2, 5], [5.6, 5.2], [10.3, 1.6], [12, 2]].forEach(function (d, i) { var p = iso(d[0], d[1], 1.1, ox, oy, k), a = .55 + .35 * Math.sin(t * 2 + i); g.fillStyle = i === 5 || i === 6 ? "rgba(70,190,90," + a + ")" : "rgba(60,150,255," + a + ")"; g.beginPath(); g.arc(p[0], p[1], Math.max(3, k * .28), 0, TAU); g.fill(); });
    g.restore();
    // readouts: honest dashes until the thermostat / cameras are connected
    g.fillStyle = "#fff"; g.font = "700 " + Math.round(tw * .06) + "px 'Helvetica Neue',Arial"; g.textAlign = "right"; g.fillText("—°", tx + tw - 18, ty + th * .2);
    g.strokeStyle = "#e84c3d"; g.lineWidth = 4; g.beginPath(); g.arc(tx + tw - tw * .1, ty + th * .09, tw * .035, Math.PI * .8, Math.PI * 2.2); g.stroke();
    g.fillStyle = "#cfd8e0"; g.fillRect(W / 2 - tw * .16, ty + th + 30, tw * .32, th * .26); g.fillStyle = "#1a4fa0"; g.fillRect(W / 2 - tw * .14, ty + th + 38, tw * .28, th * .18);
    g.fillStyle = "#fff"; g.font = "700 " + Math.round(tw * .07) + "px 'Helvetica Neue',Arial"; g.textAlign = "center"; g.fillText("—°", W / 2, ty + th + 38 + th * .13);
    g.fillStyle = "#9aa"; g.font = "11px 'Helvetica Neue',Arial"; g.fillText(garageFull ? "GARAGE · camera not connected yet" : "layout only · readouts and cameras show a dash until connected", W / 2, ty + th + th * .26 + 52);
    act.hidden = false; act.textContent = garageFull ? "BACK TO THE HOUSE" : "“HEY, SHOW ME THE GARAGE”";
  }

  /* ---------- #9 / #23 hand control: the particle humanoid ---------- */
  var pts = []; (function () {
    function ell(cx, cy, rx, ry, rz, n, skipFront) { for (var i = 0; i < n; i++) { var th = Math.acos(rnd(-1, 1)), ph = rnd(0, TAU); pts.push({ x: cx + rx * Math.sin(th) * Math.cos(ph), y: cy + ry * Math.cos(th), z: rz * Math.sin(th) * Math.sin(ph), f: 0 }); } }
    ell(0, .55, .27, .36, .3, 900); ell(0, .12, .1, .14, .1, 140);
    for (var i = 0; i < 1100; i++) { var a = rnd(Math.PI * .08, Math.PI * .92), r = rnd(.85, 1), y = Math.sin(a) * .42 - .42 + rnd(-.04, .04); pts.push({ x: Math.cos(a) * .72 * r, y: y, z: rnd(-.28, .28) * (1 - Math.abs(Math.cos(a)) * .6), f: 0 }); }
    for (var j = 0; j < 260; j++) { var th2 = rnd(0, TAU), rr = Math.pow(Math.random(), .6) * .17; pts.push({ x: Math.cos(th2) * rr * .8, y: .52 + Math.sin(th2) * rr, z: .26, f: 1 }); }
  })();
  var pinch = { on: false, x: 0, last: null }, handMsg = "";
  function apex(t) {
    g.fillStyle = "#02040a"; g.fillRect(0, 0, W, H);
    // flowing blue/gold terrain behind (front-on frame #23)
    for (var m = 0; m < 6; m++) { g.strokeStyle = m % 2 ? "rgba(255,190,70,.6)" : "rgba(40,130,255,.65)"; g.lineWidth = 1.3; g.beginPath(); for (var x = 0; x <= W; x += 10) { var edge = Math.min(1, Math.abs(x - W / 2) / (W * .28)); var y = H * (.6 + m * .012) - edge * Math.abs(Math.sin(x * .014 + m * 1.3 + t * .3)) * H * .2 + Math.sin(t + x * .02) * 2; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    if (!ptr.down && !pinch.on) { yaw += yawV; yawV *= .94; if (Math.abs(yawV) < .0005 && !reduce) yaw += (0 - ((yaw + Math.PI) % TAU - Math.PI)) * .004; }
    var cx = W / 2, cy = H * .62, S = Math.min(W, H) * .44, c = Math.cos(yaw), s2 = Math.sin(yaw);
    function rr(y) { if (y > .12) { var u = (y - .12) / .78; return Math.sqrt(Math.max(0, 1 - Math.pow(u * 2 - 1, 2))) * .3 + .02; } if (y > 0) return .09; var u = Math.min(1, (.12 - y) / .67); return .09 + .72 * Math.pow(Math.sin(u * Math.PI / 2), .55); }
    g.save(); g.globalCompositeOperation = "lighter"; g.lineWidth = 1.1;
    for (var y = -.55; y <= .9; y += .022) {
      var r = rr(y), rz = y > .1 ? r * 1.05 : r * .42; if (r < .03) continue; g.beginPath(); var first = true, face = y > .15 && y < .85;
      for (var a = 0; a <= TAU + .05; a += .18) { var X = Math.cos(a) * r, Z = Math.sin(a) * rz, x2 = X * c + Z * s2, z2 = -X * s2 + Z * c; var px = cx + x2 * S, py = cy - y * S; first ? g.moveTo(px, py) : g.lineTo(px, py); first = false; }
      g.strokeStyle = "rgba(60,150,255," + (.35 + .25 * Math.sin(t + y * 6)) + ")"; g.stroke();
      if (face) { g.beginPath(); first = true; for (var a2 = -1.1; a2 <= 1.1; a2 += .15) { var X2 = Math.sin(a2) * r * .85, Z2 = Math.cos(a2) * rz * .9, x3 = X2 * c + Z2 * s2, z3 = -X2 * s2 + Z2 * c; if (z3 < 0) { first = true; continue; } var qx = cx + x3 * S, qy = cy - y * S + Math.sin(t * 2 + a2 * 4 + y * 9) * 1.5; first ? g.moveTo(qx, qy) : g.lineTo(qx, qy); first = false; } g.strokeStyle = "rgba(255,150,40,.85)"; g.stroke(); }
    }
    var fg = g.createRadialGradient(cx + (-s2) * .08 * S, cy - .5 * S, 4, cx, cy - .5 * S, S * .32); fg.addColorStop(0, "rgba(255,140,30,.5)"); fg.addColorStop(1, "rgba(255,140,30,0)"); g.fillStyle = fg; g.fillRect(cx - S * .4, cy - S * .95, S * .8, S * .9);
    for (var i = 0; i < pts.length; i += 3) { var p = pts[i], x3 = p.x * c + p.z * s2, z3 = -p.x * s2 + p.z * c; if (p.f) continue; g.fillStyle = "rgba(120,190,255," + (.18 + .25 * (z3 + .3)) + ")"; g.fillRect(cx + x3 * S * 1.04, cy - p.y * S * 1.04 + Math.sin(t * 1.2 + i) * .7, 1.3, 1.3); }
    g.restore();
    act.hidden = false; act.textContent = pinch.on ? "HAND CONTROL ON" : "HAND CONTROL (CAMERA)"; say.textContent = handMsg || "Drag to turn her. With your camera on, pinch and move your hand.";
  }
  var hand = { started: false };
  function startHand() {
    if (hand.started) { return; } hand.started = true; handMsg = "Asking for your camera. The picture stays on this device and is never recorded.";
    var vid = document.createElement("video"); vid.playsInline = true; vid.muted = true;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 } }).then(function (st) {
      vid.srcObject = st; return vid.play().then(function () { return import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs"); });
    }).then(function (M) {
      return M.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm").then(function (fs) {
        return M.HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" }, runningMode: "VIDEO", numHands: 1 });
      });
    }).then(function (hl) {
      handMsg = ""; pinch.on = true;
      (function loop() { try { var r = hl.detectForVideo(vid, performance.now()), L = r.landmarks && r.landmarks[0];
        if (L) { var d = Math.hypot(L[4].x - L[8].x, L[4].y - L[8].y), x = (L[4].x + L[8].x) / 2; if (d < .06) { if (pinch.last != null) yaw += (pinch.last - x) * 6; pinch.last = x; } else pinch.last = null; } else pinch.last = null; } catch (e) { }
        requestAnimationFrame(loop); })();
    }).catch(function () { hand.started = false; pinch.on = false; handMsg = "Hand control couldn't start here. Drag with your finger or mouse instead."; });
  }

  /* ---------- #10 godmode war room ---------- */
  function godmode(t) {
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#3a1466"); bg.addColorStop(.6, "#5a1a7a"); bg.addColorStop(1, "#1c0a30"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var fl = H * .66; g.fillStyle = "rgba(120,60,40,.55)"; g.fillRect(0, fl, W, H - fl);
    g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(W * .3, H * .17, 22, 0, TAU); g.fill();
    for (var m = 0; m < 4; m++) {
      var mx = W * (.12 + m * .22), my = H * (.34 + (m % 2) * .06), mw = W * .19, mh = mw * .56;
      g.fillStyle = "#4a2a14"; g.fillRect(mx - 10, my + mh + 14, mw + 20, 10);
      g.fillStyle = "#050a18"; g.fillRect(mx, my, mw, mh);
      var rx = mx + mw / 2, ry = my + mh / 2; g.strokeStyle = "rgba(60,170,255,.9)"; g.lineWidth = 2;
      for (var r = 0; r < 4; r++) { g.beginPath(); g.arc(rx, ry, mh * (.12 + r * .08), t * (r % 2 ? -.8 : .6) + m, t * (r % 2 ? -.8 : .6) + m + Math.PI * (1.2 - r * .15)); g.stroke(); }
      g.fillStyle = "rgba(60,170,255,.8)"; g.beginPath(); g.arc(rx, ry, 4, 0, TAU); g.fill();
      var gl = g.createRadialGradient(rx, ry, 4, rx, ry, mw); gl.addColorStop(0, "rgba(60,170,255,.25)"); gl.addColorStop(1, "rgba(60,170,255,0)"); g.fillStyle = gl; g.fillRect(mx - mw * .3, my - mh * .3, mw * 1.6, mh * 1.6);
    }
    // silhouettes (no faces): one standing at the desks, one bent over a screen
    g.fillStyle = "rgba(14,8,26,.92)"; g.beginPath(); g.ellipse(W * .16, H * .56, W * .018, H * .05, 0, 0, TAU); g.fill(); g.fillRect(W * .145, H * .6, W * .03, H * .26);
    g.beginPath(); g.ellipse(W * .62, H * .6, W * .035, H * .06, .3, 0, TAU); g.fill();
    g.fillStyle = "#fff"; g.font = "600 12px 'Helvetica Neue',Arial"; g.textAlign = "center"; g.fillStyle = "rgba(255,255,255,.7)"; g.fillText("GODMODE · owner pass · rings show a dash until a feed is connected", W / 2, H * .92);
    act.hidden = true;
  }

  /* ---------- #22 AR minimap: the orbital network map ---------- */
  var NODES = ["ƏLEVATE", "BODEGA", "MUSIC", "NOIR", "PLAYBOOK", "ACEHEALS", "LEGIT", "CCML", "OS", "AEGIS", "NEXUS", "WORLD"], net = []; for (var n = 0; n < 150; n++) net.push({ a: rnd(0, TAU), r: rnd(.15, 1.05), z: rnd(-.4, .4), red: Math.random() < .18, name: n < NODES.length ? NODES[n] : "" , ph: rnd(0, TAU) });
  function minimap(t) {
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    for (var s = 0; s < 120; s++) { g.fillStyle = "rgba(255,255,255," + (.15 + .2 * ((s * 37) % 10) / 10) + ")"; g.fillRect((s * 97.3) % W, (s * 53.1) % H, 1.2, 1.2); }
    var cx = W / 2 + (ptr.down ? 0 : 0), cy = H * .48, R = Math.min(W, H) * .46, rot = t * .08 + yaw * .4, tilt = .52;
    function P(n) { var a = n.a + rot, x = Math.cos(a) * n.r * R, y = Math.sin(a) * n.r * R * tilt, z = n.z * R * .3; return [cx + x, cy + y - z]; }
    g.lineWidth = .6; net.forEach(function (n) { var p = P(n), mx = (cx + p[0]) / 2, my = cy + (p[1] - cy) * .5 - R * .25 * n.r; g.strokeStyle = n.red ? "rgba(235,50,60,.7)" : "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(mx, my, p[0], p[1]); g.stroke(); });
    g.font = "9px ui-monospace,Menlo,monospace"; net.forEach(function (n) { var p = P(n); g.fillStyle = n.red ? "#ff5a64" : "#fff"; g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); if (n.name) { g.fillStyle = "rgba(255,255,255,.85)"; g.textAlign = "left"; g.fillText(n.name, p[0] + 6, p[1] + 3); } });
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 6; g.beginPath(); g.ellipse(cx, cy, R * .09, R * .09 * (.9), 0, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.strokeStyle = "rgba(235,50,60,.9)"; g.beginPath(); g.ellipse(cx, cy, R * .13, R * .13, 0, 0, TAU); g.stroke();
    g.fillStyle = "#ffe9c0"; g.beginPath(); g.arc(cx, cy, R * .035, 0, TAU); g.fill();
    g.font = "700 12px ui-monospace,Menlo,monospace"; g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText("ROOMS", 18, 34); g.textAlign = "right"; g.fillText("KEEPERS", W - 18, 34);
    act.hidden = true;
  }

  /* ---------- #26 movement: segmented glass ring ---------- */
  function movement(t) {
    var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#150404"); bg.addColorStop(1, "#050507"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 5; i++) { var rg = g.createLinearGradient(0, 0, 0, H * .5); rg.addColorStop(0, "rgba(255,50,20,.55)"); rg.addColorStop(1, "rgba(255,50,20,0)"); g.fillStyle = rg; g.fillRect(W * (.1 + i * .2), 0, 18, H * .5); }
    g.fillStyle = "rgba(255,255,255,.04)"; g.fillRect(W * .06, H * .08, W * .88, H * .8); g.strokeStyle = "rgba(255,255,255,.35)"; g.strokeRect(W * .06, H * .08, W * .88, H * .8);
    var cx = W / 2, cy = H * .5, R = Math.min(W, H) * .33, rot = t * .3 + yaw * .5, N = 18, age = Math.min(1, (performance.now() - t0) / 1800);
    [[1, 1, 1], [.66, -1.4, .6], [1.04, .5, .25]].forEach(function (ring, ri) { g.strokeStyle = "rgba(60,230,240," + (.55 - ri * .15) + ")"; g.lineWidth = ri === 2 ? 2 : 1.2; g.beginPath(); g.arc(cx, cy, R * ring[0], 0, TAU); g.stroke(); });
    for (var s = 0; s < N; s++) {
      var a = rot + s / N * TAU, pop = reduce ? 1 : Math.min(1, Math.max(0, age * 2 - s / N)), rr = R * (1 + (1 - pop) * .35), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr, w = R * .17 * (s % 3 ? .7 : 1), h = R * .13 * (s % 3 ? .8 : 1);
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.globalAlpha = pop; g.strokeStyle = "rgba(90,245,250,.95)"; g.lineWidth = 2; g.strokeRect(-w / 2, -h / 2, w, h); g.strokeStyle = "rgba(90,245,250,.5)"; g.strokeRect(-w / 2 + 6, -h / 2 - 7, w, h); g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(-w / 2 + 6, -h / 2 - 7); g.moveTo(w / 2, -h / 2); g.lineTo(w / 2 + 6, -h / 2 - 7); g.stroke(); g.restore();
    }
    for (var s2 = 0; s2 < 12; s2++) { var a2 = -rot * 1.4 + s2 / 12 * TAU, r2 = R * .66, x2 = cx + Math.cos(a2) * r2, y2 = cy + Math.sin(a2) * r2; g.save(); g.translate(x2, y2); g.rotate(a2 + Math.PI / 2); g.strokeStyle = "rgba(90,245,250,.9)"; g.lineWidth = 3; g.strokeRect(-R * .06, -R * .045, R * .12, R * .09); g.restore(); }
    act.hidden = true;
  }

  var stages = [
    { key: "orb", label: "PRESENCE", t1: "LIGHT PRESENCE", t2: "locked #7", draw: orb },
    { key: "proj", label: "PROJECTION", t1: "THE PROJECTION ROOM", t2: "locked #8", draw: projection, tap: function () { }, act: function () { garageFull = !garageFull; } },
    { key: "apex", label: "HAND CONTROL", t1: "HAND CONTROL", t2: "locked #9 and #23", draw: apex, act: startHand },
    { key: "god", label: "GODMODE", t1: "THE GODMODE WALL", t2: "locked #10", draw: godmode },
    { key: "map", label: "AR MINIMAP", t1: "THE AR MINIMAP", t2: "locked #22", draw: minimap },
    { key: "move", label: "MOVEMENT", t1: "THE MOVEMENT", t2: "locked #26", draw: movement }
  ];
  var bar = document.getElementById("bar"); bar.innerHTML = stages.map(function (s, i) { return '<button type="button" data-i="' + i + '" aria-pressed="' + (i === 0) + '">' + s.label + "</button>"; }).join("");
  function choose(i) { cur = i; say.textContent = ""; act.hidden = true; [].slice.call(bar.children).forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); }); document.getElementById("t1").textContent = stages[i].t1; document.getElementById("t2").textContent = stages[i].t2; t0 = performance.now(); if (i === 2) yaw = 1.2; }
  bar.addEventListener("click", function (e) { var b = e.target.closest("button[data-i]"); if (b) choose(+b.dataset.i); });
  act.addEventListener("click", function () { if (stages[cur].act) stages[cur].act(); });
  var h0 = (location.hash || "").replace("#", ""); var start = stages.map(function (s) { return s.key; }).indexOf(h0); choose(start >= 0 ? start : 0);
  window.__presence = { choose: choose, stages: stages.map(function (s) { return s.key; }) };
  (function frame(now) { var t = (now - t0) / 1000; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H); try { stages[cur].draw(t); } catch (e) { if (!stages[cur].err) { stages[cur].err = 1; console.error("presence stage " + stages[cur].key, e); } } requestAnimationFrame(frame); })(performance.now());
})();
