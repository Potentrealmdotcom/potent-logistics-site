/* Owner screen: Receipt & Tip Reconciliation. Rider receipt vs the driver statement you type, for the same trip. Nothing is estimated: a blank stays blank and no difference is shown until both sides exist. */
(function () {
  "use strict";
  var A = function () { return window.NoirAdmin; }, $ = function (s) { return document.querySelector(s); }, M = function (n) { return n == null ? "—" : "$" + Number(n).toFixed(2); };
  var kinds = {};
  function sgn(n) { return n == null ? "not comparable yet" : (n > 0 ? "+" : "") + M(n).replace("$-", "-$"); }
  var STATUS = { waiting_rider_confirm: "WAITING: passenger has not confirmed", waiting_driver_statement: "WAITING: your driver statement", not_comparable: "NOT COMPARABLE: type fare and tip on both sides", matched: "MATCHED", difference: "DIFFERENCE" };
  function trip(t) {
    var e = A().esc, r = t.rider || {}, d = t.driver || {}, id = e(t.trip);
    var h = '<div class="bk" data-trip="' + id + '"><span class="s">' + e(STATUS[t.status] || t.status) + "</span> · " + e(t.day || "") + " · trip " + id + (t.uploads > 1 ? " · " + t.uploads + " uploads (newest shown)" : "") + "<br>" +
      '<span class="sub">Consent: dispute evidence ' + (t.consentDispute ? "YES" : "no") + " · marketing " + (t.consentMarketing ? "YES" : "no") + " · redacted copy " + (t.redacted ? "yes" : "no") + " · " + (t.shareable ? "SHAREABLE (consented + redacted)" : "NOT shareable") + " · purpose " + (t.purposeEnded ? "ENDED (deletable)" : "open (held while needed)") + (t.weekly != null ? " · passenger weekly spend " + M(t.weekly) : "") + "</span>" +
      '<div class="k"><span>Rider receipt (as the passenger confirmed)</span><b>fare ' + M(r.fare) + " · tip " + M(r.tip) + " · total " + M(r.total) + "</b></div>" +
      '<div class="k"><span>Driver statement (as you typed it)</span><b>fare ' + M(d.fare) + " · tip " + M(d.tip) + " · total " + M(d.total) + "</b></div>" +
      '<div class="k"><span>Tip difference (rider − driver)</span><b>' + sgn(t.tipDiff) + "</b></div>" +
      '<div class="k"><span>Fare-to-earnings difference</span><b>' + sgn(t.fareToEarningsDiff) + "</b></div>" +
      '<div class="k"><span>Unresolved tip difference</span><b>' + sgn(t.unresolvedTip) + "</b></div>" +
      '<div class="k"><span>Unresolved fare difference</span><b>' + sgn(t.unresolvedFare) + "</b></div>" +
      (t.survey ? '<div class="k"><span>Tip survey for this ride</span><b>' + e([t.survey.tipMethod, t.survey.appAmount != null ? "app " + M(t.survey.appAmount) : (t.survey.appBand ? "app " + t.survey.appBand : ""), t.survey.cashAmount != null ? "cash " + M(t.survey.cashAmount) : ""].filter(Boolean).join(" · ")) + "</b></div>" : '<div class="k"><span>Tip survey for this ride</span><b>none linked</b></div>') +
      (t.adjustments.length ? "<h3>Payment adjustments</h3>" + t.adjustments.map(function (a) { return '<div class="sub">' + e((kinds[a.kind] || a.kind) + " " + M(a.amount) + (a.note ? " · " + a.note : "")) + "</div>"; }).join("") : "") +
      '<div style="margin-top:8px"><input class="mini" data-f="fare" inputmode="decimal" placeholder="Driver fare" value="' + (d.fare == null ? "" : d.fare) + '"> <input class="mini" data-f="tip" inputmode="decimal" placeholder="Driver tip" value="' + (d.tip == null ? "" : d.tip) + '"> <input class="mini" data-f="total" inputmode="decimal" placeholder="Driver total" value="' + (d.total == null ? "" : d.total) + '"> <button class="mini" data-rc="driver">SAVE DRIVER STATEMENT</button></div>' +
      '<div style="margin-top:6px"><select class="mini" data-f="kind">' + Object.keys(kinds).map(function (k) { return '<option value="' + e(k) + '">' + e(kinds[k]) + "</option>"; }).join("") + '</select> <input class="mini" data-f="amt" inputmode="decimal" placeholder="Amount (negative = taken off)"> <input class="mini" data-f="note" placeholder="Note" maxlength="300"> <button class="mini" data-rc="adjust">ADD ADJUSTMENT</button></div>' +
      '<div style="margin-top:6px"><button class="mini" data-rc="shots">SHOW SCREENSHOTS SIDE BY SIDE</button> <label class="mini">Driver statement screenshot <input type="file" data-up="driver" accept="image/png,image/jpeg,image/webp"></label> <label class="mini">Redacted copy of the rider receipt <input type="file" data-up="redacted" accept="image/png,image/jpeg,image/webp"></label> <button class="mini" data-rc="end">' + (t.purposeEnded ? 'REOPEN (still needed)' : 'MARK PURPOSE ENDED') + '</button> <button class="mini" data-rc="del">DELETE THIS TRIP&rsquo;S EVIDENCE</button></div><div data-shots></div></div>';
    return h;
  }
  window.NoirReceipts = { render: function (rc) {
    $("#rcWarn").hidden = !!(rc && rc.applied); kinds = (rc && rc.kinds) || kinds;
    var ended = rc && rc.trips ? rc.trips.filter(function (x) { return x.purposeEnded; }).length : 0;
    $("#rcView").innerHTML = (ended ? '<div class="k"><span>' + ended + ' trip(s) whose purpose has ended</span><button class="mini" data-rc="purge">DELETE ALL ENDED EVIDENCE</button></div>' : "") + (rc && rc.trips && rc.trips.length ? rc.trips.map(trip).join("") : '<p class="sub">No receipts yet.</p>');
  } };
  function file(input, cb) { var f = input.files && input.files[0]; if (!f) return; if (f.size > 4 * 1024 * 1024) { A().flash("That file is over 4 MB.", 1); return; } var rd = new FileReader(); rd.onload = function () { var s = String(rd.result); cb(s.slice(s.indexOf(",") + 1), f.type); }; rd.readAsDataURL(f); }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-rc]"); if (!b) return;
    if (b.dataset.rc === "purge") { if (window.confirm("Permanently delete the evidence for every trip marked purpose ended? This cannot be undone.")) A().call("POST", { action: "receiptPurge" }).then(function (j) { j.ok ? (A().flash("Deleted " + j.removed + " file(s)."), A().load()) : A().flash("Could not delete.", 1); }); return; }
    var box = b.closest("[data-trip]"), t = box.dataset.trip, f = function (k) { return box.querySelector('[data-f="' + k + '"]').value; };
    if (b.dataset.rc === "driver") A().call("POST", { action: "receiptDriver", trip: t, fare: f("fare"), tip: f("tip"), total: f("total") }).then(function (j) { j.ok ? (A().flash("Driver statement saved."), A().load()) : A().flash(j.error || "Could not save.", 1); });
    if (b.dataset.rc === "adjust") A().call("POST", { action: "receiptAdjust", trip: t, kind: f("kind"), amount: f("amt"), note: f("note") }).then(function (j) { j.ok ? (A().flash("Adjustment added."), A().load()) : A().flash(j.error || "Could not save.", 1); });
    if (b.dataset.rc === "end") A().call("POST", { action: "receiptEnd", trip: t, ended: b.textContent.indexOf("REOPEN") < 0 }).then(function (j) { j.ok ? (A().flash("Saved."), A().load()) : A().flash("Could not save.", 1); });
    if (b.dataset.rc === "shots") A().call("POST", { action: "receiptShot", trip: t }).then(function (j) {
      var img = function (u, l) { return '<div style="flex:1;min-width:0"><div class="sub">' + l + "</div>" + (u ? '<img src="' + A().esc(u) + '" alt="' + l + '" style="width:100%;border:1px solid #444">' : '<div class="sub">none</div>') + "</div>"; };
      box.querySelector("[data-shots]").innerHTML = '<div style="display:flex;gap:10px;margin-top:8px">' + img(j.rider, "Rider receipt (original)") + img(j.driver, "Driver statement") + img(j.redacted, "Redacted copy") + "</div>";
    });
    if (b.dataset.rc === "del" && window.confirm("Permanently delete all uploaded evidence for this trip? This cannot be undone.")) A().call("POST", { action: "receiptDelete", trip: t }).then(function (j) { j.ok ? (A().flash("Deleted."), A().load()) : A().flash("Could not delete.", 1); });
  });
  document.addEventListener("change", function (ev) {
    var u = ev.target.closest("[data-up]"); if (!u) return; var t = u.closest("[data-trip]").dataset.trip;
    file(u, function (data, mime) { A().call("POST", { action: u.dataset.up === "driver" ? "receiptDriverShot" : "receiptRedacted", trip: t, data: data, mime: mime }).then(function (j) { j.ok ? (A().flash("File saved. The original upload is untouched."), A().load()) : A().flash(j.error || "Could not save.", 1); }); });
  });
})();
