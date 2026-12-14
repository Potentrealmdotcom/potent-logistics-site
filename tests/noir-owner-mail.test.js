// Run: node tests/noir-owner-mail.test.js
// Every NOIR booking (one-time ride, standing route) and every NOIR signup emails Tony in the locked ƏLEVATE design.
const P = require("../netlify/functions/noir-public"), N = require("../netlify/functions/lib/noir"), BM = require("../netlify/functions/lib/booking-mail");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-09T17:00:00Z";
function mk() {
  const t = { noir_vehicles: JSON.parse(JSON.stringify(N.FLEET_SEED)), noir_bookings: [], noir_routes: [], noir_interest: [] }; let seq = 0;
  const sb = async (path, o) => { o = o || {}; const m = o.method || "GET", tbl = path.split("?")[0];
    if (m === "GET") return { ok: true, data: tbl === "noir_vehicles" ? t.noir_vehicles : [] };
    if (m === "POST") { const rows = (Array.isArray(o.body) ? o.body : [o.body]).map(r => Object.assign({ id: "id" + (++seq) + "-aaaa-bbbb" }, r)); t[tbl].push(...rows); return { ok: true, data: rows }; }
    if (m === "DELETE") return { ok: true }; return { ok: true, data: [] }; };
  return { t, sb };
}
(async () => {
  process.env.OWNER_ALERT_EMAIL = "someone-else@example.test"; delete process.env.BOOKING_ALERT_EMAIL; process.env.URL = "https://example.test";
  const sent = [], send = async (to, subject, text, link, from, html) => { sent.push({ to, subject, text, link, html }); return { ok: true }; };
  const db = mk(), call = (body) => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(body) }, {}, { sb: db.sb, now: NOW, noLimit: true, send });
  const rider = { name: "Sam Rider", phone: "(404) 555-0101", email: "sam@example.test" };

  let r = await call({ action: "book", pickup: "ATL airport", dropoff: "Midtown", contact: rider, startsAt: "2026-12-20T14:00:00Z", passengers: 2, notes: "2 bags" });
  ok(r.statusCode === 200 && sent.length === 1, "a one-time ride emails Tony exactly once");
  let m = sent[0] || {};
  ok(m.to === "potentlogistics@proton.me", "goes to Tony's Proton Mail, even if OWNER_ALERT_EMAIL points elsewhere");
  ok(/ƏLEVATE/.test(m.html) && /coin-banner-email\.gif/.test(m.html) && /Summary/.test(m.html) && /Full details/.test(m.html) && /Next step/i.test(m.html), "locked design: ƏLEVATE header, coin banner, summary card, full details, next step");
  ok(/Sam Rider/.test(m.html) && /\(404\) 555-0101/.test(m.html) && /ATL airport/.test(m.html) && /Midtown/.test(m.html) && /Dec 20/.test(m.html) && /Standard/.test(m.html) && /Passengers/.test(m.html) && /None taken/.test(m.html) && /Not priced yet/.test(m.html), "who, number, pickup, destination, date/time, car class, passengers, total + payment status all present");
  ok(!/<p>[^<]*<\/p>\s*$/.test(m.html) && m.html.length > 3000, "never a one-line stub");

  r = await call({ action: "route", pickup: "Conyers", dropoff: "Downtown Atlanta", contact: { name: "Dee Commuter", phone: "4045550144" }, rule: { frequency: "weekdays", time: "07:30", startDate: "2026-12-14", durationMin: 60 }, klass: "standard", passengers: 1 });
  ok(r.statusCode === 200 && sent.length === 2, "a standing route emails Tony once (one email for the route, not one per trip): " + (r.body || "").slice(0, 120));
  m = sent[1] || {};
  ok(/STANDING ROUTE/i.test(m.subject) && /Every weekday \(Mon to Fri\) at 7:30 AM ET/.test(m.html) && /Conyers/.test(m.html) && /Downtown Atlanta/.test(m.html) && /Dee Commuter/.test(m.html) && /\(404\) 555-0144/.test(m.html) && /Trips on the calendar now/.test(m.html), "route email carries the recurring schedule, rider, number, both ends, trip count");

  r = await call({ action: "interest", contact: { name: "Wes Wait", phone: "4045550166" }, vehicleId: "stelvio-quadrifoglio" });
  ok(r.statusCode === 200 && sent.length === 3 && /Stelvio/.test(sent[2].html) && /Consent/.test(sent[2].html), "a waitlist signup emails Tony with the consent time");

  // a failed or slow email must never break the rider's booking
  const bad = await P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "book", pickup: "A", dropoff: "B", contact: { name: "Kim", phone: "4045550188" }, startsAt: "2026-12-22T14:00:00Z" }) }, {}, { sb: db.sb, now: NOW, noLimit: true, send: async () => { throw new Error("mail down"); } });
  ok(bad.statusCode === 200, "mail failure does not fail the booking");
  // honeypot sends nothing
  const before = sent.length; await call({ action: "book", website: "x", pickup: "A", dropoff: "B", contact: rider, startsAt: "2026-12-23T14:00:00Z" });
  ok(sent.length === before, "honeypot spam sends no email");
  // validation failure sends nothing
  await call({ action: "book", pickup: "", dropoff: "B", contact: rider, startsAt: "2026-12-23T14:00:00Z" });
  ok(sent.length === before, "a rejected request sends no email");
  console.log(fail ? "FAILED " + fail : "PASS: " + pass + " assertions"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FAIL", e); process.exit(1); });
