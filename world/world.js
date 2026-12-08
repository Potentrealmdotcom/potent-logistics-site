/* POTENT WORLD — the door and the Room. Plain JS, no build step.
   Codes are checked on the server (/.netlify/functions/world-enter); nothing secret lives in this file. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var ENTER = "/.netlify/functions/world-enter";
  var PASS_KEY = "pw_pass";

  /* ---- the eight doors. Every one opens a room INSIDE the World (no door leaves for another site). ---- */
  var DOORS = [
    { n: "POTENT OS", u: "/os.html" },
    { n: "BODEGA", u: "/bodega/" },
    { n: "START YOUR OWN CLOTHING BRAND", u: "/playbook/" },
    { n: "ACEHEALS", u: "https://aceheals.netlify.app/" },
    { n: "MUSIC", u: "/music/" },
    { n: "LEGIT", u: "/legit/" },
    { n: "WALLET", u: "/os.html#wallet" },
    { n: "CREDIT CHANGED MY LIFE", u: "/ccml/" }
  ];
  /* ---- the eighteen Keepers: name + the one job each keeps (Tony's list, Portuguese roots) ---- */
  var KEEPERS = [
    ["SUSSURRO", "Daily Intel"], ["CIFRA", "Content + Comms"], ["VÉU", "Research / OSINT"], ["GUARDA", "Security"],
    ["SOMBRA", "Strategy"], ["ESCUTA", "Business Intel"], ["ELO", "Workflows"], ["FUNDO", "Markets"], ["TEMPLO", "Fitness"],
    ["SELO", "Legal"], ["PORÃO", "Offline Backup"], ["MEMÓRIA", "Meetings"], ["CRIPTA", "Data"], ["COFRE", "Finance"],
    ["MOLDE", "Design"], ["CONFIDENTE", "Client Success"], ["INÉDITA", "Music"], ["BASTIDOR", "Admin"]
  ];

  /* ================= THE DOOR ================= */
  var door = $("#door"), key = $("#key"), keyWrap = $("#keyWrap"), form = $("#codeForm"), codeIn = $("#codeIn"),
      glyphs = $("#glyphs"), reticle = $("#reticle");
  var seated = false, busy = false;

  function seat() {
    if (seated) return; seated = true;
    var kh = key.getBoundingClientRect().height;
    key.classList.remove("drag"); key.classList.add("in");
    key.style.transform = "translateY(" + (-(40 + kh - 14)) + "px)";
    door.classList.add("seated");
    setTimeout(function () { keyWrap.hidden = true; form.hidden = false; codeIn.focus(); reticle.classList.add("on"); }, 950);
  }
  (function dragKey() {
    var y0 = null, dy = 0;
    key.addEventListener("pointerdown", function (e) { if (seated) return; y0 = e.clientY; dy = 0; key.classList.add("drag"); try { key.setPointerCapture(e.pointerId); } catch (x) { } });
    key.addEventListener("pointermove", function (e) { if (y0 == null) return; dy = Math.min(0, e.clientY - y0); key.style.transform = "translateY(" + dy + "px)"; });
    function end() { if (y0 == null) return; var moved = dy; y0 = null; key.classList.remove("drag"); if (moved < -50 || moved === 0) seat(); else key.style.transform = ""; }
    key.addEventListener("pointerup", end); key.addEventListener("pointercancel", function () { y0 = null; key.classList.remove("drag"); key.style.transform = ""; });
    key.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") { e.preventDefault(); seat(); } });
  })();

  function paint() {
    var v = codeIn.value.toUpperCase(); glyphs.innerHTML = "";
    for (var i = 0; i < v.length; i++) { var s = document.createElement("span"); s.textContent = v[i]; if (i === v.length - 1) { } else s.style.animation = "none"; glyphs.appendChild(s); }
  }
  codeIn.addEventListener("input", function () { codeIn.value = codeIn.value.replace(/[^A-Za-z0-9\-_ ]/g, ""); paint(); });
  reticle.addEventListener("click", function () { codeIn.focus(); });
  function deny() {
    reticle.classList.remove("on"); reticle.classList.add("deny");           // the glow dies, a subtle shake, the field clears — no words
    setTimeout(function () { codeIn.value = ""; paint(); reticle.classList.remove("deny"); reticle.classList.add("on"); busy = false; codeIn.focus(); }, 520);
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault(); if (busy) return; var code = codeIn.value.trim(); if (code.length < 4) return deny(); busy = true;
    fetch(ENTER, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.ok) { codeIn.value = ""; paint(); try { sessionStorage.setItem(PASS_KEY, JSON.stringify({ tier: j.tier, key: j.key, pass: j.pass, at: Date.now() })); } catch (x) { } openRoom({ tier: j.tier, key: j.key, pass: j.pass }); } else deny(); })
      .catch(deny);
  });

  /* ================= THE ROOM ================= */
  var R = 925, STEP = 10, view = 0, target = 0, scale = 1, built = false, idle = true, dragMoved = false;
  var ring = $("#ring");

  function item(a, y, html, cls, onclick, label, lift) {
    var it = document.createElement("div"); it.className = "item";
    it.style.transform = "rotateY(" + a + "deg) translate3d(0," + y + "px," + (-(R - (lift || 14))) + "px)";
    var b = document.createElement("div"); b.className = "body " + (cls || ""); b.innerHTML = html; it.appendChild(b);
    if (onclick) { b.addEventListener("click", function () { if (!dragMoved) onclick(); }); b.setAttribute("role", "button"); b.tabIndex = 0; if (label) b.setAttribute("aria-label", label);
      b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onclick(); } }); }
    ring.appendChild(it); return it;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function build() {
    if (built) return; built = true;
    for (var a = -70; a <= 70; a += STEP) { var p = document.createElement("div"); p.className = "panel"; p.style.transform = "rotateY(" + a + "deg) translateZ(" + (-R) + "px)"; ring.appendChild(p); }
    // Elevate — the center. Her pink-diamond mouth is her face: shown whole, at its own aspect, never cropped. (Image arrives from the potent-world-2 asset.)
    item(0, -40, '<div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div><div class="ring r4"></div><div class="ring r5"></div>' +
      '<img id="mouth" src="/world/assets/elevate-mouth.png" alt="Elevate" onerror="this.style.display=\'none\'" draggable="false" />', "", function () { goInside("/elevate/"); }, "Elevate", 44).firstChild.id = "elevate";
    // Griffin — backup, just below her
    item(0, 236, '<img src="/potent-griffin-icon.png" alt="Griffin" draggable="false" />', "", function () { goInside("/elevate/"); }, "Griffin").firstChild.id = "griffin";
    // the 18 Keepers, glowing beings along the lower curve
    var k = 0, ang = [];
    for (var i = 8; i >= 0; i--) ang.push(-(11 + i * 6.5)); for (var j = 0; j < 9; j++) ang.push(11 + j * 6.5);
    ang.forEach(function (a2, idx) {
      var K = KEEPERS[idx], W = window.WorldWorkers;
      var el = item(a2, 236, (W ? '' : '<div class="orb" style="animation-delay:' + (-(idx * 0.37)).toFixed(2) + 's"></div>') + '<div class="kname">' + esc(K[0]) + '</div><div class="kjob">' + esc(K[1]) + '</div>', "keeper");
      if (W) W.mount(idx, K[0], el.firstChild);   // the Workers View: this being at its own job, non-stop
    });
    // the 8 doors
    var da = [-61, -48, -35, -22, 22, 35, 48, 61];
    DOORS.forEach(function (d, i) {
      item(da[i], -22, '<div class="arch"></div><div class="dlabel">' + esc(d.n) + '</div>', "door-p", function () { goInside(d.u); }, d.n);
    });
    fit(); requestAnimationFrame(tick);
  }
  function fit() {
    var w = innerWidth, h = innerHeight; scale = Math.max(.5, Math.min(1.08, Math.max(w / 1150, Math.min(h / 720, w / 560))));
    $("#scene").style.setProperty("--persp", Math.round(R * 1.75) + "px");
  }
  var t0 = performance.now();
  function tick(t) {
    if (!$("#room").hidden) {
      view += (target - view) * .12;
      var sway = idle && !matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.sin((t - t0) / 3200) * 1.4 : 0;
      ring.style.transform = "scale(" + scale + ") translateZ(" + R + "px) rotateY(" + (view + sway).toFixed(3) + "deg)";
    }
    requestAnimationFrame(tick);
  }
  function clampTarget() { target = Math.max(-48, Math.min(48, target)); }
  (function drive() {
    var sc = $("#scene"), x0 = null, t0v = 0;
    sc.addEventListener("pointerdown", function (e) { x0 = e.clientX; t0v = target; dragMoved = false; idle = false; });
    window.addEventListener("pointermove", function (e) { if (x0 == null) return; var dx = e.clientX - x0; if (Math.abs(dx) > 6) dragMoved = true; target = t0v - dx * .1; clampTarget(); });
    window.addEventListener("pointerup", function () { x0 = null; setTimeout(function () { dragMoved = false; }, 30); });
    window.addEventListener("keydown", function (e) { if ($("#room").hidden || !$("#inside").hidden) return; if (e.key === "ArrowLeft") { target -= 8; clampTarget(); idle = false; } if (e.key === "ArrowRight") { target += 8; clampTarget(); idle = false; } });
    $("#turnL").addEventListener("click", function () { target = Math.max(-48, target - 22); idle = false; });
    $("#turnR").addEventListener("click", function () { target = Math.min(48, target + 22); idle = false; });
    sc.addEventListener("wheel", function (e) { target += (e.deltaX || e.deltaY) * .05; clampTarget(); idle = false; }, { passive: true });
    window.addEventListener("resize", fit);
  })();

  /* ================= GODMODE WALL (owner pass only) ================= */
  var wall = { shown: 0, goal: 0, hours: new Array(24).fill(0), timer: null, tok: null };
  function fmt$(c) { return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function wallPoll() {
    fetch("/.netlify/functions/world-money", { headers: { Authorization: "Bearer " + wall.tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var n = $("#wallNum"); if (j && j.ok) { wall.goal = j.cents; wall.hours = j.hours; n.classList.remove("empty"); } else { wall.goal = null; n.classList.add("empty"); n.textContent = "$ —"; } })
      .catch(function () { wall.goal = null; $("#wallNum").classList.add("empty"); $("#wallNum").textContent = "$ —"; });
  }
  function wallFrame(t) {
    if (!$("#wall").hidden) {
      var n = $("#wallNum"); if (wall.goal != null) { wall.shown += (wall.goal - wall.shown) * .08; if (Math.abs(wall.goal - wall.shown) < 1) wall.shown = wall.goal; n.textContent = fmt$(Math.round(wall.shown)); }
      var c = $("#wallBars"), g = c.getContext("2d"), W2 = c.width, H = c.height, max = Math.max.apply(null, wall.hours.concat([1]));
      g.clearRect(0, 0, W2, H);
      for (var i = 0; i < 24; i++) { var bh = 4 + (wall.hours[i] / max) * (H - 10) * (wall.goal == null ? 0 : 1), pulse = 1 + .12 * Math.sin(t / 420 + i * .7);
        g.fillStyle = wall.goal == null ? "rgba(217,177,59,.25)" : "rgba(255,226,122," + (.45 + .5 * wall.hours[i] / max) + ")"; g.fillRect(i * 15 + 2, H - bh * pulse, 11, bh * pulse); }
    }
    requestAnimationFrame(wallFrame);
  }
  /* ---- Tony's list (owner only): three plain buckets, NEXT always on screen ---- */
  function listLoad(tok) {
    fetch("/.netlify/functions/world-list", { headers: { Authorization: "Bearer " + tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.ok) return;
        $("#tlistNext").textContent = j.next ? j.next.plain : "Nothing needs you right now.";
        var b = $("#tlistBody"), h = "<h4>NEXT (ONE THING)</h4><p>" + esc(j.next ? j.next.plain : "-") + "</p><h4>WORKERS ON IT</h4>";
        j.working.forEach(function (x) { h += "<p><b>" + esc(x.keeper) + "</b> " + esc(x.plain) + "</p>"; });
        h += "<h4>WAITING ON TONY</h4>";
        j.waiting.forEach(function (x) { h += "<p>" + esc(x.plain) + "<i>" + esc(x.ask || "") + "</i></p>"; });
        b.innerHTML = h; $("#tlist").hidden = false;
        if (window.WorldWorkers) window.WorldWorkers.setLoad(j.keeper_load);
      }).catch(function () { });
  }
  $("#tlistHead").addEventListener("click", function () { var b = $("#tlistBody"); b.hidden = !b.hidden; });
  function startWall(s) {
    if (s.tier !== "owner" || !s.pass) return;
    wall.tok = s.pass; listLoad(s.pass); $("#wall").hidden = false; wallPoll(); wall.timer = setInterval(wallPoll, 60000); requestAnimationFrame(wallFrame);
  }

  function openRoom(s) {
    startWall(s);
    $("#keyCard").textContent = s.tier === "owner" ? "PLATINUM KEY" : (s.tier === "preview" ? "AEGIS KEY " + (s.key || "000/333") + " · PREVIEW" : "AEGIS KEY" + (s.key ? " " + s.key : ""));
    door.classList.add("flare");
    setTimeout(function () { door.classList.add("open"); $("#room").hidden = false; build(); }, 450);
    setTimeout(function () { door.hidden = true; }, 1700);
  }

  /* ================= A ROOM INSIDE ================= */
  function goInside(url) {
    var ins = $("#inside"), fr = $("#insideFrame"); fr.src = url; ins.hidden = false; ins.classList.remove("glitch"); void ins.offsetWidth; ins.classList.add("glitch");
  }
  $("#leave").addEventListener("click", function () { $("#inside").hidden = true; $("#insideFrame").src = "about:blank"; });
  window.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#inside").hidden) $("#leave").click(); });

  /* a tab that already has a valid pass this session goes straight back into the Room */
  try {
    var saved = JSON.parse(sessionStorage.getItem(PASS_KEY) || "null");
    if (saved && saved.pass && Date.now() - saved.at < 12 * 3600 * 1000) { door.hidden = true; openRoom(saved); }
  } catch (e) { }
})();
