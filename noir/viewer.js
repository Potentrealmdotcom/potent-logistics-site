/* NOIR walk-around viewer. Controls follow the Carvana-style spec (Dec 9): exterior frame spin (drag, no auto-spin), Exterior/Interior segmented switch,
   interior fullscreen panorama look-around, zoom +/-, hotspots that move with the spin and auto-rotate the view when opened, Key Features tour,
   Doors toggle (doors-open / hood-up set), photo strip + fullscreen gallery. Driven entirely by /noir/cars/<id>/manifest.json: real captured imagery only.
   Manifest: { name, exterior:{frames,pattern:"ext/{n}.webp",start:1,pad:2}, doors:{...same}, interior:{pano:"interior.webp",yaw:0,pitch:0},
     hotspots:[{id,title,text,photo, view:"exterior",keys:[{frame,x,y}],range:4} | {view:"interior",yaw,pitch}], gallery:[{src,caption}] } */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, id = (new URLSearchParams(location.search).get("car") || "").replace(/[^a-z0-9-]/gi, "");
  var base = "/noir/cars/" + id + "/", M = null, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var st = { view: "exterior", doors: false, frame: 0, zoom: 1, yaw: 0, pitch: 0, fov: 75, tour: -1 };
  var stage = $("#stage"), layer = $("#layer"), img = $("#fimg"), pano = $("#pano"), hsHost = $("#hsHost"), panel = $("#panel"), loadbar = $("#loadbar");
  var sets = { ext: [], doors: [] }, anim = null;

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function url(set, i) { var p = String(set.pattern || "{n}.webp"), n = String((set.start == null ? 1 : set.start) + i); while (n.length < (set.pad || 0)) n = "0" + n; return base + p.replace("{n}", n); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function empty(msg) { fleetHero(); $("#empty").hidden = false; $("#empty").innerHTML = "<b>WALK-AROUND COMING</b><span>" + esc(msg) + "</span>"; ["#layer", "#pano", ".seg", ".zoom", ".tl", "#hsHost"].forEach(function (s) { var e = $(s); if (e) e.hidden = true; }); $("#strip").hidden = true; }

  /* ---------- exterior ---------- */
  function setFor() { return st.doors && M.doors && M.doors.frames ? "doors" : "ext"; }
  function nFrames() { var s = M[setFor() === "doors" ? "doors" : "exterior"]; return s.frames; }
  function load(setKey, cfg) {
    sets[setKey] = []; var n = cfg.frames, done = 0;
    function one(i, cb) { var im = new Image(); im.onload = im.onerror = function () { im.ok = !!im.naturalWidth; done++; if (loadbar) loadbar.style.transform = "scaleX(" + Math.min(1, done / n) + ")"; if (done >= n && loadbar) setTimeout(function () { loadbar.style.opacity = 0; }, 300); draw(); }; im.src = url(cfg, i); sets[setKey][i] = im; }
    one(0); for (var i = 1; i < n; i++) (function (k) { setTimeout(function () { one(k); }, 0); })(i);   // first frame first, the rest in the background
  }
  function draw() {
    if (st.view !== "exterior") return;
    var arr = sets[setFor()], n = nFrames(), f = mod(Math.round(st.frame), n), im = arr[f];
    if (!(im && im.ok)) { for (var d = 1; d < n; d++) { var a = arr[mod(f + d, n)], b = arr[mod(f - d, n)]; if (a && a.ok) { im = a; break; } if (b && b.ok) { im = b; break; } } }
    if (im && im.ok && img.getAttribute("src") !== im.src) img.src = im.src;
    layer.style.transform = "scale(" + st.zoom + ")";
    placeHotspots();
  }
  function dist(a, b, n) { var d = Math.abs(mod(a, n) - mod(b, n)); return Math.min(d, n - d); }

  /* ---------- hotspots ---------- */
  function hotspots() { return (M.hotspots || []).filter(function (h) { return h.view === st.view; }); }
  function buildHotspots() {
    hsHost.innerHTML = ""; (M.hotspots || []).forEach(function (h, i) { var b = document.createElement("button"); b.className = "hs"; b.type = "button"; b.dataset.i = i; b.setAttribute("aria-label", h.title || "Feature"); b.hidden = true; b.addEventListener("click", function (e) { e.stopPropagation(); openHotspot(i); }); b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }); hsHost.appendChild(b); });
  }
  function extPos(h) {
    var n = nFrames(), keys = (h.keys || []).slice().sort(function (a, b) { return a.frame - b.frame; }), range = h.range || 4, f = mod(st.frame, n); if (!keys.length) return null;
    var near = keys.reduce(function (p, k) { return dist(k.frame, f, n) < dist(p.frame, f, n) ? k : p; }, keys[0]); if (dist(near.frame, f, n) > range) return null;
    var prev = null, next = null; keys.forEach(function (k) { var d = mod(f - k.frame, n); if (!prev || d < mod(f - prev.frame, n)) prev = k; var e = mod(k.frame - f, n); if (!next || e < mod(next.frame - f, n)) next = k; });
    var span = mod(next.frame - prev.frame, n);
    if (prev !== next && span > 0 && span <= range * 2) { var t = mod(f - prev.frame, n) / span; return { x: prev.x + (next.x - prev.x) * t, y: prev.y + (next.y - prev.y) * t }; }
    return { x: near.x, y: near.y };
  }
  function project(yaw, pitch) {   // interior: yaw/pitch (degrees) -> screen percent, same camera as the shader
    var r = Math.PI / 180, dy = mod(yaw - st.yaw + 180, 360) - 180, y = dy * r, p = pitch * r, cp = st.pitch * r;
    var x3 = Math.cos(p) * Math.sin(y), y3 = Math.sin(p), z3 = Math.cos(p) * Math.cos(y);
    var y4 = y3 * Math.cos(cp) - z3 * Math.sin(cp), z4 = y3 * Math.sin(cp) + z3 * Math.cos(cp); if (z4 <= 0.05) return null;
    var asp = stage.clientWidth / stage.clientHeight, th = Math.tan(st.fov * r / 2), sx = x3 / z4 / (th * asp), sy = y4 / z4 / th; if (Math.abs(sx) > 1.05 || Math.abs(sy) > 1.05) return null;
    return { x: 50 + sx * 50, y: 50 - sy * 50 };
  }
  function placeHotspots() {
    [].forEach.call(hsHost.children, function (b) {
      var h = M.hotspots[+b.dataset.i], pos = null; if (h.view !== st.view) { b.hidden = true; return; }
      pos = st.view === "exterior" ? extPos(h) : project(h.yaw || 0, h.pitch || 0);
      if (!pos) { b.hidden = true; return; } b.hidden = false; b.style.left = pos.x + "%"; b.style.top = pos.y + "%";
    });
  }
  function ease(from, to, ms, step, done) { if (anim) cancelAnimationFrame(anim); if (reduce || ms <= 0) { step(to); if (done) done(); return; } var t0 = performance.now(); (function tick(now) { var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; step(from + (to - from) * e); if (k < 1) anim = requestAnimationFrame(tick); else { anim = null; if (done) done(); } })(t0); }
  function openHotspot(i) {
    var h = M.hotspots[i]; if (!h) return; st.tour = i; if (h.view !== st.view) setView(h.view, true);
    if (h.view === "exterior") { var n = nFrames(), k = (h.keys && h.keys[0]) || { frame: 0 }, from = st.frame, d = mod(k.frame - from + n / 2, n) - n / 2; ease(0, d, 600, function (v) { st.frame = from + v; draw(); }); }
    else { var fy = st.yaw, dy = mod((h.yaw || 0) - fy + 180, 360) - 180, fp = st.pitch; ease(0, 1, 600, function (v) { st.yaw = fy + dy * v; st.pitch = fp + ((h.pitch || 0) - fp) * v; drawPano(); }); }
    panel.hidden = false; var all = M.hotspots.length;
    panel.innerHTML = '<button class="x" type="button" aria-label="Close">&times;</button>' + (h.photo ? '<img alt="' + esc(h.title) + '" src="' + esc(base + h.photo) + '">' : "") + "<h3>" + esc(h.title) + "</h3><p>" + esc(h.text) + '</p><div class="nav"><button type="button" data-d="-1" aria-label="Previous feature">&lsaquo; PREV</button><span>' + (i + 1) + " / " + all + '</span><button type="button" data-d="1" aria-label="Next feature">NEXT &rsaquo;</button></div>';
  }
  panel.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  panel.addEventListener("click", function (e) { var x = e.target.closest(".x"), b = e.target.closest("[data-d]"); if (x) { panel.hidden = true; st.tour = -1; } if (b) openHotspot(mod(st.tour + +b.dataset.d, M.hotspots.length)); });

  /* ---------- drag / zoom ---------- */
  var drag = null;
  stage.addEventListener("pointerdown", function (e) { if (e.target.closest(".ctl,.seg,.panel-hs,.hs,.zoom")) return; drag = { x: e.clientX, y: e.clientY, f: st.frame, yaw: st.yaw, pitch: st.pitch }; try { stage.setPointerCapture(e.pointerId); } catch (x) { } });
  stage.addEventListener("pointermove", function (e) {
    if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (st.view === "exterior") { var n = nFrames(); st.frame = drag.f - dx / (stage.clientWidth / n * 1.2); draw(); }
    else { st.yaw = mod(drag.yaw - dx * (st.fov / stage.clientWidth), 360); st.pitch = Math.max(-80, Math.min(80, drag.pitch + dy * (st.fov / stage.clientWidth))); drawPano(); }
  });
  ["pointerup", "pointercancel"].forEach(function (t) { stage.addEventListener(t, function () { drag = null; }); });
  stage.addEventListener("wheel", function (e) { if (st.view === "exterior" && !e.ctrlKey) { e.preventDefault(); st.frame -= Math.sign(e.deltaY || e.deltaX) * 0.6; draw(); } else { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); } }, { passive: false });
  stage.addEventListener("keydown", function (e) {
    var k = e.key, s = k === "ArrowLeft" ? -1 : k === "ArrowRight" ? 1 : 0;
    if (s) { e.preventDefault(); if (st.view === "exterior") { st.frame += s; draw(); } else { st.yaw = mod(st.yaw + s * 6, 360); drawPano(); } }
    if (k === "+" || k === "=") zoom(1); if (k === "-") zoom(-1);
  });
  function zoom(dir) { if (st.view === "exterior") { st.zoom = Math.max(1, Math.min(2.6, st.zoom + dir * 0.4)); draw(); } else { st.fov = Math.max(35, Math.min(100, st.fov - dir * 10)); drawPano(); } }
  $("#zin").addEventListener("click", function () { zoom(1); }); $("#zout").addEventListener("click", function () { zoom(-1); });

  /* ---------- interior: equirectangular WebGL look-around ---------- */
  var gl = null, prog = null, tex = null, panoImg = null, panoReady = false;
  function initGL() {
    if (gl) return true; gl = pano.getContext("webgl", { antialias: false, preserveDrawingBuffer: true }) || pano.getContext("experimental-webgl"); if (!gl) return false;
    var vs = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}";
    var fs = "precision mediump float;varying vec2 v;uniform sampler2D t;uniform float yaw,pitch,tf,asp;void main(){vec3 d=normalize(vec3(v.x*tf*asp,v.y*tf,1.));float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,d.y*cp+d.z*sp,-d.y*sp+d.z*cp);float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);float lon=atan(d.x,d.z),lat=asin(clamp(d.y,-1.,1.));gl_FragColor=texture2D(t,vec2(.5+lon/6.2831853,.5-lat/3.1415927));}";
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return true;
  }
  function loadPano() {
    if (panoImg || !M.interior || !M.interior.pano) return; panoImg = new Image(); panoImg.crossOrigin = "anonymous";
    panoImg.onload = function () { if (!initGL()) return; tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, panoImg); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); panoReady = true; drawPano(); };
    panoImg.onerror = function () { panoReady = false; $("#empty").hidden = false; $("#empty").innerHTML = "<b>INTERIOR COMING</b><span>The interior panorama is not captured yet.</span>"; };
    panoImg.src = base + M.interior.pano;
  }
  function drawPano() {
    if (st.view !== "interior") return;
    if (panoReady && gl) {
      var w = Math.round(stage.clientWidth * Math.min(2, window.devicePixelRatio || 1)), h = Math.round(stage.clientHeight * Math.min(2, window.devicePixelRatio || 1));
      if (pano.width !== w || pano.height !== h) { pano.width = w; pano.height = h; gl.viewport(0, 0, w, h); }
      var u = function (n) { return gl.getUniformLocation(prog, n); }; gl.uniform1f(u("yaw"), st.yaw * Math.PI / 180); gl.uniform1f(u("pitch"), st.pitch * Math.PI / 180); gl.uniform1f(u("tf"), Math.tan(st.fov * Math.PI / 360)); gl.uniform1f(u("asp"), w / h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    placeHotspots();
  }

  /* ---------- view switch ---------- */
  function setView(v, keepPanel) {
    if (v === st.view) return; st.view = v; if (!keepPanel) { panel.hidden = true; st.tour = -1; }
    var interior = v === "interior"; stage.classList.toggle("full", interior); layer.hidden = interior; pano.hidden = !interior; $("#doorsBtn").hidden = interior;
    $("#segExt").setAttribute("aria-pressed", String(!interior)); $("#segInt").setAttribute("aria-pressed", String(interior));
    if (interior) { $("#empty").hidden = true; loadPano(); st.yaw = (M.interior && M.interior.yaw) || 0; st.pitch = (M.interior && M.interior.pitch) || 0; st.fov = 75; drawPano(); } else { st.zoom = 1; draw(); }
    document.body.style.overflow = interior ? "hidden" : "";
  }
  window.addEventListener("resize", function () { if (st.view === "interior") drawPano(); else draw(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && st.view === "interior") setView("exterior"); if (e.key === "Escape") $("#gal").hidden = true; });

  /* ---------- photo strip + gallery ---------- */
  var gi = 0;
  function showGal(i) { var g = M.gallery[mod(i, M.gallery.length)]; gi = mod(i, M.gallery.length); $("#galImg").src = base + g.src; $("#galImg").alt = g.caption || ""; $("#galCap").textContent = (g.caption || "") + "  (" + (gi + 1) + " / " + M.gallery.length + ")"; $("#gal").hidden = false; }
  $("#gal").addEventListener("click", function (e) { var b = e.target.closest("[data-g]"); if (b) { if (b.dataset.g === "x") $("#gal").hidden = true; else showGal(gi + +b.dataset.g); } });

  // a car with an approved listing hero shows it behind the "walk-around coming" notice (hero only, never faked walk-around frames)
  function fleetHero() { if (!id) return; fetch("/.netlify/functions/noir-public").then(function (r) { return r.json(); }).then(function (j) { var v = (j.fleet || []).filter(function (x) { return x.id === id; })[0]; if (v && v.hero) { var e = $("#empty"); e.style.background = "linear-gradient(rgba(0,0,0,0) 45%,rgba(0,0,0,.85)),url(" + v.hero + ") 58% center/cover no-repeat"; e.style.justifyContent = "flex-end"; e.style.paddingBottom = "28px"; $("#carName").textContent = v.name; } }).catch(function () { }); }
  /* ---------- boot ---------- */
  function boot() {
    if (!id) return empty("Pick a car from the fleet.");
    fetch(base + "manifest.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (m) {
      M = m; $("#carName").textContent = m.name || "NOIR"; document.title = (m.name || "Car") + " · NOIR";
      if (!(m.exterior && m.exterior.frames) && !(m.interior && m.interior.pano)) return empty("The photos for this car are being captured.");
      if (m.exterior && m.exterior.frames) { load("ext", m.exterior); if (m.doors && m.doors.frames) load("doors", m.doors); } else { layer.hidden = true; }
      $("#doorsBtn").hidden = !(m.doors && m.doors.frames); $("#segInt").hidden = !(m.interior && m.interior.pano); if (!(m.interior && m.interior.pano)) $("#segExt").parentElement.hidden = true;
      $("#keyBtn").hidden = !(m.hotspots && m.hotspots.length); buildHotspots(); draw();
      if (m.gallery && m.gallery.length) { $("#strip").innerHTML = m.gallery.map(function (g, i) { return '<button type="button" data-i="' + i + '" aria-label="' + esc(g.caption || "Photo " + (i + 1)) + '"><img loading="lazy" alt="" src="' + esc(base + g.src) + '"></button>'; }).join(""); $("#strip").hidden = false; }
    }).catch(function () { empty("The photos for this car are being captured."); });
  }
  $("#segExt").addEventListener("click", function () { setView("exterior"); }); $("#segInt").addEventListener("click", function () { setView("interior"); });
  $("#doorsBtn").addEventListener("click", function () { st.doors = !st.doors; $("#doorsBtn").setAttribute("aria-pressed", String(st.doors)); draw(); });
  $("#keyBtn").addEventListener("click", function () { var first = M.hotspots.findIndex(function (h) { return h.view === st.view; }); openHotspot(first < 0 ? 0 : first); });
  $("#strip").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) showGal(+b.dataset.i); });
  stage.tabIndex = 0; boot();
})();
