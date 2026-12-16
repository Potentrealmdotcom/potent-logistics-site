/* NOIR networking: counts a landing on Tony's own page (no personal data). Entry comes from the link Tony put on the Dot profile or the car QR (?e=dot|qr|link). Once per visit. */
(function () {
  try {
    var q = new URLSearchParams(location.search), e = q.get("e") || "", s = q.get("s") || ""; if (!e && !s && !(document.currentScript && document.currentScript.dataset.always)) return;   // tags: DOT_NFC, PASSENGER_QR, RESTAURANT_CARD, DIRECT_REFERRAL; no tag counts as ORGANIC on the connect page
    if (sessionStorage.getItem("noirNetVisit")) return; sessionStorage.setItem("noirNetVisit", "1");
    fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "network", kind: "visit", entry: e, source: s }), keepalive: true });
  } catch (x) { }
})();
