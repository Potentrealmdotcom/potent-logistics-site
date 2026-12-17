/* POTENT WORLD: NEXUS / A2, the owner's home screen (Tony's locked frame #4; Chat's spec + target, marked GOOD Dec 17).
   SYSTEM left, SOCIAL forward in gold, MARKETS right, translucent plates in front. Every number is a real feed (system status, Tony's list,
   the Keepers' loads, money today). SOCIAL and MARKETS have no feed yet: they show a dash, never an invented number. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var D = { money: null, list: null, at: 0 }, root = null, timers = [], shown = { money: 0 }, open = false;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function usd(c) { return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  var GL = {
    sys: '<svg class="gl" viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="40" cy="40" rx="30" ry="22"/><ellipse cx="40" cy="40" rx="20" ry="14"/><path d="M40 33l7 7-7 7-7-7z"/><path d="M40 6v8M40 66v8M6 40h8M66 40h8M16 16l5 5M64 16l-5 5M16 64l5-5M64 64l-5-5" stroke-width="1.6"/></svg>',
    soc: '<svg class="gl" viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2"><path d="M40 8l28 16v32L40 72 12 56V24z"/><path d="M12 24l28 16 28-16M40 40v32"/><circle cx="40" cy="40" r="7"/><g fill="currentColor"><circle cx="40" cy="8" r="3"/><circle cx="68" cy="24" r="3"/><circle cx="68" cy="56" r="3"/><circle cx="40" cy="72" r="3"/><circle cx="12" cy="56" r="3"/><circle cx="12" cy="24" r="3"/></g></svg>',
    mkt: '<svg class="gl" viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 30v32M14 38v18M30 18v44M30 26v26M48 34v30M48 40v18M66 22v38M66 30v22"/><rect x="10" y="38" width="8" height="18"/><rect x="26" y="26" width="8" height="26"/><rect x="44" y="40" width="8" height="18"/><rect x="62" y="30" width="8" height="22"/></svg>'
  };
  var DASH = "—";

  function build() {
    root = document.createElement("section"); root.id = "nexus"; root.hidden = true; root.setAttribute("aria-label", "NEXUS");
    root.innerHTML = '<div class="nbg"></div><button id="nexusX" aria-label="Back to the Room">✕</button><div class="nx" id="nx"></div>';
    $("#room").appendChild(root);
    $("#nexusX").addEventListener("click", close);
    window.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && $("#inside").hidden) close(); });
  }
  function nofeed(t) { return '<div class="chart">' + t + "</div>"; }

  function render() {
    if (!root) return; var m = D.money, L = D.list, mo = m && m.ok, lo = L && L.ok;
    var tier = (function () { try { return (JSON.parse(sessionStorage.getItem("pw_pass") || "{}").tier || "").toUpperCase(); } catch (e) { return ""; } })();
    var ok = (mo ? 1 : 0) + (lo ? 1 : 0), st = ok === 2 ? "OPERATIONAL" : ok === 1 ? "PARTIAL" : "NO FEEDS";
    var best = 0, bi = -1; if (mo) m.hours.forEach(function (v, i) { if (v > best) { best = v; bi = i; } });
    var nx = lo && L.next ? L.next.plain : null, wk = lo ? L.working || [] : [], wt = lo ? L.waiting || [] : [];
    var load = lo ? L.keeper_load || {} : {}, names = Object.keys(load).sort(function (a, b) { return load[b] - load[a] || a.localeCompare(b); }), top = names.slice(0, 5), mx = Math.max(1, load[names[0]] || 1);
    var at = D.at ? new Date(D.at) : null, hh = function (n) { return String(n).padStart(2, "0"); };
    $("#nx").innerHTML =
      /* the three planes: SYSTEM (real status of the feeds), SOCIAL and MARKETS (no feed exists: dashes) */
      '<section class="pl sys" aria-label="SYSTEM">' + GL.sys + "<h2>SYSTEM</h2><div class=\"rl\"></div><div class=\"rows\"><p><span>STATUS</span><b class=\"" + (ok === 2 ? "g" : "a") + '">' + st + "</b></p><p><span>PASS</span><b>" + esc(tier || DASH) + "</b></p><p><span>MONEY FEED</span><b>" + (mo ? "OK" : DASH) + "</b></p><p><span>LIST FEED</span><b>" + (lo ? "OK" : DASH) + "</b></p></div>" + nofeed(DASH) + "</section>" +
      '<section class="ct" aria-label="SOCIAL"><div class="st"><i></i></div>' + GL.soc + '<h2>SOCIAL</h2><div class="rl" style="height:1px;background:linear-gradient(90deg,rgba(221,211,158,.5),transparent);margin:.8cqw 0 1cqw"></div><div class="rows"><p><span>FEED</span><b>' + DASH + "</b></p></div>" + nofeed("NO FEED") + "</section>" +
      '<section class="pl mkt" aria-label="MARKETS">' + GL.mkt + "<h2>MARKETS</h2><div class=\"rl\"></div><div class=\"rows\"><p><span>FEED</span><b>" + DASH + "</b></p></div>" + nofeed("NO FEED") + "</section>" +
      /* foreground plates: the feeds that really exist (the list, the Keepers, money today, the clock) */
      '<aside class="fp ul"><h3>NEXUS · THE LIST</h3><p class="nxt">' + (lo ? esc(nx || "Nothing needs you right now.") : DASH) + '</p><div class="two"><div><big>' + (lo ? wk.length : DASH) + "</big><span>WORKERS ON IT</span></div><div><big>" + (lo ? wt.length : DASH) + "</big><span>WAITING ON TONY</span></div></div><div class=\"rows\">" + wt.slice(0, 4).map(function (x) { return "<p><span>ASK</span><b>" + esc(x.plain) + "</b></p>"; }).join("") + "</div></aside>" +
      '<aside class="fp ll"><h3>KEEPERS · OPEN ITEMS</h3><div class="brs">' + (lo ? top.map(function (k) { return "<p><span>" + esc(k) + '</span><u><s style="width:' + Math.round(load[k] / mx * 100) + '%"></s></u><b>' + load[k] + "</b></p>"; }).join("") : '<p><span>NO FEED</span></p>') + "</div></aside>" +
      '<aside class="fp cl" id="npClock"></aside>' +
      '<div class="fp us" aria-hidden="true"><i>' + DASH + "</i><i>" + DASH + "</i><i>" + DASH + "</i><i>" + DASH + "</i></div>" +
      '<div class="fp um" aria-hidden="true"><i>' + DASH + "</i><i>" + DASH + "</i><i>" + DASH + "</i><i>" + DASH + "</i><i>" + DASH + "</i></div>" +
      '<aside class="fp lr"><h3>MONEY · TODAY' + (mo && m.count != null ? " · " + m.count : "") + '</h3><div class="hero" id="nmHero">' + (mo ? usd(shown.money) : "$ —") + '</div><canvas id="nmChart" width="480" height="150"></canvas><div class="rows"><p><span>BEST HOUR</span><b>' + (mo && bi >= 0 ? usd(best) + " · " + (bi % 12 || 12) + (bi < 12 ? "AM" : "PM") : DASH) + "</b></p><p><span>AVG PAYMENT</span><b>" + (mo && m.count ? usd(Math.round(m.cents / m.count)) : DASH) + "</b></p><p><span>HOURS WITH SALES</span><b>" + (mo ? m.hours.filter(function (v) { return v > 0; }).length + " OF 24" : DASH) + "</b></p></div></aside>" +
      '<aside class="fp lc"><span class="cir"><i></i></span><div class="rows" style="flex:1"><p><span>FEEDS</span><b>' + ok + " OF 2</b></p><p><span>UPDATED</span><b>" + (at ? hh(at.getHours()) + ":" + hh(at.getMinutes()) + ":" + hh(at.getSeconds()) : DASH) + "</b></p></div></aside>";
    clock(); chart();
  }
  function clock() {
    var n = new Date(), p = $("#npClock"); if (!p) return;
    p.innerHTML = '<div class="clk">' + String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0") + '<i>' + String(n.getSeconds()).padStart(2, "0") + '</i></div><div class="rows" style="margin-top:.8cqw"><p><span>' + n.toLocaleDateString([], { weekday: "long" }).toUpperCase() + '</span><b>' + n.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }).toUpperCase() + "</b></p></div>";
  }
  var drawT = 0;
  function chart() {
    var c = $("#nmChart"); if (!c) return; var g = c.getContext("2d"), W = c.width, H = c.height, m = D.money; g.clearRect(0, 0, W, H);
    g.strokeStyle = "rgba(156,183,199,.18)"; g.lineWidth = 1; for (var i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke(); }
    if (!(m && m.ok)) { g.fillStyle = "rgba(162,180,201,.55)"; g.font = "12px ui-monospace,Menlo,monospace"; g.fillText("NO MONEY FEED", 12, H / 2); return; }
    var cum = [], s = 0; m.hours.forEach(function (v) { s += v; cum.push(s); }); var mx = Math.max(1, s), nowH = new Date().getHours(), pts = cum.slice(0, nowH + 1), prog = Math.min(1, drawT);
    var X = function (i) { return 8 + i / 23 * (W - 16); }, Y = function (v) { return H - 10 - v / mx * (H - 26); }, last = Math.max(1, Math.floor((pts.length - 1) * prog));
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(123,190,210,.28)"); gr.addColorStop(1, "rgba(123,190,210,0)");
    g.beginPath(); g.moveTo(X(0), H); for (i = 0; i <= last; i++) g.lineTo(X(i), Y(pts[i] || 0)); g.lineTo(X(last), H); g.closePath(); g.fillStyle = gr; g.fill();
    g.beginPath(); for (i = 0; i <= last; i++) { if (i) g.lineTo(X(i), Y(pts[i] || 0)); else g.moveTo(X(i), Y(pts[i] || 0)); } g.strokeStyle = "#7BBED2"; g.lineWidth = 2; g.shadowColor = "#7BBED2"; g.shadowBlur = 4; g.stroke(); g.shadowBlur = 0;
    g.fillStyle = "#E8EDF0"; g.beginPath(); g.arc(X(last), Y(pts[last] || 0), 3.2, 0, 6.3); g.fill();
    g.fillStyle = "rgba(162,180,201,.6)"; g.font = "10px ui-monospace,Menlo,monospace"; ["12A", "6A", "12P", "6P", "11P"].forEach(function (t, k) { g.fillText(t, X([0, 6, 12, 18, 23][k]) - 8, H - 1); });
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
