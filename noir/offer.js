(function () {
  "use strict"; var $ = function (s) { return document.querySelector(s); }, E = window.NoirOffer, KEYS = ["hourlyTarget", "minPerMile", "maxPickupMi", "warnPickupMi", "warnUnpaidPct", "costPerMile"], IN = ["payout", "pickupMi", "tripMi", "pickupMin", "tripMin"];
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var saved = {}; try { saved = JSON.parse(localStorage.getItem("noirRules") || "{}") || {}; } catch (e) { }
  KEYS.forEach(function (k) { var v = saved[k] != null ? saved[k] : E.DEFAULTS[k]; $("#" + k).value = v == null ? "" : v; });
  function rules() { var r = {}; KEYS.forEach(function (k) { var v = $("#" + k).value.trim(); r[k] = v === "" ? (k === "costPerMile" ? null : E.DEFAULTS[k]) : +v; }); return r; }
  function show() {
    var r = rules(); try { localStorage.setItem("noirRules", JSON.stringify(r)); } catch (e) { }
    var o = { source: "external", service: $("#service").value, zone: $("#zone").value || null, conflict: !!$("#conflict").value }; IN.forEach(function (k) { o[k] = $("#" + k).value; });
    var a = E.analyze(o, r), cls = a.verdict === "Meets floor" ? "good" : a.verdict === "Caution" || a.verdict === "Insufficient data" ? "warn" : "bad", $$ = function (n) { return n == null ? "not enough data" : "$" + n.toFixed(2); };
    $("#res").innerHTML = '<h2>VERDICT</h2><div class="v ' + cls + '">' + esc(a.verdict.toUpperCase()) + '</div><p>' + esc(a.explain) + "</p>" +
      [["Committed miles", a.committedMiles == null ? "not enough data" : a.committedMiles], ["Committed minutes", a.committedMinutes == null ? "not given" : a.committedMinutes], ["Pay per committed mile", $$(a.perMile)], ["Pay per hour", $$(a.perHour)], ["Unpaid pickup share", a.unpaidPickupPct == null ? "not given" : a.unpaidPickupPct + "%"], ["Longest it can take and still reach your target", a.maxMinutesForTarget == null ? "n/a" : a.maxMinutesForTarget + " min"], ["Profit after vehicle costs", a.contribution == null ? "not set (no cost per mile)" : $$(a.contribution)]].map(function (x) { return '<div class="row"><span>' + x[0] + "</span><b>" + esc(x[1]) + "</b></div>"; }).join("");
  }
  document.addEventListener("input", show); show();
})();
