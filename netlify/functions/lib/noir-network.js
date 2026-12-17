// NOIR networking kit. Capture happens ONLY on Tony's own surfaces (Dot profile links, the in-car QR, restaurant cards, his own pages), where people type their own details.
// Nothing here reads, scrapes or imports anything from the Uber app, and nothing follows up on anything obtained from Uber.
// Consent is voluntary, recorded (timestamp) and revocable (optout).
const N = require("./noir");
const WHO = { passenger: "Passenger", restaurant: "Restaurant", referral_partner: "Referral partner" };
const ENTRY = { DOT_NFC: "Dot tap", PASSENGER_QR: "Car QR", RECEIPT_QR: "Receipt Check", RESTAURANT_CARD: "Restaurant card", DIRECT_REFERRAL: "Direct referral", ORGANIC: "Organic" };
const ALIAS = { dot: "DOT_NFC", qr: "PASSENGER_QR", card: "RESTAURANT_CARD", ref: "DIRECT_REFERRAL", referral: "DIRECT_REFERRAL", link: "DIRECT_REFERRAL" };
const PREF = { any: "Any way is fine", call: "Call me", text: "Text me", email: "Email me" };
const TZ = "America/New_York";
const day = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const entryOf = (s) => { s = String(s || ""); const u = s.toUpperCase(); return ENTRY[u] ? u : (ALIAS[s.toLowerCase()] || "ORGANIC"); };
const whoOf = (s) => { s = String(s || ""); return WHO[s] ? s : (s === "rider" ? "passenger" : s === "referral" ? "referral_partner" : null); };
const blank = { name: null, phone: null, email: null, business: null, neighborhood: null, referred_by: null, comms_pref: null, wants_demo: null, consent_at: null };
function visit(b, nowIso) { b = b || {}; return { ok: true, row: Object.assign({}, blank, { kind: "visit", day: day(nowIso), source: whoOf(b.source), entry: entryOf(b.entry) }) }; }
function join(b, nowIso) {
  b = b || {}; const who = whoOf(b.source); if (!who) return { ok: false, error: "Pick who you are." };
  const c = N.contactOf({ name: b.name, phone: b.phone, email: b.email }); if (!c) return { ok: false, error: "Add your name and a phone or email." };
  if (b.consent !== true) return { ok: false, error: "Please tick the box so we know you want Tony to reach you." };
  const isR = who === "restaurant";
  return { ok: true, contact: c, row: Object.assign({}, blank, { kind: "join", day: day(nowIso), source: who, entry: entryOf(b.entry), name: c.name, phone: c.phone, email: c.email, business: isR ? N.clean(b.business, 120) || null : null, neighborhood: isR ? N.clean(b.neighborhood, 120) || null : null, referred_by: N.clean(b.referredBy, 80) || null, comms_pref: PREF[b.pref] ? b.pref : "any", wants_demo: isR ? b.demo === true : null, consent_at: nowIso }) };
}
// revoke: matches on the phone or email the person typed; says nothing about whether anything matched
function optout(b) { b = b || {}; const phone = N.phoneE164(b.phone), email = N.emailOk(b.email); if (!phone && !email) return { ok: false, error: "Type the phone or email you joined with." }; return { ok: true, phone: phone || null, email: email || null }; }
function tally(rows) {
  const mk = () => ({ visits: 0, joins: 0, passenger: 0, restaurant: 0, referral_partner: 0, named: 0, revoked: 0, demos: 0, byEntry: {} }), d = {}, tot = mk();
  (rows || []).forEach(function (r) {
    const x = d[r.day] = d[r.day] || Object.assign(mk(), { day: r.day });
    [x, tot].forEach(function (t) {
      if (r.kind === "visit") { t.visits++; t.byEntry[r.entry] = (t.byEntry[r.entry] || 0) + 1; }
      else if (r.revoked_at) t.revoked++;
      else { t.joins++; t[r.source] = (t[r.source] || 0) + 1; if (r.referred_by) t.named++; if (r.wants_demo) t.demos++; t.byEntry[r.entry] = (t.byEntry[r.entry] || 0) + 0; }
    });
  });
  const people = (rows || []).filter(function (r) { return r.kind === "join" && !r.revoked_at; }).map(function (r) { return { at: r.consent_at || r.created_at, day: r.day, who: r.source, entry: r.entry, name: r.name, phone: r.phone, email: r.email, business: r.business, neighborhood: r.neighborhood, referredBy: r.referred_by, pref: r.comms_pref, demo: !!r.wants_demo }; });
  return { total: tot, days: Object.keys(d).sort().reverse().map(function (k) { return d[k]; }), people: people, byWho: { passenger: people.filter(p => p.who === "passenger"), restaurant: people.filter(p => p.who === "restaurant"), referral_partner: people.filter(p => p.who === "referral_partner") } };
}
module.exports = { WHO, ENTRY, PREF, visit, join, optout, tally, entryOf };
