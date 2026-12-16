/* NOIR Passenger Mode: voluntary, anonymous tip survey. One dismissible tile; never blocks the ride.
   Nothing here can identify a passenger: no name, phone, contact, or account. The only link between answers is a random token made up for this one ride. */
(function () {
  "use strict";
  var tile = document.getElementById("survey"); if (!tile) return;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rnd() { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (x) { return (x % 36).toString(36); }).join(""); }
  var cat = null, A = {}, step = "q1", token = "", gone = false, sent = false;
  function store(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { } }
  function load(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function newRide() { token = rnd(); A = {}; step = "q1"; gone = false; sent = false; store("noirRide", token); store("noirRideGone", null); }
  token = load("noirRide") || ""; if (!/^[a-z0-9]{8,32}$/.test(token)) newRide(); gone = load("noirRideGone") === "1";
  function pickQ() { var h = 0; for (var i = 0; i < token.length; i++) h = (h * 31 + token.charCodeAt(i)) >>> 0; return cat.questions[h % cat.questions.length]; }
  function send() {
    if (sent) return; if (!A.method && !A.qa) return; sent = true;
    var b = { action: "survey", ride: token, method: A.method, appBand: A.appBand, appAmount: A.appAmount, cashBand: A.cashBand, cashAmount: A.cashAmount, q: A.q, qa: A.qa };
    try { fetch("/.netlify/functions/noir-public", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b), keepalive: true }); } catch (e) { }
  }
  function next(from) {
    var m = A.method;
    if (from === "q1") step = (m === "app" || m === "both") ? "q2" : m === "cash" ? "q3" : "q4";
    else if (from === "q2") step = m === "both" ? "q3" : "q4"; else if (from === "q3") step = "q4"; else { send(); step = "thanks"; }
    draw();
  }
  function hide() { send(); gone = true; store("noirRideGone", "1"); draw(); }
  function amountStep(kind, title) {
    var bands = Object.keys(cat.bands).map(function (k) { return '<button type="button" class="chip" data-band="' + k + '">' + esc(cat.bands[k]) + "</button>"; }).join("");
    return "<p class=\"note\">" + title + '</p><div class="chips">' + bands + '</div><div class="row2"><input id="svAmt" inputmode="decimal" placeholder="Or type the amount, e.g. 5" aria-label="Amount in dollars" style="min-height:48px;flex:1;background:#0b0b0b;color:#fff;border:1px solid var(--gold-dim);border-radius:10px;padding:0 12px"><button type="button" class="chip" data-amt="1">OK</button></div>';
  }
  function draw() {
    if (!cat) return;
    var ec = document.getElementById("endcard"); if (ec) ec.hidden = !(gone || step === "thanks");
    if (gone) { tile.hidden = true; return; } tile.hidden = false; var h = "";
    var head = '<div class="row2"><h2 style="margin:0">Quick questions (optional)</h2><button type="button" class="chip" data-hide="1" aria-label="Hide these questions">HIDE</button></div>';
    var body = "";
    if (step === "q1") body = '<p class="note">' + esc(cat.intro) + '</p><p class="note"><b>Did you tip your driver on this ride?</b></p><div class="chips">' + Object.keys(cat.methods).map(function (k) { return '<button type="button" class="chip" data-m="' + k + '">' + esc(cat.methods[k]) + "</button>"; }).join("") + "</div>";
    else if (step === "q2") body = amountStep("app", "<b>How much did you tip in the app?</b>");
    else if (step === "q3") body = amountStep("cash", "<b>How much did you tip in cash?</b>");
    else if (step === "q4") { var q = pickQ(); body = '<p class="note"><b>' + esc(q.text) + '</b></p><div class="chips">' + Object.keys(q.options).map(function (k) { return '<button type="button" class="chip" data-qa="' + k + '" data-q="' + esc(q.id) + '">' + esc(q.options[k]) + "</button>"; }).join("") + "</div>"; }
    else body = '<p class="note"><b>Thank you.</b> Nothing about you was collected.</p>';
    var skip = (step !== "thanks") ? '<div class="row2"><button type="button" class="chip" data-skip="1">SKIP</button></div>' : "";
    tile.innerHTML = head + body + skip;
  }
  tile.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) return;
    if (t.dataset.hide) return hide();
    if (t.dataset.skip) { if (step === "q4") { send(); step = "thanks"; draw(); } else next(step); return; }
    if (t.dataset.m) { A.method = t.dataset.m; return next("q1"); }
    if (t.dataset.band) { var k = step === "q2" ? "app" : "cash"; A[k + "Band"] = t.dataset.band; return next(step); }
    if (t.dataset.amt) { var v = parseFloat(String(document.getElementById("svAmt").value).replace(/[^0-9.]/g, "")); if (!isFinite(v) || v < 0 || v > 500) { document.getElementById("svAmt").value = ""; return; } var k2 = step === "q2" ? "app" : "cash"; A[k2 + "Amount"] = v; return next(step); }
    if (t.dataset.qa) { A.q = t.dataset.q; A.qa = t.dataset.qa; send(); step = "thanks"; draw(); }
  });
  var nr = document.getElementById("nextRide"); if (nr) nr.addEventListener("click", function () { send(); newRide(); draw(); });
  window.addEventListener("pagehide", function () { send(); });
  fetch("/.netlify/functions/noir-public").then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.survey) throw 0; cat = j.survey; draw(); }).catch(function () { tile.hidden = true; var ec = document.getElementById("endcard"); if (ec) ec.hidden = false; });
})();
