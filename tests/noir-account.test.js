const assert = require("assert"); process.env.AUTH_SECRET = "t-secret"; process.env.WORLD_SESSION_SECRET = "ws"; const crypto = require("crypto");
process.env.WORLD_CODE_HASHES = "owner:" + crypto.createHash("sha256").update("OWNER-TEST-1").digest("hex");
const ACC = require("../netlify/functions/noir-account"), ADM = require("../netlify/functions/noir-admin"), W = require("../netlify/functions/world-enter"), A = require("../netlify/functions/lib/noir-account");
const NOW = Date.now(), mail = []; const patches = [], posts = [];
const bookings = [
  { id: "b1", kind: "single", status: "confirmed", pickup: "A", dropoff: "B", starts_at: "2027-03-01T15:00:00Z", ends_at: "2027-03-01T16:00:00Z", passengers: 1, klass: "standard", contact: { name: "Rita", email: "rita@x.co", phone: null, key: "rita@x.co" }, contact_key: "rita@x.co", notes: "[SANCTUARY RIDE] quiet || [CABIN SETUP] Set before the door opens | Mood: Calm | Add-ons: Water $2 (total $2, settled with a person, not charged here)", route_id: null },
  { id: "b2", kind: "single", status: "requested", pickup: "C", dropoff: "D", starts_at: "2027-03-05T15:00:00Z", ends_at: "2027-03-05T16:00:00Z", passengers: 1, klass: "standard", contact: { name: "Other", email: "other@x.co", phone: null, key: "other@x.co" }, contact_key: "other@x.co", notes: "", route_id: null }];
const drivers = [{ id: "d1", status: "authorized", name: "Dre", email: "dre@x.co", phone: "+14045550101", applied_at: "2026-12-01" }, { id: "d2", status: "applied", name: "New", email: "new@x.co", phone: "+14045550102" }];
const asg = [{ id: "a1", driver_id: "d1", booking_id: "b1", state: "offered", rider_price: 100, driver_pay: 80, tips: null, created_at: "2026-12-02" }, { id: "a2", driver_id: "d1", booking_id: null, state: "completed", rider_price: 100, driver_pay: 80, tips: 10, created_at: "2026-12-01" }];
async function sb(p, o) {
  o = o || {}; if (o.method === "PATCH") { patches.push([p, o.body]); return { ok: true, data: [] }; } if (o.method === "POST") { posts.push([p, o.body]); return { ok: true, data: [] }; }
  const dec = decodeURIComponent(p);
  if (p.startsWith("noir_bookings?")) { const m = /contact->>email=eq\.([^&]+)/.exec(dec); if (m) return { ok: true, data: bookings.filter(b => b.contact.email === m[1]) }; const id = /id=eq\.([^&]+)/.exec(dec); if (id) return { ok: true, data: bookings.filter(b => b.id === id[1]) }; if (/id=in\./.test(dec)) return { ok: true, data: bookings.filter(b => /b1/.test(dec) && b.id === "b1") }; return { ok: true, data: bookings }; }
  if (p.startsWith("noir_drivers?")) { const e = /email=eq\.([^&]+)/.exec(dec), id = /id=eq\.([^&]+)/.exec(dec); return { ok: true, data: drivers.filter(d => e ? d.email === e[1] : id ? d.id === id[1] : true) }; }
  if (p.startsWith("noir_driver_assignments?")) { const d = /driver_id=eq\.([^&]+)/.exec(dec), id = /\bid=eq\.([^&]+)/.exec(dec); return { ok: true, data: asg.filter(a => (!d || a.driver_id === d[1]) && (!id || a.id === id[1])) }; }
  if (p.startsWith("noir_routes?") || p.startsWith("noir_vehicles?") || p.startsWith("noir_interest?") || p.startsWith("noir_open_decisions?")) return { ok: true, data: [] };
  return { ok: true, data: [] };
}
const get = (tok) => ACC.handler({ httpMethod: "GET", headers: tok ? { authorization: "Bearer " + tok } : {} }, {}, { sb, now: NOW });
const post = (b, tok) => ACC.handler({ httpMethod: "POST", body: JSON.stringify(b), headers: tok ? { authorization: "Bearer " + tok } : {} }, {}, { sb, now: NOW, sendMail: async (...a) => { mail.push(a); return { ok: true }; } });
(async () => {
  // sign in: same answer whether or not the email is known; mail only goes to a known one
  let r = await post({ action: "code", role: "rider", email: "nobody@x.co" }); assert.strictEqual(r.statusCode, 200); assert.strictEqual(mail.length, 0);
  const unk = JSON.parse(r.body).message; r = await post({ action: "code", role: "rider", email: "rita@x.co" }); assert.strictEqual(JSON.parse(r.body).message, unk); assert.strictEqual(mail.length, 1);
  assert(/NOIR/.test(mail[0][1]) && !/potent/i.test(mail[0][1] + mail[0][2] + mail[0][6]), "rider email carries no Potent branding"); assert.strictEqual(mail[0][6], "NOIR");
  const code = /is (\d{6})/.exec(mail[0][2])[1];
  assert.strictEqual((await post({ action: "login", role: "rider", email: "rita@x.co", code: "000000" })).statusCode, 401);
  assert.strictEqual((await post({ action: "login", role: "driver", email: "rita@x.co", code })).statusCode, 401, "a rider code never works as a driver");
  const tok = JSON.parse((await post({ action: "login", role: "rider", email: "rita@x.co", code })).body).token; assert(tok);
  // a rider sees only their own rides, with cabin settings and an honest wallet state
  const rv = JSON.parse((await get(tok)).body); assert.strictEqual(rv.rides.length, 1); assert.strictEqual(rv.rides[0].id, "b1"); assert.strictEqual(rv.rides[0].lane, "sanctuary"); assert(/Mood: Calm/.test(rv.rides[0].cabin)); assert.strictEqual(rv.wallet.state, "not_on");
  assert.strictEqual((await get()).statusCode, 401); assert.strictEqual((await get(tok + "x")).statusCode, 401);
  // a driver code is only sent to an approved or authorized driver
  mail.length = 0; await post({ action: "code", role: "driver", email: "new@x.co" }); assert.strictEqual(mail.length, 0, "applied driver gets no sign-in yet"); await post({ action: "code", role: "driver", email: "dre@x.co" }); assert.strictEqual(mail.length, 1);
  const dtok = A.issueSession("driver", "dre@x.co", NOW), dv = JSON.parse((await get(dtok)).body);
  assert.strictEqual(dv.status, "authorized"); assert.strictEqual(dv.rides.length, 2); assert.strictEqual(dv.earnings.trips, 1); assert.strictEqual(dv.earnings.driverPay, 80); assert.ok(dv.earnings.lines.some(function (l) { return /minus/.test(l); }) && dv.earnings.noirKept === dv.earnings.riderPaid - 80, "earnings show where every dollar went"); assert.strictEqual(dv.earnings.tips, 10);
  assert.strictEqual((await get(A.issueSession("rider", "dre@x.co", NOW))).statusCode, 200, "rider view of an email with no bookings is just empty");
  // driver accepts an offered ride; an applied driver cannot
  assert.strictEqual((await post({ action: "respond", assignmentId: "a1", to: "accepted" }, dtok)).statusCode, 200); assert(patches.some(p => /noir_bookings/.test(p[0]) && p[1].status === "assigned"));
  assert.strictEqual((await post({ action: "respond", assignmentId: "a1", to: "accepted" }, A.issueSession("rider", "dre@x.co", NOW))).statusCode, 401);
  assert.strictEqual((await post({ action: "respond", assignmentId: "a1", to: "accepted" }, A.issueSession("driver", "new@x.co", NOW))).statusCode, 403);
  // admin sees everything; non-owner is refused; assign needs an authorized driver
  const owner = JSON.parse((await W.handler({ httpMethod: "POST", body: JSON.stringify({ code: "OWNER-TEST-1" }), headers: {} })).body).pass;
  const adm = (m, body, t) => ADM.handler({ httpMethod: m, body: body ? JSON.stringify(body) : undefined, headers: t === null ? {} : { authorization: "Bearer " + (t || owner) } }, {}, { sb });
  assert.strictEqual((await adm("GET", null, null)).statusCode, 403); assert.strictEqual((await adm("GET", null, dtok)).statusCode, 403);
  const av = JSON.parse((await adm("GET")).body); assert.strictEqual(av.riders.length, 2); assert.strictEqual(av.riders.find(x => x.email === "rita@x.co").rides[0].lane, "sanctuary"); assert(/Water \$2/.test(av.riders.find(x => x.email === "rita@x.co").rides[0].cabin));
  assert.strictEqual(av.numbers.completedTrips, 1); assert.strictEqual(av.numbers.driverPayRecorded, 80); assert.strictEqual(av.allBookings.length, 2);
  assert.strictEqual((await adm("POST", { action: "assign", bookingId: "b2", driverId: "d2" })).statusCode, 409);
  assert.strictEqual((await adm("POST", { action: "assign", bookingId: "b2", driverId: "d1" })).statusCode, 200); assert(posts.some(p => /driver_assignments/.test(p[0]) && p[1].state === "offered"));
  assert.strictEqual((await adm("POST", { action: "driverdetail", id: "d1" })).statusCode, 200);
  console.log("noir-account: PASS");
})().catch(e => { console.error(e); process.exit(1); });
