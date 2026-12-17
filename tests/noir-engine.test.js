const N = require("../netlify/functions/lib/noir");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-09T17:00:00Z", fleet = () => JSON.parse(JSON.stringify(N.FLEET_SEED));
// brand
ok(N.BRAND.name === "NOIR" && N.BRAND.credit === "by ['PRÄDƏKT]®" && N.MARK.includes("Ə") && !/potent/i.test(JSON.stringify(N.BRAND)), "brand lockup: NOIR + by ['PRÄDƏKT]®, schwa kept, no Potent");
// fleet
const f = fleet(), env = f.find(v => v.id === "envista-2024"), stel = f.find(v => v.id === "stelvio-quadrifoglio");
ok(env.name === "Buick Envista" && env.year === 2024 && env.color === "Black" && env.klass === "standard" && env.status === "active", "Buick Envista 2024 is the standard working car");
ok(stel.name === "Alfa Romeo Stelvio Quadrifoglio" && stel.klass === "luxury" && stel.status === "coming_soon", "Stelvio Quadrifoglio is the luxury line, COMING SOON");
ok(stel.color === "Alfa Rosso" && stel.status === "coming_soon", "the Stelvio Quadrifoglio listing is the red (Alfa Rosso) car");
ok(N.dispatchable(env) === false && N.missingGates(env).join() === "insured,verified,approved", "Envista is on the roster but NOT dispatchable until insurance, verification and approval pass");
env.gates = { purchased: true, insured: true, verified: true, approved: true }; ok(N.dispatchable(env) === true, "all four gates passed -> dispatchable");
stel.gates = { purchased: true, insured: true, verified: true, approved: true }; ok(N.dispatchable(stel) === false, "a COMING SOON car is never dispatchable, even if every gate were ticked");
ok(!N.dispatchable(null) && !N.dispatchable({ status: "retired", gates: env.gates }), "unknown or retired cars are never dispatched");
ok(N.OPEN_DECISIONS.length === 21 && ["day_price","day_included_miles","day_overage_per_mile","day_max_hours","date_night_price"].every(k => N.OPEN_DECISIONS.some(d => d.key === k)) && N.OPEN_DECISIONS.every(d => d.key && d.label), "Tony's open decisions are stubs, none answered");
// time: DST-safe
ok(N.localToUtc("2026-12-09", "07:30", "America/New_York").toISOString() === "2026-12-09T12:30:00.000Z", "7:30 AM ET in winter = 12:30 UTC");
ok(N.localToUtc("2026-07-09", "07:30", "America/New_York").toISOString() === "2026-07-09T11:30:00.000Z", "7:30 AM ET in summer = 11:30 UTC");
ok(N.localToUtc("2027-03-14", "02:30", "America/New_York") === null, "a wall-clock time that does not exist (spring-forward gap) is refused");
ok(N.localToUtc("2027-03-15", "07:30", "America/New_York").toISOString() === "2027-03-15T11:30:00.000Z", "after spring-forward the same 7:30 AM is an hour earlier in UTC");
// recurring routes
const wk = { frequency: "weekdays", time: "07:30", startDate: "2026-12-10", endDate: null, durationMin: 45 };
ok(N.validateRule(wk).length === 0, "a weekday run is a valid rule");
const o = N.expandOccurrences(wk, { now: NOW, horizonDays: 14 });
ok(o.length === 10 && o.every(x => { const w = N.weekday(x.date); return w >= 1 && w <= 5; }), "weekdays: 10 occurrences in 14 days, never a weekend");
ok(o[0].date === "2026-12-10" && o[0].startsAt === "2026-12-10T12:30:00.000Z" && o[0].endsAt === "2026-12-10T13:15:00.000Z", "first occurrence lands at 7:30 AM ET with the 45-minute length");
const o2 = N.expandOccurrences({ frequency: "custom", days: [1, 3], time: "18:00", startDate: "2026-12-09" }, { now: NOW, horizonDays: 14 });
ok(o2.map(x => x.date).join() === "2026-12-09,2026-12-14,2026-12-16,2026-12-21", "custom Mon/Wed: the standing weekly trip");
const o3 = N.expandOccurrences(wk, { now: NOW, horizonDays: 14, overrides: [{ date: "2026-12-11", action: "skip" }, { date: "2026-12-14", action: "move", startsAt: "2026-12-14T15:00:00Z" }] });
ok(o3.length === 9 && !o3.find(x => x.date === "2026-12-11") && o3.find(x => x.date === "2026-12-14").startsAt === "2026-12-14T15:00:00.000Z" && o3.find(x => x.date === "2026-12-14").moved, "skip removes one occurrence, move shifts one, the rest of the series is untouched");
ok(N.expandOccurrences(Object.assign({}, wk, { endDate: "2026-12-11" }), { now: NOW }).length === 2, "an end date stops the series");
ok(N.expandOccurrences({ frequency: "daily", time: "06:00", startDate: "2026-12-10" }, { now: NOW, horizonDays: 365, max: 500 }).length === 120, "a series is capped at 120 occurrences");
ok(N.expandOccurrences({ frequency: "weekly", days: [1], time: "09:00", startDate: "2026-12-01" }, { now: NOW, horizonDays: 8 })[0].date === "2026-12-14", "a series that started in the past only produces future occurrences");
ok(N.expandOccurrences({ frequency: "weekly", days: [1, 2], time: "09:00", startDate: "2026-12-10" }, { now: NOW }).length === 0 && N.validateRule({ frequency: "weekly", days: [1, 2], time: "09:00", startDate: "2026-12-10" }).length === 1, "weekly means one day; invalid rules produce nothing");
ok(N.validateRule({}).length >= 3 && N.validateRule({ frequency: "daily", time: "25:00", startDate: "x" }).length >= 2 && N.validateRule(Object.assign({}, wk, { endDate: "2026-12-01" })).length === 1, "bad rules are explained, not accepted");
// conflicts
const ex = [{ status: "confirmed", vehicle_id: "envista-2024", starts_at: "2026-12-12T14:00:00Z", ends_at: "2026-12-12T15:00:00Z", contact_key: "+14045550101" }];
ok(N.findConflicts(ex, "envista-2024", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 1, "overlapping trip on the same car is a conflict");
ok(N.findConflicts(ex, "envista-2024", "2026-12-12T15:10:00Z", "2026-12-12T16:00:00Z").length === 1, "inside the 30-minute buffer is still a conflict");
ok(N.findConflicts(ex, "envista-2024", "2026-12-12T15:45:00Z", "2026-12-12T16:30:00Z").length === 0, "after the buffer is clear");
ok(N.findConflicts(ex, "other", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 0 && N.findConflicts([{ status: "cancelled", vehicle_id: "envista-2024", starts_at: ex[0].starts_at, ends_at: ex[0].ends_at }], "envista-2024", ex[0].starts_at, ex[0].ends_at).length === 0, "another car, or a cancelled trip, never conflicts");
ok(N.findRiderConflicts(ex, "+14045550101", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 1 && N.findRiderConflicts(ex, "+14045550199", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 0, "the same rider cannot be in two places at once");
const live = fleet(); live[0].gates = { purchased: true, insured: true, verified: true, approved: true };
ok(N.availableVehicles(live, ex, "standard", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 0 && N.availableVehicles(live, [], "standard", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 1, "availability = dispatchable + right class + no conflict");
ok(N.availableVehicles(live, [], "luxury", "2026-12-12T14:30:00Z", "2026-12-12T15:30:00Z").length === 0, "no luxury car is ever available while it is coming soon");
// booking validation
const good = { pickup: "ATL airport", dropoff: "Midtown", contact: { name: "Sam", phone: "(404) 555-0101" }, startsAt: "2026-12-20T14:00:00Z", passengers: 2, klass: "standard" };
const v = N.validateBooking(good, { now: NOW });
ok(v.ok && v.booking.contact.phone === "+14045550101" && v.booking.endsAt === "2026-12-20T15:00:00.000Z", "a good request is accepted; phone normalized to +1 E.164; default one hour");
ok(!N.validateBooking(Object.assign({}, good, { startsAt: "2026-12-09T17:30:00Z" }), { now: NOW }).ok, "less than an hour ahead is refused");
ok(!N.validateBooking(Object.assign({}, good, { startsAt: "2028-01-01T00:00:00Z" }), { now: NOW }).ok, "more than a year ahead is refused");
ok(!N.validateBooking(Object.assign({}, good, { contact: { name: "Sam" } }), { now: NOW }).ok && !N.validateBooking({}, { now: NOW }).ok && N.validateBooking({}, { now: NOW }).errors.length >= 4, "missing contact or pieces are explained");
ok(!N.validateBooking(Object.assign({}, good, { passengers: 9 }), { now: NOW }).ok && !N.validateBooking(Object.assign({}, good, { klass: "limo" }), { now: NOW }).ok, "passenger count and class are checked");
ok(N.validateBooking(Object.assign({}, good, { pickup: "<script>x</script>" }), { now: NOW }).booking.pickup.indexOf("<") < 0, "markup is stripped from text");
// what a request becomes today
ok(N.initialStatus("luxury", live, [], good.startsAt, v.booking.endsAt).note === "luxury_coming_soon" && N.initialStatus("luxury", live, [], good.startsAt, v.booking.endsAt).vehicle_id === null, "a luxury request is held, never assigned a car");
ok(N.initialStatus("standard", fleet(), [], v.booking.startsAt, v.booking.endsAt).note === "not_in_service_yet" && N.initialStatus("standard", fleet(), [], v.booking.startsAt, v.booking.endsAt).vehicle_id === null, "until the gates pass, a standard request is held as 'not in service yet', never confirmed");
ok(N.initialStatus("standard", live, [], v.booking.startsAt, v.booking.endsAt).vehicle_id === "envista-2024" && N.initialStatus("standard", live, [], v.booking.startsAt, v.booking.endsAt).status === "requested", "once the car passes every gate it is held for the slot (still requested: a person confirms)");
{ const stale = [{ id: "envista-2024", name: "Buick Envista", klass: "standard", status: "active", color: "Black", sort: 1, gates: {} }, { id: "stelvio-quadrifoglio", name: "Alfa Romeo Stelvio Quadrifoglio", klass: "luxury", status: "coming_soon", color: null, year: null, sort: 2, blurb: "old", gates: {} }];
  const fc = N.faced(stale);
  ok(fc[0].id === "stelvio-quadrifoglio" && fc[0].color === "Alfa Rosso" && fc[0].year === 2018 && fc[0].face === true && /505 HP/.test(fc[0].blurb), "face car: the red Stelvio leads and its display text overrides a stale database row");
  ok(fc[1].id === "envista-2024" && fc[1].face === false && /No longer the face car/.test(fc[1].note) && N.NOT_FACE["envista-2024"] && N.dispatchable(fc[1]) === false, "the Envista is last, marked no longer the face car, and still not dispatchable");
}
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
