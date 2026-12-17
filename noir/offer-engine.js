/* NOIR driver engines from the Round 6 spec (ChatGPT, Dec 16 2026): the profitability engine (section 5), the fare reconciliation (section 16),
   the schedule block (section 13) and the package scan check (section 15). Pure functions, no network.
   Every number marked PROPOSED in the spec is a SETTING (DEFAULTS), never hard-coded in the logic. Nothing here guesses a missing input: it says "not enough data". */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.NoirOffer = f(); })(this, function () {
  "use strict";
  var r2 = function (x) { return Math.round(x * 100) / 100; }, r1 = function (x) { return Math.round(x * 10) / 10; }, num = function (v) { return v === "" || v == null ? null : (isFinite(+v) ? +v : null); };
  // Tony's standing rules (section 6). LOCKED: hourlyTarget 35, cashBase 2.50, dayGoal 350, weekGoal 2500-3000. PROPOSED (configurable): minPerMile 1.50, maxPickupMi 5, unpaid warning 3 mi / 35%.
  var DEFAULTS = { hourlyTarget: 35, minPerMile: 1.5, maxPickupMi: 5, warnPickupMi: 3, warnUnpaidPct: 35, minRating: null, serviceOn: { ride: true, package: true, food: false, pet: true, reservation: true }, outsideZone: "block", costPerMile: null /* variable vehicle cost per mile: Tony's cost profile; null = unknown, so no contribution is ever computed */ };
  function settings(o) { var s = Object.assign({}, DEFAULTS, o || {}); s.serviceOn = Object.assign({}, DEFAULTS.serviceOn, (o || {}).serviceOn || {}); return s; }
  // offer: { service, payout (guaranteed, before tips), pickupMi, tripMi, repositionMi, pickupMin, waitMin, tripMin, repositionMin, zone: "in"|"out"|"uncertain"|null, conflict, rating, source: "native"|"external", unreliable }
  function analyze(offer, opts) {
    var o = offer || {}, S = settings(opts), pay = num(o.payout), pm = num(o.pickupMi), tm = num(o.tripMi), rm = num(o.repositionMi) || 0;
    var mins = [num(o.pickupMin), num(o.waitMin) || 0, num(o.tripMin), num(o.repositionMin) || 0], haveTime = num(o.pickupMin) != null && num(o.tripMin) != null;
    var out = { payout: pay, reasons: [], notes: [] };
    var committedMi = (pm != null && tm != null) ? pm + tm + rm : (tm != null && pm == null ? tm + rm : null);       // a trip with no pickup figure counts the trip miles only ("per reported mile")
    var committedMin = haveTime ? mins[0] + mins[1] + mins[2] + mins[3] : null;
    out.committedMiles = committedMi != null ? r2(committedMi) : null; out.committedMinutes = committedMin != null ? r1(committedMin) : null;
    out.perMile = pay != null && committedMi > 0 ? r2(pay / committedMi) : null;
    out.perMileExact = pay != null && committedMi > 0 ? pay / committedMi : null;
    out.perHour = pay != null && committedMin > 0 ? r2(pay / committedMin * 60) : null;
    out.perPassengerMile = pay != null && tm > 0 ? r2(pay / tm) : null;
    out.unpaidPickupPct = pm != null && committedMi > 0 ? r1(pm / committedMi * 100) : null;
    out.maxMinutesForTarget = pay != null && pay > 0 ? r1(pay / S.hourlyTarget * 60) : null;      // longest the whole job may take and still reach the hourly target, before expenses
    // contribution only with a cost profile AND mileage; never a guess
    out.contribution = (pay != null && committedMi != null && S.costPerMile != null) ? r2(pay - committedMi * S.costPerMile) : null;
    out.contributionPerHour = out.contribution != null && committedMin > 0 ? r2(out.contribution / committedMin * 60) : null;
    var perHourBasis = out.contributionPerHour != null ? out.contributionPerHour : out.perHour;
    // rules, in the order they are explained
    var svc = o.service; if (svc && S.serviceOn[svc] === false) out.reasons.push("service_off");
    if (pay == null || pay <= 0 || committedMi == null || !(committedMi > 0)) { out.verdict = out.reasons.length ? "Not eligible" : "Insufficient data"; return finish(out, S, o); }
    if (out.reasons.indexOf("service_off") >= 0) { out.verdict = "Not eligible"; return finish(out, S, o); }
    if (o.zone === "out" && S.outsideZone === "block") { out.reasons.push("out_of_zone"); out.verdict = "Out of zone"; return finish(out, S, o); }
    if (o.conflict) { out.reasons.push("schedule_conflict"); out.verdict = "Schedule conflict"; return finish(out, S, o); }
    if (S.minRating != null && num(o.rating) != null && num(o.rating) < S.minRating) { out.reasons.push("rating"); out.verdict = "Not eligible"; return finish(out, S, o); }
    var below = false;
    if (out.perMileExact < S.minPerMile) { below = true; out.reasons.push("per_mile"); }
    if (perHourBasis != null && perHourBasis < S.hourlyTarget) { below = true; out.reasons.push("per_hour"); }
    if (pm != null && pm > S.maxPickupMi) { below = true; out.reasons.push("pickup_too_far"); }
    if (below) { out.verdict = "Below floor"; return finish(out, S, o); }
    if (perHourBasis == null) { out.verdict = "Insufficient data"; out.notes.push("no_time"); return finish(out, S, o); }     // the mileage rule passed, but the hourly target cannot be judged without time estimates
    var warn = (pm != null && pm > S.warnPickupMi) || (out.unpaidPickupPct != null && out.unpaidPickupPct > S.warnUnpaidPct);
    if (warn) out.reasons.push("heavy_pickup"); if (o.zone === "uncertain" || o.unreliable) out.reasons.push("uncertain");
    out.verdict = out.reasons.length ? "Caution" : "Meets floor"; return finish(out, S, o);
  }
  function finish(out, S, o) {
    out.analysisOnly = o.source === "external";       // external-platform jobs get analysis only; NOIR never auto-acts on them
    out.autoDecline = !out.analysisOnly && ["Below floor", "Out of zone", "Not eligible", "Schedule conflict"].indexOf(out.verdict) >= 0;
    out.explain = explain(out, S); return out;
  }
  function explain(a, S) {      // ONE sentence
    var p = a.unpaidPickupPct, heavy = p != null && p > S.warnUnpaidPct, mi = a.perMile != null ? "$" + a.perMile.toFixed(2) + " per mile" : "";
    switch (a.verdict) {
      case "Meets floor": return "This offer meets your $" + S.hourlyTarget + " hourly target at $" + (a.contributionPerHour != null ? a.contributionPerHour : a.perHour).toFixed(2) + " an hour.";
      case "Caution": return "This offer passes your target but " + (a.reasons.indexOf("heavy_pickup") >= 0 ? "about " + Math.round(p) + "% of its recorded mileage is unpaid pickup" : "some of its numbers are uncertain") + ".";
      case "Below floor":
        if (a.reasons.indexOf("per_hour") >= 0) return "This offer is below your $" + S.hourlyTarget + " hourly target" + (heavy ? " because almost " + Math.round(p) + "% of its recorded mileage is unpaid pickup." : " at $" + a.perHour.toFixed(2) + " an hour" + ".");
        if (a.reasons.indexOf("per_mile") >= 0) return "This offer pays " + mi + " over " + a.committedMiles + " committed miles, under your $" + S.minPerMile.toFixed(2) + " minimum" + (heavy ? ", and about " + Math.round(p) + "% of its mileage is unpaid pickup." : ".") + (a.maxMinutesForTarget != null ? " To reach $" + S.hourlyTarget + " an hour it would have to take " + a.maxMinutesForTarget + " minutes or less." : "");
        return "This pickup is farther than your " + S.maxPickupMi + " mile limit.";
      case "Out of zone": return "This offer is outside your preferred zone.";
      case "Schedule conflict": return "This offer overlaps something already on your schedule.";
      case "Not eligible": return "This offer is not one you have turned on.";
      default: return "There is not enough information to judge this offer.";
    }
  }
  // ---- section 16: fare reconciliation. Only the line labelled "kept" is the platform's retained fee; the other deductions are shown for what they are. ----
  function reconcile(w) {
    w = w || {}; var ded = w.deductions || [], fare = num(w.customerFare), earn = num(w.fareEarnings), tips = num(w.tips) || 0, tot = num(w.totalEarnings);
    var sum = ded.reduce(function (t, d) { return t + (num(d.amount) || 0); }, 0), calc = fare != null ? r2(fare - sum) : null, kept = ded.filter(function (d) { return d.kind === "platform_kept"; }).reduce(function (t, d) { return t + d.amount; }, 0);
    return { allocationsAwayFromDriver: r2(sum), calculatedFareEarnings: calc, fareTieOut: calc != null && earn != null ? Math.abs(calc - earn) < 0.005 : null, totalTieOut: earn != null && tot != null ? Math.abs(r2(earn + tips) - tot) < 0.005 : null,
      driverSharePct: fare > 0 && earn != null ? r2(earn / fare * 100) : null, platformKeptPct: fare > 0 ? r2(kept / fare * 100) : null, platformKept: r2(kept), otherAllocations: r2(sum - kept),
      note: "Only the platform-kept line is the platform's retained fee. The other allocations are shown as the platform labels them; a change in share alone does not establish wrongdoing." };
  }
  // ---- section 13: a schedule block = travel to pickup + preparation buffer + pickup wait + trip + turnaround. Buffers are PROPOSED, so they are settings. ----
  var BUFFERS = { reservation: 15, airport: 30, package: 15 };
  function scheduleBlock(j, buffers) {
    var b = Object.assign({}, BUFFERS, buffers || {}), buf = j.kind === "airport" ? b.airport : j.kind === "package" ? b.package : b.reservation;
    var parts = { travelToPickup: num(j.travelMin) || 0, preparation: buf, pickupWait: num(j.waitMin) || 0, trip: num(j.tripMin) || 0, turnaround: num(j.turnaroundMin) || 0 };
    var total = Object.keys(parts).reduce(function (t, k) { return t + parts[k]; }, 0), start = j.pickupAt ? new Date(new Date(j.pickupAt).getTime() - (parts.travelToPickup + parts.preparation + parts.pickupWait) * 60000) : null;
    return { parts: parts, totalMinutes: total, startsAt: start ? start.toISOString() : null, endsAt: j.pickupAt ? new Date(new Date(j.pickupAt).getTime() + (parts.trip + parts.turnaround) * 60000).toISOString() : null };
  }
  function overlaps(blocks) {   // never silently drops one: it reports every pair that clashes
    var out = []; for (var i = 0; i < blocks.length; i++) for (var k = i + 1; k < blocks.length; k++) { var a = blocks[i], c = blocks[k]; if (a.startsAt && c.startsAt && a.startsAt < c.endsAt && c.startsAt < a.endsAt) out.push([i, k]); } return out;
  }
  // ---- section 15: package scanner check. Package counts are kept apart from retail item counts. Complete Pickup stays locked until every package is verified or an authorized exception is recorded. ----
  function newBatch(orders) { return { orders: (orders || []).map(function (o) { return { id: o.id, packagesRequired: o.packages, itemsListed: o.items || null, barcodes: (o.barcodes || []).slice(), scanned: [], exceptions: [] }; }), log: [] }; }
  function scan(batch, code, ctx) {
    ctx = ctx || {}; var rec = { code: code, at: ctx.at || null, driver: ctx.driver || null, device: ctx.device || null, location: ctx.location || null };
    var all = batch.orders.reduce(function (n, o) { return n.concat(o.scanned); }, []); if (all.indexOf(code) >= 0) { rec.result = "duplicate"; batch.log.push(rec); return rec; }
    var o = batch.orders.find(function (x) { return x.barcodes.indexOf(code) >= 0; }); if (!o) { rec.result = "wrong_label"; batch.log.push(rec); return rec; }
    o.scanned.push(code); rec.result = "verified"; rec.order = o.id; batch.log.push(rec); return rec;
  }
  function recordException(batch, orderId, e) {       // unreadable label / missing package: needs a reason AND merchant or support approval
    var o = batch.orders.find(function (x) { return x.id === orderId; }); if (!o || !e || !e.reason || !e.approvedBy) return { ok: false, error: "An exception needs a reason and a merchant or support approval." };
    o.exceptions.push({ reason: e.reason, approvedBy: e.approvedBy, count: e.count || 1 }); return { ok: true };
  }
  function pickupStatus(batch) {
    var rows = batch.orders.map(function (o) { var done = o.scanned.length + o.exceptions.reduce(function (t, x) { return t + x.count; }, 0); return { order: o.id, packagesRequired: o.packagesRequired, verified: o.scanned.length, excepted: done - o.scanned.length, complete: done >= o.packagesRequired }; });
    return { orders: rows, canComplete: rows.length > 0 && rows.every(function (r) { return r.complete; }) };
  }
  return { DEFAULTS: DEFAULTS, BUFFERS: BUFFERS, analyze: analyze, reconcile: reconcile, scheduleBlock: scheduleBlock, overlaps: overlaps, newBatch: newBatch, scan: scan, recordException: recordException, pickupStatus: pickupStatus };
});
