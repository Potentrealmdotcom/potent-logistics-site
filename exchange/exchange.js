/* EXCHANGE. Data comes ONLY from the owner-gated function; no app content lives in this file or the page. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var tok = ""; try { var j = JSON.parse(sessionStorage.getItem("pw_pass") || "null"); tok = j && j.tier === "owner" && j.pass || ""; } catch (e) { }
  var D = null, tab = "today", cat = "ALL", q = "";
  function icon(a, big) { return '<div class="ic' + (a.glyph.length > 2 ? "" : "") + '">' + esc(a.glyph) + "</div>"; }
  function byId(id) { return D.apps.filter(function (a) { return a.id === id; })[0]; }
  function getBtn(a) { return a.open && a.open.url ? '<a class="get" href="' + esc(a.open.url) + '"' + (a.open.external ? ' target="_blank" rel="noopener"' : "") + ">" + esc(a.open.label) + "</a>" : '<span class="get off">' + esc(a.open ? a.open.label : "") + "</span>"; }
  function lineOf(a, n) { return '<div class="line" data-a="' + esc(a.id) + '">' + (n ? '<div class="n">' + n + "</div>" : "") + icon(a) + '<div class="t"><b>' + esc(a.name) + "</b><span>" + esc(a.tagline) + "</span></div>" + getBtn(a) + "</div>"; }
  function cardOf(a) { return '<div class="card" data-a="' + esc(a.id) + '">' + icon(a) + "<b>" + esc(a.name) + "</b><span>" + esc(a.tagline) + "</span></div>"; }
  function today() {
    var f = byId(D.featured), h = "";
    if (f) h += '<div class="hero" data-a="' + esc(f.id) + '"><div class="tag mono">Featured today</div><h3>' + esc(f.name) + "</h3><p>" + esc(f.tagline) + '</p><div class="row">' + icon(f) + getBtn(f) + "</div></div>";
    h += '<div class="sh"><h2>New on the Exchange</h2><span class="mono">' + D.apps.length + " apps</span></div><div class=\"rail\">" + D.apps.slice().reverse().slice(0, 8).map(cardOf).join("") + "</div>";
    D.categories.forEach(function (c) { var l = D.apps.filter(function (a) { return a.category === c; }); if (l.length) h += '<div class="sh"><h2>' + esc(c) + '</h2><span class="mono">' + l.length + "</span></div><div class=\"rail\">" + l.map(cardOf).join("") + "</div>"; });
    return h;
  }
  function apps() {
    var l = D.apps.filter(function (a) { return cat === "ALL" || a.category === cat; });
    return '<div class="chips">' + ["ALL"].concat(D.categories).map(function (c) { return '<button data-c="' + esc(c) + '" class="' + (c === cat ? "on" : "") + '">' + esc(c) + "</button>"; }).join("") + "</div>" + (l.map(function (a) { return lineOf(a); }).join("") || '<p class="empty tiny">Nothing here yet.</p>');
  }
  function charts() {
    return '<div class="sh"><h2>Charts</h2><span class="mono">newest first</span></div>' + D.apps.slice().reverse().map(function (a, i) { return lineOf(a, i + 1); }).join("");
  }
  function search() {
    var l = D.apps.filter(function (a) { return !q || (a.name + " " + a.tagline + " " + a.category).toLowerCase().indexOf(q) >= 0; });
    return '<input id="q" class="q" placeholder="Search the Exchange" aria-label="Search the Exchange" value="' + esc(q) + '" /><div id="sres">' + (l.map(function (a) { return lineOf(a); }).join("") || '<p class="empty tiny">No match.</p>') + "</div>";
  }
  function page(a) {
    return '<button class="back" id="bk">‹ BACK</button><div class="ph">' + icon(a) + "<div><h2>" + esc(a.name) + '</h2><div class="cat">' + esc(a.category) + "</div>" + getBtn(a) + "</div></div>" +
      '<div class="panel"><h4>WHAT IT IS</h4><p>' + esc(a.tagline) + "</p>" + (a.note ? '<p class="rec">' + esc(a.note) + "</p>" : "") + "</div>" +
      '<div class="panel"><h4>SCREENSHOTS</h4><div class="shots"><div class="ph1">Screenshots appear here once they are captured from the live app.</div></div></div>' +
      '<div class="panel"><h4>RECORD</h4><p class="rec" style="margin:0">' + esc(a.record) + " · THE LIST " + esc(a.id) + " · DONE</p></div>";
  }
  function draw(openId) {
    var v = $("#view"), a = openId && byId(openId);
    v.innerHTML = a ? page(a) : tab === "today" ? today() : tab === "apps" ? apps() : tab === "charts" ? charts() : search();
    $("#tabs").style.display = a ? "none" : "";
    window.scrollTo(0, 0);
    if ($("#bk")) $("#bk").onclick = function () { history.back(); };
    var qi = $("#q"); if (qi) { qi.oninput = function () { q = qi.value.trim().toLowerCase(); var l = D.apps.filter(function (x) { return !q || (x.name + " " + x.tagline + " " + x.category).toLowerCase().indexOf(q) >= 0; }); $("#sres").innerHTML = l.map(function (x) { return lineOf(x); }).join("") || '<p class="empty tiny">No match.</p>'; }; }
  }
  document.addEventListener("click", function (e) {
    var g = e.target.closest && e.target.closest(".get"); if (g) return;
    var c = e.target.closest && e.target.closest("[data-c]"); if (c) { cat = c.getAttribute("data-c"); draw(); return; }
    var a = e.target.closest && e.target.closest("[data-a]"); if (a) { location.hash = "#/app/" + a.getAttribute("data-a"); }
  });
  $("#tabs").addEventListener("click", function (e) { var t = e.target.getAttribute && e.target.getAttribute("data-t"); if (!t) return; tab = t; document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b === e.target); }); if (location.hash) { history.replaceState(null, "", location.pathname); } draw(); });
  window.addEventListener("hashchange", function () { var m = /^#\/app\/(.+)$/.exec(location.hash); draw(m ? decodeURIComponent(m[1]) : null); });
  /* the living web: drifting glowing nodes and threads (the Elevate presence feel), yellow on black */
  (function () {
    var cv = $("#web"), g = cv.getContext("2d"), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, N = 54, P = [], mx = .5, my = .5, DPR = Math.min(2, window.devicePixelRatio || 1), w, h;
    function size() { w = innerWidth; h = innerHeight; cv.width = w * DPR; cv.height = h * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0); }
    size(); addEventListener("resize", size); addEventListener("pointermove", function (e) { mx = e.clientX / w; my = e.clientY / h; });
    for (var i = 0; i < N; i++) P.push({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, a: Math.random() * 6.28, s: .00006 + Math.random() * .00014 });
    function frame(t) {
      g.clearRect(0, 0, w, h);
      var px = P.map(function (p) { p.a += p.s * 16; var x = (p.x + Math.cos(p.a) * .03 + (mx - .5) * .05 * p.z) * w, y = (p.y + Math.sin(p.a * 1.3) * .03 + (my - .5) * .05 * p.z) * h; return { x: x, y: y, z: p.z }; });
      for (var i = 0; i < N; i++) for (var k = i + 1; k < N; k++) { var d = Math.hypot(px[i].x - px[k].x, px[i].y - px[k].y), L = Math.min(w, h) * .22; if (d < L) { g.strokeStyle = "rgba(255,255,0," + (.22 * (1 - d / L) * Math.min(px[i].z, px[k].z)).toFixed(3) + ")"; g.lineWidth = .8; g.beginPath(); g.moveTo(px[i].x, px[i].y); g.lineTo(px[k].x, px[k].y); g.stroke(); } }
      px.forEach(function (p) { var r = 1.4 + p.z * 2.6, q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 6); q.addColorStop(0, "rgba(255,255,0," + (.55 * p.z).toFixed(2) + ")"); q.addColorStop(1, "rgba(255,255,0,0)"); g.fillStyle = q; g.fillRect(p.x - r * 6, p.y - r * 6, r * 12, r * 12); g.fillStyle = "#fff"; g.globalAlpha = .55 * p.z; g.beginPath(); g.arc(p.x, p.y, r * .55, 0, 6.28); g.fill(); g.globalAlpha = 1; });
      if (!reduce) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    /* 3D tilt on the hero and cards */
    document.addEventListener("pointermove", function (e) { var c = e.target.closest && e.target.closest(".hero,.card"); document.querySelectorAll(".hero,.card").forEach(function (x) { if (x !== c) x.style.transform = ""; }); if (c && !reduce) { var r = c.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5; c.style.transform = "perspective(700px) rotateY(" + (dx * 8).toFixed(1) + "deg) rotateX(" + (-dy * 8).toFixed(1) + "deg) translateZ(6px)"; } });
  })();
  if (!tok) { $("#gate").hidden = false; return; }
  fetch("/.netlify/functions/exchange", { headers: { Authorization: "Bearer " + tok } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.ok) { $("#gate").hidden = false; return; }
    D = d; $("#view").hidden = false; $("#tabs").hidden = false;
    var m = /^#\/app\/(.+)$/.exec(location.hash); draw(m ? decodeURIComponent(m[1]) : null);
  }).catch(function () { $("#gate").hidden = false; });
})();
