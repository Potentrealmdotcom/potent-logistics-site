/* MEMBERS. Data comes only from the pass-gated function; nothing about any member is in this file or the page. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var tok = ""; try { var j = JSON.parse(sessionStorage.getItem("pw_pass") || "null"); tok = j && j.pass || ""; } catch (e) { }
  if (!tok) { $("#gate").hidden = false; return; }
  var v = $("#view"), cache = null;
  function api(q) { return fetch("/.netlify/functions/world-members" + q, { headers: { Authorization: "Bearer " + tok } }).then(function (r) { return r.ok ? r.json() : null; }); }
  function day(d) { return d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }) : "not held"; }
  function row(m) { return '<div class="m" data-n="' + m.no + '"><div class="no">' + esc(m.no_label) + "</div><div><b>" + esc(m.name) + "</b><span>since " + esc(day(m.started_at)) + '</span></div><div class="rk">' + esc(m.rank || "") + "</div></div>"; }
  function list(q) {
    var l = cache.members.filter(function (m) { return !q || (m.name + " " + m.no_label + " " + (m.rank || "")).toLowerCase().indexOf(q) >= 0; });
    $("#rows").innerHTML = l.map(row).join("") || '<p class="empty">No match.</p>';
  }
  function home() {
    v.hidden = false;
    if (!cache.registry) { v.innerHTML = '<p class="empty">The member registry is not set up yet. Nothing is shown rather than anything invented.</p>'; return; }
    v.innerHTML = '<input id="q" class="q" placeholder="Search members" aria-label="Search members" /><div id="rows"></div>'; list("");
    $("#q").oninput = function () { list(this.value.trim().toLowerCase()); };
  }
  function nodes(l) { return l.length ? "<ul>" + l.map(function (k) { return '<li><a data-n="' + k.no + '">' + esc(("000" + k.no).slice(-3) + " · " + k.name) + "</a>" + nodes(k.kids) + "</li>"; }).join("") + "</ul>" : ""; }
  function profile(no) {
    api("?no=" + no).then(function (d) {
      if (!d || !d.ok) { v.innerHTML = '<button class="back" id="bk">‹ MEMBERS</button><p class="empty">Not found.</p>'; $("#bk").onclick = home; return; }
      var m = d.member, t = d.tree;
      v.innerHTML = '<button class="back" id="bk">‹ MEMBERS</button>' +
        '<div class="card"><div class="no">' + esc(m.no_label) + '</div><h2 class="who">' + esc(m.name) + '</h2><div class="sub">Member since ' + esc(day(m.started_at)) + "</div>" +
        '<div class="stats"><div><b>' + esc(m.rank || "—") + "</b><span>RANK</span></div><div><b>" + d.purchases.length + "</b><span>BOUGHT</span></div><div><b>" + d.trades.length + "</b><span>TRADES</span></div></div></div>" +
        '<div class="card"><h4>WHAT THEY\'VE BOUGHT</h4>' + (d.purchases.map(function (p) { return '<div class="li"><span>' + esc(p.what) + (p.edition ? " · " + esc(p.edition) : "") + "</span><small>" + esc(day(p.when)) + "</small></div>"; }).join("") || '<p class="sub">Nothing on record.</p>') + "</div>" +
        '<div class="card"><h4>WHAT THEY\'VE TRADED</h4>' + (d.trades.map(function (p) { return '<div class="li"><span><span class="tag">' + esc(p.kind) + "</span>" + esc(p.what) + "</span><small>" + esc(day(p.when)) + "</small></div>"; }).join("") || '<p class="sub">No trades on record.</p>') + "</div>" +
        '<div class="card tr"><h4>FAMILY TREE</h4>' + (t.above.length ? '<div class="sub">Brought in through</div><ul>' + t.above.map(function (a) { return '<li><a data-n="' + a.no + '">' + esc(("000" + a.no).slice(-3) + " · " + a.name) + "</a></li>"; }).join("") + "</ul>" : '<div class="sub">At the root of the tree.</div>') +
        '<ul><li class="me">' + esc(m.no_label + " · " + m.name) + (t.below.length ? nodes(t.below) : "") + "</li></ul>" + '<div class="sub">' + t.descendants + " below them</div></div>" +
        (d.missing.length ? '<div class="miss">Not on record yet:<br>' + d.missing.map(esc).join("<br>") + "</div>" : "");
      $("#bk").onclick = home; window.scrollTo(0, 0);
    });
  }
  document.addEventListener("click", function (e) { var n = e.target.closest && e.target.closest("[data-n]"); if (n) profile(n.getAttribute("data-n")); });
  api("").then(function (d) { if (!d || !d.ok) { $("#gate").hidden = false; return; } cache = d; home(); }).catch(function () { $("#gate").hidden = false; });
})();
