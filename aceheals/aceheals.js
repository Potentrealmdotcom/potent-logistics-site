/* ACEHEALS room — a room INSIDE the World (no outside link). Scanner = the exact AceHeals engine (engine.js). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, E = window.AceEngine, D = window.AceDisclaimer, WHY = window.AceWhy;
  var CAST = [["Manny", "Manny's World", "#FFFF00", "manny.html"], ["Maverick", "Maverick's World", "#4fd1c5", "maverick.html"], ["Pina", "Meet Pina", "#ff6b35", "#crew"]];
  $("#cast").innerHTML = CAST.map(function (c) { return '<a class="kid" href="' + c[3] + '" style="--c:' + c[2] + '"><div class="face">' + c[0].charAt(0) + "</div><b>" + c[0].toUpperCase() + "</b><span>" + c[1] + "</span></a>"; }).join("");
  var CA = window.AceCast, esc0 = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function rcard(n, line, extra) { return '<article class="rc"' + (n === "Pina" ? ' id="pina"' : "") + "><b>" + esc0(n) + "</b>" + (line ? "<p>" + esc0(line) + "</p>" : "") + (extra || "") + "</article>"; }
  $("#mascots").innerHTML = CA.MASCOTS.map(function (m) { return rcard(m.name, m.line); }).join("");
  $("#crew").innerHTML = CA.CREW.map(function (c) { return rcard(c.name, c.role, (c.catch ? "<q>" + esc0(c.catch) + "</q>" : "") + '<small>Special move: ' + esc0(c.move) + "</small>" + (c.guard ? '<small class="g">' + esc0(c.guard) + "</small>" : "")); }).join("");
  $("#family").innerHTML = CA.FAMILY.map(function (m) { return rcard(m.name, m.line); }).join("") + CA.NAME_ONLY.map(function (n) { return rcard(n, ""); }).join("");
  $("#line").textContent = D.FOOTER_LINE;
  function modal(t, b) { $("#mt").textContent = t; $("#mb").textContent = b; $("#modal").hidden = false; $("#mx").focus(); }
  $("#disc").onclick = function () { modal("Important to Know", D.DISCLAIMER); };
  $("#mx").onclick = function () { $("#modal").hidden = true; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $("#modal").hidden = true; });
  document.querySelectorAll(".rail a").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); var t = document.getElementById(a.getAttribute("data-go") === "parasites" ? "parasites" : a.getAttribute("data-go")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }); });

  var mode = "food", hist = [], cur = null;
  try { hist = JSON.parse(localStorage.getItem("aceheals:scanHistory") || "[]"); } catch (e) { }
  document.querySelectorAll(".mode").forEach(function (b) { b.onclick = function () { mode = b.getAttribute("data-mode"); document.querySelectorAll(".mode").forEach(function (x) { x.classList.toggle("on", x === b); }); if (cur) show(cur); }; });
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function whyHtml(labels) {
    return labels.map(function (l) { var w = E.whyFor(l, WHY); return w ? '<div class="why"><b>' + esc(l) + ".</b> " + esc(w.fact) + (w.book ? "<small>" + esc(w.book) + "</small>" : "") + "</div>" : ""; }).join("");
  }
  function show(r) {
    cur = r; var el = $("#result"), v = E.verdict(r), col = E.scoreColor(r.score), h;
    if (mode === "red") {
      h = '<div class="verdict" style="color:' + (v.pass ? "#2ECC71" : "#e74c3c") + '">' + v.label + "</div><h3>" + esc(r.name) + '</h3><div class="brand">' + esc(r.brand) + '</div><div class="pills">' +
        (r.red.length ? r.red.map(function (f) { return '<span class="pill r">' + esc(f) + "</span>"; }).join("") : '<span class="pill g">No red-flag ingredients found</span>') + "</div>" + whyHtml(r.red);
    } else {
      h = "<h3>" + esc(r.name) + '</h3><div class="brand">' + esc(r.brand) + '</div><div class="big" style="color:' + col + '">' + r.score + ' <small style="font-size:14px;color:var(--m)">Clean Score · ' + E.scoreWords(r.score) + '</small></div><div class="bar"><i style="width:' + r.score + "%;background:" + col + '"></i></div><div class="pills">' +
        (r.flags.length ? r.flags.map(function (f) { return '<span class="pill r">' + esc(f) + "</span>"; }).join("") : '<span class="pill g">No flags</span>') + "</div>" + whyHtml(r.flags);
    }
    if (mode !== "red" && r.score < 70 && window.AceContent) { var cat = String(r.category || "").toLowerCase(), W2 = window.AceContent.SWAPS, key = /cereal/.test(cat) ? "cereal" : /(beverage|drink|soda|juice)/.test(cat) ? "drink" : /(candy|dessert|sweet|cookie|chocolate)/.test(cat) ? "treat" : /snack/.test(cat) ? "snack" : "default"; h += '<div class="why"><b>Cleaner swaps.</b> ' + W2[key].map(esc).join(" · ") + "</div>"; }
    el.innerHTML = h + '<p class="tiny">Our family\'s preference, not medical advice.</p>'; el.hidden = false;
  }
  function paintHist() { $("#history").innerHTML = hist.slice(0, 8).map(function (h, i) { return '<div class="h" data-i="' + i + '"><div class="n" style="color:' + E.scoreColor(h.score) + '">' + h.score + '</div><div style="flex:1"><b>' + esc(h.name) + '</b><div class="tiny">' + esc(h.code) + "</div></div>›</div>"; }).join(""); $("#history").querySelectorAll(".h").forEach(function (n) { n.onclick = function () { show(hist[+n.getAttribute("data-i")]); }; }); }
  async function lookup(c) {
    var bc = String(c || $("#code").value).trim(); if (!bc) return;
    $("#go").disabled = true;
    try { var p = await E.lookupBarcode(bc), r = E.analyze(p, bc); hist = [r].concat(hist).slice(0, 30); try { localStorage.setItem("aceheals:scanHistory", JSON.stringify(hist)); } catch (e) { } show(r); paintHist(); }
    catch (e) { var el = $("#result"); el.hidden = false; el.innerHTML = "<p>" + (e.message === "Not found" ? "Product not found. Try another barcode." : "Could not reach the food database. Check your connection.") + "</p>"; }
    $("#go").disabled = false;
  }
  $("#go").onclick = function () { lookup(); };
  $("#code").addEventListener("keydown", function (e) { if (e.key === "Enter") lookup(); });
  var stream = null;
  function stopCam() { try { stream && stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } stream = null; $("#vid").hidden = true; $("#cam").textContent = "SCAN WITH CAMERA"; }
  $("#cam").onclick = async function () {
    if (stream) { stopCam(); return; }
    if (!("BarcodeDetector" in window)) { var el = $("#result"); el.hidden = false; el.innerHTML = "<p>This browser can't scan. Type the barcode instead.</p>"; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); var v = $("#vid"); v.srcObject = stream; v.hidden = false; await v.play(); $("#cam").textContent = "STOP CAMERA";
      var det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
      (async function tick() { if (!stream) return; try { var found = await det.detect(v); if (found.length) { stopCam(); $("#code").value = found[0].rawValue; lookup(found[0].rawValue); return; } } catch (e) { } requestAnimationFrame(tick); })();
    } catch (e) { var el2 = $("#result"); el2.hidden = false; el2.innerHTML = "<p>Camera blocked. Allow camera access or type the barcode.</p>"; }
  };
  paintHist();
})();
