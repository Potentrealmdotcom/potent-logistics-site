// NOIR owner/admin API: Tony only. Owner World pass required (the same owner-code pass as the rest of the World).
//   GET                         -> fleet + gates, upcoming bookings, routes, interest counts, his open decisions
//   POST {action:"gate"}        -> tick/untick purchased | insured | verified | approved on one car
//   POST {action:"vehicle"}     -> set a car's status (active | coming_soon | retired)
//   POST {action:"decision"}    -> record Tony's answer to one open decision
//   POST {action:"booking"}     -> confirm or cancel a booking (confirming needs a dispatchable car and no conflict)
// Nothing is dispatched or charged from here; this is the control room for the release gate.
const B = require("./lib/bodega");
const W = require("./world-enter");
const N = require("./lib/noir");
const D = require("./lib/noir-driver");
exports.handler = async function (event, ctx, deps) {
  deps = deps || {}; const sb = deps.sb || B.sb, h = event.headers || {};
  const tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (!pass || pass.t !== "owner") return B.J(403, { ok: false });
  if (event.httpMethod === "GET") {
    const q = async function (p) { try { const r = await sb(p); return r.ok && Array.isArray(r.data) ? r.data : null; } catch (e) { return null; } };
    const veh = await q("noir_vehicles?select=*&order=sort.asc"), live = !!veh;
    const fleet = (veh || N.FLEET_SEED).map(function (v) { return Object.assign({}, v, { dispatchable: N.dispatchable(v), missing: N.missingGates(v) }); });
    const bookings = (await q("noir_bookings?select=*&status=neq.cancelled&order=starts_at.asc&limit=200")) || [];
    const routes = (await q("noir_routes?select=id,contact,pickup,dropoff,klass,rule,status,created_at&order=created_at.desc&limit=100")) || [];
    const interest = (await q("noir_interest?select=vehicle_id,kind,created_at&limit=1000")) || [];
    const drivers = (await q("noir_drivers?select=id,status,name,phone,email,city,application,applied_at,approved_at,authorized_at&order=applied_at.desc&limit=200")) || [];
    const decRows = (await q("noir_open_decisions?select=*&order=key.asc")) || [];
    // any decision the database does not have a row for yet (the new package prices) is still shown, blank, so Tony can answer it
    const decMap = {}; decRows.forEach(function (r) { if (r.answer) decMap[r.key] = r.answer; });
    const dec = N.OPEN_DECISIONS.map(function (d) { return decRows.find(function (r) { return r.key === d.key; }) || Object.assign({ answer: null, answered_at: null }, d); });
    return B.J(200, { ok: true, drivers: drivers, driverTablesApplied: !!(await q("noir_drivers?select=id&limit=1")), company: D.companyReady(decMap), schemaApplied: live, brand: N.BRAND, fleet: fleet, bookings: bookings, routes: routes, interestTotal: interest.length, interestByVehicle: interest.reduce(function (m, i) { const k = i.vehicle_id || "launch"; m[k] = (m[k] || 0) + 1; return m; }, {}), decisions: dec });
  }
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false }); }
  if (b.action === "gate") {
    if (N.GATES.indexOf(b.gate) < 0 || typeof b.value !== "boolean") return B.J(422, { ok: false, error: "Pick a gate and true or false." });
    const r = await sb("noir_vehicles?id=eq." + encodeURIComponent(b.vehicleId) + "&select=gates"), cur = r.ok && Array.isArray(r.data) && r.data[0]; if (!cur) return B.J(404, { ok: false, error: "No such car (or the NOIR tables are not applied yet)." });
    const gates = Object.assign({}, cur.gates, { [b.gate]: b.value });
    const u = await sb("noir_vehicles?id=eq." + encodeURIComponent(b.vehicleId), { method: "PATCH", prefer: "return=minimal", body: { gates: gates, updated_at: new Date().toISOString() } });
    return u.ok ? B.J(200, { ok: true, gates: gates }) : B.J(502, { ok: false });
  }
  if (b.action === "vehicle") {
    if (["active", "coming_soon", "retired"].indexOf(b.status) < 0) return B.J(422, { ok: false });
    const u = await sb("noir_vehicles?id=eq." + encodeURIComponent(b.vehicleId), { method: "PATCH", prefer: "return=minimal", body: { status: b.status, updated_at: new Date().toISOString() } });
    return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (b.action === "decision") {
    if (!N.OPEN_DECISIONS.some(function (d) { return d.key === b.key; })) return B.J(422, { ok: false });
    const dd = N.OPEN_DECISIONS.find(function (d) { return d.key === b.key; }), ans = N.clean(b.answer, 500) || null, at = new Date().toISOString();
    let u = await sb("noir_open_decisions?key=eq." + encodeURIComponent(b.key), { method: "PATCH", prefer: "return=representation", body: { answer: ans, answered_at: at } });
    // a decision added after the table was first filled has no row yet: create it with Tony's answer (a data row, not a schema change)
    if (u.ok && Array.isArray(u.data) && u.data.length === 0 && ans) u = await sb("noir_open_decisions", { method: "POST", prefer: "return=minimal", body: { key: b.key, label: dd.label, answer: ans, answered_at: at } });
    return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (b.action === "driver") {      // Tony's gates. approve = driver approved; authorize = cleared for PAID bookings (blocked until every document, check and company licence/insurance item is in); suspend / reject.
    if (["approve", "authorize", "suspend", "reject"].indexOf(b.to) < 0 || !b.id) return B.J(422, { ok: false });
    const id = encodeURIComponent(b.id), dr = await sb("noir_drivers?id=eq." + id + "&select=*"), drv = dr.ok && Array.isArray(dr.data) && dr.data[0];
    if (!drv) return B.J(404, { ok: false, error: "No such driver (or the driver tables are not applied yet)." });
    const now = new Date().toISOString(); let status = null, patch = {};
    if (b.to === "approve") { if (drv.status !== "applied") return B.J(409, { ok: false, error: "Only an applied driver can be approved." }); status = "approved"; patch = { approved_at: now }; }
    if (b.to === "suspend") status = "suspended"; if (b.to === "reject") status = "rejected";
    if (b.to === "authorize") {
      const g = async function (t) { const r = await sb(t + "?driver_id=eq." + id + "&select=*"); return r.ok && Array.isArray(r.data) ? r.data : []; };
      const dec = await sb("noir_open_decisions?select=key,answer"), dm = {}; (dec.ok && Array.isArray(dec.data) ? dec.data : []).forEach(function (r) { if (r.answer) dm[r.key] = r.answer; });
      const chk = D.authorizeCheck(drv, { decisions: dm, vehicles: await g("noir_driver_vehicles"), documents: await g("noir_driver_documents"), checks: await g("noir_driver_checks"), consents: await g("noir_driver_consents") });
      if (!chk.ok) return B.J(409, { ok: false, error: "Not authorized. Paid bookings stay closed for this driver until every item below is done.", reasons: chk.reasons });
      status = "authorized"; patch = { authorized_at: now };
    }
    const u = await sb("noir_drivers?id=eq." + id, { method: "PATCH", prefer: "return=minimal", body: Object.assign({ status: status, updated_at: now }, patch) });
    if (!u.ok) return B.J(502, { ok: false });
    await sb("noir_driver_events", { method: "POST", prefer: "return=minimal", body: { driver_id: b.id, actor: "owner", action: b.to, detail: { from: drv.status, to: status } } });
    return B.J(200, { ok: true, status: status });
  }
  if (b.action === "daycalc") return B.J(200, N.dayCalc(b));   // owner calculator: suggests a full-day price and overage rate; saves nothing
  if (b.action === "booking") {
    if (["confirm", "cancel"].indexOf(b.to) < 0) return B.J(422, { ok: false });
    const r = await sb("noir_bookings?id=eq." + encodeURIComponent(b.id) + "&select=*"), bk = r.ok && Array.isArray(r.data) && r.data[0]; if (!bk) return B.J(404, { ok: false });
    if (b.to === "cancel") { const u = await sb("noir_bookings?id=eq." + encodeURIComponent(b.id), { method: "PATCH", prefer: "return=minimal", body: { status: "cancelled" } }); return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false }); }
    const vr = await sb("noir_vehicles?select=*&order=sort.asc"), fleet = vr.ok && Array.isArray(vr.data) ? vr.data : [];
    const ex = await sb("noir_bookings?select=*&status=in.(requested,confirmed,assigned,in_progress)&id=neq." + encodeURIComponent(b.id)), existing = ex.ok && Array.isArray(ex.data) ? ex.data : [];
    const cars = N.availableVehicles(fleet, existing, bk.klass, bk.starts_at, bk.ends_at), car = cars.find(function (v) { return v.id === bk.vehicle_id; }) || cars[0];
    if (!car) return B.J(409, { ok: false, error: "Cannot confirm: no car is cleared (purchased, insured, verified, approved) and free at that time." });
    const u = await sb("noir_bookings?id=eq." + encodeURIComponent(b.id), { method: "PATCH", prefer: "return=minimal", body: { status: "confirmed", vehicle_id: car.id } });
    return u.ok ? B.J(200, { ok: true, vehicleId: car.id }) : B.J(502, { ok: false });
  }
  return B.J(400, { ok: false });
};
