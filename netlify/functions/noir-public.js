// NOIR public API (no login): the fleet, "tell me first" interest, advance bookings, and recurring routes.
//   GET                      -> brand, fleet (the red Stelvio Quadrifoglio is the face car, COMING SOON; the Envista is no longer shown), what the calendar can do today
//   POST {action:"interest"} -> a name + phone/email to hear first (consent timestamp recorded)
//   POST {action:"book"}     -> one advance booking request, held on the calendar
//   POST {action:"route"}    -> a recurring route: stored once, every occurrence is its own booking
// A request is only ever "requested": no payment is taken and no driver is promised until Tony passes every release gate
// (Georgia authority, insurance, driver qualifications verified). If the NOIR tables are not applied yet, it says so plainly and stores nothing.
const B = require("./lib/bodega");
const N = require("./lib/noir");
const D = require("./lib/noir-driver");
const CAB = require("./lib/noir-cabin");
const SV = require("./lib/noir-survey");
const NW = require("./lib/noir-network");   // networking kit: Dot / QR / own pages only   // Passenger Mode tip survey: anonymous, voluntary   // Passenger Mode: cabin setup captured at booking, locked concierge prices
const BM = require("./lib/booking-mail");   // every booking and signup is emailed to Tony in the locked ƏLEVATE design (best effort, never blocks the rider)
const hits = {};
function limited(ip) { const k = ip + ":" + Math.floor(Date.now() / 600000); hits[k] = (hits[k] || 0) + 1; return hits[k] > 20; }
const pub = (v) => ({ id: v.id, name: v.name, year: v.year || null, color: v.color || null, arrives: N.ARRIVES[v.id] || null, hero: N.HEROES[v.id] || null, specs: N.SPECS[v.id] || null, photos: N.PHOTOS[v.id] || [], klass: v.klass, status: v.status, comingSoon: v.status !== "active", blurb: v.blurb || "" });

async function loadFleet(sb) {
  try { const r = await sb("noir_vehicles?select=*&order=sort.asc"); if (r.ok && Array.isArray(r.data) && r.data.length) return { fleet: N.faced(r.data), live: true }; } catch (e) { }
  return { fleet: N.faced(N.FLEET_SEED), live: false };
}
// Tony's package numbers (full-day price, mileage cap, overage rate, date-night price) live in his open decisions; only what he has answered is ever shown.
async function loadSettings(sb) { try { const r = await sb("noir_open_decisions?select=key,answer"); return N.packageSettings(r.ok && Array.isArray(r.data) ? r.data : []); } catch (e) { return N.packageSettings([]); } }
exports.handler = async function (event, ctx, deps) {
  deps = deps || {}; const sb = deps.sb || B.sb, now = deps.now || new Date().toISOString();
  if (event.httpMethod === "GET") {
    const f = await loadFleet(sb);
    return B.J(200, { ok: true, lanes: D.LANES, bundle: D.BUNDLE, cabin: CAB.catalogue(), survey: SV.catalogue(), brand: N.BRAND, fleet: f.fleet.filter(function (v) { return !N.NOT_FACE[v.id]; }).map(pub), bookingsOpen: f.live, packages: await (async function () { const st = await loadSettings(sb); return { dateNightPrice: st.dateNightPrice, dayPrice: st.dayPrice, dayMiles: st.dayMiles, dayOverPerMile: st.dayOverPerMile, dayMaxHours: st.dayMaxHours, dayTerms: N.dayTerms(st) }; })(), limits: { maxAdvanceDays: N.LIMITS.maxAdvanceDays, minLeadMin: N.LIMITS.minLeadMin, maxPassengers: N.LIMITS.maxPassengers }, tz: N.TZ_DEFAULT });
  }
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  const ip = String((event.headers || {})["x-nf-client-connection-ip"] || (event.headers || {})["x-forwarded-for"] || "x").split(",")[0].trim();
  if (!deps.noLimit && limited(ip)) return B.J(429, { ok: false, error: "Slow down a moment and try again." });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false, error: "Bad request." }); }
  if (b.website) return B.J(200, { ok: true });
  if (b.action === "network") {            // Tony's own surfaces only. "visit" counts a landing (no personal data); "join" is a person typing their own details with consent.
    if (b.kind === "visit") { const v = NW.visit(b, now); const r = await sb("noir_network", { method: "POST", prefer: "return=minimal", body: v.row }); return B.J(200, { ok: true, stored: !!r.ok }); }
    if (b.kind === "optout") { const o = NW.optout(b); if (!o.ok) return B.J(422, { ok: false, errors: [o.error] }); const flt = o.phone && o.email ? "or=(phone.eq." + encodeURIComponent(o.phone) + ",email.eq." + encodeURIComponent(o.email) + ")" : o.phone ? "phone=eq." + encodeURIComponent(o.phone) : "email=eq." + encodeURIComponent(o.email); const r = await sb("noir_network?kind=eq.join&revoked_at=is.null&" + flt, { method: "PATCH", prefer: "return=minimal", body: { revoked_at: now } }); return r.ok ? B.J(200, { ok: true, message: "Done. If you were on Tony's list, you are removed." }) : B.J(503, { ok: false, error: "Could not process that right now. Please try again soon." }); }
    const v = NW.join(b, now); if (!v.ok) return B.J(422, { ok: false, errors: [v.error] });
    const r = await sb("noir_network", { method: "POST", prefer: "return=minimal", body: v.row });
    if (!r.ok) return B.J(503, { ok: false, error: "The list opens shortly. Nothing was saved. Please try again soon." });
    await BM.send(BM.noirInterest(v.contact, { kind: "launch", consentAt: now, network: { source: v.row.source, entry: v.row.entry, business: v.row.business, referredBy: v.row.referred_by, pref: v.row.comms_pref, demo: v.row.wants_demo, neighborhood: v.row.neighborhood } }), deps);
    return B.J(200, { ok: true, message: "You're on Tony's NOIR list. He'll reach out himself." });
  }
  if (b.action === "survey") {             // anonymous: only the whitelisted answers are read; the IP is used for rate limiting in memory only and is never stored
    const v = SV.validate(b, now); if (!v.ok) return B.J(422, { ok: false, error: v.error });
    const r = await sb("noir_tip_survey", { method: "POST", prefer: "return=minimal", body: v.row });
    return r.ok ? B.J(200, { ok: true }) : B.J(503, { ok: false, stored: false });
  }                                   // honeypot: a person never fills this
  // the page sends the rider's wall-clock date + time (Eastern); the engine turns it into the real instant, DST-safe
  if (b.date && b.time && !b.startsAt) { const u = N.localToUtc(b.date, b.time, N.TZ_DEFAULT); if (u) b.startsAt = u.toISOString(); }
  if (b.action === "preview") {            // what a standing route would put on the calendar (nothing is saved)
    const rule = Object.assign({}, b.rule, { tz: N.TZ_DEFAULT }), errs = N.validateRule(rule); if (errs.length) return B.J(422, { ok: false, errors: errs });
    const parr = b.klass === "luxury" ? N.arrivesOn("luxury") : null;
    if (parr && rule.startDate < parr) return B.J(422, { ok: false, errors: ["Our luxury line arrives February 1, 2027. Start the route on or after that day."] });
    const phz = parr ? Math.min(N.LIMITS.maxAdvanceDays, Math.ceil((new Date(parr + "T00:00:00Z") - new Date(now)) / 86400000) + N.LIMITS.defaultHorizonDays) : N.LIMITS.defaultHorizonDays;
    const occ = N.expandOccurrences(rule, { now, horizonDays: phz });
    return B.J(200, { ok: true, count: occ.length, occurrences: occ.slice(0, 12).map(function (o) { return { date: o.date, startsAt: o.startsAt }; }), horizonDays: N.LIMITS.defaultHorizonDays });
  }
  const f = await loadFleet(sb);
  const closed = () => B.J(503, { ok: false, error: "NOIR bookings open shortly. Nothing was saved. Please try again soon." });

  if (b.action === "review") {             // a rider's review: emailed to Tony, no table needed. Rating 1-5 required; everything else optional.
    const rating = parseInt(b.rating, 10), clean = function (v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001F]/g, " ").trim().slice(0, n); };
    if (!(rating >= 1 && rating <= 5)) return B.J(422, { ok: false, error: "Pick 1 to 5 stars." });
    const rv = { rating: rating, comment: clean(b.comment, 600), name: clean(b.name, 80), contact: clean(b.contact, 200) };
    if (!rv.comment && rating <= 3) return B.J(422, { ok: false, error: "Tell us a little about what happened." });
    await BM.send(BM.noirReview(rv), deps);
    return B.J(200, { ok: true, message: "Thank you. Tony reads every review himself." });
  }
  if (b.action === "interest") {
    const c = N.contactOf(b.contact); if (!c) return B.J(422, { ok: false, errors: ["Add your name and a phone or email."] });
    if (!f.live) return closed();
    const veh = f.fleet.find(function (v) { return v.id === b.vehicleId; });
    const r = await sb("noir_interest", { method: "POST", prefer: "return=minimal", body: { vehicle_id: veh ? veh.id : null, kind: veh ? "vehicle" : (b.kind === "driver" ? "driver" : "launch"), name: c.name, phone: c.phone, email: c.email, consent_at: now } });
    if (r.ok) await BM.send(BM.noirInterest(c, { vehicle: veh, kind: veh ? "vehicle" : (b.kind === "driver" ? "driver" : "launch"), consentAt: now }), deps);
    return r.ok ? B.J(200, { ok: true, message: "You're on the list. We'll reach out first." }) : closed();
  }

  if (b.action === "driverapply") {       // APPLIED gate only. Collects now; never approves, never authorizes, never promises paid work.
    const v = D.validateApplication(b, { now }); if (!v.ok) return B.J(422, { ok: false, errors: v.errors });
    const a = v.application; let stored = false, id = null;
    const ins = await sb("noir_drivers", { method: "POST", prefer: "return=representation", body: { status: "applied", name: a.name, preferred: a.preferred, phone: a.phone, email: a.email, city: a.city, zip: a.zip, license_state: a.licenseState, years_driving: a.yearsDriving, years_professional: a.yearsProfessional, application: a } });
    if (ins.ok && Array.isArray(ins.data) && ins.data[0]) {
      stored = true; id = ins.data[0].id;
      await sb("noir_driver_vehicles", { method: "POST", prefer: "return=minimal", body: { driver_id: id, year: a.vehicle.year, make: a.vehicle.make, model: a.vehicle.model, trim: a.vehicle.trim, color: a.vehicle.color } });
      await sb("noir_driver_consents", { method: "POST", prefer: "return=minimal", body: ["age18", "contact", "accurate", "contractor"].map(function (k) { return { driver_id: id, kind: "apply_" + k, version: "2026-12-14", ip: ip }; }) });
      await sb("noir_driver_events", { method: "POST", prefer: "return=minimal", body: { driver_id: id, actor: "applicant", action: "applied" } });
    } else if (f.live) {                      // driver tables not applied yet: keep the applicant's name and number on the existing interest list; Tony's email carries the full application
      await sb("noir_interest", { method: "POST", prefer: "return=minimal", body: { vehicle_id: null, kind: "driver", name: a.name, phone: a.phone, email: a.email, consent_at: now } });
    }
    const mail = await BM.send(BM.noirDriverApplication(a, { stored: stored, id: id, consentAt: now }), deps);
    if (!stored && !f.live && !(mail && mail.ok)) return closed();   // nothing saved and the email did not go: say so honestly, store nothing
    return B.J(200, { ok: true, message: "Application received. A person reviews every application. Nothing is promised yet: Tony approves each driver and each car personally, and paid trips open only after Georgia licensing and for-hire insurance are in place." });
  }

  if (b.action === "book") {
    if (b.lane) b.notes = D.laneNotes(b);        // airport run / help at the door: the extra details ride in the notes behind a lane tag
    const v = N.validateBooking(b, { now }); if (!v.ok) return B.J(422, { ok: false, errors: v.errors });
    const cv = CAB.validateCabin(b.cabin); if (!cv.ok) return B.J(422, { ok: false, errors: cv.errors }); v.booking.notes = CAB.withCabin(v.booking.notes, cv.cabin);
    if (!f.live) return closed();
    const bk = v.booking, ex = await sb("noir_bookings?select=*&status=in.(requested,confirmed,assigned,in_progress)&starts_at=lt." + encodeURIComponent(new Date(new Date(bk.endsAt).getTime() + 3600000).toISOString()) + "&ends_at=gt." + encodeURIComponent(new Date(new Date(bk.startsAt).getTime() - 3600000).toISOString()));
    const existing = ex.ok && Array.isArray(ex.data) ? ex.data : [];
    if (N.findRiderConflicts(existing, bk.contact.key, bk.startsAt, bk.endsAt).length) return B.J(409, { ok: false, errors: ["You already have a trip at that time."] });
    const st = N.initialStatus(bk.klass, f.fleet, existing, bk.startsAt, bk.endsAt);
    if (st.note === "time_taken") return B.J(409, { ok: false, errors: ["That time is taken. Pick another."] });
    const r = await sb("noir_bookings", { method: "POST", prefer: "return=representation", body: { kind: "single", status: st.status, hold_note: st.note, vehicle_id: st.vehicle_id, klass: bk.klass, pickup: bk.pickup, dropoff: bk.dropoff, starts_at: bk.startsAt, ends_at: bk.endsAt, passengers: bk.passengers, contact: bk.contact, contact_key: bk.contact.key, notes: bk.notes } });
    if (!r.ok) return closed();
    const bid = Array.isArray(r.data) && r.data[0] ? r.data[0].id : null;
    await BM.send(BM.noirRide(bk, { id: bid, status: st.status, note: st.note, vehicle: f.fleet.find(function (v) { return v.id === st.vehicle_id; }) }), deps);
    return B.J(200, { ok: true, id: bid, status: st.status, note: st.note, message: note(st.note) });
  }

  if (b.action === "datenight" || b.action === "fullday") {      // the two package types: one booking each, held on the calendar like any other request
    const st = await loadSettings(sb), v = b.action === "datenight" ? N.validateDateNight(b, { now }) : N.validateFullDay(b, { now, settings: st });
    if (!v.ok) return B.J(422, { ok: false, errors: v.errors });
    const cv2 = CAB.validateCabin(b.cabin); if (!cv2.ok) return B.J(422, { ok: false, errors: cv2.errors }); v.booking.notes = CAB.withCabin(v.booking.notes, cv2.cabin);
    if (!f.live) return closed();
    const bk = v.booking, ex = await sb("noir_bookings?select=*&status=in.(requested,confirmed,assigned,in_progress)&starts_at=lt." + encodeURIComponent(new Date(new Date(bk.endsAt).getTime() + 3600000).toISOString()) + "&ends_at=gt." + encodeURIComponent(new Date(new Date(bk.startsAt).getTime() - 3600000).toISOString()));
    const existing = ex.ok && Array.isArray(ex.data) ? ex.data : [];
    if (N.findRiderConflicts(existing, bk.contact.key, bk.startsAt, bk.endsAt).length) return B.J(409, { ok: false, errors: ["You already have a trip at that time."] });
    const stt = N.initialStatus(bk.klass, f.fleet, existing, bk.startsAt, bk.endsAt);
    if (stt.note === "time_taken") return B.J(409, { ok: false, errors: ["That time is taken. Pick another."] });
    const r = await sb("noir_bookings", { method: "POST", prefer: "return=representation", body: { kind: "single", status: stt.status, hold_note: stt.note, vehicle_id: stt.vehicle_id, klass: bk.klass, pickup: bk.pickup, dropoff: bk.dropoff, starts_at: bk.startsAt, ends_at: bk.endsAt, passengers: bk.passengers, contact: bk.contact, contact_key: bk.contact.key, notes: bk.notes } });
    if (!r.ok) return closed();
    const bid = Array.isArray(r.data) && r.data[0] ? r.data[0].id : null;
    await BM.send((b.action === "datenight" ? BM.noirDateNight : BM.noirFullDay)(bk, { id: bid, status: stt.status, note: stt.note, settings: st, vehicle: f.fleet.find(function (x) { return x.id === stt.vehicle_id; }) }), deps);
    return B.J(200, { ok: true, id: bid, status: stt.status, note: stt.note, message: note(stt.note) + (b.action === "fullday" ? " " + N.dayTerms(st) : "") });
  }

  if (b.action === "route") {
    const c = N.contactOf(b.contact), pickup = N.clean(b.pickup), dropoff = N.clean(b.dropoff), rule = Object.assign({}, b.rule, { tz: N.TZ_DEFAULT }), errs = N.validateRule(rule);
    const klass = b.klass === "luxury" ? "luxury" : "standard";
    const arr = N.arrivesOn(klass); if (arr && rule.startDate && rule.startDate < arr) errs.push("Our luxury line arrives February 1, 2027. Start the route on or after that day.");
    if (!c) errs.push("Add your name and a phone or email."); if (!pickup) errs.push("Where should we pick you up?"); if (!dropoff) errs.push("Where are you going?");
    if (errs.length) return B.J(422, { ok: false, errors: errs });
    if (!f.live) return closed();
    const hz = arr ? Math.min(N.LIMITS.maxAdvanceDays, Math.ceil((new Date(arr + "T00:00:00Z") - new Date(now)) / 86400000) + N.LIMITS.defaultHorizonDays) : N.LIMITS.defaultHorizonDays, occ = N.expandOccurrences(rule, { now, horizonDays: hz });
    if (!occ.length) return B.J(422, { ok: false, errors: ["That schedule has no trips in the next " + N.LIMITS.defaultHorizonDays + " days."] });
    const rr = await sb("noir_routes", { method: "POST", prefer: "return=representation", body: { contact: c, contact_key: c.key, pickup: pickup, dropoff: dropoff, klass: klass, rule: rule } });
    const route = rr.ok && Array.isArray(rr.data) ? rr.data[0] : null; if (!route) return closed();
    // check every occurrence against what is already on the calendar (and against the earlier trips of this same route); a clash is skipped and reported, never double-booked
    const win = { from: occ[0].startsAt, to: occ[occ.length - 1].endsAt }, ex = await sb("noir_bookings?select=*&status=in.(requested,confirmed,assigned,in_progress)&starts_at=lt." + encodeURIComponent(new Date(new Date(win.to).getTime() + 3600000).toISOString()) + "&ends_at=gt." + encodeURIComponent(new Date(new Date(win.from).getTime() - 3600000).toISOString()));
    const seen = ex.ok && Array.isArray(ex.data) ? ex.data.slice() : [], rows = [], skipped = [];
    occ.forEach(function (o) {
      if (N.findRiderConflicts(seen, c.key, o.startsAt, o.endsAt).length) { skipped.push(o.date); return; }
      const st = N.initialStatus(klass, f.fleet, seen, o.startsAt, o.endsAt); if (st.note === "time_taken") { skipped.push(o.date); return; }
      const row = { kind: "occurrence", route_id: route.id, status: st.status, hold_note: st.note, vehicle_id: st.vehicle_id, klass: klass, pickup: pickup, dropoff: dropoff, starts_at: o.startsAt, ends_at: o.endsAt, passengers: Math.max(1, Math.min(N.LIMITS.maxPassengers, parseInt(b.passengers, 10) || 1)), contact: c, contact_key: c.key, notes: "" };
      rows.push(row); seen.push(row);
    });
    if (!rows.length) { await sb("noir_routes?id=eq." + route.id, { method: "DELETE", prefer: "return=minimal" }); return B.J(409, { ok: false, errors: ["Every trip on that schedule clashes with something already booked."] }); }
    const ins = await sb("noir_bookings", { method: "POST", prefer: "return=minimal", body: rows });
    if (!ins.ok) { await sb("noir_routes?id=eq." + route.id, { method: "DELETE", prefer: "return=minimal" }); return closed(); }
    await BM.send(BM.noirRoute({ contact: c, pickup: pickup, dropoff: dropoff, klass: klass, rule: rule }, { routeId: route.id, occurrences: rows.length, skipped: skipped, first: rows[0].starts_at, passengers: rows[0].passengers }), deps);
    return B.J(200, { ok: true, routeId: route.id, occurrences: rows.length, skipped: skipped, first: rows[0].starts_at, message: "Your standing route is on the calendar: " + rows.length + " trips so far, more added as the weeks come." + (skipped.length ? " " + skipped.length + " clashed with something already booked and were left off." : "") });
  }
  return B.J(400, { ok: false, error: "Unknown request." });
};
function note(n) {
  if (n === "luxury_coming_soon") return "Request received. Our luxury line is coming soon; we'll reach out first.";
  if (n === "vehicle_held") return "Request received and held on the calendar. We'll confirm with you.";
  return "Request received and held on the calendar. We'll confirm once your date is in service.";
}
