/* BILLS. Every card comes from the owner-pass-gated function; nothing about any bill is in this file or the page. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var tok = ""; try { var j = JSON.parse(sessionStorage.getItem("pw_pass") || "null"); tok = j && j.pass || ""; } catch (e) { }
  if (!tok) { $("#gate").hidden = false; return; }
  var v = $("#view"), cards = [], month = "", editing = null, err = "", sureRm = false;
  function api(body) {
    return fetch("/.netlify/functions/owner-bills", { method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; });
  }
  function ord(n) { var s = ["th", "st", "nd", "rd"], x = n % 100; return n + (s[(x - 20) % 10] || s[x] || s[0]); }
  function money(c) { return c == null ? "—" : "$" + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function dueText(c) { if (c.nothingDue) return "Last payment: " + (c.lastDay ? ord(c.lastDay) : "—") + (c.lastCents != null ? " — " + money(c.lastCents).replace(".00", "") : "") + " · nothing due"; return c.dueDay ? (c.approx ? "around the " : "due the ") + ord(c.dueDay) : "no due date yet"; }
  function initials(n) { var w = n.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean); return ((w[0] || "?")[0] + (w[1] ? w[1][0] : "")).toUpperCase(); }
  function logo(c) {
    var m = '<div class="logo mono" aria-hidden="true">' + esc(initials(c.name)) + "</div>";
    return c.logo ? '<div class="logo"><img src="' + esc(c.logo) + '" alt="' + esc(c.name) + ' logo" data-mono="' + esc(initials(c.name)) + '"></div>' : m;
  }
  function mark(c) { return c.nothingDue ? ["NOTHING DUE", "wait"] : c.waiting ? ["WAITING NOW", "wait"] : c.paid ? ["PAID", "paid"] : ["NOT PAID", ""]; }
  function render() {
    var unpaid = cards.filter(function (c) { return !c.waiting && !c.nothingDue && !c.paid && c.amountCents != null; }).reduce(function (s, c) { return s + c.amountCents; }, 0);
    var h = '<div class="sum">Still to pay this month: <em>' + money(unpaid) + "</em></div>";
    cards.forEach(function (c, i) {
      var m = mark(c);
      h += '<div class="row" data-i="' + i + '">' + logo(c) + '<div class="nm" data-edit="' + i + '"><b>' + esc(c.name) + "</b><span>" + esc(dueText(c)) + "</span>" + (c.note ? "<small>" + esc(c.note) + "</small>" : "") + '</div><div class="amt">' + (c.nothingDue ? "—" : money(c.amountCents)) + '</div><button class="mark ' + m[1] + '" data-flip="' + i + '" aria-label="' + esc(c.name) + ": " + m[0] + '. Tap to change.">' + m[0] + "</button></div>";
    });
    if (editing === null) h += '<button class="add" id="add">+ ADD A CARD</button><p class="note">Tap a name to change it. Tap the mark to flip PAID / NOT PAID.</p>';
    v.innerHTML = (editing !== null ? form() : "") + h; v.hidden = false; wire();
  }
  function form() {
    var c = editing === -1 ? { name: "", dueDay: null, approx: false, note: "", amountCents: null, waiting: false, logo: "" } : cards[editing];
    return '<div class="form"><label for="fn">CARD NAME</label><input id="fn" type="text" maxlength="60" value="' + esc(c.name) + '">' +
      '<label for="fd">DUE DAY OF THE MONTH (1 TO 31)</label><input id="fd" type="number" min="1" max="31" inputmode="numeric" value="' + (c.dueDay || "") + '">' +
      '<label class="chk"><input id="fa" type="checkbox"' + (c.approx ? " checked" : "") + '> Around that day (not exact)</label>' +
      '<label for="fm">AMOUNT ($)</label><input id="fm" type="text" inputmode="decimal" placeholder="blank = no amount yet" value="' + (c.amountCents == null ? "" : (c.amountCents / 100).toFixed(2)) + '">' +
      '<label class="chk"><input id="fz" type="checkbox"' + (c.nothingDue ? " checked" : "") + '> Nothing due right now</label>' +
      '<label for="fk">LAST PAYMENT DAY (OPTIONAL)</label><input id="fk" type="number" min="1" max="31" inputmode="numeric" value="' + (c.lastDay || "") + '">' +
      '<label for="fq">LAST PAYMENT AMOUNT ($, OPTIONAL)</label><input id="fq" type="text" inputmode="decimal" value="' + (c.lastCents == null ? "" : (c.lastCents / 100).toFixed(2)) + '">' +
      '<label for="fo">NOTE (OPTIONAL)</label><input id="fo" type="text" maxlength="60" value="' + esc(c.note) + '">' +
      '<label class="chk"><input id="fw" type="checkbox"' + (c.waiting ? " checked" : "") + '> Waiting now (no amount or date yet)</label>' +
      '<label for="fl">LOGO LINK (OPTIONAL)</label><input id="fl" type="text" maxlength="300" value="' + esc(c.logo) + '">' +
      (err ? '<div class="err">' + esc(err) + "</div>" : "") +
      '<div class="btns"><button class="go" id="sv">SAVE</button><button id="cx">CANCEL</button>' + (editing === -1 ? "" : '<button class="rm' + (sureRm ? " sure" : "") + '" id="rm">' + (sureRm ? "TAP AGAIN TO REMOVE" : "REMOVE") + "</button>") + "</div></div>";
  }
  function save(next, done) {
    api({ cards: next }).then(function (d) {
      if (!d || !d.ok) { err = (d && d.error) || "Could not save. Nothing was changed."; return done(false); }
      cards = d.cards; month = d.month; err = ""; done(true);
    });
  }
  function wire() {
    Array.prototype.forEach.call(v.querySelectorAll("img[data-mono]"), function (im) {
      im.onerror = function () { var d = document.createElement("div"); d.className = "logo mono"; d.setAttribute("aria-hidden", "true"); d.textContent = im.getAttribute("data-mono"); im.parentNode.replaceWith(d); };
    });
    Array.prototype.forEach.call(v.querySelectorAll("[data-flip]"), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute("data-flip"), c = cards[i]; if (c.nothingDue) return; var  next = JSON.parse(JSON.stringify(cards)), n = next[i];
        if (c.waiting) { n.waiting = false; n.paidMonth = ""; } else n.paidMonth = c.paid ? "" : month;
        b.disabled = true; save(next, function (ok) { render(); if (!ok) { alert_(err); } });
      };
    });
    Array.prototype.forEach.call(v.querySelectorAll("[data-edit]"), function (n) { n.onclick = function () { editing = +n.getAttribute("data-edit"); err = ""; sureRm = false; render(); window.scrollTo(0, 0); }; });
    var a = $("#add"); if (a) a.onclick = function () { editing = -1; err = ""; sureRm = false; render(); window.scrollTo(0, 0); };
    var cx = $("#cx"); if (cx) cx.onclick = function () { editing = null; err = ""; render(); };
    var rm = $("#rm"); if (rm) rm.onclick = function () {
      if (!sureRm) { sureRm = true; render(); return; }
      var next = cards.filter(function (_, i) { return i !== editing; }); save(next, function (ok) { if (ok) { editing = null; sureRm = false; } render(); });
    };
    var sv = $("#sv"); if (sv) sv.onclick = function () {
      var name = $("#fn").value.trim(); if (!name) { err = "Give the card a name."; render(); return; }
      var dd = $("#fd").value.trim(), day = dd === "" ? null : parseInt(dd, 10); if (day !== null && !(day >= 1 && day <= 31)) { err = "Due day must be 1 to 31."; render(); return; }
      var ms = $("#fm").value.replace(/[$,\s]/g, ""), cents = null;
      if (ms !== "") { if (!/^\d+(\.\d{1,2})?$/.test(ms)) { err = "Amount looks wrong. Example: 25.00"; render(); return; } cents = Math.round(parseFloat(ms) * 100); }
      var ks = $("#fk").value.trim(), lday = ks === "" ? null : parseInt(ks, 10); if (lday !== null && !(lday >= 1 && lday <= 31)) { err = "Last payment day must be 1 to 31."; render(); return; }
      var qs = $("#fq").value.replace(/[$,\s]/g, ""), lcents = null; if (qs !== "") { if (!/^\d+(\.\d{1,2})?$/.test(qs)) { err = "Last payment amount looks wrong. Example: 88.00"; render(); return; } lcents = Math.round(parseFloat(qs) * 100); }
      var old = editing === -1 ? {} : cards[editing];
      var c = { id: old.id || "", name: name, dueDay: day, approx: $("#fa").checked, note: $("#fo").value.trim(), amountCents: cents, paidMonth: old.paidMonth || "", waiting: $("#fw").checked, nothingDue: $("#fz").checked, lastDay: lday, lastCents: lcents, logo: $("#fl").value.trim() };
      var next = JSON.parse(JSON.stringify(cards)); if (editing === -1) next.push(c); else next[editing] = c;
      save(next, function (ok) { if (ok) editing = null; render(); });
    };
  }
  function alert_(m) { var p = document.createElement("div"); p.className = "err"; p.textContent = m; v.insertBefore(p, v.firstChild); }
  api().then(function (d) {
    if (!d || !d.ok) { v.hidden = false; v.innerHTML = '<p class="empty">Could not open the bills. Enter through the World door again.</p>'; return; }
    cards = d.cards; month = d.month; render();
  });
})();
