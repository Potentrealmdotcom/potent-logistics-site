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
  { id: "envista-2024", name: "Buick Envista", make: "Buick", model: "Envista", trim: null, year: 2024, color: "Black", klass: "standard", status: "active", gates: { purchased: true, insured: false, verified: false, approved: false }, sort: 1,
    blurb: "The standard car. Clean, quiet, on time." },
  { id: "stelvio-quadrifoglio", name: "Alfa Romeo Stelvio Quadrifoglio", make: "Alfa Romeo", model: "Stelvio", trim: "Quadrifoglio", year: null, color: "White", klass: "luxury", status: "coming_soon", gates: { purchased: false, insured: false, verified: false, approved: false }, sort: 2,
    blurb: "The luxury line, in white. Coming soon: join the list to hear first." }
];
// ARRIVAL DATES (Tony, Dec 9): the Stelvio Quadrifoglio arrives FEBRUARY 1, 2027. It stays COMING SOON until then, and PRE-BOOKINGS ARE OPEN NOW for ride dates on or after that day (the deposit's funding engine).
// Bookings against it are only ever held ("requested"); no dispatch before it is purchased, insured, verified and approved. Kept in code so no database change is needed; the admin gates still decide dispatch.
// Approved listing hero images (Tony, Dec 9): the white Stelvio Quadrifoglio showroom shot. Hero only; the walk-around still waits for real photos.
const HEROES = { "stelvio-quadrifoglio": "/noir/img/stelvio-white-hero.webp" };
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
  { key: "recurring_horizon", label: "How far ahead recurring occurrences are created" }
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

module.exports = { HEROES, ARRIVES, arrivesOn, MARK, BRAND, GATES, FLEET_SEED, OPEN_DECISIONS, LIMITS, TZ_DEFAULT, dispatchable, missingGates, localToUtc, weekday, addDays, validateRule, expandOccurrences, overlaps, findConflicts, findRiderConflicts, availableVehicles, clean, phoneE164, emailOk, contactOf, validateBooking, initialStatus };
