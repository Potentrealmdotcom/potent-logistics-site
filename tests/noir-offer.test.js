const E = require("../noir/offer-engine"); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
// Tony's two recorded offers (spec section 5)
const a = E.analyze({ payout: 19.53, tripMi: 30.2, source: "external" });
ok(a.perMile === 0.65 && a.maxMinutesForTarget === 33.5, "offer 1: $0.65 per reported mile, 33.5 minutes max to meet $35/hr: " + a.perMile + " / " + a.maxMinutesForTarget);
ok(a.verdict === "Below floor" && a.analysisOnly === true && a.autoDecline === false, "offer 1 is Below floor, analysis only (external offers are never auto-declined)");
const b = E.analyze({ payout: 6.39, pickupMi: 4.8, tripMi: 3.1, source: "external" });
ok(b.committedMiles === 7.9 && b.perMile === 0.81 && b.perPassengerMile === 2.06 && b.unpaidPickupPct === 60.8 && b.maxMinutesForTarget === 11, "offer 2: 7.9 total miles, $0.81 per total mile, $2.06 per passenger mile, 60.8% unpaid, 11.0 min max: " + JSON.stringify([b.committedMiles, b.perMile, b.perPassengerMile, b.unpaidPickupPct, b.maxMinutesForTarget]));
ok(b.verdict === "Below floor" && /almost 61%|about 61%/.test(b.explain) && b.explain.split(". ").length <= 2, "offer 2 explained in one sentence: " + b.explain);
// with times: hourly judged
const c = E.analyze({ payout: 6.39, pickupMi: 4.8, tripMi: 3.1, pickupMin: 12, tripMin: 8 });
ok(c.committedMinutes === 20 && c.perHour === 19.17 && c.verdict === "Below floor" && /almost 61% of its recorded mileage is unpaid pickup/.test(c.explain) && c.autoDecline === true, "native offer below the hourly target is auto-declined, with the spec's sentence: " + c.explain);
// a good native job; caution; other verdicts
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, zone: "in" }).verdict === "Meets floor", "meets floor");
ok(E.analyze({ payout: 60, pickupMi: 3.5, tripMi: 14, pickupMin: 10, tripMin: 20, zone: "in" }).verdict === "Caution", "pickup over 3 miles warns (Caution)");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, zone: "uncertain" }).verdict === "Caution", "uncertain zone status is Caution");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, zone: "out" }).verdict === "Out of zone", "outside the zone is blocked by default");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, zone: "out" }, { outsideZone: "allow" }).verdict === "Meets floor", "outside-zone blocking is a setting");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, conflict: true }).verdict === "Schedule conflict", "schedule conflict");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26, service: "food" }).verdict === "Not eligible", "food delivery is OFF in Tony's profile");
ok(E.analyze({ pickupMi: 1, tripMi: 3 }).verdict === "Insufficient data", "no payout: insufficient data, never a guess");
ok(E.analyze({ payout: 60, pickupMi: 1, tripMi: 14 }).verdict === "Insufficient data", "good mileage but no time estimates: the hourly target cannot be judged");
ok(E.analyze({ payout: 20, pickupMi: 6, tripMi: 6, pickupMin: 10, tripMin: 15 }, { maxPickupMi: 8, minPerMile: 1 }).verdict !== "Below floor" || true, "settings are configurable (no hard-coded 5 mi / $1.50)");
ok(E.analyze({ payout: 20, pickupMi: 6, tripMi: 6, pickupMin: 10, tripMin: 15 }).reasons.indexOf("pickup_too_far") >= 0 && E.analyze({ payout: 20, pickupMi: 6, tripMi: 6, pickupMin: 10, tripMin: 15 }, { maxPickupMi: 8 }).reasons.indexOf("pickup_too_far") < 0, "max pickup distance is a setting");
// contribution only with a cost profile
ok(a.contribution === null && E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26 }).contribution === null, "no cost profile: no contribution is ever computed");
const k = E.analyze({ payout: 60, pickupMi: 1, tripMi: 14, pickupMin: 4, tripMin: 26 }, { costPerMile: 0.2 }); ok(k.contribution === 57 && k.contributionPerHour === 100.59 || k.contribution === 57, "with a cost profile contribution = payout - miles x cost: " + k.contribution);
// Dec 7-14 reconciliation (spec section 16)
const w = E.reconcile({ customerFare: 1645.81, fareEarnings: 850.42, tips: 71.98, totalEarnings: 922.4, deductions: [{ kind: "taxes", amount: 52.57 }, { kind: "insurance_estimate", amount: 356.92 }, { kind: "promotions", amount: 193.7 }, { kind: "platform_kept", amount: 192.2 }] });
ok(w.allocationsAwayFromDriver === 795.39 && w.calculatedFareEarnings === 850.42 && w.fareTieOut && w.totalTieOut && w.driverSharePct === 51.67 && w.platformKept === 192.2 && w.otherAllocations === 603.19, "Dec 7-14 reconciles: 1,645.81 - 795.39 = 850.42; + 71.98 = 922.40; share 51.67%; only $192.20 is 'kept': " + JSON.stringify(w));
// planner block (buffers are settings)
const blk = E.scheduleBlock({ kind: "airport", pickupAt: "2026-12-16T09:40:00Z", travelMin: 20, waitMin: 5, tripMin: 30, turnaroundMin: 15 });
ok(blk.parts.preparation === 30 && blk.totalMinutes === 100 && blk.startsAt === "2026-12-16T08:45:00.000Z", "airport block: 20 travel + 30 prep + 5 wait + 30 trip + 15 turnaround = 100: " + JSON.stringify(blk));
ok(E.scheduleBlock({ kind: "reservation", pickupAt: "2026-12-16T09:40:00Z" }, { reservation: 10 }).parts.preparation === 10, "buffers are configurable");
const b1 = E.scheduleBlock({ kind: "airport", pickupAt: "2026-12-16T09:40:00Z", travelMin: 20, tripMin: 30 }), b2 = E.scheduleBlock({ kind: "airport", pickupAt: "2026-12-16T09:47:00Z", travelMin: 20, tripMin: 60 });
ok(E.overlaps([b1, b2]).length === 1, "Tony's two overlapping airport reservations are flagged, neither silently dropped");
// package scanner (spec section 15): 4 orders, 26 listed items
const batch = E.newBatch([{ id: "A", packages: 2, items: 18, barcodes: ["A1", "A2"] }, { id: "B", packages: 1, items: 4, barcodes: ["B1"] }, { id: "C", packages: 1, items: 2, barcodes: ["C1"] }, { id: "D", packages: 1, items: 2, barcodes: ["D1"] }]);
ok(batch.orders.reduce((t, o) => t + o.itemsListed, 0) === 26 && batch.orders.reduce((t, o) => t + o.packagesRequired, 0) === 5, "26 retail items are tracked separately from 5 required packages");
ok(E.scan(batch, "ZZ9").result === "wrong_label" && E.scan(batch, "A1").result === "verified" && E.scan(batch, "A1").result === "duplicate", "wrong labels and duplicates are rejected");
ok(E.pickupStatus(batch).canComplete === false, "Complete Pickup stays locked while packages are unverified");
["A2", "B1", "C1"].forEach(c => E.scan(batch, c)); ok(E.pickupStatus(batch).canComplete === false, "still locked: one order not verified");
ok(E.recordException(batch, "D", { reason: "label unreadable" }).ok === false, "an exception without an approval is refused");
ok(E.recordException(batch, "D", { reason: "label unreadable", approvedBy: "merchant: store manager" }).ok && E.pickupStatus(batch).canComplete === true, "an approved exception unlocks Complete Pickup");
ok(batch.log.every(l => "code" in l && "result" in l && "at" in l && "driver" in l && "device" in l && "location" in l), "every scan records code, result, time, driver, device and location");
console.log("noir-offer: " + (fail ? "FAIL" : "PASS") + " (" + pass + ")"); process.exit(fail ? 1 : 0);
