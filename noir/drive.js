/* NOIR driver application. Posts to the NOIR public API; the server validates everything again. Nothing sensitive is collected here. */
(function () {
  "use strict";
  var API = "/.netlify/functions/noir-public";
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function show(kind, lines) { $("#aMsg").innerHTML = '<div class="msg ' + kind + '"><ul>' + [].concat(lines).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>"; }
  var DAYS = [["mon", "MON"], ["tue", "TUE"], ["wed", "WED"], ["thu", "THU"], ["fri", "FRI"], ["sat", "SAT"], ["sun", "SUN"]];
  var WORK = [["airportInterest", "Airport runs"], ["recurringInterest", "Standing routes (same riders)"], ["lateNight", "Late night"], ["seniorHelp", "Door-to-door help for older riders"]];
  function chips(host, list) { $(host).innerHTML = list.map(function (d) { return '<button type="button" class="chip" aria-pressed="false" data-k="' + d[0] + '">' + esc(d[1]) + "</button>"; }).join(""); $(host).addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); }); }
  function on(host) { return [].slice.call(document.querySelectorAll(host + " .chip[aria-pressed=true]")).map(function (c) { return c.dataset.k; }); }
  chips("#aDays", DAYS); chips("#aWork", WORK);
  $("#aGo").addEventListener("click", function () {
    var b = $("#aGo"); b.disabled = true; $("#aMsg").innerHTML = "";
    var work = on("#aWork"), body = { action: "driverapply", website: $("#aHp").value, name: $("#aName").value, phone: $("#aPhone").value, email: $("#aEmail").value, city: $("#aCity").value, zip: $("#aZip").value,
      licenseState: $("#aState").value, yearsDriving: $("#aYears").value === "" ? NaN : +$("#aYears").value, yearsProfessional: $("#aPro").value === "" ? null : +$("#aPro").value,
      vehicle: { year: +$("#cYear").value, make: $("#cMake").value, model: $("#cModel").value, color: $("#cColor").value }, days: on("#aDays"), hours: $("#aHours").value, referral: $("#aRef").value,
      consents: { age18: $("#k1").checked, contact: $("#k2").checked, accurate: $("#k3").checked, contractor: $("#k4").checked } };
    ["airportInterest", "recurringInterest", "lateNight", "seniorHelp"].forEach(function (k) { body[k] = work.indexOf(k) >= 0; });
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return { ok: false }; }); }).then(function (j) {
      b.disabled = false; if (j.ok) { show("good", j.message); } else show("bad", j.errors || [j.error || "Could not send that. Try again."]);
    }).catch(function () { b.disabled = false; show("bad", "Could not send that. Check your connection and try again."); });
  });
})();
