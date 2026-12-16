// NOIR networking kit. Capture happens ONLY on Tony's own surfaces (Dot profile links, the in-car QR, his own pages), where people type their own details.
// Nothing here reads, scrapes or imports anything from the Uber app.
const N = require("./noir");
const SOURCES = { rider: "Rider", restaurant: "Restaurant", referral: "Referral" };      // who joined
const ENTRY = { dot: "Dot profile", qr: "Car QR", link: "Own link", direct: "Direct" };    // how they got to Tony's page
const TZ = "America/New_York";
const day = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const entryOf = (s) => ENTRY[s] ? s : "direct";
function visit(b, nowIso) { b = b || {}; const who = SOURCES[b.source] ? b.source : null; return { ok: true, row: { kind: "visit", day: day(nowIso), source: who, entry: entryOf(b.entry), name: null, phone: null, email: null, business: null, referred_by: null, consent_at: null } }; }
function join(b, nowIso) {
  b = b || {}; const who = SOURCES[b.source] ? b.source : null; if (!who) return { ok: false, error: "Pick who you are." };
  const c = N.contactOf({ name: b.name, phone: b.phone, email: b.email }); if (!c) return { ok: false, error: "Add your name and a phone or email." };
  if (b.consent !== true) return { ok: false, error: "Please tick the box so we know you want Tony to reach you." };
  return { ok: true, contact: c, row: { kind: "join", day: day(nowIso), source: who, entry: entryOf(b.entry), name: c.name, phone: c.phone, email: c.email, business: who === "restaurant" ? N.clean(b.business, 120) || null : null, referred_by: N.clean(b.referredBy, 80) || null, consent_at: nowIso } };
}
// scoreboard: per day, visits by entry, joins by who, referrals (joins that came in as referral or named a referrer)
function tally(rows) {
  const d = {}, tot = { visits: 0, joins: 0, rider: 0, restaurant: 0, referral: 0, named: 0, byEntry: {} };
  (rows || []).forEach(function (r) {
    const x = d[r.day] = d[r.day] || { day: r.day, visits: 0, joins: 0, rider: 0, restaurant: 0, referral: 0, named: 0, byEntry: {} };
    [x, tot].forEach(function (t) {
      if (r.kind === "visit") { t.visits++; t.byEntry[r.entry] = (t.byEntry[r.entry] || 0) + 1; }
      else { t.joins++; t[r.source] = (t[r.source] || 0) + 1; if (r.referred_by) t.named++; }
    });
  });
  return { total: tot, days: Object.keys(d).sort().reverse().map(function (k) { return d[k]; }), people: (rows || []).filter(function (r) { return r.kind === "join"; }).map(function (r) { return { at: r.consent_at || r.created_at, day: r.day, source: r.source, entry: r.entry, name: r.name, phone: r.phone, email: r.email, business: r.business, referredBy: r.referred_by }; }) };
}
module.exports = { SOURCES, ENTRY, visit, join, tally };
