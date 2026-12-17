process.env.WORLD_CODE_HASHES = "owner:" + require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",preview:" + require("crypto").createHash("sha256").update("PREVIEW-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const P = require("../netlify/functions/noir-public"), A = require("../netlify/functions/noir-admin"), N = require("../netlify/functions/lib/noir"), W = require("../netlify/functions/world-enter");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-09T17:00:00Z";
function mkdb(applied) {
  const t = { noir_vehicles: JSON.parse(JSON.stringify(N.FLEET_SEED)).map(v => Object.assign({}, v, { klass: v.klass })), noir_bookings: [], noir_routes: [], noir_interest: [], noir_open_decisions: N.OPEN_DECISIONS.map(d => Object.assign({ answer: null }, d)) }; let seq = 0;
  const sb = async (path, o) => { o = o || {}; const m = o.method || "GET", tbl = path.split("?")[0];
    if (!applied) return { ok: false, status: 404, data: null };
    if (m === "GET") return { ok: true, data: (t[tbl] || []).filter(r => { const s = /status=in\.\(([^)]*)\)/.exec(path), e = /[?&]id=eq\.([^&]+)/.exec(path), n = /[?&]id=neq\.([^&]+)/.exec(path), nc = /status=neq\.cancelled/.test(path); return (!s || s[1].split(",").indexOf(r.status) >= 0) && (!e || r.id === decodeURIComponent(e[1])) && (!n || r.id !== decodeURIComponent(n[1])) && (!nc || r.status !== "cancelled"); }) };
    if (m === "POST") { const rows = (Array.isArray(o.body) ? o.body : [o.body]).map(r => Object.assign({ id: "id" + (++seq) }, r)); t[tbl].push(...rows); return { ok: true, data: rows }; }
    if (m === "PATCH") { const id = /id=eq\.([^&]+)/.exec(path) || /key=eq\.([^&]+)/.exec(path); (t[tbl] || []).filter(r => id && (r.id === decodeURIComponent(id[1]) || r.key === decodeURIComponent(id[1]))).forEach(r => Object.assign(r, o.body)); return { ok: true }; }
    if (m === "DELETE") { const id = /id=eq\.([^&]+)/.exec(path); t[tbl] = t[tbl].filter(r => r.id !== id[1]); return { ok: true }; } };
  return { t, sb }; };
const post = (db, body, extra) => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(body) }, {}, Object.assign({ sb: db.sb, now: NOW, noLimit: true }, extra));
const j = (r) => JSON.parse(r.body);
(async () => {
  const db = mkdb(true), person = { name: "Sam Rider", phone: "(404) 555-0101" };
  let g = j(await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb: db.sb }));
  ok(g.ok && g.bookingsOpen && g.fleet.length === 2 && g.brand.credit === "by ['PRÄDƏKT]®", "GET: brand + fleet, bookings open when the tables exist");
  ok(g.fleet.find(v => v.id === "envista-2024").color === "Black", "the Envista is listed as Black");
  ok(g.fleet.find(v => v.id === "stelvio-quadrifoglio").color === "Alfa Rosso", "the plan Stelvio Quadrifoglio is Alfa Rosso (red), coming soon");
  ok(g.fleet.find(v => v.id === "stelvio-quadrifoglio").hero === "/noir/img/stelvio-4672274-engine.webp" && !g.fleet.find(v => v.id === "envista-2024").hero, "the white Stelvio carries its approved hero; the Envista has none yet");
  { const st = g.fleet.find(v => v.id === "stelvio-quadrifoglio"); ok(st.year === 2018 && st.specs.hp === 505 && st.specs.engine === "2.9L twin-turbo V6" && st.specs.drive === "Q4 all-wheel drive" && /505 HP/.test(st.blurb) && N.LISTINGS["stelvio-quadrifoglio"].vehicleId === "4672274", "the plan car is the 2018 Stelvio Quadrifoglio: 505 HP, 2.9L twin-turbo V6, Q4 AWD, Carvana 4672274"); ok(st.photos.length === 2 && st.photos.every(x => require("fs").existsSync(__dirname + "/.." + x.src)) && st.specs.interior === "Red and black", "two real photos of this car, files present, red/black interior"); ok(!/vin|price|mileage|52,?384|29,?590/i.test(JSON.stringify(st)), "no VIN, price or mileage in the public car"); }
  ok(g.fleet.find(v => v.id === "stelvio-quadrifoglio").comingSoon === true && g.fleet.find(v => v.id === "envista-2024").comingSoon === false, "the Stelvio Quadrifoglio shows as COMING SOON; the Envista does not");
  ok(!/potent/i.test(JSON.stringify(g)) && !JSON.stringify(g).includes("gates"), "nothing customer-facing says Potent, and gate details are not leaked");
  const off = mkdb(false); g = j(await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb: off.sb }));
  ok(g.ok && g.bookingsOpen === false && g.fleet.length === 2, "tables not applied yet: the fleet still shows (from the built-in roster), bookings are not open");
  let r = await post(off, { action: "book", pickup: "A", dropoff: "B", contact: person, startsAt: "2026-12-20T14:00:00Z" });
  ok(r.statusCode === 503 && /Nothing was saved/.test(j(r).error), "tables not applied: a booking says plainly that nothing was saved");
  // book
  const bk = { action: "book", pickup: "ATL airport", dropoff: "Midtown", contact: person, startsAt: "2026-12-20T14:00:00Z", passengers: 2 };
  r = await post(db, bk); ok(r.statusCode === 200 && j(r).status === "requested" && j(r).note === "not_in_service_yet" && db.t.noir_bookings.length === 1 && db.t.noir_bookings[0].vehicle_id === null, "a booking is held 'requested', no car and no driver promised before the gates pass");
  ok(/once your date is in service/.test(j(r).message) && !/confirmed|charged|paid/i.test(j(r).message), "the reply never claims a confirmation, a charge, or a driver");
  r = await post(db, Object.assign({}, bk, { dropoff: "Buckhead", startsAt: "2026-12-20T14:30:00Z" })); ok(r.statusCode === 409 && /already have a trip/.test(j(r).errors[0]), "the same rider cannot double-book");
  r = await post(db, Object.assign({}, bk, { klass: "luxury", startsAt: "2027-02-10T14:00:00Z", contact: { name: "Lux", phone: "4045550177" } })); ok(r.statusCode === 200 && j(r).note === "luxury_coming_soon" && db.t.noir_bookings[1].vehicle_id === null, "a luxury request is held; it is never assigned the coming-soon car");
  r = await post(db, Object.assign({}, bk, { startsAt: "2026-12-09T17:20:00Z" })); ok(r.statusCode === 422, "too-soon request: 422 with reasons");
  r = await post(db, Object.assign({}, bk, { website: "http://spam" })); ok(r.statusCode === 200 && db.t.noir_bookings.length === 2, "honeypot: silently ignored, nothing saved");
  // a cleared car takes the slot
  db.t.noir_vehicles[0].gates = { purchased: true, insured: true, verified: true, approved: true };
  r = await post(db, Object.assign({}, bk, { contact: { name: "Kim", phone: "4045550188" }, startsAt: "2026-12-22T14:00:00Z" })); ok(j(r).note === "vehicle_held" && db.t.noir_bookings[2].vehicle_id === "envista-2024", "once the Envista is cleared it is held for the slot");
  r = await post(db, Object.assign({}, bk, { contact: { name: "Lee", phone: "4045550199" }, startsAt: "2026-12-22T14:15:00Z" })); ok(r.statusCode === 409 && /taken/.test(j(r).errors[0]), "a second request on the only car at the same time: that time is taken");
  // interest
  r = await post(db, { action: "interest", vehicleId: "stelvio-quadrifoglio", contact: { name: "Fan", email: "Fan@Example.com" } }); ok(r.statusCode === 200 && db.t.noir_interest[0].vehicle_id === "stelvio-quadrifoglio" && !!db.t.noir_interest[0].consent_at && db.t.noir_interest[0].email === "fan@example.com", "interest: stored for the Stelvio with a consent timestamp");
  r = await post(db, { action: "interest", contact: { name: "X" } }); ok(r.statusCode === 422, "interest needs a phone or email");
  // recurring route
  const rt = { action: "route", pickup: "Home", dropoff: "Work", contact: person, passengers: 1, rule: { frequency: "weekdays", time: "07:30", startDate: "2026-12-10", durationMin: 45 } };
  r = await post(db, rt); const before = db.t.noir_bookings.length;
  ok(r.statusCode === 200 && j(r).occurrences >= 40 && j(r).occurrences <= 44 && db.t.noir_routes.length === 1, "recurring route: one route, a window of weekday trips (about 8 weeks)");
  const occ = db.t.noir_bookings.filter(b => b.kind === "occurrence"); ok(occ.length === j(r).occurrences && occ.every(o => o.route_id === db.t.noir_routes[0].id && o.status === "requested" && N.weekday(o.starts_at.slice(0, 10)) >= 1), "every occurrence is its own booking on the calendar, linked to the route");
  r = await post(db, Object.assign({}, rt, { rule: { frequency: "weekly", days: [], time: "07:30", startDate: "2026-12-10" } })); ok(r.statusCode === 422 && db.t.noir_routes.length === 1, "a bad rule is explained and saves nothing");
  r = await post(off, { action: "preview", rule: rt.rule }); ok(r.statusCode === 200 && j(r).count >= 40 && j(r).occurrences.length === 12, "preview works even before the tables exist and saves nothing");
  r = await post(db, { action: "book", pickup: "A", dropoff: "B", contact: { name: "Dee", phone: "4045550166" }, date: "2026-12-26", time: "07:30" }); ok(r.statusCode === 200 && db.t.noir_bookings.find(b => b.contact_key === "+14045550166").starts_at === "2026-12-26T12:30:00.000Z", "the page's date + 7:30 AM Eastern becomes the right UTC instant");
  r = await post(db, { action: "book", pickup: "A", dropoff: "B", contact: { name: "Eve", phone: "4045550155" }, date: "2026-12-30", time: "07:30" }); ok(r.statusCode === 409, "a trip that lands on a standing route's slot is refused as taken (the route holds its car)");
  const rt2 = Object.assign({}, rt, { contact: { name: "Pat", phone: "4045550144" }, rule: { frequency: "weekdays", time: "07:45", startDate: "2026-12-30", endDate: "2026-12-31", durationMin: 45 } });
  r = await post(db, rt2); ok(r.statusCode === 409 || (j(r).skipped && j(r).skipped.length >= 1), "a second route that clashes with the first on the only car: the clashing trips are skipped and reported, never double-booked");
  // Alfa Stelvio Quadrifoglio: arrives Feb 1 2027; pre-bookings open now for Feb 1 and later
  ok(N.ARRIVES["stelvio-quadrifoglio"] === "2027-02-01" && g.fleet.find(v => v.id === "stelvio-quadrifoglio").arrives === "2027-02-01", "the Stelvio Quadrifoglio carries the Feb 1 2027 arrival");
  const lux = { action: "book", klass: "luxury", pickup: "A", dropoff: "B", contact: { name: "Pre", phone: "4045550123" } };
  r = await post(db, Object.assign({}, lux, { date: "2027-01-31", time: "23:00" })); ok(r.statusCode === 422 && /February 1, 2027/.test(j(r).errors.join()), "a luxury ride on Jan 31 is refused: arrives Feb 1");
  r = await post(db, Object.assign({}, lux, { date: "2027-02-01", time: "09:00" })); ok(r.statusCode === 200 && j(r).note === "luxury_coming_soon" && db.t.noir_bookings.find(b => b.contact_key === "+14045550123").vehicle_id === null, "a luxury PRE-BOOKING for Feb 1 is held now, with no car assigned");
  r = await post(db, Object.assign({}, lux, { date: "2027-03-15", time: "09:00", contact: { name: "Pre2", phone: "4045550124" } })); ok(r.statusCode === 200, "later luxury dates are open too");
  r = await post(db, Object.assign({}, lux, { date: "2028-01-01", time: "09:00", contact: { name: "Pre3", phone: "4045550125" } })); ok(r.statusCode === 422, "still not more than a year ahead");
  r = await post(db, { action: "book", pickup: "A", dropoff: "B", contact: { name: "Std", phone: "4045550126" }, date: "2027-01-05", time: "09:00" }); ok(r.statusCode === 200, "the Buick Envista (standard) stays bookable now for any date");
  const lrule = { frequency: "weekdays", time: "08:00", startDate: "2027-02-01", durationMin: 60 };
  r = await post(db, { action: "route", klass: "luxury", pickup: "H", dropoff: "W", contact: { name: "Lux Route", phone: "4045550127" }, rule: lrule }); ok(r.statusCode === 200 && j(r).occurrences >= 40 && db.t.noir_bookings.filter(b => b.contact_key === "+14045550127").every(b => b.starts_at >= "2027-02-01" && b.vehicle_id === null), "a luxury standing route from Feb 1 puts real trips on the calendar from Feb 1, none before, no car assigned");
  r = await post(db, { action: "route", klass: "luxury", pickup: "H", dropoff: "W", contact: { name: "Early", phone: "4045550128" }, rule: Object.assign({}, lrule, { startDate: "2027-01-20" }) }); ok(r.statusCode === 422, "a luxury route cannot start before Feb 1");
  r = await post(off, { action: "preview", klass: "luxury", rule: lrule }); ok(r.statusCode === 200 && j(r).count >= 40, "the route preview works for a Feb 1 luxury start");
  r = await post(db, { action: "nope" }); ok(r.statusCode === 400, "unknown action: 400");
  // admin
  const tk = async (c, ip) => { const e = await W.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: c }) }); return JSON.parse(e.body).pass; };
  const owner = await tk("OWNER-TEST-1", "7.7.7.1"), prev = await tk("PREVIEW-TEST-1", "7.7.7.2");
  const ad = (tok, method, body) => A.handler({ httpMethod: method, headers: tok ? { authorization: "Bearer " + tok } : {}, body: body ? JSON.stringify(body) : undefined }, {}, { sb: db.sb });
  ok((await ad(null, "GET")).statusCode === 403 && (await ad(prev, "GET")).statusCode === 403, "admin: no pass or a preview pass is refused (403)");
  let a = j(await ad(owner, "GET")); ok(a.ok && a.schemaApplied && a.fleet.length === 2 && a.decisions.length === N.OPEN_DECISIONS.length && a.decisions.every(d => d.answer === null) && a.interestTotal === 1, "admin: Tony sees fleet, bookings, routes, interest, and his open decisions (the 8 originals plus the 5 package prices) (all unanswered)");
  ok(j(await ad(owner, "POST", { action: "gate", vehicleId: "envista-2024", gate: "insured", value: false })).gates.insured === false, "admin: Tony can untick a gate");
  ok((await ad(owner, "POST", { action: "gate", vehicleId: "envista-2024", gate: "banana", value: true })).statusCode === 422, "admin: unknown gate refused");
  const rid = db.t.noir_bookings[0].id; r = await ad(owner, "POST", { action: "booking", id: rid, to: "confirm" }); ok(r.statusCode === 409 && /no car is cleared/.test(j(r).error), "admin: cannot confirm a trip while no car is cleared and free");
  await ad(owner, "POST", { action: "gate", vehicleId: "envista-2024", gate: "insured", value: true }); r = await ad(owner, "POST", { action: "booking", id: rid, to: "confirm" }); ok(r.statusCode === 200 && j(r).vehicleId === "envista-2024" && db.t.noir_bookings[0].status === "confirmed", "admin: once the Envista is cleared Tony can confirm a trip");
  ok((await ad(owner, "POST", { action: "decision", key: "pricing", answer: "TBD by Tony" })).statusCode === 200 && db.t.noir_open_decisions.find(d => d.key === "pricing").answer === "TBD by Tony" && (await ad(owner, "POST", { action: "decision", key: "made_up", answer: "x" })).statusCode === 422, "admin: only Tony's answers fill a decision; unknown ones refused");
  ok((await ad(owner, "POST", { action: "booking", id: rid, to: "cancel" })).statusCode === 200 && db.t.noir_bookings[0].status === "cancelled", "admin: cancel a booking");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
