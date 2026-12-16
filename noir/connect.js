(function () {
  "use strict";
  function $(s) { return document.querySelector(s); }
  var q = new URLSearchParams(location.search), entry = q.get("e") || "direct", S = q.get("s");
  function sync() { var w = $("#who").value; $("#bizRow").hidden = w !== "restaurant"; $("#refRow").hidden = w !== "referral"; }
  if (S && ["rider", "restaurant", "referral"].indexOf(S) >= 0) $("#who").value = S; if (location.hash === "#restaurants") $("#who").value = "restaurant"; sync();
  $("#who").addEventListener("change", sync);
  $("#toRest").addEventListener("click", function () { $("#who").value = "restaurant"; sync(); $("#join").scrollIntoView({ behavior: "smooth" }); $("#biz").focus(); });
  $("#jf").addEventListener("submit", function (e) {
    e.preventDefault(); var m = $("#jm"); m.className = "msg"; m.textContent = "";
    fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "network", kind: "join", source: $("#who").value, entry: entry, name: $("#nm").value, phone: $("#ph").value, email: $("#em").value, business: $("#biz").value, referredBy: $("#rb").value, consent: $("#cs").checked, website: "" }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        if (j.ok) { m.className = "msg good"; m.textContent = j.message; $("#jf").reset(); sync(); }
        else { m.className = "msg bad"; m.textContent = (j.errors && j.errors[0]) || j.error || "Could not save. Try again."; }
      }).catch(function () { m.className = "msg bad"; m.textContent = "Could not reach NOIR. Try again."; });
  });
  $("#share").addEventListener("click", function () {
    var url = location.origin + "/noir/connect.html?e=link&s=referral#join", d = { title: "NOIR", text: "Book your driver direct with NOIR: locked price, same driver, book ahead.", url: url };
    if (navigator.share) navigator.share(d).catch(function () { }); else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { $("#sm").className = "msg good"; $("#sm").textContent = "Link copied. Send it to one person."; });
  });
})();
