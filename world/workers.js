/* THE WORKERS VIEW: the Room alive. Each Keeper is a glowing being doing THEIR OWN job, non-stop, along one
   continuous dotted ribbon (the "beings along the curve" look from the locked Jarvis reference frames).
   Staged motion, not a live feed: it shows each being at their job; it does not claim to report real activity.
   The beings' final FORMS are Tony's own characters; they slot in through WorldWorkers.setForm(name, url).
   Until then each being is the house glow-orb. Nothing here talks to a server. */
(function () {
  "use strict";
  var W = 112, H = 104, DPR = Math.min(2, window.devicePixelRatio || 1);
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var TAU = Math.PI * 2;
  // Tony's colourways (locked Dec 7): each Keeper's glow, mouth and job loop wear their own colour. null = iridescent (cycles).
  var HUES = [
    "170,225,255",  // SUSSURRO  ice blue
    "255,40,200",   // CIFRA     magenta / digital neon
    "170,100,255",  // VÉU       violet
    "235,30,60",    // GUARDA    crimson
    "180,190,205",  // SOMBRA    obsidian / shadow-lit silver
    "30,200,190",   // ESCUTA    teal
    "0,229,255",    // ELO       electric cyan
    "40,210,120",   // FUNDO     emerald
    "255,150,30",   // TEMPLO    solar orange
    "229,228,226",  // SELO      platinum
    "205,125,20",   // PORÃO     dark amber
    "250,245,235",  // MEMÓRIA   pearl white
    "105,45,255",   // CRIPTA    ultraviolet
    "235,215,185",  // COFRE     champagne silver
    null,           // MOLDE     multicolour iridescence
    "255,130,170",  // CONFIDENTE rose pink
    "185,60,255",   // INÉDITA   electric purple
    "255,226,122"   // BASTIDOR  POTENT yellow
  ];
  function iris(t) { var h = (t * 40) % 360, f = function (n) { var k = (n + h / 60) % 6; return Math.round(255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))) * .75 + 64); }; return f(5) + "," + f(3) + "," + f(1); }
  var load = {};             // name -> open items on Tony's list this Keeper owns (real, from the list)
  var minis = {};            // name -> the WORKING layer: mini animated Sims-style version doing the job (not built yet; art comes after the portraits)
  var holo = false;          // hologram mode (the projector view). Off everywhere by default; on only with ?view=hologram or #hologram, or WorldWorkers.setHologram(true)
  var fulls = {};            // name -> the pair's second image: full-body + hologram art (Tony's own versions are the masters; Quill's generations are spares)
  var mouths = {};           // name -> Tony's mouth art (face layer), drawn on the being
  var forms = {};            // name -> HTMLImageElement (Tony's characters, when they land)
  var beings = [];

  function rnd(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function rgba(c, a) { return "rgba(" + c + "," + Math.max(0, Math.min(1, a)).toFixed(3) + ")"; }
  function glow(g, x, y, r, c, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(c, a)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function line(g, x1, y1, x2, y2, c, a, w) { g.strokeStyle = rgba(c, a); g.lineWidth = w || 1; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function ph(t, period, off) { return (((t / period) + (off || 0)) % 1 + 1) % 1; }

  /* ---- the 18 job loops. Work area is y 46..96, x 8..104. (g, t seconds, c colour, s state, i index) ---- */
  var JOBS = [
    /* 0 SUSSURRO, Daily Intel: headlines scroll up past a card, a ping lands now and then */
    function (g, t, c) { g.save(); g.beginPath(); g.rect(24, 48, 64, 44); g.clip(); var o = (t * 14) % 14;
      for (var k = -1; k < 5; k++) { var y = 50 + k * 14 + (14 - o), w = 20 + rnd(k + Math.floor(t / 1)) * 36; line(g, 28, y, 28 + w, y, c, .75, 2); line(g, 28, y + 5, 28 + w * .6, y + 5, c, .3, 1); } g.restore();
      g.strokeStyle = rgba(c, .5); g.strokeRect(24.5, 48.5, 63, 44); var p = ph(t, 3.2); if (p < .25) glow(g, 88, 48, 12 * (1 - p * 4), c, .9); },
    /* 1 CIFRA, Content + Comms: typing dots, then a message streaks away */
    function (g, t, c) { var p = ph(t, 4); g.fillStyle = rgba(c, .25); g.fillRect(26, 56, 46, 22); g.strokeStyle = rgba(c, .7); g.strokeRect(26.5, 56.5, 46, 22);
      for (var k = 0; k < 3; k++) { var a = .3 + .7 * Math.max(0, Math.sin(t * 6 - k * 1.1)); g.fillStyle = rgba(c, a); g.beginPath(); g.arc(37 + k * 10, 67, 2.4, 0, TAU); g.fill(); }
      if (p > .7) { var q = (p - .7) / .3, x = 76 + q * 34; line(g, x - 22 * q, 64 - q * 12, x, 64 - q * 12, c, 1 - q, 2); glow(g, x, 64 - q * 12, 8, c, 1 - q); } },
    /* 2 VÉU, Research / OSINT: a lens sweeps a dot field, dots light as it passes */
    function (g, t, c, s) { var lx = 56 + Math.sin(t * 1.3) * 34, ly = 70 + Math.cos(t * .9) * 12;
      for (var k = 0; k < 34; k++) { var x = 12 + rnd(k + 1) * 88, y = 50 + rnd(k + 90) * 42, d = Math.hypot(x - lx, y - ly), a = d < 15 ? 1 : .22; g.fillStyle = rgba(c, a); g.beginPath(); g.arc(x, y, d < 15 ? 2.2 : 1.1, 0, TAU); g.fill(); }
      g.strokeStyle = rgba(c, .9); g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, 14, 0, TAU); g.stroke(); line(g, lx + 10, ly + 10, lx + 20, ly + 20, c, .9, 2); },
    /* 3 GUARDA, Security: a shield with a sweeping beam */
    function (g, t, c) { var cx = 56, cy = 72; g.strokeStyle = rgba(c, .8); g.lineWidth = 1.5; g.beginPath(); for (var k = 0; k < 6; k++) { var a = k / 6 * TAU - Math.PI / 2; g.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); } g.closePath(); g.stroke();
      var b = t * 2.2; var q = g.createRadialGradient(cx, cy, 0, cx, cy, 24); q.addColorStop(0, rgba(c, .5)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 24, b, b + .7); g.closePath(); g.fill();
      line(g, cx, cy, cx + Math.cos(b + .7) * 24, cy + Math.sin(b + .7) * 24, c, .95, 1.5); },
    /* 4 SOMBRA, Strategy: a branching tree grows, the winning branch lights (the idea-crystal look) */
    function (g, t, c) { var p = ph(t, 6), grow = Math.min(1, p * 1.6); function br(x, y, a, len, d) { if (d > 3) return; var x2 = x + Math.cos(a) * len * grow, y2 = y + Math.sin(a) * len * grow; line(g, x, y, x2, y2, c, .35 + .5 * (d === 3), 1.2); glow(g, x2, y2, 3.5, c, .7 * grow); br(x2, y2, a - .55, len * .68, d + 1); br(x2, y2, a + .55, len * .68, d + 1); }
      br(56, 94, -Math.PI / 2, 20, 0); },
    /* 5 ESCUTA, Business Intel: listening arcs pulse out, a small equaliser answers */
    function (g, t, c) { for (var k = 0; k < 3; k++) { var p = ph(t, 2.4, k / 3); g.strokeStyle = rgba(c, (1 - p) * .7); g.lineWidth = 1.5; g.beginPath(); g.arc(56, 70, 6 + p * 34, -2.4, -.74); g.stroke(); }
      for (var j = 0; j < 9; j++) { var h = 4 + (Math.sin(t * 5 + j * 1.7) * .5 + .5) * 18; g.fillStyle = rgba(c, .75); g.fillRect(26 + j * 7.5, 94 - h, 4, h); } },
    /* 6 ELO, Workflows: nodes in a chain, a pulse hands off from node to node */
    function (g, t, c) { var n = [[16, 82], [42, 62], [70, 80], [96, 60]], p = (t * .9) % 3, i = Math.floor(p), f = p - i;
      for (var k = 0; k < 3; k++) line(g, n[k][0], n[k][1], n[k + 1][0], n[k + 1][1], c, .4, 1.2);
      for (var k = 0; k < 4; k++) { g.strokeStyle = rgba(c, k <= i ? .95 : .4); g.lineWidth = 1.5; g.beginPath(); g.arc(n[k][0], n[k][1], 5, 0, TAU); g.stroke(); }
      glow(g, n[i][0] + (n[i + 1][0] - n[i][0]) * f, n[i][1] + (n[i + 1][1] - n[i][1]) * f, 9, c, 1); },
    /* 7 FUNDO, Markets: candlesticks print and scroll */
    function (g, t, c) { var o = (t * 10) % 12; for (var k = -1; k < 9; k++) { var n = k + Math.floor(t * 10 / 12), v = rnd(n * 3 + 1), x = 14 + k * 12 - o, mid = 74 - Math.sin(n * .6) * 10, h = 6 + v * 14, up = rnd(n + 7) > .45; g.fillStyle = rgba(up ? c : "255,255,255", up ? .85 : .4); line(g, x, mid - h, x, mid + h, c, .45, 1); g.fillRect(x - 3, mid - h * .5, 6, h); } },
    /* 8 TEMPLO, Fitness: a breathing ring and a heartbeat line */
    function (g, t, c) { var b = Math.sin(t * 1.6) * .5 + .5; g.strokeStyle = rgba(c, .55 + .4 * b); g.lineWidth = 2; g.beginPath(); g.arc(56, 66, 10 + b * 10, 0, TAU); g.stroke(); glow(g, 56, 66, 20 + b * 8, c, .25);
      g.strokeStyle = rgba(c, .85); g.lineWidth = 1.4; g.beginPath(); var o = (t * 40) % 112; for (var x = 8; x < 104; x++) { var u = ((x - 8 + o) % 48) / 48, y = 92 - (u > .4 && u < .46 ? -12 : u >= .46 && u < .52 ? 14 : 0) * 1; x === 8 ? g.moveTo(x, 92) : g.lineTo(x, y); } g.stroke(); },
    /* 9 SELO, Legal: lines of a document, a stamp lands and the ring flares */
    function (g, t, c) { var p = ph(t, 3.4); for (var k = 0; k < 4; k++) line(g, 30, 52 + k * 9, 82 - rnd(k + 4) * 14, 52 + k * 9, c, .45, 1.5);
      var y = p < .3 ? 36 + (p / .3) * 30 : 66; g.fillStyle = rgba(c, .8); g.fillRect(48, y - 14, 16, 8); g.fillRect(52, y - 6, 8, 6);
      if (p > .3 && p < .7) { var q = (p - .3) / .4; g.strokeStyle = rgba(c, 1 - q); g.lineWidth = 2; g.beginPath(); g.arc(56, 72, 6 + q * 22, 0, TAU); g.stroke(); } },
    /* 10 PORÃO, Offline Backup: points drain down into a vault */
    function (g, t, c) { g.strokeStyle = rgba(c, .7); g.lineWidth = 1.5; g.beginPath(); g.arc(56, 94, 22, Math.PI, TAU); g.stroke(); glow(g, 56, 94, 26, c, .25);
      for (var k = 0; k < 10; k++) { var p = ph(t, 2.6, k / 10), x = 56 + (rnd(k + 2) - .5) * 40 * (1 - p * .8), y = 48 + p * 44; g.fillStyle = rgba(c, 1 - p * .6); g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); } },
    /* 11 MEMÓRIA, Meetings: a voice waveform turns into transcript lines */
    function (g, t, c) { for (var k = 0; k < 14; k++) { var h = 3 + (Math.sin(t * 6 + k * .9) * .5 + .5) * 16 * (k < 7 ? 1 : .35); g.fillStyle = rgba(c, .8); g.fillRect(14 + k * 3.4, 62 - h / 2, 2, h); }
      var n = Math.floor(t * 1.5) % 4; for (var j = 0; j < 4; j++) { var w = j <= n ? 30 : 0; line(g, 64, 56 + j * 8, 64 + w, 56 + j * 8, c, .8, 1.6); } },
    /* 12 CRIPTA, Data: columns re-sort themselves */
    function (g, t, c) { var p = ph(t, 5), e = p < .5 ? 0 : Math.min(1, (p - .5) * 3); for (var k = 0; k < 10; k++) { var h0 = 6 + rnd(k + 20) * 30, h1 = 6 + k * 3.4, h = h0 + (h1 - h0) * e; g.fillStyle = rgba(c, .5 + .4 * (h / 40)); g.fillRect(12 + k * 9, 94 - h, 6, h); } },
    /* 13 COFRE, Finance: coins of light stack and a total ticks */
    function (g, t, c) { var n = 1 + Math.floor(ph(t, 5) * 6); for (var k = 0; k < n; k++) { g.strokeStyle = rgba(c, .9); g.lineWidth = 1.5; g.beginPath(); g.ellipse(46, 92 - k * 6, 14, 4.5, 0, 0, TAU); g.stroke(); }
      var dropP = ph(t, .8); glow(g, 46, 48 + dropP * 20, 6, c, 1 - dropP); for (var j = 0; j < 4; j++) line(g, 70, 90 - j * 9, 70 + 14 + j * 3, 90 - j * 9, c, .5 + .1 * j, 2); },
    /* 14 MOLDE, Design: a shape morphs square to circle under a cursor */
    function (g, t, c) { var m = Math.sin(t * 1.2) * .5 + .5, r = 4 + m * 12, s = 24; g.strokeStyle = rgba(c, .9); g.lineWidth = 1.6; g.beginPath(); if (g.roundRect) g.roundRect(56 - s / 2, 70 - s / 2, s, s, r); else g.rect(56 - s / 2, 70 - s / 2, s, s); g.stroke(); glow(g, 56, 70, 24, c, .18);
      var cx = 56 + s / 2 - m * 5, cy = 70 - s / 2 + m * 5; g.fillStyle = rgba("255,255,255", .95); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 8, cy + 3); g.lineTo(cx + 3, cy + 8); g.closePath(); g.fill(); },
    /* 15 CONFIDENTE, Client Success: two lights find each other and link */
    function (g, t, c) { var p = ph(t, 4), a = Math.sin(p * Math.PI), x1 = 26 + a * 22, x2 = 86 - a * 22; if (a > .9) line(g, x1, 72, x2, 72, c, .9, 1.6);
      glow(g, x1, 72, 12, c, .9); glow(g, x2, 72, 12, "255,150,210", .9); if (a > .95) glow(g, 56, 72, 18, c, .7); },
    /* 16 INÉDITA, Music: a travelling wave and notes rising */
    function (g, t, c) { g.strokeStyle = rgba(c, .9); g.lineWidth = 1.6; g.beginPath(); for (var x = 8; x < 104; x++) { var y = 74 + Math.sin(x * .16 - t * 5) * 9 * Math.sin(x / 112 * Math.PI); x === 8 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
      for (var k = 0; k < 3; k++) { var p = ph(t, 3, k / 3); glow(g, 30 + k * 26, 66 - p * 20, 5, c, 1 - p); } },
    /* 17 BASTIDOR, Admin: a checklist ticks itself off */
    function (g, t, c) { var n = Math.floor(ph(t, 6) * 5.2); for (var k = 0; k < 4; k++) { var y = 54 + k * 10; g.strokeStyle = rgba(c, .6); g.strokeRect(28.5, y - 4.5, 8, 8); line(g, 44, y, 78 - rnd(k + 8) * 12, y, c, .4, 1.5);
      if (k < n) { g.strokeStyle = rgba(c, 1); g.lineWidth = 1.8; g.beginPath(); g.moveTo(30, y); g.lineTo(32.5, y + 2.5); g.lineTo(36, y - 3); g.stroke(); } } }
  ];

  /* the shared ribbon: one dotted band across all 18 canvases, drifting, drawn in global coordinates so it reads continuous */
  function ribbon(g, idx, t) {
    var sp = 5, off = (t * 18) % sp;
    for (var x = -sp; x < W + sp; x += sp) {
      var gx = idx * W + x - off, n = Math.floor(gx / sp);
      for (var k = 0; k < 3; k++) {
        var r = rnd(n * 3 + k), y = 80 + Math.sin(gx / 150) * 5 + (r - .5) * 16, a = .3 + .6 * rnd(n * 7 + k + 1);
        var tw = .6 + .4 * Math.sin(t * 2 + n + k);
        g.fillStyle = rgba(r > .55 ? "150,235,255" : "190,150,255", a * tw); g.fillRect(x + (r * 3), y, 1.4, 1.4);
      }
    }
  }
  // motes rising from each being: the "report up to Əlevate" stream
  function motes(g, t, c, i) {
    for (var k = 0; k < 4; k++) { var p = ph(t, 3.6 + k * .5, k * .27 + i * .13), x = 56 + Math.sin(p * 6 + k + i) * 8, y = 36 - p * 34; g.fillStyle = rgba(c, (1 - p) * .8); g.fillRect(x, y, 1.6, 1.6); }
  }
  function being(g, t, c, i, name) {
    // HOLOGRAM MODE RULE (Tony, Dec 9): the hologram (full-body) version shows ONLY in hologram mode, the projector view. Every regular screen and demo shows the physical / upper-body version.
    var fu = fulls[name], showFull = holo && fu && fu.complete && fu.naturalWidth;
    var y = 30 + Math.sin(t * 1.5 + i * .9) * 3, f = showFull ? fu : forms[name], n = load[name] || 0;
    for (var d = 0; d < Math.min(n, 5); d++) { g.fillStyle = rgba(c, .95); g.beginPath(); g.arc(56 - (Math.min(n, 5) - 1) * 4 + d * 8, 8, 1.8, 0, TAU); g.fill(); }   // one pip per item they own
    glow(g, 56, y, 26, c, .35);
    if (f && f.complete && f.naturalWidth) { var h = showFull ? 84 : 44, y = showFull ? 52 + Math.sin(t * 1.5 + i * .9) * 2 : y, w = h * f.naturalWidth / f.naturalHeight; g.drawImage(f, 56 - w / 2, y - h / 2, w, h); return; }
    var q = g.createRadialGradient(56 - 3, y - 3, 0, 56, y, 12); q.addColorStop(0, "#fff8d0"); q.addColorStop(.35, rgba(c, 1)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.beginPath(); g.arc(56, y, 12, 0, TAU); g.fill();
    var m = mouths[name]; if (m && m.complete && m.naturalWidth) { var mw = 22, mh = mw * m.naturalHeight / m.naturalWidth; g.drawImage(m, 56 - mw / 2, y - mh / 2 + 1, mw, mh); }   // the face layer, Tony's art
  }

  function frame(b, t) {
    var g = b.g; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
    ribbon(g, b.i, t);
    var c = b.c || iris(t);
    g.save(); g.lineWidth = 1; JOBS[b.i](g, t + b.i * 1.7, c, b, b.i); g.restore();
    motes(g, t, c, b.i); being(g, t, c, b.i, b.name);
  }
  var last = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    if (document.hidden || !beings.length) return;
    var room = document.getElementById("room"); if (!room || room.hidden) return;
    var slow = reduce.matches; if (ms - last < (slow ? 1000 : 33)) return; last = ms;   // ~30 fps, 1 fps when reduced motion is asked for
    var t = slow ? 0 : ms / 1000; for (var k = 0; k < beings.length; k++) frame(beings[k], t);
  }

  var WorldWorkers = {
    // called by world.js for each Keeper: returns the canvas to put where the orb was
    mount: function (idx, name, host) {
      var cv = document.createElement("canvas"); cv.className = "wk"; cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + "px"; cv.style.height = H + "px";
      cv.setAttribute("aria-hidden", "true"); host.insertBefore(cv, host.firstChild);
      beings.push({ i: idx, name: name, c: HUES[idx % HUES.length], g: cv.getContext("2d") });   // c === null: iridescent
    },
    // Tony's characters: WorldWorkers.setForm("CIFRA", "/world/assets/beings/cifra.png") when his locked art arrives
    // Tony's mouths (face layer for the whole team): WorldWorkers.setMouth("CIFRA", url)
    // the owner's list: how many open items each Keeper owns (real numbers from the list; the motion itself is staged)
    setLoad: function (m) { load = m || {}; },
    setMouth: function (name, url) { var im = new Image(); im.src = url; mouths[name] = im; },
    setForm: function (name, url) { var im = new Image(); im.src = url; forms[name] = im; },
    // The pair format (Dec 9): each Keeper's art is a PAIR, the talking form plus the full-body hologram. Stored for the hologram view; the card itself keeps using the talking form.
    setFull: function (name, url) { var im = new Image(); im.src = url; fulls[name] = im; },
    hasFull: function (name) { return !!fulls[name]; },
    // the three layers: PORTRAIT (form / full) first, MOUTH as the talking layer, MINI as the working layer you watch in the Room. Minis are stored here when their art exists; the Room does not draw them yet.
    setMini: function (name, url) { var im = new Image(); im.src = url; minis[name] = im; },
    hasMini: function (name) { return !!minis[name]; },
    setHologram: function (on) { holo = !!on; },
    isHologram: function () { return holo; },
    jobCount: JOBS.length
  };
  window.WorldWorkers = WorldWorkers;
  try { holo = /(^|[?&#])(view=hologram|hologram)(&|$)/.test(location.search + location.hash); } catch (e) { }
  // Tony's locked art arrives as /world/assets/beings/manifest.json: {"CIFRA":{"form":"cifra.png","mouth":"cifra-mouth.png"}, "INÉDITA":{"form":"…","mouth":"…","full":"…"}, ...}. "form" = the talking version; "full" = the full-body hologram version of the pair. Absent until then.
  fetch("/world/assets/beings/manifest.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    if (!m) return; Object.keys(m).forEach(function (n) { var e = m[n] || {}; if (e.form) WorldWorkers.setForm(n, "/world/assets/beings/" + e.form); if (e.mouth) WorldWorkers.setMouth(n, "/world/assets/beings/" + e.mouth); if (e.full) WorldWorkers.setFull(n, "/world/assets/beings/" + e.full); if (e.mini) WorldWorkers.setMini(n, "/world/assets/beings/" + e.mini); });
  }).catch(function () { });
  requestAnimationFrame(loop);
})();
