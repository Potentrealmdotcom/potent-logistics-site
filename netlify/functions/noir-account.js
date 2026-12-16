// NOIR accounts API. Passwordless (emailed code), then a signed session in Authorization: Bearer.
//   POST {action:"code",  role:"rider"|"driver", email}          -> emails a 6-digit code IF that email has bookings (rider) or is an approved driver. Always answers the same, so it never reveals who has an account.
//   POST {action:"login", role, email, code}                      -> { token }
//   GET                                                           -> the signed-in person's own view (rider: rides, routes, wallet state; driver: status, car, rides offered, trips, earnings)
//   POST {action:"respond", assignmentId, to:"accepted"|"declined"} (driver) -> accept or decline an offered ride; declining carries no penalty.
// A person only ever sees their own rows. Nothing here charges money or dispatches a paid ride: paid rides stay closed until the company is licensed and the driver is authorized.
const B = require("./lib/bodega");
const N = require("./lib/noir");
const D = require("./lib/noir-driver");
const CAB = require("./lib/noir-cabin");
const A = require("./lib/noir-account");
const mail = require("./lib/mail");
const GENERIC = "If that email is on file, a sign-in code is on its way. It works for 20 minutes.";
function ipOf(event) { const h = event.headers || {}; return String(h["x-nf-client-connection-ip"] || h["x-forwarded-for"] || "").split(",")[0].trim() || "?"; }
const enc = encodeURIComponent;
async function rows(sb, p) { try { const r = await sb(p); return r.ok && Array.isArray(r.data) ? r.data : null; } catch (e) { return null; } }
function cabinOfNotes(n) { n = String(n || ""); const i = n.indexOf("[CABIN SETUP]"); return i < 0 ? null : n.slice(i + 13).trim(); }
function rideOut(b) { return { id: b.id, kind: b.kind, status: b.status, lane: D.laneOfNotes(b.notes), pickup: b.pickup, dropoff: b.dropoff, startsAt: b.starts_at, endsAt: b.ends_at, passengers: b.passengers, class: b.klass, cabin: cabinOfNotes(b.notes), routeId: b.route_id }; }
exports.handler = async function (event, ctx, deps) {
  deps = deps || {}; const sb = deps.sb || B.sb, now = deps.now || Date.now(), sendMail = deps.sendMail || mail.send, h = event.headers || {};
  if (!process.env.AUTH_SECRET) return B.J(503, { ok: false, error: "Sign-in is not switched on yet." });
  if (event.httpMethod === "POST") {
    let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false }); }
    if (b.action === "code") {
      const role = b.role, email = A.normEmail(b.email);
      if ((role !== "rider" && role !== "driver") || !email) return B.J(422, { ok: false, error: "Enter the email you use with NOIR." });
      if (!A.throttle("c|" + email, 5, 3600000, now) || !A.throttle("ci|" + ipOf(event), 20, 3600000, now)) return B.J(429, { ok: false, error: "Too many tries. Wait a little and try again." });
      let has = false;
      if (role === "rider") { const r = await rows(sb, "noir_bookings?select=id&contact->>email=eq." + enc(email) + "&limit=1"); has = !!(r && r.length); }
      else { const r = await rows(sb, "noir_drivers?select=id,status&email=eq." + enc(email) + "&limit=1"); has = !!(r && r.length && ["approved", "authorized"].indexOf(r[0].status) >= 0); }
      if (has) { const code = A.issueCode(role, email, now); await sendMail(email, "Your NOIR sign-in code", "Your NOIR sign-in code is " + code + ". It works for 20 minutes. If you did not ask for it, ignore this email.", null, null, null, "NOIR"); }
      return B.J(200, { ok: true, message: GENERIC });
    }
    if (b.action === "login") {
      const email = A.normEmail(b.email); if (!email || (b.role !== "rider" && b.role !== "driver")) return B.J(422, { ok: false });
      if (!A.throttle("l|" + email, 8, 600000, now)) return B.J(429, { ok: false, error: "Too many tries. Wait a little and try again." });
      if (!A.checkCode(b.role, email, b.code, now)) return B.J(401, { ok: false, error: "That code did not work. Ask for a new one." });
      return B.J(200, { ok: true, role: b.role, token: A.issueSession(b.role, email, now) });
    }
    if (b.action === "respond") {
      const s = A.verifySession(String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, ""), now); if (!s || s.role !== "driver") return B.J(401, { ok: false });
      if (["accepted", "declined"].indexOf(b.to) < 0 || !b.assignmentId) return B.J(422, { ok: false });
      const dr = (await rows(sb, "noir_drivers?select=id,status&email=eq." + enc(s.email) + "&limit=1")) || [], drv = dr[0];
      if (!drv || drv.status !== "authorized") return B.J(403, { ok: false, error: "Paid rides open once you are authorized." });
      const as = (await rows(sb, "noir_driver_assignments?select=*&id=eq." + enc(b.assignmentId) + "&driver_id=eq." + enc(drv.id) + "&limit=1")) || [], a = as[0];
      if (!a) return B.J(404, { ok: false }); if (a.state !== "offered") return B.J(409, { ok: false, error: "That ride is no longer open." });
      const u = await sb("noir_driver_assignments?id=eq." + enc(a.id), { method: "PATCH", prefer: "return=minimal", body: { state: b.to } }); if (!u.ok) return B.J(502, { ok: false });
      if (b.to === "accepted" && a.booking_id) await sb("noir_bookings?id=eq." + enc(a.booking_id), { method: "PATCH", prefer: "return=minimal", body: { status: "assigned" } });
      await sb("noir_driver_events", { method: "POST", prefer: "return=minimal", body: { driver_id: drv.id, actor: "driver", action: "ride_" + b.to, detail: { assignment: a.id } } });
      return B.J(200, { ok: true });
    }
    return B.J(400, { ok: false });
  }
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  const s = A.verifySession(String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, ""), now); if (!s) return B.J(401, { ok: false });
  if (s.role === "rider") {
    const bk = (await rows(sb, "noir_bookings?select=*&contact->>email=eq." + enc(s.email) + "&order=starts_at.desc&limit=200")) || [];
    const rt = (await rows(sb, "noir_routes?select=id,pickup,dropoff,klass,rule,status,created_at&contact->>email=eq." + enc(s.email) + "&order=created_at.desc&limit=50")) || [];
    const name = bk[0] && bk[0].contact && bk[0].contact.name || "";
    return B.J(200, { ok: true, role: "rider", name: name, email: s.email, rides: bk.map(rideOut), routes: rt, wallet: { state: "not_on", note: "The prepaid wallet is not switched on yet. Nothing is charged here. A person confirms any price with you." }, cabin: CAB.catalogue() });
  }
  const dr = (await rows(sb, "noir_drivers?select=*&email=eq." + enc(s.email) + "&limit=1")) || [], drv = dr[0];
  if (!drv) return B.J(404, { ok: false });
  const g = async function (t) { return (await rows(sb, t + "?driver_id=eq." + enc(drv.id) + "&select=*")) || []; };
  const vehicles = await g("noir_driver_vehicles"), documents = await g("noir_driver_documents"), checks = await g("noir_driver_checks"), consents = await g("noir_driver_consents");
  const decRows = (await rows(sb, "noir_open_decisions?select=key,answer")) || [], dm = {}; decRows.forEach(function (r) { if (r.answer) dm[r.key] = r.answer; });
  const chk = D.authorizeCheck(Object.assign({}, drv, { status: drv.status === "authorized" ? "approved" : drv.status }), { decisions: dm, vehicles: vehicles, documents: documents, checks: checks, consents: consents });
  const todo = chk.reasons.filter(function (r) { return !/^Company:/.test(r) && !/not approved yet/.test(r); });     // company licence items are NOIR's, not the driver's
  const asg = (await rows(sb, "noir_driver_assignments?select=*&driver_id=eq." + enc(drv.id) + "&order=created_at.desc&limit=100")) || [];
  const ids = asg.map(function (a) { return a.booking_id; }).filter(Boolean), bks = ids.length ? (await rows(sb, "noir_bookings?select=*&id=in.(" + ids.map(enc).join(",") + ")")) || [] : [], byId = {}; bks.forEach(function (x) { byId[x.id] = x; });
  const trips = asg.filter(function (a) { return a.state === "completed"; });
  const sum = function (k) { return trips.reduce(function (t, a) { return t + (Number.isFinite(+a[k]) && a[k] != null ? +a[k] : 0); }, 0); };
  return B.J(200, { ok: true, role: "driver", name: drv.name, email: s.email, status: drv.status, next: A.driverNext(drv.status), todo: todo,
    cars: vehicles.map(function (v) { return { year: v.year, make: v.make, model: v.model, color: v.color, status: v.status }; }), fleetStandard: "Luxury, exotic or foreign, 2018 or newer. Tony approves each car.",
    rides: asg.map(function (a) { return { id: a.id, state: a.state, backup: a.backup, riderPrice: a.rider_price, driverPay: a.driver_pay, ride: byId[a.booking_id] ? rideOut(byId[a.booking_id]) : null }; }),
    earnings: (function () {      // where every dollar went, in plain words, with the tie-out shown
      const m = function (x) { return Math.round(x * 100) / 100; }, paid = m(sum("rider_price")), pay = m(sum("driver_pay")), tips = m(sum("tips")), kept = m(paid - pay), mi = sum("paid_miles") + sum("positioning_miles"), mins = sum("clock_minutes");
      const lines = trips.length ? ["Riders paid $" + paid.toFixed(2) + " across " + trips.length + " completed ride" + (trips.length === 1 ? "" : "s") + ".", "NOIR kept $" + kept.toFixed(2) + " (its one flat percentage, nothing else).", "You earned $" + pay.toFixed(2) + ". $" + paid.toFixed(2) + " minus $" + kept.toFixed(2) + " = $" + pay.toFixed(2) + ".", "Tips: $" + tips.toFixed(2) + ", 100% yours.", "Your total: $" + m(pay + tips).toFixed(2) + "."].concat(mins > 0 ? ["Your real pay per hour on the clock: $" + m(pay / (mins / 60)).toFixed(2) + "."] : []).concat(mi > 0 ? ["Your real pay per mile, pickups included: $" + m(pay / mi).toFixed(2) + "."] : []) : [];
      return { trips: trips.length, riderPaid: paid, noirKept: kept, driverPay: pay, tips: tips, total: m(pay + tips), perHour: mins > 0 ? m(pay / (mins / 60)) : null, perMile: mi > 0 ? m(pay / mi) : null, lines: lines, note: "Totals of completed rides that NOIR has recorded for you. Tips are 100% yours." };
    })() });
};
