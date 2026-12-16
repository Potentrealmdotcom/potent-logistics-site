/* Passenger Mode end screen. Everything a passenger types on this tablet lives in this page only. FINISH SESSION clears it all and starts fresh.
   ƏLEVATE speaks one optional farewell, once, when the passenger taps FINISH SESSION (not on "Finish silently"). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }; if (!$("#endcard")) return;
  var FAREWELL = "Thank you for riding with Tony. If you enjoyed your experience, you can save his contact or join NOIR's early access list. Thank you, and have a great day.", spoke = false;
  $("#eaOpen").addEventListener("click", function () { $("#eaForm").hidden = !$("#eaForm").hidden; });
  $("#eaForm").addEventListener("submit", function (e) {
    e.preventDefault(); var v = $("#eaContact").value.trim(), mail = v.indexOf("@") >= 0, m = $("#eaMsg");
    fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "network", kind: "join", source: "passenger", entry: "PASSENGER_QR", name: $("#eaName").value, phone: mail ? "" : v, email: mail ? v : "", pref: "any", consent: $("#eaOk").checked }) })
      .then(function (r) { return r.json(); }).then(function (j) { m.textContent = j.ok ? "You're on the list. Thank you." : ((j.errors && j.errors[0]) || j.error || "Could not save."); if (j.ok) { $("#eaName").value = ""; $("#eaContact").value = ""; $("#eaOk").checked = false; } })
      .catch(function () { m.textContent = "Could not reach NOIR."; });
  });
  function clearAll() {
    ["noirCabin", "noirRide", "noirRideGone", "noirNetVisit"].forEach(function (k) { try { sessionStorage.removeItem(k); } catch (e) { } });
    ["#eaName", "#eaContact"].forEach(function (s) { $(s).value = ""; }); $("#eaOk").checked = false;
    location.reload();       // a fresh screen: no choices, no answers, no typed details
  }
  function finish(speak) {
    if (speak && !spoke && "speechSynthesis" in window) { spoke = true; try { var u = new SpeechSynthesisUtterance(FAREWELL); u.rate = .95; u.onend = clearAll; u.onerror = clearAll; speechSynthesis.speak(u); setTimeout(clearAll, 20000); return; } catch (e) { } }
    clearAll();
  }
  $("#finish").addEventListener("click", function () { finish(true); });
  $("#finishQuiet").addEventListener("click", function () { finish(false); });
})();
