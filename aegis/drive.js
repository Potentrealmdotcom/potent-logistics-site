/* ƏLEVATE Aegis: the driver's surface. Lane guidance is live; each other mode shows what is real today and says plainly what waits on data or hardware. */
(function () {
  "use strict";
  var L = window.AegisLanes, pane = document.getElementById("pane"), tabsEl = document.getElementById("tabs"), limitEl = document.getElementById("limit");
  var MODES = [["drive", "DRIVE"], ["date", "DATE MODE"], ["sanctuary", "SANCTUARY"], ["passenger", "PASSENGER"], ["foresight", "FORESIGHT"], ["vital", "VITAL"], ["security", "SECURITY"]];
  var mode = "drive", route = null, idx = 0, watch = null, pos = null, sample = false, last = null, level = 1;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  limitEl.textContent = L.HONEST_LIMIT;          // printed in the design, always on screen
  function tabs() { tabsEl.innerHTML = MODES.map(function (m) { return '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (m[0] === mode) + '">' + m[1] + "</button>"; }).join(""); }
  function cab() { try { return JSON.parse(sessionStorage.getItem("noirCabin") || "{}") || {}; } catch (e) { return {}; } }
  function sampleRoute(o) {       // DEMONSTRATION ONLY: made-up maneuvers laid out ahead of a point, so the screen can be seen working. Not real roads.
    function at(mi) { return { lat: o.lat + mi * 1609.344 / 111320, lng: o.lng }; }
    return { sample: true, maneuvers: [Object.assign({ kind: "exit", side: "right", lanesTotal: 4, lanesUse: 2, label: "sample exit" }, at(1.2)), Object.assign({ kind: "curve", side: "left", curveRadiusM: 90 }, at(2.1)), Object.assign({ kind: "merge", side: "left", lanesTotal: 3, lanesUse: 2, label: "sample merge" }, at(3.0))] };
  }
  function render() {
    tabs();
    if (mode === "drive") {
      var g = pos && route ? L.guide(pos, route, idx) : null; if (g) idx = g.idx;
      var cls = g ? g.level : "calm", txt = g ? g.text : (route ? "Start GPS to get guidance." : "Load a route to begin."), dist = g && g.dist != null ? g.distText : "";
      pane.innerHTML = '<div class="card guide ' + esc(cls) + '"><div class="dist">' + esc(dist || "—") + '</div><div class="big">' + esc(txt) + "</div>" + (route && route.sample ? '<p class="dim">SAMPLE ROUTE: demonstration only, not real roads.</p>' : "") + "</div>" +
        '<div class="card"><h2>ROUTE</h2><div>' + (route ? route.maneuvers.slice(idx, idx + 4).map(function (m) { return '<div class="row"><span>' + esc(m.kind) + " " + esc(m.side) + (m.label ? " · " + esc(m.label) : "") + "</span><span>" + (pos ? esc(L.distText(L.haversine(pos, m))) : "") + "</span></div>"; }).join("") : '<p class="dim">No route yet. A routing provider is not connected, so a route comes from the NOIR dispatcher or is pasted here.</p>') + "</div>" +
        '<button class="btn" id="gps" type="button">' + (watch != null ? "STOP GPS" : "START GPS") + '</button><button class="btn ghost" id="samp" type="button">TRY A SAMPLE ROUTE</button><button class="btn ghost" id="sim" type="button">SIMULATE DRIVING</button></div>' +
        '<div class="card"><h2>LOAD A ROUTE (JSON)</h2><textarea id="rj" placeholder=\'{"maneuvers":[{"kind":"exit","side":"right","lat":33.7,"lng":-84.4,"lanesTotal":4,"lanesUse":2}]}\'></textarea><button class="btn ghost" id="rl" type="button">USE THIS ROUTE</button><p class="dim" id="rm"></p></div>';
    } else if (mode === "date" || mode === "sanctuary" || mode === "passenger") {
      var c = cab(), n = { date: "Date Mode", sanctuary: "Sanctuary cabin", passenger: "Passenger Mode" }[mode];
      pane.innerHTML = '<div class="card"><h2>' + n.toUpperCase() + '</h2><p>' + (mode === "date" ? "Night-out lighting, soft music, quiet unless you speak." : mode === "sanctuary" ? "A calm after-work ride: quiet, low light, no-talk by default." : "The back-seat screen runs the cabin the rider chose when they booked.") + '</p>' +
        '<div class="row"><span>Mood</span><span>' + esc(c.mood || "not set") + '</span></div><div class="row"><span>Talk</span><span>' + esc(c.talk || "not set") + '</span></div><div class="row"><span>Scent</span><span>' + esc(c.scent || "not set") + '</span></div><div class="row"><span>Music</span><span>' + esc(c.music || "not set") + '</span></div>' +
        '<p class="dim">Lighting, scent and air infusers are not connected to the car yet, so these are the rider\'s choices, shown here. They switch on when the in-car hardware arrives.</p><a class="btn" href="/noir/cabin.html">OPEN PASSENGER MODE</a></div>';
    } else if (mode === "foresight") {
      pane.innerHTML = '<div class="card"><h2>FORESIGHT · HAZARD LAYER</h2><p>Three calm levels of warning. Pick how much you want to hear.</p><div class="chips">' + [1, 2, 3].map(function (n) { return '<button type="button" data-lv="' + n + '" aria-pressed="' + (level === n) + '">LEVEL ' + n + "</button>"; }).join("") + '</div>' +
        '<p>Warnings can only come from public scanner and traffic broadcasts, used for safety. Private police systems, officer tracking, checkpoints and Flock are not used, ever.</p><p class="dim">No live hazard feed is connected yet, so there is nothing to warn about right now. The level names are Tony\'s to confirm.</p></div>';
    } else if (mode === "vital") {
      pane.innerHTML = '<div class="card"><h2>VITAL · CAR CARE</h2><p class="dim">No car data is connected. A phone cannot read the car\'s own health. Car care fills in when the car\'s sensors arrive (the in-dash phase).</p></div>';
    } else {
      pane.innerHTML = '<div class="card"><h2>SECURITY</h2><p>Face start is not active yet.</p><p>The rules it will follow: the owner code skips everything, face included. For everyone else, no face match means no wallet or coin access.</p><p class="dim">The face stays on the member\'s own phone.</p></div>';
    }
  }
  function onPos(p) { pos = { lat: p.coords.latitude, lng: p.coords.longitude, speedMph: (p.coords.speed || 0) / 0.44704 }; if (!route) { /* no route: wait */ } render(); }
  document.addEventListener("click", function (e) {
    var m = e.target.closest("[data-m]"); if (m) { mode = m.dataset.m; render(); return; }
    var lv = e.target.closest("[data-lv]"); if (lv) { level = +lv.dataset.lv; render(); return; }
    if (e.target.closest("#gps")) { if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; render(); } else if (navigator.geolocation) watch = navigator.geolocation.watchPosition(onPos, function () { document.getElementById("rm") && (document.getElementById("rm").textContent = "Location is off for this page."); }, { enableHighAccuracy: true, maximumAge: 1000 }); return; }
    if (e.target.closest("#samp")) { var o = pos || { lat: 33.749, lng: -84.388 }; route = sampleRoute(o); idx = 0; render(); return; }
    if (e.target.closest("#sim")) { if (!route || !route.sample) route = sampleRoute(pos || { lat: 33.749, lng: -84.388 }); idx = 0; var o2 = { lat: route.maneuvers[0].lat - 1.4 * 1609.344 / 111320, lng: route.maneuvers[0].lng }, t = 0; if (last) clearInterval(last); last = setInterval(function () { t += 1; pos = { lat: o2.lat + (t * 29 / 111320), lng: o2.lng, speedMph: 65 }; if (t > 260) clearInterval(last); render(); }, 250); return; }
    if (e.target.closest("#rl")) { try { var r = JSON.parse(document.getElementById("rj").value); if (!r || !Array.isArray(r.maneuvers) || !r.maneuvers.every(function (x) { return isFinite(x.lat) && isFinite(x.lng) && x.kind && x.side; })) throw 0; route = r; idx = 0; render(); } catch (er) { document.getElementById("rm").textContent = "That route could not be read. Each maneuver needs kind, side, lat and lng."; } }
  });
  window.__aegis = { state: function () { return { mode: mode, idx: idx, route: !!route }; } };
  render();
})();
