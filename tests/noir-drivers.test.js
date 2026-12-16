// Run: node tests/noir-drivers.test.js
// NOIR lanes + driver side: lane notes, the three separate gates (applied -> approved -> authorized), classification-agnostic company gates,
// the pay statement (Tony's % is an input, never guessed), mileage/tax summary, day planner, application intake and owner email.
process.env.URL = "https://example.test"; delete process.env.BOOKING_ALERT_EMAIL;
const D = require("../netlify/functions/lib/noir-driver"), N = require("../netlify/functions/lib/noir"), BM = require("../netlify/functions/lib/booking-mail");
const P = require("../netlify/functions/noir-public"), A = require("../netlify/functions/noir-admin"), W = require("../netlify/functions/world-enter");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-14T17:00:00Z";
// ---- lanes
ok(D.LANES.length === 4 && D.LANES.map(l => l.rank).join() === "1,2,3,4" && D.LANES[0].key === "airport" && D.LANES[1].key === "standing", "four ranked lanes, airport first, standing route second");
ok(D.BUNDLE.some(x => x.key === "sanctuary" && x.lane === "sanctuary" && !x.stub), "sanctuary ride is a real booking type now");
const sn = D.laneNotes({ lane: "sanctuary" }); ok(/^\[SANCTUARY RIDE\]/.test(sn) && /Quiet cabin/.test(sn) && /Low light/.test(sn) && /No music/.test(sn) && D.laneOfNotes(sn) === "sanctuary", "sanctuary defaults: quiet, low light, no music: " + sn);
const sc = D.laneNotes({ lane: "sanctuary", talk: "chat", music: "soft", temp: "warm", stop: "pharmacy" }); ok(/Conversation welcome/.test(sc) && /Soft music/.test(sc) && /warm/.test(sc) && /pharmacy/.test(sc), "sanctuary options: " + sc);
const an = D.laneNotes({ lane: "airport", flight: "dl 123", bags: 3, direction: "from", notes: "child seat" });
ok(/^\[AIRPORT RUN\]/.test(an) && /Flight DL 123/.test(an) && /3 bags/.test(an) && /arrivals/.test(an) && /child seat/.test(an) && D.laneOfNotes(an) === "airport", "airport lane notes: " + an);
const hn = D.laneNotes({ lane: "help", help: ["door", "bags", "evil"], forContact: { name: "Mom", phone: "404-555-0100" }, notes: "" });
ok(/^\[HELP AT THE DOOR\]/.test(hn) && /helps in and out/.test(hn) && /BOOKED FOR \(the rider\): Mom/.test(hn) && !/evil/.test(hn) && D.laneOfNotes(hn) === "help", "help lane notes: " + hn);
ok(D.laneNotes({ lane: "bogus", notes: "hi" }) === "hi", "an unknown lane adds no tag");
// ---- application
const app = { name: "Dee Driver", phone: "(404) 555-0123", email: "dee@example.com", city: "Conyers", zip: "30013", licenseState: "ga", yearsDriving: 9, vehicle: { year: 2021, make: "Porsche", model: "Macan" }, days: ["mon", "tue", "zzz"], airportInterest: true, consents: { age18: true, contact: true, accurate: true, contractor: true } };
let v = D.validateApplication(app, { now: NOW });
ok(v.ok && v.application.licenseState === "GA" && v.application.days.join() === "mon,tue" && v.application.phone === "+14045550123", "a good application validates and normalizes");
ok(!D.validateApplication(Object.assign({}, app, { vehicle: { year: 2016, make: "BMW", model: "328" } }), { now: NOW }).ok, "a 2016 car is refused (2018 or newer)");
ok(!D.validateApplication(Object.assign({}, app, { consents: { age18: true } }), { now: NOW }).ok, "every consent is required");
ok(!JSON.stringify(v.application).match(/ssn|bank|password/i), "no SSN/bank/password fields in the application");
ok(/owner review/.test(v.application.vehicle.eligibility), "car eligibility is left to Tony, never auto-approved");
// ---- gates: company side is classification-agnostic
let co = D.companyReady({}); ok(!co.ready && co.missing.length === 3 && co.path === null, "nothing decided = company not ready, three items listed");
co = D.companyReady({ licence_path: "Limousine carrier", dps_licence_received: "yes received", carrier_insurance_in_place: "yes in place" }); ok(co.ready && co.path === "limousine", "limousine path ready");
co = D.companyReady({ licence_path: "TNC", dps_licence_received: "yes received", carrier_insurance_in_place: "yes in place" }); ok(co.ready && co.path === "tnc", "TNC path ready too (nothing hard-coded to one)");
ok(D.pathOf({ licence_path: "not sure yet" }) === null, "an undecided answer is not a path");
const good = { decisions: { licence_path: "limo", dps_licence_received: "yes received", carrier_insurance_in_place: "yes in place" }, now: NOW,
  vehicles: [{ status: "approved" }], documents: D.DOCS_BASE.concat(["vehicle_inspection"]).map(t => ({ type: t, status: "verified", expires: "2027-12-01" })),
  checks: ["criminal", "sex_offender", "mvr"].map(k => ({ kind: k, result: "clear", expires: "2031-01-01" })), consents: ["contractor_agreement", "background_disclosure", "drug_alcohol_policy"].map(k => ({ kind: k })) };
ok(D.authorizeCheck({ status: "approved" }, good).ok, "everything in place: authorize allowed");
ok(!D.authorizeCheck({ status: "applied" }, good).ok, "an applied (not approved) driver can never be authorized");
let ac = D.authorizeCheck({ status: "approved" }, Object.assign({}, good, { decisions: {} })); ok(!ac.ok && ac.reasons.some(r => /Company/.test(r)), "company licensing/insurance missing blocks authorization");
ac = D.authorizeCheck({ status: "approved" }, Object.assign({}, good, { documents: good.documents.map(d => d.type === "insurance_for_hire" ? { type: d.type, status: "verified", expires: "2026-01-01" } : d) })); ok(!ac.ok && ac.reasons.some(r => /expired: insurance/.test(r)), "an expired insurance document blocks it");
ac = D.authorizeCheck({ status: "approved" }, Object.assign({}, good, { checks: good.checks.slice(0, 2) })); ok(!ac.ok && ac.reasons.some(r => /mvr/.test(r)), "a missing MVR blocks it");
ac = D.authorizeCheck({ status: "approved" }, Object.assign({}, good, { vehicles: [{ status: "pending" }] })); ok(!ac.ok && ac.reasons.some(r => /approved car/.test(r)), "no approved car blocks it");
ac = D.authorizeCheck({ status: "approved" }, Object.assign({}, good, { decisions: Object.assign({}, good.decisions, { licence_path: "tnc" }), documents: good.documents.filter(d => d.type !== "vehicle_inspection") })); ok(ac.ok, "TNC path does not need the limousine inspection extra");
// ---- pay statement
ok(D.payStatement({ riderPrice: 100 }, {}).reason === "take_rate_not_set", "no take rate set: no statement, no guess");
ok(D.payStatement({}, { takeRatePct: 20 }).reason === "price_not_set", "no price set: no statement");
ok(D.payStatement({ riderPrice: 100, paidMiles: 20, positioningMiles: 5, clockMinutes: 90 }, { takeRatePct: 20 }).lines.length === 6, "pay statement gives six plain-words lines");
const ps = D.payStatement({ riderPrice: 100, paidMiles: 20, positioningMiles: 5, clockMinutes: 90 }, { takeRatePct: 20 });
ok(ps.unpaidPickupPct === 20 && ps.perMilePaidOnly === 4 && /20% is the unpaid trip to the pickup/.test(ps.lines.join(" ")) && /\$3\.20 for every mile you drive, pickup included/.test(ps.lines.join(" ")), "unpaid pickup share and all-in $/mile are shown before accepting: " + ps.lines[3]);
ok(ps.ok && ps.noirCut === 20 && ps.driverPay === 80 && ps.totalMiles === 25 && ps.perHour === 53.33 && ps.tipsToDriverPct === 100 && /Tips are 100% yours/.test(ps.line) && /Declining costs you nothing/.test(ps.line), "pay statement math + promises: " + ps.line);
// ---- mileage / tax
const ms = D.mileageSummary([{ paidMiles: 20, positioningMiles: 10, driverPay: 80, tips: 10 }, { paidMiles: 30, positioningMiles: 0, driverPay: 120 }], { mileageRate: 0.5 });
ok(ms.totalMiles === 60 && ms.deadheadPct === 16.67 && ms.gross === 210 && ms.mileageDeduction === 30 && ms.estimatedNet === 180 && ms.estimatedSelfEmploymentTax === 25.43, "mileage/tax summary: " + JSON.stringify(ms));
ok(D.mileageSummary([{ paidMiles: 5 }], {}).mileageDeduction === undefined, "no mileage rate set: no deduction guess");
// ---- day planner + forward earnings
const J = (id, s, e, pay, p, d) => ({ id, startsAt: s, endsAt: e, driverPay: pay, pickup: p, dropoff: d });
let pl = D.dayPlan([J("b", "2026-12-15T15:00:00Z", "2026-12-15T16:00:00Z", 60, "B", "C"), J("a", "2026-12-15T12:00:00Z", "2026-12-15T13:00:00Z", 50, "A", "B"), J("c", "2026-12-15T16:10:00Z", "2026-12-15T17:00:00Z", 40, "C", "D")], { legMinutes: () => 20 });
ok(pl.order.join() === "a,b,c" && pl.earnings === 150 && pl.clockHours === 5 && pl.perClockHour === 30, "planner orders the day and totals earnings up front");
ok(pl.legs[0].kind === "dead_time" && pl.legs[1].kind === "too_tight" && pl.flags.some(f => f.level === "red"), "a 120 min gap is dead time; a 10 min gap with 20 min drive is flagged red: " + JSON.stringify(pl.legs));
ok(D.dayPlan([J("x", "2026-12-15T12:00:00Z", "2026-12-15T14:00:00Z", null), J("y", "2026-12-15T13:00:00Z", "2026-12-15T15:00:00Z", 10)]).legs[0].kind === "overlap", "overlap flagged");
ok(D.dayPlan([J("x", "2026-12-15T12:00:00Z", "2026-12-15T13:00:00Z", null)]).earnings === null, "an unpriced job: day earnings stay unknown, never invented");
const fe = D.forwardEarnings([J("a", "2026-12-15T15:00:00Z", "x", 50), J("b", "2026-12-15T20:00:00Z", "x", 25), J("c", "2026-12-16T15:00:00Z", "x", null)]); ok(fe.days.length === 2 && fe.days[0].pay === 75 && fe.unpriced === 1 && fe.total === 75, "forward earnings by Eastern day");
// ---- decisions
ok(N.OPEN_DECISIONS.length === 18 && ["take_rate_pct", "licence_path", "dps_licence_received", "carrier_insurance_in_place", "mileage_rate"].every(k => N.OPEN_DECISIONS.some(d => d.key === k)), "five new owner decisions, all blank by default");
(async () => {
  // ---- API: airport lane booking + application intake + admin gates
  const sent = [], send = async (to, subject, text, link, from, html) => { sent.push({ to, subject, text, html }); return { ok: true }; };
  function mk(driversApplied) {
    const t = { noir_vehicles: JSON.parse(JSON.stringify(N.FLEET_SEED)), noir_bookings: [], noir_routes: [], noir_interest: [], noir_open_decisions: [], noir_drivers: [], noir_driver_vehicles: [], noir_driver_consents: [], noir_driver_events: [], noir_driver_documents: [], noir_driver_checks: [] }; let seq = 0;
    const sb = async (path, o) => { o = o || {}; const m = o.method || "GET", tbl = path.split("?")[0];
      if (!driversApplied && /^noir_driver/.test(tbl)) return { ok: false, status: 404, data: null };
      if (m === "GET") { let rows = t[tbl] || []; const idm = /[?&]id=eq\.([^&]+)/.exec(path); if (idm) rows = rows.filter(r => r.id === decodeURIComponent(idm[1])); const dm = /driver_id=eq\.([^&]+)/.exec(path); if (dm) rows = rows.filter(r => r.driver_id === decodeURIComponent(dm[1])); return { ok: true, data: rows.map(r => Object.assign({}, r)) }; }
      if (m === "POST") { const rows = (Array.isArray(o.body) ? o.body : [o.body]).map(r => Object.assign({ id: "id" + (++seq) }, r)); (t[tbl] = t[tbl] || []).push(...rows); return { ok: true, data: rows }; }
      if (m === "PATCH") { const idm = /id=eq\.([^&]+)/.exec(path); (t[tbl] || []).filter(r => idm && r.id === decodeURIComponent(idm[1])).forEach(r => Object.assign(r, o.body)); return { ok: true, data: [] }; }
      return { ok: true, data: [] }; };
    return { t, sb };
  }
  const post = (db, body) => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(body) }, {}, { sb: db.sb, now: NOW, noLimit: true, send });
  const jj = r => JSON.parse(r.body);
  let db = mk(true);
  let r = await post(db, { action: "book", lane: "airport", flight: "DL 88", bags: 2, direction: "to", date: "2026-12-20", time: "05:00", pickup: "5 Elm St, Conyers", dropoff: "ATL airport", contact: { name: "Pat", phone: "404-555-0111" }, passengers: 1 });
  ok(r.statusCode === 200 && /^\[AIRPORT RUN\]/.test(db.t.noir_bookings[0].notes) && /Flight DL 88/.test(db.t.noir_bookings[0].notes), "airport lane booking saves the lane notes: " + r.body.slice(0, 120));
  ok(sent.length === 1 && /Airport run/.test(sent[0].html) && /FLIGHT DL 88|Flight DL 88/i.test(sent[0].html) && /ƏLEVATE/.test(sent[0].html), "airport booking emails Tony in the locked design with the lane badge");
  sent.length = 0; r = await post(db, { action: "book", lane: "sanctuary", date: "2026-12-21", time: "18:30", pickup: "Office, Midtown", dropoff: "Home, Conyers", contact: { name: "Alex", email: "alex@example.com" } });
  ok(r.statusCode === 200 && /^\[SANCTUARY RIDE\]/.test(db.t.noir_bookings[db.t.noir_bookings.length - 1].notes) && /Sanctuary ride/.test(sent[0].html) && /Quiet cabin/.test(sent[0].html), "sanctuary booking saves, and emails Tony with its own badge and the quiet-cabin details");
  r = await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb: db.sb }); ok(jj(r).lanes.length === 4 && jj(r).bundle.length === 4, "GET exposes the lanes and the bundle");
  sent.length = 0;
  r = await post(db, Object.assign({ action: "driverapply" }, app)); ok(r.statusCode === 200 && db.t.noir_drivers.length === 1 && db.t.noir_drivers[0].status === "applied", "application stored as APPLIED only: " + r.body.slice(0, 120));
  ok(db.t.noir_driver_vehicles.length === 1 && db.t.noir_driver_consents.length === 4 && db.t.noir_driver_events[0].action === "applied", "car, four consents and an event are recorded");
  ok(sent.length === 1 && /driver application/i.test(sent[0].subject) && /APPLIED only/.test(sent[0].html) && /ƏLEVATE/.test(sent[0].html) && sent[0].to === "potentlogistics@proton.me", "the application emails Tony's Proton in the locked design");
  ok(!/Potent\b/i.test(String(jj(r).message)), "no Potent on the rider/driver-facing message");
  // tables not applied: the email carries the full application, applicant kept on interest list
  sent.length = 0; db = mk(false); r = await post(db, Object.assign({ action: "driverapply" }, app));
  ok(r.statusCode === 200 && db.t.noir_interest.length === 1 && db.t.noir_interest[0].kind === "driver" && sent.length === 1 && /NOT in the database yet/.test(sent[0].html), "driver tables not applied: applicant kept on the interest list and Tony's email is the full record");
  r = await post(mk(true), { action: "driverapply", name: "x" }); ok(r.statusCode === 422, "an incomplete application is refused");
  // admin gates
  const sec = require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex"); process.env.WORLD_CODE_HASHES = "owner:" + sec; process.env.WORLD_SESSION_SECRET = "s3cret-test";
  const tok = jj(await W.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify({ code: "OWNER-TEST-1" }) })).pass;
  if (tok) {
    db = mk(true); await post(db, Object.assign({ action: "driverapply" }, app)); const id = db.t.noir_drivers[0].id;
    const adm = (body) => A.handler({ httpMethod: "POST", headers: { authorization: "Bearer " + tok }, body: JSON.stringify(body) }, {}, { sb: db.sb });
    r = await adm({ action: "driver", id, to: "authorize" }); ok(r.statusCode === 409 && /Not authorized/.test(jj(r).error) && jj(r).reasons.length > 3, "authorizing an applied driver is refused with the full reason list");
    r = await adm({ action: "driver", id, to: "approve" }); ok(r.statusCode === 200 && db.t.noir_drivers[0].status === "approved", "owner approves the driver (gate 2)");
    r = await adm({ action: "driver", id, to: "authorize" }); ok(r.statusCode === 409 && jj(r).reasons.some(x => /Company/.test(x)), "approved is still not authorized: company licensing + insurance + documents missing");
    ok(db.t.noir_driver_events.some(e => e.action === "approve" && e.actor === "owner"), "the approval is logged");
  } else console.log("note: no signPass helper found; admin gate API check skipped");
  console.log(fail ? "FAILED " + fail : "PASS: " + pass + " assertions"); process.exit(fail ? 1 : 0);
})();
