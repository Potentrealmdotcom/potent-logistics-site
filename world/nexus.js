/* POTENT WORLD: NEXUS, the owner's home screen of glass data panels (Tony's locked frames #4 and #24).
   Three tall glass panels floating over a blue grid, the centre one lit and forward; a status panel left, a clock panel right.
   Every number is a real feed (money today, Tony's list, the Keepers' loads). A feed that is not there shows a dash, never an invented number. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var D = { money: null, list: null, at: 0 }, root = null, timers = [], shown = { money: 0 }, open = false;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function usd(c) { return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function icon(kind) {
    var g = { money: '<path d="M12 5v14M16 8.5c-.8-1-2.2-1.5-4-1.5-2.2 0-3.6 1-3.6 2.6 0 3.6 8 1.8 8 5.4 0 1.6-1.5 2.6-4 2.6-1.8 0-3.3-.6-4.2-1.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      list: '<path d="M8 7h10M8 12h10M8 17h10M4.5 7h.01M4.5 12h.01M4.5 17h.01" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      keepers: '<circle cx="12" cy="9" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 19c.6-3.4 3.2-5 6.5-5s5.9 1.6 6.5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' }[kind];
    return '<span class="nico"><svg class="nring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 5"/><circle cx="22" cy="22" r="15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="26 12" class="r2"/></svg><svg class="glyph" viewBox="0 0 24 24">' + g + '</svg></span>';
  }
  function head(kind, title, on) { return '<header>' + icon(kind) + '<b>' + title + '</b><i class="' + (on ? "on" : "off") + '">' + (on ? "ONLINE" : "NO FEED") + '</i></header>'; }

  function build() {
    root = document.createElement("section"); root.id = "nexus"; root.hidden = true; root.setAttribute("aria-label", "NEXUS");
    root.innerHTML = '<div class="nbg"></div><div class="ngrid"></div><button id="nexusX" aria-label="Back to the Room">✕</button>' +
      '<div class="nstage">' +
      '<aside class="np small sl" id="npStatus"></aside>' +
      '<article class="np side l" id="npList"></article>' +
      '<article class="np center" id="npMoney"></article>' +
      '<article class="np side r" id="npKeepers"></article>' +
      '<aside class="np small sr" id="npClock"></aside></div>';
    $("#room").appendChild(root);
    $("#nexusX").addEventListener("click", close); $(".nbg", root).addEventListener("click", close);
    window.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && $("#inside").hidden) close(); });
  }

  function render() {
    if (!root) return; var m = D.money, L = D.list, mo = m && m.ok;
    var tier = (function () { try { return (JSON.parse(sessionStorage.getItem("pw_pass") || "{}").tier || "").toUpperCase(); } catch (e) { return ""; } })();
    // CENTRE: money today
    var best = 0, bi = -1; if (mo) m.hours.forEach(function (v, i) { if (v > best) { best = v; bi = i; } });
    $("#npMoney").innerHTML = head("money", "MONEY", mo) + '<div class="tag">TODAY' + (mo && m.count != null ? " · " + m.count + (m.count === 1 ? " PAYMENT" : " PAYMENTS") : "") + '</div>' +
      '<div class="hero" id="nmHero">' + (mo ? usd(shown.money) : "$ —") + '</div><canvas id="nmChart" width="520" height="150"></canvas>' +
      '<div class="rows"><p><span>BEST HOUR</span><b>' + (mo && bi >= 0 ? usd(best) + " · " + (bi % 12 || 12) + (bi < 12 ? "AM" : "PM") : "—") + '</b></p><p><span>AVERAGE PAYMENT</span><b>' + (mo && m.count ? usd(Math.round(m.cents / m.count)) : "—") + '</b></p><p><span>HOURS WITH SALES</span><b>' + (mo ? m.hours.filter(function (v) { return v > 0; }).length + " OF 24" : "—") + '</b></p><p><span>TOTAL TODAY</span><b>' + (mo ? usd(m.cents) : "—") + '</b></p><p><span>FEED</span><b>' + (mo ? "LIVE · 60s" : "NOT CONNECTED") + '</b></p></div><div class="scan"></div>';
    // LEFT: the list
    var nx = L && L.ok && L.next ? L.next.plain : null, wk = L && L.ok ? L.working || [] : [], wt = L && L.ok ? L.waiting || [] : [];
    $("#npList").innerHTML = head("list", "THE LIST", L && L.ok) + '<div class="tag">NEXT · ONE THING</div><div class="next">' + (L && L.ok ? esc(nx || "Nothing needs you right now.") : "—") + '</div>' +
      '<div class="two"><div><big>' + (L && L.ok ? wk.length : "—") + '</big><span>WORKERS ON IT</span></div><div><big>' + (L && L.ok ? wt.length : "—") + '</big><span>WAITING ON TONY</span></div></div>' +
      '<div class="rows">' + wt.slice(0, 3).map(function (x) { return "<p><span>ASK</span><b>" + esc(x.plain) + "</b></p>"; }).join("") + '</div><div class="scan"></div>';
    // RIGHT: keepers
    var load = L && L.ok ? L.keeper_load || {} : {}, names = Object.keys(load).sort(function (a, b) { return load[b] - load[a] || a.localeCompare(b); }), top = names.slice(0, 8), mx = Math.max(1, load[names[0]] || 1), tot = names.reduce(function (s, k) { return s + load[k]; }, 0);
    $("#npKeepers").innerHTML = head("keepers", "KEEPERS", L && L.ok) + '<div class="tag">OPEN ITEMS · ' + (L && L.ok ? tot : "—") + ' ACROSS ' + (names.length || 18) + '</div><div class="bars">' +
      (L && L.ok ? top.map(function (k) { return '<p><span>' + esc(k) + '</span><u><s style="width:' + Math.round(load[k] / mx * 100) + '%"></s></u><b>' + load[k] + '</b></p>'; }).join("") : '<p class="none">NO FEED</p>') + '</div><div class="scan"></div>';
    // small left: status
    var ok = (mo ? 1 : 0) + (L && L.ok ? 1 : 0), st = ok === 2 ? "OPERATIONAL" : ok === 1 ? "PARTIAL" : "NO FEEDS";
    $("#npStatus").innerHTML = '<div class="sh"><b>NEXUS</b><span>v1</span></div><p><span>STATUS</span><b class="' + (ok === 2 ? "g" : "a") + '">' + st + '</b></p><p><span>PASS</span><b>' + esc(tier || "—") + '</b></p><p><span>KEEPERS</span><b>18</b></p><p><span>MONEY FEED</span><b>' + (mo ? "OK" : "—") + '</b></p><p><span>LIST FEED</span><b>' + (L && L.ok ? "OK" : "—") + '</b></p><p><span>UPDATED</span><b>' + (D.at ? new Date(D.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—") + '</b></p>';
    clock(); chart();
  }
  function clock() {
    var n = new Date(), p = $("#npClock"); if (!p) return;
    p.innerHTML = '<div class="clk">' + String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0") + '<i>' + String(n.getSeconds()).padStart(2, "0") + '</i></div><p><span>' + n.toLocaleDateString([], { weekday: "long" }).toUpperCase() + '</span><b>' + n.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }).toUpperCase() + '</b></p>';
  }
  var drawT = 0;
  function chart() {
    var c = $("#nmChart"); if (!c) return; var g = c.getContext("2d"), W = c.width, H = c.height, m = D.money; g.clearRect(0, 0, W, H);
    g.strokeStyle = "rgba(120,200,255,.16)"; g.lineWidth = 1; for (var i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke(); }
    if (!(m && m.ok)) { g.fillStyle = "rgba(160,210,240,.35)"; g.font = "12px ui-monospace,Menlo,monospace"; g.fillText("NO MONEY FEED", 12, H / 2); return; }
    var cum = [], s = 0; m.hours.forEach(function (v) { s += v; cum.push(s); }); var mx = Math.max(1, s), nowH = new Date().getHours(), pts = cum.slice(0, nowH + 1), prog = Math.min(1, drawT);
    var X = function (i) { return 8 + i / 23 * (W - 16); }, Y = function (v) { return H - 10 - v / mx * (H - 26); }, last = Math.max(1, Math.floor((pts.length - 1) * prog));
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(90,200,255,.38)"); gr.addColorStop(1, "rgba(90,200,255,0)");
    g.beginPath(); g.moveTo(X(0), H); for (i = 0; i <= last; i++) g.lineTo(X(i), Y(pts[i] || 0)); g.lineTo(X(last), H); g.closePath(); g.fillStyle = gr; g.fill();
    g.beginPath(); for (i = 0; i <= last; i++) { if (i) g.lineTo(X(i), Y(pts[i] || 0)); else g.moveTo(X(i), Y(pts[i] || 0)); } g.strokeStyle = "#8fe4ff"; g.lineWidth = 2; g.shadowColor = "#4fd8ff"; g.shadowBlur = 10; g.stroke(); g.shadowBlur = 0;
    g.fillStyle = "#fff"; g.beginPath(); g.arc(X(last), Y(pts[last] || 0), 3.2, 0, 6.3); g.fill();
    g.fillStyle = "rgba(160,210,240,.5)"; g.font = "10px ui-monospace,Menlo,monospace"; ["12A", "6A", "12P", "6P", "11P"].forEach(function (t, k) { g.fillText(t, X([0, 6, 12, 18, 23][k]) - 8, H - 1); });
  }
  function tickAnim() {
    if (!open) return; var m = D.money; drawT = Math.min(1, drawT + .035);
    if (m && m.ok) { shown.money += (m.cents - shown.money) * .09; if (Math.abs(m.cents - shown.money) < 1) shown.money = m.cents; var h = $("#nmHero"); if (h) h.textContent = usd(Math.round(shown.money)); chart(); }
    requestAnimationFrame(tickAnim);
  }
  function openIt() {
    if (!root) build(); open = true; shown.money = 0; drawT = 0; render(); root.hidden = false; root.classList.remove("in"); void root.offsetWidth; root.classList.add("in");
    $("#scene").style.opacity = ".22"; requestAnimationFrame(tickAnim); timers.push(setInterval(clock, 1000));
  }
  function close() { open = false; if (root) { root.hidden = true; } $("#scene").style.opacity = ""; timers.forEach(clearInterval); timers = []; }
  window.Nexus = {
    open: openIt, close: close,
    feed: function (key, j) { D[key] = j; D.at = Date.now(); if (open) { var keep = shown.money; render(); shown.money = keep; } },
    isOpen: function () { return open; }
  };
})();
