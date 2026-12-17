"use strict";
// NOIR: the booking engine + fleet rules. Pure functions, no network, so every rule is testable.
// Rules kept here (from ChatGPT's final outline + Tony's Dec 9 orders):
//   - ADVANCE BOOKING is the headline: availability checks, conflict prevention, confirmations, reminders.
//   - RECURRING ROUTES are first-class: a standing route expands into real, individual occurrences on the calendar.
//   - A car is DISPATCHABLE only when it is active AND purchased + insured + verified + approved. A COMING SOON car is never dispatchable.
//   - Nothing here invents Tony's open decisions (pricing, cancellation, deposit, service area, provider, launch date): they are stubs in OPEN_DECISIONS.
// NOIR brand: the credit line is one constant so it can never drift. No "Potent" appears in anything customer-facing.
const MARK = "['PRÄDƏKT]®";
const BRAND = { name: "NOIR", credit: "by " + MARK };

// ---- fleet seed (Tony, Dec 9): the Buick Envista is the working standard car; the Stelvio Quadrifoglio is the luxury line, COMING SOON ----
const GATES = ["purchased", "insured", "verified", "approved"];
const FLEET_SEED = [
  { id: "envista-2024", name: "Buick Envista", make: "Buick", model: "Envista", trim: null, year: 2024, color: "Black", klass: "standard", status: "active", gates: { purchased: true, insured: false, verified: false, approved: false }, sort: 2,
    blurb: "The standard car. Clean, quiet, on time." },
  { id: "stelvio-quadrifoglio", name: "Alfa Romeo Stelvio Quadrifoglio", make: "Alfa Romeo", model: "Stelvio", trim: "Quadrifoglio", year: 2018, color: "Alfa Rosso", klass: "luxury", status: "coming_soon", gates: { purchased: false, insured: false, verified: false, approved: false }, sort: 1,
    blurb: "The luxury line. 505 HP, 2.9L twin-turbo V6, Q4 all-wheel drive. Coming soon: join the list to hear first." }
];
// ARRIVAL DATES (Tony, Dec 9): the Stelvio Quadrifoglio arrives FEBRUARY 1, 2027. It stays COMING SOON until then, and PRE-BOOKINGS ARE OPEN NOW for ride dates on or after that day (the deposit's funding engine).
// Bookings against it are only ever held ("requested"); no dispatch before it is purchased, insured, verified and approved. Kept in code so no database change is needed; the admin gates still decide dispatch.
// Listing hero (Dec 17): photo of THIS exact car (Carvana 4672274, Alfa Rosso). The earlier white showroom shot is retired (wrong colour). Real photos supplied: engine bay + rear seat; no exterior shot yet.
const HEROES = { "stelvio-quadrifoglio": "/noir/img/stelvio-4672274-engine.webp" };
const PHOTOS = { "stelvio-quadrifoglio": [{ src: "/noir/img/stelvio-4672274-engine.webp", alt: "Engine bay, 2.9L twin-turbo V6, Alfa Rosso paint" }, { src: "/noir/img/stelvio-4672274-interior.webp", alt: "Rear seat, red and black interior" }] };
// THE PLAN CAR (Tony, Dec 17): the 2018 Alfa Romeo Stelvio Quadrifoglio on Carvana, vehicle 4672274. Specs as Tony gave them.
// Colour and interior come from the listing (Tony/Quill, Dec 17); the page gives no VIN, so none is recorded. Price and mileage stay private (not public data).
// THE FACE CAR (Tony, Dec 17): the red Stelvio Quadrifoglio replaces the black Buick Envista as the car NOIR shows. The Envista stays on the roster
// (its gates and existing dispatch rules are untouched) but is no longer shown to the public and is listed last in admin.
// The live noir_vehicles table still holds the old display text, so these code-owned display fields are laid over the rows by id (no database change).
const FACE_ID = "stelvio-quadrifoglio", NOT_FACE = { "envista-2024": true };
const DISPLAY = { "stelvio-quadrifoglio": { year: 2018, color: "Alfa Rosso", sort: 1, face: true, blurb: "The luxury line. 505 HP, 2.9L twin-turbo V6, Q4 all-wheel drive. Coming soon: join the list to hear first." }, "envista-2024": { sort: 2, face: false, note: "No longer the face car (Tony, Dec 17)" } };
function faced(list) { return (list || []).map(function (v) { return Object.assign({}, v, DISPLAY[v.id] || {}); }).sort(function (a, b) { return (a.sort || 99) - (b.sort || 99); }); }
const SPECS = { "stelvio-quadrifoglio": { hp: 505, engine: "2.9L twin-turbo V6", drive: "Q4 all-wheel drive", exterior: "Alfa Rosso (red)", interior: "Red and black" } };
const LISTINGS = { "stelvio-quadrifoglio": { source: "Carvana", vehicleId: "4672274", url: "https://www.carvana.com/vehicle/4672274" } };
const ARRIVES = { "stelvio-quadrifoglio": "2027-02-01" };
function arrivesOn(klass, fleet) { const v = (fleet || FLEET_SEED).filter(function (x) { return x.klass === klass && ARRIVES[x.id]; })[0]; return v ? ARRIVES[v.id] : null; }
// Tony's open decisions. Stubs only: never filled in by Claude.
const OPEN_DECISIONS = [
  { key: "service_area", label: "Launch city and service area" },
  { key: "pricing", label: "Pricing by class, and the platform cut / driver split" },
  { key: "cancellation", label: "Cancellation and no-show policy (single trips and each recurring occurrence)" },
  { key: "payment_mode", label: "Deposit or pay-in-full (and for a recurring series)" },
  { key: "driver_insurance", label: "Driver insurance verification standard" },
  { key: "payment_provider", label: "Payment provider" },
  { key: "launch_date", label: "Launch date" },
  { key: "recurring_horizon", label: "How far ahead recurring occurrences are created" },
  // the two package types (Tony, Dec 14): the structure is built, the numbers are his. Dollar amounts as plain numbers, e.g. 400.
  { key: "day_price", label: "FULL DAY: daily price in dollars (from the driver's daily earnings goal + gas + your margin; the owner calculator suggests one)" },
  { key: "day_included_miles", label: "FULL DAY: miles included in the daily price (the cap)" },
  { key: "day_overage_per_mile", label: "FULL DAY: charge per mile past the cap, in dollars (e.g. 1.75)" },
  { key: "day_max_hours", label: "FULL DAY: longest day you will sell, in hours (4 to 12)" },
  { key: "date_night_price", label: "DATE NIGHT: package price in dollars (pickup, drop-off, wait or return, pickup after)" },
  // driver side (Dec 14): the structure is built, the numbers and licensing answers are his
  { key: "take_rate_pct", label: "NOIR fixed cut of every fare, in percent (one flat number, never varies by trip; shown to drivers before they accept)" },
  { key: "licence_path", label: "Georgia licence path: limousine carrier or TNC (decide after talking to DPS or a lawyer)" },
  { key: "dps_licence_received", label: "Georgia DPS licence/certificate received? (answer yes received when you hold it)" },
  { key: "carrier_insurance_in_place", label: "For-hire carrier insurance bound? (answer yes in place when it is)" },
  { key: "mileage_rate", label: "Mileage deduction rate per mile in dollars for the driver tax summary (the current IRS business rate; confirm with a tax professional)" },
  // Receipt Check (Dec 17): the structure is built; these three answers are Tony's and nothing is invented in their place
  { key: "receipt_pricing_source", label: "Receipt Check: the approved NOIR pricing source for the comparison" },
  { key: "receipt_retention", label: "Receipt Check: how long receipt evidence is kept" },
  { key: "receipt_privacy", label: "Receipt Check: the privacy notice text shown before a passenger uploads" }
];

function dispatchable(v) {
  if (!v || v.status !== "active") return false;              // a coming-soon, retired or unknown car is never dispatched
  const g = v.gates || {};
  return GATES.every(function (k) { return g[k] === true; });
}
function missingGates(v) { const g = (v && v.gates) || {}; return GATES.filter(function (k) { return g[k] !== true; }); }

// ---- time: local wall-clock in a time zone -> a real UTC instant (DST-safe) ----
const TZ_DEFAULT = "America/New_York";
function tzOffsetMs(utcMs, tz) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(utcMs)), g = {};
  p.forEach(function (x) { g[x.type] = x.value; });
  return Date.UTC(+g.year, +g.month - 1, +g.day, +g.hour, +g.minute, +g.second) - utcMs;
}
function localToUtc(dateStr, timeStr, tz) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || ""), t = /^(\d{2}):(\d{2})$/.exec(timeStr || "");
  if (!d || !t) return null; tz = tz || TZ_DEFAULT;
  const guess = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  let ms = guess - tzOffsetMs(guess, tz); ms = guess - tzOffsetMs(ms, tz);          // second pass settles the DST edge
  const back = tzOffsetMs(ms, tz); if (guess - back !== ms) return null;           // a wall-clock time that does not exist (spring-forward gap) is refused
  return new Date(ms);
}
function ymd(ms, tz) { const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); return p; }
function weekday(dateStr) { const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr); return new Date(Date.UTC(+d[1], +d[2] - 1, +d[3])).getUTCDay(); }
function addDays(dateStr, n) { const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr); const x = new Date(Date.UTC(+d[1], +d[2] - 1, +d[3] + n)); return x.getUTCFullYear() + "-" + String(x.getUTCMonth() + 1).padStart(2, "0") + "-" + String(x.getUTCDate()).padStart(2, "0"); }

// ---- limits (engineering guard rails, not Tony's business decisions) ----
const LIMITS = { maxAdvanceDays: 365, maxOccurrences: 120, defaultHorizonDays: 60, defaultDurationMin: 60, maxDurationMin: 720, bufferMin: 30, minLeadMin: 60, maxPassengers: 6, textMax: 200 };

// ---- recurring routes ----
// rule: { frequency: "daily"|"weekdays"|"weekly"|"custom", days:[0..6] (weekly/custom), time:"HH:MM", tz, startDate:"YYYY-MM-DD", endDate:"YYYY-MM-DD"|null, durationMin }
// overrides: [{ date:"YYYY-MM-DD", action:"skip" } | { date, action:"move", startsAt: ISO }]
function matchesDay(rule, dateStr) {
  const wd = weekday(dateStr);
  if (rule.frequency === "daily") return true;
  if (rule.frequency === "weekdays") return wd >= 1 && wd <= 5;
  if (rule.frequency === "weekly" || rule.frequency === "custom") return Array.isArray(rule.days) && rule.days.indexOf(wd) >= 0;
  return false;
}
function validateRule(rule) {
  const errs = []; rule = rule || {};
  if (["daily", "weekdays", "weekly", "custom"].indexOf(rule.frequency) < 0) errs.push("Pick how often: daily, weekdays, weekly or custom days.");
  if ((rule.frequency === "weekly" || rule.frequency === "custom") && !(Array.isArray(rule.days) && rule.days.length && rule.days.every(function (d) { return Number.isInteger(d) && d >= 0 && d <= 6; }))) errs.push("Pick at least one day of the week.");
  if (rule.frequency === "weekly" && Array.isArray(rule.days) && rule.days.length > 1) errs.push("A weekly route runs on one day; use custom for several days.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.time || "")) errs.push("Pick a pickup time.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rule.startDate || "")) errs.push("Pick a start date.");
  if (rule.endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(rule.endDate) || rule.endDate < rule.startDate)) errs.push("The end date must be on or after the start date.");
  const dur = rule.durationMin === undefined ? LIMITS.defaultDurationMin : rule.durationMin;
  if (!Number.isInteger(dur) || dur < 15 || dur > LIMITS.maxDurationMin) errs.push("The trip length must be between 15 minutes and 12 hours.");
  return errs;
}
// Expand a rule into occurrences within [fromMs, fromMs + horizon]. Skips and moves are honored. Deterministic, capped.
function expandOccurrences(rule, opts) {
  opts = opts || {}; const tz = rule.tz || TZ_DEFAULT, nowMs = opts.now ? new Date(opts.now).getTime() : Date.now();
  if (validateRule(rule).length) return [];
  const horizonDays = Math.min(opts.horizonDays || LIMITS.defaultHorizonDays, LIMITS.maxAdvanceDays), cap = Math.min(opts.max || LIMITS.maxOccurrences, LIMITS.maxOccurrences);
  const dur = rule.durationMin || LIMITS.defaultDurationMin, horizonEnd = nowMs + horizonDays * 86400000, ov = {};
  (opts.overrides || []).forEach(function (o) { if (o && o.date) ov[o.date] = o; });
  const out = []; let day = rule.startDate < ymd(nowMs, tz) ? ymd(nowMs, tz) : rule.startDate;
  for (let n = 0; n < LIMITS.maxAdvanceDays + 2 && out.length < cap; n++, day = addDays(day, 1)) {
    if (rule.endDate && day > rule.endDate) break;
    if (!matchesDay(rule, day)) continue;
    const o = ov[day]; if (o && o.action === "skip") continue;
    let start = localToUtc(day, rule.time, tz); if (!start) continue;
    if (o && o.action === "move" && o.startsAt && !isNaN(new Date(o.startsAt))) start = new Date(o.startsAt);
    if (start.getTime() > horizonEnd) break;
    if (start.getTime() < nowMs) continue;
    out.push({ date: day, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + dur * 60000).toISOString(), moved: !!(o && o.action === "move") });
  }
  return out;
}

// ---- conflict prevention: two trips on the same vehicle (plus a buffer) may not overlap ----
function overlaps(aStart, aEnd, bStart, bEnd, bufferMin) {
  const b = (bufferMin === undefined ? LIMITS.bufferMin : bufferMin) * 60000;
  return new Date(aStart).getTime() < new Date(bEnd).getTime() + b && new Date(bStart).getTime() < new Date(aEnd).getTime() + b;
}
const LIVE = { requested: 1, confirmed: 1, assigned: 1, in_progress: 1 };
function findConflicts(existing, vehicleId, startsAt, endsAt, bufferMin) {
  return (existing || []).filter(function (b) { return b && LIVE[b.status] && b.vehicle_id && b.vehicle_id === vehicleId && overlaps(startsAt, endsAt, b.starts_at, b.ends_at, bufferMin); });
}
// A rider's own overlapping request is a mistake worth catching too (same contact cannot be in two places at once).
function findRiderConflicts(existing, contactKey, startsAt, endsAt) {
  return (existing || []).filter(function (b) { return b && LIVE[b.status] && b.contact_key && b.contact_key === contactKey && overlaps(startsAt, endsAt, b.starts_at, b.ends_at, 0); });
}
// Which vehicles could take a trip: dispatchable, right class, and no conflict.
function availableVehicles(fleet, existing, klass, startsAt, endsAt) {
  return (fleet || []).filter(function (v) { return dispatchable(v) && (!klass || v.klass === klass) && findConflicts(existing, v.id, startsAt, endsAt).length === 0; });
}

// ---- input cleaning ----
function clean(t, max) { return String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max || LIMITS.textMax); }
function phoneE164(p) { const d = String(p || "").replace(/[^\d+]/g, ""); if (/^\+[1-9]\d{7,14}$/.test(d)) return d; const n = d.replace(/\D/g, ""); if (n.length === 10) return "+1" + n; if (n.length === 11 && n[0] === "1") return "+" + n; return ""; }
function emailOk(e) { e = String(e || "").trim().toLowerCase(); return /^[^\s,()*%_\\<>]+@[^\s,()*%_\\<>]+\.[^\s,()*%_\\<>]+$/.test(e) && e.length <= 200 ? e : ""; }
function contactOf(c) {
  c = c || {}; const phone = phoneE164(c.phone), email = emailOk(c.email), name = clean(c.name, 80);
  if (!name || (!phone && !email)) return null;
  return { name: name, phone: phone || null, email: email || null, key: phone || email };
}
// A single advance booking request. Returns { ok, errors, booking }.
function validateBooking(b, opts) {
  opts = opts || {}; const errs = [], nowMs = opts.now ? new Date(opts.now).getTime() : Date.now(); b = b || {};
  const pickup = clean(b.pickup), dropoff = clean(b.dropoff), contact = contactOf(b.contact);
  if (!pickup) errs.push("Where should we pick you up?"); if (!dropoff) errs.push("Where are you going?");
  if (!contact) errs.push("Add your name and a phone or email so we can confirm.");
  const start = b.startsAt ? new Date(b.startsAt) : null; if (!start || isNaN(start)) errs.push("Pick a date and time.");
  const dur = b.durationMin === undefined ? LIMITS.defaultDurationMin : b.durationMin;
  if (!Number.isInteger(dur) || dur < 15 || dur > LIMITS.maxDurationMin) errs.push("The trip length must be between 15 minutes and 12 hours.");
  if (start && !isNaN(start)) {
    if (start.getTime() < nowMs + LIMITS.minLeadMin * 60000) errs.push("Pick a time at least an hour from now.");
    if (start.getTime() > nowMs + LIMITS.maxAdvanceDays * 86400000) errs.push("Bookings open up to a year ahead.");
  }
  const pax = b.passengers === undefined ? 1 : b.passengers; if (!Number.isInteger(pax) || pax < 1 || pax > LIMITS.maxPassengers) errs.push("Passengers: 1 to " + LIMITS.maxPassengers + ".");
  const klass = b.klass === undefined || b.klass === "" ? "standard" : b.klass; if (["standard", "luxury"].indexOf(klass) < 0) errs.push("Pick standard or luxury.");
  const arr = arrivesOn(klass);
  if (arr && start && !isNaN(start) && start.getTime() < localToUtc(arr, "00:00", TZ_DEFAULT).getTime()) errs.push("Our luxury line arrives February 1, 2027. Pick a date on or after it.");
  if (errs.length) return { ok: false, errors: errs };
  return { ok: true, errors: [], booking: { pickup: pickup, dropoff: dropoff, contact: contact, startsAt: start.toISOString(), endsAt: new Date(start.getTime() + dur * 60000).toISOString(), durationMin: dur, passengers: pax, klass: klass, notes: clean(b.notes, 300) } };
}
// What a booking becomes TODAY. A luxury (coming soon) request is never confirmed against a car; no standard car is dispatchable until Tony passes every gate.
// "requested" = received and held on the calendar; it is confirmed by a person once the day is in service. Never claims a driver or a price.
function initialStatus(klass, fleet, existing, startsAt, endsAt) {
  if (klass === "luxury") return { status: "requested", vehicle_id: null, note: "luxury_coming_soon" };
  const cars = availableVehicles(fleet, existing, klass, startsAt, endsAt);
  if (cars.length) return { status: "requested", vehicle_id: cars[0].id, note: "vehicle_held" };
  const any = (fleet || []).some(function (v) { return v.klass === klass && dispatchable(v); });
  return { status: "requested", vehicle_id: null, note: any ? "time_taken" : "not_in_service_yet" };
}


// ---- the two package types (Tony, Dec 14, 2026) -------------------------------------------------------------
// DATE NIGHT: pickup time, drop-off at the restaurant, a dinner window, pickup after. FULL DAY: the car and driver for the day,
// a daily price built from the driver's earnings goal + gas, a mileage cap, and an overage rate past the cap.
// Both are stored as ordinary bookings (kind "single") so the calendar, conflict checks, admin and emails all work with no schema change;
// the structured details are written, readable, into the booking's notes behind a tag. The NUMBERS are Tony's: they live in his open
// decisions (day_price, day_included_miles, day_overage_per_mile, day_max_hours, date_night_price) and nothing here invents one.
const PKG_TAG = { date_night: "[DATE NIGHT]", full_day: "[FULL DAY]" };
function packageOf(notes) { const t = String(notes || ""); if (t.indexOf(PKG_TAG.date_night) === 0) return "date_night"; if (t.indexOf(PKG_TAG.full_day) === 0) return "full_day"; return null; }
function money0(x) { return "$" + (Math.round(x * 100) / 100).toFixed(2).replace(/\.00$/, ""); }
function num(v) { const n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? n : null; }
// rows: the noir_open_decisions rows; returns only what Tony has actually set
function packageSettings(rows) {
  const a = {}; (rows || []).forEach(function (r) { if (r && r.key && r.answer) a[r.key] = r.answer; });
  const day = num(a.day_price), miles = num(a.day_included_miles), over = num(a.day_overage_per_mile), hrs = parseInt(a.day_max_hours, 10), dn = num(a.date_night_price);
  return { dayPrice: day, dayMiles: miles, dayOverPerMile: over, dayMaxHours: Number.isInteger(hrs) && hrs >= 4 && hrs <= 12 ? hrs : null, dateNightPrice: dn };
}
function dayTerms(st) {
  st = st || {};
  if (st.dayPrice && st.dayMiles && st.dayOverPerMile) return "Your day: " + money0(st.dayPrice) + ", includes " + st.dayMiles + " miles. Past that, " + money0(st.dayOverPerMile) + " per mile.";
  return "Your day price, the miles it includes, and the per-mile rate past that are confirmed with you before the day is booked.";
}
// Owner calculator: suggests the daily price so the day stays profitable. Suggestions only; Tony sets the real numbers.
// goal = what the driver should earn for the day; gas = included miles / mpg x gas price; wear = per-mile running cost; cutPct = share of the price NOIR keeps.
function dayCalc(i) {
  i = i || {}; const goal = num(i.goal), miles = num(i.miles), mpg = num(i.mpg), gas = num(i.gasPrice), wear = i.wearPerMile === undefined || i.wearPerMile === "" ? 0 : parseFloat(i.wearPerMile), cut = i.platformPct === undefined || i.platformPct === "" ? 0 : parseFloat(i.platformPct);
  if (!goal || !miles || !mpg || !gas || !(wear >= 0) || !(cut >= 0 && cut < 90)) return { ok: false, error: "Fill in: driver daily goal, included miles, miles per gallon, gas price per gallon. Wear per mile and NOIR's percent are optional (0 if blank)." };
  const perMileCost = gas / mpg + wear, base = goal + perMileCost * miles, k = 1 - cut / 100;
  return { ok: true, gasForIncludedMiles: Math.round(gas / mpg * miles * 100) / 100, costPerMile: Math.round(perMileCost * 100) / 100, suggestedDayPrice: Math.ceil(base / k), suggestedOveragePerMile: Math.ceil(perMileCost / k * 100) / 100, note: "Price = (driver goal + gas and wear for the included miles) / (1 - NOIR's share). Overage per mile covers gas and wear at the same share. Suggestions only." };
}
function dayHmToUtc(date, hhmm, after) { let d = localToUtc(date, hhmm, TZ_DEFAULT); if (!d) return null; if (after && d.getTime() <= after.getTime()) { d = localToUtc(addDays(date, 1), hhmm, TZ_DEFAULT); } return d; }
function twelve(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ""); if (!m) return hhmm || ""; let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + m[2] + " " + ap; }
function common(b, opts, errs) {
  const nowMs = opts.now ? new Date(opts.now).getTime() : Date.now(), contact = contactOf(b.contact), klass = b.klass === undefined || b.klass === "" ? "standard" : b.klass;
  if (!contact) errs.push("Add your name and a phone or email so we can confirm.");
  if (["standard", "luxury"].indexOf(klass) < 0) errs.push("Pick standard or luxury.");
  const pax = b.passengers === undefined ? 1 : b.passengers; if (!Number.isInteger(pax) || pax < 1 || pax > LIMITS.maxPassengers) errs.push("Passengers: 1 to " + LIMITS.maxPassengers + ".");
  const start = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time || "") ? localToUtc(b.date, b.time, TZ_DEFAULT) : null;
  if (!start || isNaN(start)) errs.push("Pick a date and a pickup time.");
  else {
    if (start.getTime() < nowMs + LIMITS.minLeadMin * 60000) errs.push("Pick a time at least an hour from now.");
    if (start.getTime() > nowMs + LIMITS.maxAdvanceDays * 86400000) errs.push("Bookings open up to a year ahead.");
    const arr = arrivesOn(klass); if (arr && start.getTime() < localToUtc(arr, "00:00", TZ_DEFAULT).getTime()) errs.push("Our luxury line arrives February 1, 2027. Pick a date on or after it.");
  }
  return { contact: contact, klass: klass, pax: pax, start: start };
}
// b: { date, time (pickup), pickup (home), restaurant, restaurantAddress?, dinnerFrom, dinnerTo, pickupAfter?, returnTo?, occasion?, passengers?, klass?, notes?, contact }
function validateDateNight(b, opts) {
  opts = opts || {}; b = b || {}; const errs = [], c = common(b, opts, errs), pickup = clean(b.pickup), rest = clean(b.restaurant, 120), restAddr = clean(b.restaurantAddress), ret = clean(b.returnTo) || pickup;
  if (!pickup) errs.push("Where should we pick you up?"); if (!rest) errs.push("Which restaurant?");
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/; if (!hm.test(b.dinnerFrom || "") || !hm.test(b.dinnerTo || "")) errs.push("Pick when dinner starts and ends.");
  if (errs.length) return { ok: false, errors: errs };
  const pa = hm.test(b.pickupAfter || "") ? b.pickupAfter : b.dinnerTo;
  const dFrom = dayHmToUtc(b.date, b.dinnerFrom, null), dTo = dayHmToUtc(b.date, b.dinnerTo, dFrom), after = dayHmToUtc(b.date, pa, dFrom);
  if (!dFrom || !dTo || !after) return { ok: false, errors: ["Check your times."] };
  if (dFrom.getTime() < c.start.getTime() + 10 * 60000) errs.push("Dinner should start at least 10 minutes after your pickup.");
  if (dFrom.getTime() - c.start.getTime() > 3 * 3600000) errs.push("Pickup is more than 3 hours before dinner. Pick a closer time.");
  const dur = (dTo.getTime() - dFrom.getTime()) / 60000; if (dur < 30 || dur > 300) errs.push("Dinner window: 30 minutes to 5 hours.");
  if (after.getTime() < dFrom.getTime() + 30 * 60000) errs.push("Pickup after dinner must be later than the dinner start.");
  if (errs.length) return { ok: false, errors: errs };
  const occ = clean(b.occasion, 60), extra = clean(b.notes, 300), end = new Date(after.getTime() + 60 * 60000);
  if ((end.getTime() - c.start.getTime()) / 60000 > LIMITS.maxDurationMin) return { ok: false, errors: ["A date package can run up to 12 hours in all. Shorten the evening."] };
  const pkg = { type: "date_night", pickupTime: b.time, restaurant: rest, restaurantAddress: restAddr, dinnerFrom: b.dinnerFrom, dinnerTo: b.dinnerTo, pickupAfter: pa, returnTo: ret, occasion: occ, extra: extra };
  const notes = PKG_TAG.date_night + " Pickup " + twelve(b.time) + " from " + pickup + ". Drop-off at " + rest + (restAddr ? " (" + restAddr + ")" : "") + ". Dinner " + twelve(b.dinnerFrom) + " to " + twelve(b.dinnerTo) + ". Pickup after at " + twelve(pa) + " from " + rest + ", home to " + ret + "." + (occ ? " Occasion: " + occ + "." : "") + (extra ? " Rider notes: " + extra : "");
  return { ok: true, errors: [], booking: { pickup: pickup, dropoff: rest + (restAddr ? ", " + restAddr : ""), contact: c.contact, startsAt: c.start.toISOString(), endsAt: end.toISOString(), durationMin: Math.round((end.getTime() - c.start.getTime()) / 60000), passengers: b.passengers === undefined ? 2 : c.pax, klass: c.klass, notes: notes, package: pkg } };
}
// b: { date, time (start), hours, pickup (start place), itinerary, endAt?, occasion?, passengers?, klass?, notes?, contact }
function validateFullDay(b, opts) {
  opts = opts || {}; b = b || {}; const errs = [], c = common(b, opts, errs), pickup = clean(b.pickup), itin = clean(b.itinerary, 400), endAt = clean(b.endAt) || pickup, st = opts.settings || {};
  if (!pickup) errs.push("Where does the day start?"); if (!itin) errs.push("Tell us the plan for the day (places, in order if you know it).");
  const hours = b.hours === undefined ? 8 : b.hours, maxH = st.dayMaxHours || 12;
  if (!Number.isInteger(hours) || hours < 4 || hours > maxH) errs.push("Choose a day of 4 to " + maxH + " hours.");
  if (errs.length) return { ok: false, errors: errs };
  const occ = clean(b.occasion, 60), extra = clean(b.notes, 300), end = new Date(c.start.getTime() + hours * 3600000);
  const pkg = { type: "full_day", hours: hours, itinerary: itin, endAt: endAt, occasion: occ, extra: extra };
  const notes = PKG_TAG.full_day + " " + hours + " hours from " + twelve(b.time) + ". Start: " + pickup + ". Plan: " + itin + ". Ends at: " + endAt + "." + (occ ? " Occasion: " + occ + "." : "") + " " + dayTerms(st) + (extra ? " Rider notes: " + extra : "");
  return { ok: true, errors: [], booking: { pickup: pickup, dropoff: itin.slice(0, 200), contact: c.contact, startsAt: c.start.toISOString(), endsAt: end.toISOString(), durationMin: hours * 60, passengers: c.pax, klass: c.klass, notes: notes, package: pkg } };
}

module.exports = { PKG_TAG, packageOf, packageSettings, dayTerms, dayCalc, validateDateNight, validateFullDay, FACE_ID, NOT_FACE, faced, HEROES, PHOTOS, SPECS, LISTINGS, ARRIVES, arrivesOn, MARK, BRAND, GATES, FLEET_SEED, OPEN_DECISIONS, LIMITS, TZ_DEFAULT, dispatchable, missingGates, localToUtc, weekday, addDays, validateRule, expandOccurrences, overlaps, findConflicts, findRiderConflicts, availableVehicles, clean, phoneE164, emailOk, contactOf, validateBooking, initialStatus };
