/* HEAL — Parasite Protocol Tracker ("what many families try"), Wellness Roadmap, cleaner swaps. Text is VERBATIM from the old app's content.js (supplied Dec 17).
   Never medical advice: "Always consult your doctor" is pinned on every screen. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, S = window.AceStore, C = window.AceContent, D = window.AceDisclaimer;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  $("#line").textContent = D.FOOTER_LINE;
  $("#luna").textContent = D.DOCTOR_FIRST;
  function modal(t, b) { $("#mt").textContent = t; $("#mb").textContent = b; $("#modal").hidden = false; $("#mx").focus(); }
  $("#disc").onclick = function () { modal("Important to Know", D.DISCLAIMER); };
  $("#mx").onclick = function () { $("#modal").hidden = true; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $("#modal").hidden = true; });
  function moon(d) { var n = ((d.getTime() / 864e5 - 18262.2) % 29.530588 + 29.530588) % 29.530588; return n < 1.85 ? "New moon" : n < 5.54 ? "Waxing crescent" : n < 9.23 ? "First quarter" : n < 12.92 ? "Waxing gibbous" : n < 16.61 ? "Full moon" : n < 20.3 ? "Waning gibbous" : n < 23.99 ? "Last quarter" : n < 27.68 ? "Waning crescent" : "New moon"; }
  var ORDER = ["protocol", "roadmap", "swaps"], LAB = { protocol: "PROTOCOL TRACKER", roadmap: "ROADMAP", swaps: "CLEANER SWAPS" }, tabs = $("#tabs"), panes = $("#panes"), DRAW = {};
  ORDER.forEach(function (id) { var b = document.createElement("button"); b.textContent = LAB[id]; b.setAttribute("data-t", id); tabs.appendChild(b); var s = document.createElement("div"); s.className = "pane"; s.id = "pane-" + id; s.hidden = true; panes.appendChild(s); });
  DRAW.protocol = function () {
    var chk = S.get("heal:steps", {}), notes = S.get("heal:notes", ""), log = S.get("heal:symptoms", []);
    $("#pane-protocol").innerHTML = '<h2>WHAT MANY FAMILIES TRY</h2><p class="hint">Always consult your doctor. Moon today: ' + moon(new Date()) + "</p>" + C.PROTOCOL_PHASES.map(function (p) { return '<div class="panel" style="border-left:4px solid ' + p.color + '"><h3>' + esc(p.name) + " · " + esc(p.weeks) + "</h3>" + p.steps.map(function (st, i) { var k = p.id + i; return '<div class="task' + (chk[k] ? " done" : "") + '" data-k="' + k + '"><span class="ck">' + (chk[k] ? "✓" : "") + '</span><span>' + esc(st) + '<br><small>ask your doctor first</small></span></div>'; }).join("") + "</div>"; }).join("") +
      '<div class="panel"><h3>What families research</h3>' + C.PROTOCOLS_RESEARCHED.map(function (n) { return '<span class="pill g" style="margin-right:6px">' + esc(n) + "</span>"; }).join("") + '<p class="tiny">Always consult your doctor before starting any protocol.</p></div>' +
      '<div class="panel printable"><h3>Notes</h3><textarea id="hn" rows="4" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--line);background:#0e0820;color:var(--t);font-family:inherit"></textarea><h3>Weekly symptom log</h3><div class="row"><select id="hk">' + ["Energy", "Mood", "Digestion", "Behavior"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + '</select><select id="hv">' + [1, 2, 3, 4, 5].map(function (n) { return "<option>" + n + "</option>"; }).join("") + '</select><button id="hl" class="btn">LOG</button></div><div id="hlog"></div></div><button id="hp" class="btn alt">PRINT / SAVE AS PDF FOR THE DOCTOR</button>';
    $("#hn").value = notes; $("#hn").oninput = function () { S.set("heal:notes", $("#hn").value); };
    document.querySelectorAll("#pane-protocol .task").forEach(function (e) { e.onclick = function () { var k = e.getAttribute("data-k"); chk[k] = !chk[k]; S.set("heal:steps", chk); DRAW.protocol(); }; });
    function pl() { $("#hlog").innerHTML = log.slice(0, 20).map(function (l) { return '<div class="tiny">' + esc(l.date) + " · " + esc(l.k) + " " + l.v + "/5</div>"; }).join(""); } pl();
    $("#hl").onclick = function () { log.unshift({ date: S.today(), k: $("#hk").value, v: +$("#hv").value }); S.set("heal:symptoms", log); pl(); };
    $("#hp").onclick = function () { window.print(); };
  };
  DRAW.roadmap = function () { $("#pane-roadmap").innerHTML = '<h2>WELLNESS ROADMAP</h2><p class="hint">Always consult your doctor.</p>' + C.ROADMAP.map(function (p) { return '<div class="panel" style="border-left:4px solid ' + p.color + ';opacity:' + (p.status === "locked" ? ".6" : "1") + '"><h3>' + esc(p.name) + " · " + esc(p.weeks) + " · " + p.status.toUpperCase() + "</h3>" + p.steps.map(function (x) { return "<div>• " + esc(x) + "</div>"; }).join("") + "</div>"; }).join(""); };
  DRAW.swaps = function () { var W = C.SWAPS; $("#pane-swaps").innerHTML = '<h2>CLEANER SWAPS</h2><p class="tiny">Our family\'s preference, not medical advice.</p>' + Object.keys(W).map(function (k) { return '<div class="panel"><h3>' + k.toUpperCase() + "</h3>" + W[k].map(function (x) { return "<div>• " + esc(x) + "</div>"; }).join("") + "</div>"; }).join(""); };
  function open(id) { ORDER.forEach(function (k) { $("#pane-" + k).hidden = k !== id; }); tabs.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === id); }); DRAW[id](); window.scrollTo(0, 0); }
  tabs.addEventListener("click", function (e) { var t = e.target.getAttribute && e.target.getAttribute("data-t"); if (t) open(t); });
  open("protocol");
})();
