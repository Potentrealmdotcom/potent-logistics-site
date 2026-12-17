/* THE LIST board. Data comes ONLY from the owner-gated function; nothing about the list is in this file or the page. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var cls = function (s) { return "s-" + s.replace(/ /g, "-"); }, tok = "";
  try { var j = JSON.parse(sessionStorage.getItem("pw_pass") || "null"); tok = j && j.tier === "owner" && j.pass || ""; } catch (e) { }
  if (!tok) { $("#gate").hidden = false; return; }
  fetch("/.netlify/functions/the-list", { headers: { Authorization: "Bearer " + tok } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.ok) { $("#gate").hidden = false; return; }
    var items = d.items, st = "ALL", gr = "ALL", q = "";
    $("#overall").hidden = false; $("#board").hidden = false; $("#oDone").textContent = d.summary.done; $("#oTot").textContent = d.summary.total;
    setTimeout(function () { $("#oFill").style.width = Math.round(100 * d.summary.done / d.summary.total) + "%"; }, 80);
    $("#oCounts").innerHTML = d.statuses.map(function (s) { return "<span><b>" + d.summary.counts[s] + "</b> " + s + "</span>"; }).join("");
    $("#upd").textContent = "Updated " + d.updated;
    var groups = []; items.forEach(function (i) { var k = i.group; if (groups.indexOf(k) < 0) groups.push(k); });
    var gname = {}; items.forEach(function (i) { gname[i.group] = (i.part === 2 ? "BUILDS · " : "BACK END · ") + i.groupName; });
    function chips() {
      $("#stChips").innerHTML = ["ALL"].concat(d.statuses).map(function (s) { return '<button class="' + (s === st ? "on" : "") + '" data-s="' + esc(s) + '">' + esc(s) + "</button>"; }).join("");
      $("#grChips").innerHTML = ["ALL"].concat(groups).map(function (g) { return '<button class="' + (g === gr ? "on" : "") + '" data-g="' + esc(g) + '">' + (g === "ALL" ? "ALL" : esc(g.length === 1 ? g : g)) + "</button>"; }).join("");
    }
    function draw() {
      var shown = items.filter(function (i) { return (st === "ALL" || i.status === st) && (gr === "ALL" || i.group === gr) && (!q || (i.name + " " + i.plain).toLowerCase().indexOf(q) >= 0); }), h = "", last = "";
      shown.forEach(function (i) {
        if (i.group !== last) { h += '<div class="gh">' + esc(gname[i.group]) + "</div>"; last = i.group; }
        h += '<div class="row ' + cls(i.status) + '" data-id="' + esc(i.id) + '"><div class="n"><b>' + esc(i.name) + '</b><span class="id">' + esc(i.id.indexOf("P3-") === 0 ? "" : i.id) + "</span></div><p>" + esc(i.plain) + '</p><div class="sbar"><div class="bar"><i></i></div><div class="lab">' + esc(i.status) + '</div></div><div class="more">' + (i.detail ? esc(i.detail) + "<small>" : "<small style=\"margin-top:0\">") + "Record: " + esc(i.source) + "</small></div></div>";
      });
      $("#rows").innerHTML = h || '<p class="tiny">Nothing here.</p>';
      document.querySelectorAll(".row").forEach(function (r) { r.onclick = function () { r.classList.toggle("open"); }; });
    }
    $("#stChips").addEventListener("click", function (e) { var s = e.target.getAttribute && e.target.getAttribute("data-s"); if (s) { st = s; chips(); draw(); } });
    $("#grChips").addEventListener("click", function (e) { var g = e.target.getAttribute && e.target.getAttribute("data-g"); if (g) { gr = g; chips(); draw(); } });
    $("#q").addEventListener("input", function () { q = $("#q").value.trim().toLowerCase(); draw(); });
    chips(); draw();
  }).catch(function () { $("#gate").hidden = false; });
})();
