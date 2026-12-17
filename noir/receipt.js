/* NOIR Receipt Check: the passenger's private upload page. Voluntary. The picture goes up exactly as it is on the phone (no resizing, no edits), the numbers are the ones the passenger confirms,
   and nothing is ever read from a rider app. Consent for dispute use and for marketing are two separate boxes. */
(function () {
  "use strict";
  var API = "/.netlify/functions/noir-receipt", $ = function (s) { return document.querySelector(s); };
  var trip = (new URLSearchParams(location.search).get("t") || ""), up = null, b64 = "", mime = "";
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function msg(el, kind, t) { el.innerHTML = '<div class="msg ' + kind + '"><ul><li>' + esc(t) + "</li></ul></div>"; }
  function post(b) { return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return { ok: false, error: "Something went wrong. Try again." }; }); }).catch(function () { return { ok: false, error: "No connection. Try again." }; }); }
  function stage(n) { [0, 1, 2, 3].forEach(function (i) { $("#rc" + i).hidden = i !== n; }); window.scrollTo(0, 0); }
  if (!/^[a-z0-9]{8,32}$/.test(trip)) { $("#rc0").innerHTML = '<p class="note">This link is not valid. Scan the code on the tablet again.</p>'; return; }
  fetch(API).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok || !j.open) { $("#rc0").innerHTML = '<p class="note">Receipt Check opens soon. Nothing is saved yet.</p>'; return; }
    $("#notice").textContent = j.privacy || ""; $("#retain").textContent = j.retention || ""; $("#tDispute").textContent = j.consent.dispute; $("#tMarketing").textContent = j.consent.marketing; stage(1);
  }).catch(function () { $("#rc0").innerHTML = '<p class="note">Could not reach NOIR. Try again.</p>'; });
  $("#file").addEventListener("change", function () {
    var f = this.files && this.files[0]; $("#up").disabled = true; $("#pv").hidden = true; if (!f) return;
    if (f.size > 4 * 1024 * 1024) return msg($("#m1"), "bad", "That file is over 4 MB. Choose the screenshot itself."); $("#m1").innerHTML = "";
    var rd = new FileReader(); rd.onload = function () { var s = String(rd.result), i = s.indexOf(","); b64 = s.slice(i + 1); mime = f.type; $("#pv").src = s; $("#pv").hidden = false; $("#up").disabled = false; }; rd.readAsDataURL(f);
  });
  $("#up").addEventListener("click", function () {
    var b = $("#up"); b.disabled = true; $("#m1").innerHTML = "";
    post({ action: "upload", website: $("#hp").value, trip: trip, mime: mime, data: b64 }).then(function (j) {
      if (!j.ok) { b.disabled = false; return msg($("#m1"), "bad", j.error || "Could not upload. Try again."); }
      up = { id: j.id, key: j.key }; var d = j.detected; if (d) { $("#nFare").value = d.fare == null ? "" : d.fare; $("#nTip").value = d.tip == null ? "" : d.tip; $("#nTotal").value = d.total == null ? "" : d.total; $("#detNote").hidden = false; } stage(2);
    });
  });
  $("#cf").addEventListener("click", function () {
    var b = $("#cf"); b.disabled = true;
    post({ action: "confirm", id: up.id, key: up.key, fare: $("#nFare").value, tip: $("#nTip").value, total: $("#nTotal").value, weekly: $("#nWeekly").value, consentDispute: $("#cDispute").checked, consentMarketing: $("#cMarketing").checked }).then(function (j) {
      b.disabled = false; if (!j.ok) return msg($("#m2"), "bad", j.error || "Could not save. Try again.");
      var y = j.comparison.you, row = function (k, v) { return v == null ? "" : "<li><b>" + k + "</b><span>$" + Number(v).toFixed(2) + "</span></li>"; };
      $("#cmp").innerHTML = row("FARE", y.fare) + row("TIP", y.tip) + row("TOTAL YOU PAID", y.total) + row("YOUR WEEKLY SPEND", y.weekly) + row("A YEAR AT THAT PACE", j.comparison.perYearAtThatPace) + (j.comparison.state === "set" ? row("NOIR, SAME TRIP", j.comparison.noirEstimate) : "");
      $("#cmpNote").textContent = j.comparison.message || ""; stage(3);
    });
  });
  $("#jgo").addEventListener("click", function () {
    var v = $("#jc").value.trim(), mail = v.indexOf("@") >= 0, b = $("#jgo"); b.disabled = true;
    fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "network", kind: "join", source: "passenger", entry: "RECEIPT_QR", name: $("#jn").value, phone: mail ? "" : v, email: mail ? v : "", pref: "any", consent: $("#jok").checked }) })
      .then(function (r) { return r.json(); }).then(function (j) { b.disabled = false; if (j.ok) msg($("#m3"), "good", j.message || "You're on the list."); else msg($("#m3"), "bad", (j.errors && j.errors[0]) || j.error || "Could not save."); }).catch(function () { b.disabled = false; msg($("#m3"), "bad", "Could not reach NOIR."); });
  });
  $("#del").addEventListener("click", function () {
    post({ action: "delete", id: up.id, key: up.key }).then(function (j) { if (j.ok) { up = null; $("#rc3").innerHTML = '<h2>Deleted</h2><p class="note">Your upload and the numbers you confirmed are removed. Nothing was kept.</p>'; } else msg($("#m3"), "bad", "Could not delete. Try again."); });
  });
})();
