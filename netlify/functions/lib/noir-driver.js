"use strict";
// NOIR driver side. Pure functions, no network, so every rule is testable. Built from the Dec 14 rider + driver research.
// THREE SEPARATE GATES (never collapsed into one):
//   1. APPLIED      anyone can apply now; nothing is promised.
//   2. APPROVED     Tony personally approves the driver (and each car). Owner only.
//   3. AUTHORIZED   cleared to take PAID bookings. Needs the driver's documents + checks AND the company's own Georgia licensing + for-hire insurance.
// Classification (limousine carrier vs TNC) is UNSETTLED: nothing here hard-codes one. The company gates are answers Tony records in his open decisions;
// the per-path document extras are data below and apply only once he has picked a path.
// Nothing here invents Tony's numbers: the take rate, the mileage-deduction rate and every price are inputs, and a missing one returns "not set", never a guess.
const STATUS = ["applied", "approved", "authorized", "suspended", "rejected"];
const MIN_CAR_YEAR = 2018;       // Tony, Dec 14: 2018 or newer, luxury / exotic / foreign. "Foreign" scope is his open call, so make is flagged for his review, never auto-rejected.

// the ranked rider lanes (research report §5) + the already-approved bundle. `tab` is where the card sends the rider; `lane` tags the booking for the owner email.
const LANES = [
  { key: "airport", rank: 1, title: "AIRPORT & EARLY MORNING", line: "A named driver rostered for your flight. Meets you, helps with bags. No lot, no gamble at 4am.", tab: "book" },
  { key: "standing", rank: 2, title: "STANDING ROUTE", line: "Commute, dialysis, school, church. Same driver, a named backup told to you in advance, one price kept.", tab: "route" },
  { key: "help", rank: 3, title: "HELP AT THE DOOR", line: "Door to door for older riders and riders with low vision. A family member can book it for them.", tab: "book" },
  { key: "errands", rank: 4, title: "ERRANDS & FULL DAY", line: "A driver who waits: pharmacy, clinic, shops. Or the whole day. Date night too.", tab: "fd" }
];
const BUNDLE = [   // already approved by Tony. Sanctuary ride spec (Tony, Dec 14): a calm after-work cabin ride: quiet, low light, no-talk by default, the wind-down ride home.
  { key: "airport_run", title: "Airport run", lane: "airport" }, { key: "daily_needs", title: "Daily needs ride", lane: "errands" },
  { key: "care_ride", title: "Care ride for older riders", lane: "help" }, { key: "sanctuary", title: "Sanctuary ride", lane: "sanctuary" }
];
const LANE_KEYS = ["airport", "help", "sanctuary"];   // lanes that ride on the one-time ride form and carry extra detail in its notes
const HELP_OPTS = { door: "Driver comes to the door and helps in and out", bags: "Help carrying bags or groceries", wait: "Driver waits at the stop", arm: "Arm to hold (no lifting, no transfers)", lowvision: "Rider has low vision" };

function cl(t, max) { return String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max || 300); }
// Extra rider details become readable lines in the booking notes behind a lane tag, so no schema change is needed and the owner email and admin show them as-is.
const SANCT_TEMP = { cool: "cool", warm: "warm" };
function laneNotes(b) {
  b = b || {}; const lane = LANE_KEYS.indexOf(b.lane) >= 0 ? b.lane : null, out = [];
  if (lane === "airport") {
    out.push("[AIRPORT RUN]");
    if (cl(b.flight, 12)) out.push("Flight " + cl(b.flight, 12).toUpperCase());
    if (cl(b.airline, 40)) out.push("Airline " + cl(b.airline, 40));
    if (Number.isInteger(b.bags) && b.bags >= 0 && b.bags <= 20) out.push(b.bags + " bag" + (b.bags === 1 ? "" : "s"));
    if (b.direction === "to" || b.direction === "from") out.push(b.direction === "to" ? "To the airport" : "From the airport (meet at arrivals)");
  }
  if (lane === "help") {
    out.push("[HELP AT THE DOOR]");
    const wants = (Array.isArray(b.help) ? b.help : []).filter(function (k) { return HELP_OPTS[k]; }).map(function (k) { return HELP_OPTS[k]; });
    if (wants.length) out.push("Help needed: " + wants.join("; "));
    const fc = b.forContact || {};
    if (cl(fc.name, 80)) out.push("BOOKED FOR (the rider): " + cl(fc.name, 80) + (cl(fc.phone, 30) ? ", " + cl(fc.phone, 30) : "") + ". Booked by the contact above (family / helper).");
  }
  if (lane === "sanctuary") {       // quiet by default: a rider only has to ask for the opposite
    out.push("[SANCTUARY RIDE]");
    out.push(b.talk === "chat" ? "Conversation welcome" : "Quiet cabin: no talking unless the rider speaks first");
    out.push("Low light");
    out.push(b.music === "soft" ? "Soft music" : "No music");
    if (SANCT_TEMP[b.temp]) out.push("Cabin " + SANCT_TEMP[b.temp]);
    if (cl(b.stop, 80)) out.push("One stop on the way: " + cl(b.stop, 80));
  }
  const free = cl(b.notes, 300); if (free) out.push(free);
  return out.length ? out.join(" | ").slice(0, 600) : "";
}
function laneOfNotes(notes) { const m = /^\[(AIRPORT RUN|HELP AT THE DOOR|SANCTUARY RIDE)\]/.exec(String(notes || "")); return m ? (m[1] === "AIRPORT RUN" ? "airport" : (m[1] === "SANCTUARY RIDE" ? "sanctuary" : "help")) : null; }

// ---- driver application (the APPLIED gate). Collects now. No SSN, bank numbers, passwords, or licence images here: the checks run through a vendor flow Tony chooses later. ----
function phoneOk(p) { const d = String(p || "").replace(/\D/g, ""); return d.length === 10 ? "+1" + d : (d.length === 11 && d[0] === "1" ? "+" + d : ""); }
function emailOk(e) { e = String(e || "").trim().toLowerCase(); return /^[^\s,()*%_\\<>]+@[^\s,()*%_\\<>]+\.[^\s,()*%_\\<>]+$/.test(e) && e.length <= 200 ? e : ""; }
function validateApplication(b, opts) {
  opts = opts || {}; b = b || {}; const errs = [], year = (opts.now ? new Date(opts.now) : new Date()).getUTCFullYear();
  const name = cl(b.name, 80), phone = phoneOk(b.phone), email = emailOk(b.email), city = cl(b.city, 80), zip = String(b.zip || "").replace(/\D/g, "").slice(0, 5);
  if (!name) errs.push("Add your full name as it appears on your licence.");
  if (!phone) errs.push("Add a mobile number we can text or call.");
  if (!email) errs.push("Add an email address.");
  if (!city) errs.push("Add your city."); if (zip.length !== 5) errs.push("Add your 5-digit ZIP.");
  const lic = String(b.licenseState || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2); if (lic.length !== 2) errs.push("Add the state on your driver's licence.");
  const yrs = Number(b.yearsDriving); if (!Number.isFinite(yrs) || yrs < 0 || yrs > 70) errs.push("Add how many years you have driven (0 to 70).");
  const car = b.vehicle || {}, cy = Number(car.year), make = cl(car.make, 40), model = cl(car.model, 40);
  if (!make || !model) errs.push("Add your car's make and model.");
  if (!Number.isInteger(cy) || cy < 1990 || cy > year + 1) errs.push("Add your car's year.");
  else if (cy < MIN_CAR_YEAR) errs.push("NOIR cars are " + MIN_CAR_YEAR + " or newer.");
  const c = b.consents || {};
  if (c.age18 !== true) errs.push("You must be 18 or older.");
  if (c.contact !== true) errs.push("Please agree to be contacted about your application.");
  if (c.accurate !== true) errs.push("Please confirm everything is true. False information means removal.");
  if (c.contractor !== true) errs.push("Please acknowledge you would drive as an independent contractor with your own car.");
  if (errs.length) return { ok: false, errors: errs };
  const days = (Array.isArray(b.days) ? b.days : []).filter(function (d) { return ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(d) >= 0; });
  return { ok: true, errors: [], application: {
    name: name, preferred: cl(b.preferred, 40) || null, phone: phone, email: email, city: city, zip: zip, licenseState: lic, yearsDriving: yrs,
    yearsProfessional: Number.isFinite(Number(b.yearsProfessional)) ? Math.max(0, Math.min(70, Number(b.yearsProfessional))) : null,
    vehicle: { year: cy, make: make, model: model, trim: cl(car.trim, 40) || null, color: cl(car.color, 30) || null, doors: Number.isInteger(car.doors) ? car.doors : null,
      eligibility: "owner review", note: "Luxury / exotic / foreign, " + MIN_CAR_YEAR + " or newer. Tony approves each car; the make list is his call." },
    days: days, hours: cl(b.hours, 120) || null, recurringInterest: b.recurringInterest === true, airportInterest: b.airportInterest === true, lateNight: b.lateNight === true,
    seniorHelp: b.seniorHelp === true, referral: cl(b.referral, 120) || null
  } };
}

// ---- the company side of the AUTHORIZED gate: Tony's recorded answers. A path is a choice, not a default. ----
const PATHS = { limousine: "Limousine carrier (Georgia DPS certificate)", tnc: "Ride share network / TNC licence" };
// per-path document extras. Only used after Tony picks a path; undecided means nobody can be authorized yet.
const DOCS_BASE = ["drivers_license", "vehicle_registration", "insurance_for_hire"];
const DOCS_EXTRA = { limousine: ["vehicle_inspection"], tnc: [] };
function pathOf(decisions) { const a = String((decisions || {}).licence_path || "").toLowerCase(); return a.indexOf("limo") >= 0 ? "limousine" : (/\btnc\b|ride ?share/.test(a) ? "tnc" : null); }
function yes(v) { return /^(yes|y|true|done|received|in place|approved)\b/i.test(String(v || "").trim()); }
function companyReady(decisions) {
  const d = decisions || {}, missing = [];
  if (!pathOf(d)) missing.push("Choose the Georgia licence path (limousine carrier or TNC) in your open decisions.");
  if (!yes(d.dps_licence_received)) missing.push("Georgia DPS licence/certificate received (answer 'yes received' once you hold it).");
  if (!yes(d.carrier_insurance_in_place)) missing.push("For-hire carrier insurance in place (answer 'yes in place' once the policy is bound).");
  return { ready: missing.length === 0, path: pathOf(d), missing: missing };
}
// can this driver be AUTHORIZED to take paid bookings? Returns every reason it cannot, so Tony sees the whole list at once.
function authorizeCheck(drv, ctx) {
  ctx = ctx || {}; const why = [], now = ctx.now ? new Date(ctx.now).getTime() : Date.now(), co = companyReady(ctx.decisions);
  if (!drv || drv.status !== "approved") why.push("Driver is not approved yet. Approve the driver first.");
  co.missing.forEach(function (m) { why.push("Company: " + m); });
  const cars = (ctx.vehicles || []).filter(function (v) { return v.status === "approved"; }); if (!cars.length) why.push("No approved car on file.");
  const need = DOCS_BASE.concat(co.path ? DOCS_EXTRA[co.path] : []);
  need.forEach(function (t) {
    const d = (ctx.documents || []).filter(function (x) { return x.type === t && x.status === "verified"; })[0];
    if (!d) why.push("Document not verified: " + t.replace(/_/g, " ") + "."); else if (d.expires && new Date(d.expires).getTime() < now) why.push("Document expired: " + t.replace(/_/g, " ") + ".");
  });
  const ch = (ctx.checks || []).filter(function (x) { return x.result === "clear" && (!x.expires || new Date(x.expires).getTime() > now); });
  ["criminal", "sex_offender", "mvr"].forEach(function (k) { if (!ch.some(function (x) { return x.kind === k; })) why.push("Background check not clear and current: " + k.replace(/_/g, " ") + "."); });
  ["contractor_agreement", "background_disclosure", "drug_alcohol_policy"].forEach(function (k) { if (!(ctx.consents || []).some(function (x) { return x.kind === k; })) why.push("Not signed: " + k.replace(/_/g, " ") + "."); });
  return { ok: why.length === 0, reasons: why, path: co.path };
}

// ---- the pay statement shown BEFORE a driver accepts a job. NOIR's cut is a fixed % Tony sets (open decision); never varies by trip. Tips are 100% the driver's. ----
function money(x) { return Math.round(x * 100) / 100; }
function payStatement(j, opts) {
  j = j || {}; opts = opts || {};
  const pct = Number(opts.takeRatePct); if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) return { ok: false, reason: "take_rate_not_set" };
  const price = Number(j.riderPrice); if (!Number.isFinite(price) || price <= 0) return { ok: false, reason: "price_not_set" };
  const paid = Math.max(0, Number(j.paidMiles) || 0), pos = Math.max(0, Number(j.positioningMiles) || 0), min = Math.max(0, Number(j.clockMinutes) || 0);
  const cut = money(price * pct / 100), pay = money(price - cut), hrs = min / 60;
  return { ok: true, riderPrice: money(price), noirPct: pct, noirCut: cut, driverPay: pay, tipsToDriverPct: 100, paidMiles: paid, positioningMiles: pos, totalMiles: money(paid + pos),
    clockHours: money(hrs), perHour: hrs > 0 ? money(pay / hrs) : null, perMile: paid + pos > 0 ? money(pay / (paid + pos)) : null,
    perMilePaidOnly: paid > 0 ? money(pay / paid) : null, unpaidPickupPct: paid + pos > 0 ? money(pos / (paid + pos) * 100) : null,
    // every number in plain words, in the order the money moves, so nothing is a surprise after the trip
    lines: ["The rider pays $" + money(price).toFixed(2) + ".", "NOIR keeps " + pct + "%, one flat percentage on every ride: $" + cut.toFixed(2) + ".", "You earn $" + pay.toFixed(2) + " for this ride.", "Miles: " + paid + " with the rider + " + pos + " getting to the pickup = " + money(paid + pos) + " in all" + (pos > 0 && paid + pos > 0 ? " (" + money(pos / (paid + pos) * 100) + "% is the unpaid trip to the pickup)." : "."), (paid + pos > 0 ? "That is $" + money(pay / (paid + pos)).toFixed(2) + " for every mile you drive, pickup included" : "Miles not given") + (hrs > 0 ? ", and $" + money(pay / hrs).toFixed(2) + " for every hour on the clock." : "."), "Tips are 100% yours. Declining costs you nothing."],
    line: "Rider pays $" + money(price).toFixed(2) + ". NOIR keeps " + pct + "% ($" + cut.toFixed(2) + "). You earn $" + pay.toFixed(2) + " over " + money(paid + pos) + " miles" + (hrs > 0 ? " and " + money(hrs) + " hours = $" + money(pay / hrs).toFixed(2) + "/hr" : "") + ". Tips are 100% yours. Declining costs you nothing." };
}

// ---- built-in mileage log + tax summary (the functions drivers pay Gridwise/Stride for). An estimate, not tax advice. ----
function mileageSummary(trips, opts) {
  opts = opts || {}; let paid = 0, pos = 0, earn = 0, tips = 0, n = 0;
  (trips || []).forEach(function (t) { n++; paid += Math.max(0, +t.paidMiles || 0); pos += Math.max(0, +t.positioningMiles || 0); earn += Math.max(0, +t.driverPay || 0); tips += Math.max(0, +t.tips || 0); });
  const tot = paid + pos, rate = Number(opts.mileageRate), out = { trips: n, paidMiles: money(paid), positioningMiles: money(pos), totalMiles: money(tot), deadheadPct: tot > 0 ? money(pos / tot * 100) : null, earnings: money(earn), tips: money(tips), gross: money(earn + tips) };
  if (Number.isFinite(rate) && rate > 0) {
    out.mileageDeduction = money(tot * rate); const net = Math.max(0, out.gross - out.mileageDeduction);
    out.estimatedNet = money(net); out.estimatedSelfEmploymentTax = money(net * 0.9235 * 0.153);   // 15.3% on 92.35% of net, federal; before the Social Security wage cap and before income tax
    out.note = "Estimate only, not tax advice. Federal self-employment tax only; confirm with a tax professional.";
  } else out.note = "Set the mileage rate to see the deduction estimate.";
  return out;
}

// ---- route planner v1: the whole day, sequenced, with gaps and clashes flagged and earnings up front ----
// jobs: [{id,label,startsAt,endsAt,pickup,dropoff,driverPay?}]. legMinutes(from,to) is an injected drive-time estimator; with none, drive time is "not estimated" (routing provider is Tony's call).
function dayPlan(jobs, opts) {
  opts = opts || {}; const buf = opts.minBufferMin == null ? 15 : opts.minBufferMin, short = opts.shortJobMin == null ? 90 : opts.shortJobMin;
  const list = (jobs || []).slice().sort(function (a, b) { return new Date(a.startsAt) - new Date(b.startsAt); }), legs = [], flags = []; let pay = 0, paySet = 0;
  list.forEach(function (j, i) {
    if (j.driverPay != null && Number.isFinite(+j.driverPay)) { pay += +j.driverPay; paySet++; }
    if (i === 0) return; const p = list[i - 1], gap = (new Date(j.startsAt) - new Date(p.endsAt)) / 60000;
    const drive = typeof opts.legMinutes === "function" ? opts.legMinutes(p.dropoff, j.pickup) : null, need = (drive == null ? 0 : drive) + buf;
    let kind = "ok"; if (gap < 0) kind = "overlap"; else if (gap < need) kind = "too_tight"; else if (gap >= short + need) kind = "open_slot"; else if (gap > need + 45) kind = "dead_time";
    legs.push({ from: p.id, to: j.id, gapMin: Math.round(gap), driveMin: drive, kind: kind });
    if (kind === "overlap" || kind === "too_tight") flags.push({ level: "red", between: [p.id, j.id], text: kind === "overlap" ? "These two jobs overlap." : "Not enough time to get from one to the next." });
    if (kind === "open_slot") flags.push({ level: "amber", between: [p.id, j.id], text: "Open " + Math.round(gap) + " minutes: room for a short job." });
    if (kind === "dead_time") flags.push({ level: "amber", between: [p.id, j.id], text: "Dead time of " + Math.round(gap) + " minutes between jobs." });
  });
  const first = list[0], last = list[list.length - 1], clock = first ? (new Date(last.endsAt) - new Date(first.startsAt)) / 3600000 : 0;
  return { jobs: list.length, order: list.map(function (j) { return j.id; }), legs: legs, flags: flags, clockHours: money(clock), earnings: paySet === list.length ? money(pay) : null, earningsKnownFor: paySet,
    perClockHour: paySet === list.length && clock > 0 ? money(pay / clock) : null, driveTimeEstimated: typeof opts.legMinutes === "function" };
}
// forward earnings: the next N days of confirmed jobs grouped by date (Eastern), so a driver sees what the week pays before it starts
function forwardEarnings(jobs, opts) {
  opts = opts || {}; const tz = opts.tz || "America/New_York", f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }), by = {};
  (jobs || []).forEach(function (j) { const d = f.format(new Date(j.startsAt)); (by[d] = by[d] || { date: d, jobs: 0, pay: 0, unpriced: 0 }); by[d].jobs++; if (j.driverPay != null && Number.isFinite(+j.driverPay)) by[d].pay = money(by[d].pay + +j.driverPay); else by[d].unpriced++; });
  const days = Object.keys(by).sort().map(function (k) { return by[k]; });
  return { days: days, total: money(days.reduce(function (s, d) { return s + d.pay; }, 0)), unpriced: days.reduce(function (s, d) { return s + d.unpriced; }, 0) };
}
module.exports = { STATUS, MIN_CAR_YEAR, LANES, BUNDLE, HELP_OPTS, laneNotes, laneOfNotes, validateApplication, PATHS, DOCS_BASE, DOCS_EXTRA, pathOf, companyReady, authorizeCheck, payStatement, mileageSummary, dayPlan, forwardEarnings };
