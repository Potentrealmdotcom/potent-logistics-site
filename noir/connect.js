(function () {
  "use strict";
  function $(s) { return document.querySelector(s); }
  var LAUNCHED = false;     // flips to true only when NOIR is licensed and insured: then BOOK WITH TONY opens the booking calendar
  var q = new URLSearchParams(location.search), entry = q.get("e") || "ORGANIC", S = q.get("s");
  if (LAUNCHED) $("#bookBtn").setAttribute("href", "/noir/?e=" + encodeURIComponent(entry));
  function sync() { $("#bizRow").hidden = $("#who").value !== "restaurant"; }
  if (S && ["passenger", "restaurant", "referral_partner"].indexOf(S) >= 0) $("#who").value = S; if (location.hash === "#restaurants") $("#who").value = "restaurant"; sync();
  $("#who").addEventListener("change", sync);
  function post(b) { return fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
  function say(el, j, okMsg) { el.className = "msg " + (j.ok ? "good" : "bad"); el.textContent = j.ok ? (j.message || okMsg) : (j.errors && j.errors[0]) || j.error || "Could not save. Try again."; }
  $("#toRest").addEventListener("click", function () { $("#who").value = "restaurant"; sync(); $("#join").scrollIntoView({ behavior: "smooth" }); $("#biz").focus(); });
  $("#jf").addEventListener("submit", function (e) {
    e.preventDefault(); var m = $("#jm"); m.className = "msg"; m.textContent = "";
    post({ action: "network", kind: "join", source: $("#who").value, entry: entry, name: $("#nm").value, phone: $("#ph").value, email: $("#em").value, business: $("#biz").value, neighborhood: $("#nb").value, demo: $("#demo").checked, pref: $("#pf").value, referredBy: $("#rb").value, consent: $("#cs").checked })
      .then(function (j) { say(m, j); if (j.ok) { $("#jf").reset(); sync(); } }).catch(function () { say(m, { ok: false, error: "Could not reach NOIR. Try again." }); });
  });
  $("#rmOpen").addEventListener("click", function () { $("#rf").hidden = !$("#rf").hidden; });
  $("#rf").addEventListener("submit", function (e) {
    e.preventDefault(); var v = $("#rp").value.trim(), isMail = v.indexOf("@") >= 0;
    post({ action: "network", kind: "optout", email: isMail ? v : "", phone: isMail ? "" : v }).then(function (j) { say($("#rm"), j); }).catch(function () { say($("#rm"), { ok: false, error: "Could not reach NOIR. Try again." }); });
  });
  $("#share").addEventListener("click", function () {
    var url = location.origin + "/noir/connect.html?e=DIRECT_REFERRAL#join", d = { title: "NOIR", text: "Book your driver direct with NOIR: same driver, locked-in price, your schedule.", url: url };
    if (navigator.share) navigator.share(d).catch(function () { }); else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { $("#sm").className = "msg good"; $("#sm").textContent = "Link copied. Send it to one person."; });
  });
})();
