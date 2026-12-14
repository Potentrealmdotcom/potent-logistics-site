// Run: node tests/noir-packages.test.js
// DATE NIGHT and FULL DAY: validation, calendar blocking, owner settings (numbers are Tony's), the owner calculator, and the owner email.
process.env.OWNER_ALERT_EMAIL = "x@example.test"; delete process.env.BOOKING_ALERT_EMAIL; process.env.URL = "https://example.test";
const P = require("../netlify/functions/noir-public"), A = require("../netlify/functions/noir-admin"), N = require("../netlify/functions/lib/noir"), W = require("../netlify/functions/world-enter");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-09T17:00:00Z";
function mk(dec) {
  const t = { noir_vehicles: JSON.parse(JSON.stringify(N.FLEET_SEED)), noir_bookings: [], noir_routes: [], noir_interest: [], noir_open_decisions: dec || [] }; let seq = 0;
  const sb = async (path, o) => { o = o || {}; const m = o.method || "GET", tbl = path.split("?")[0];
    if (m === "GET") return { ok: true, data: tbl === "noir_bookings" ? t.noir_bookings.filter(r => ["requested", "confirmed", "assigned", "in_progress"].includes(r.status)) : (t[tbl] || []) };
    if (m === "POST") { const rows = (Array.isArray(o.body) ? o.body : [o.body]).map(r => Object.assign({ id: "id" + (++seq) + "-aaaa-bbbb" }, r)); t[tbl].push(...rows); return { ok: true, data: rows }; }
    if (m === "PATCH") { const k = /key=eq\.([^&]+)/.exec(path); const hit = (t[tbl] || []).filter(r => k && r.key === decodeURIComponent(k[1])); hit.forEach(r => Object.assign(r, o.body)); return { ok: true, data: hit }; }
    return { ok: true, data: [] }; };
  return { t, sb };
}
const sent = [], send = async (to, subject, text, link, from, html) => { sent.push({ to, subject, text, html }); return { ok: true }; };
const post = (db, body) => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(body) }, {}, { sb: db.sb, now: NOW, noLimit: true, send });
const j = (r) => JSON.parse(r.body);
(async () => {
  const person = { name: "Sam Rider", phone: "(404) 555-0101" };
  // ---- date night
  const dn = { action: "datenight", date: "2026-12-19", time: "18:00", pickup: "12 Oak St, Conyers", restaurant: "Cheddar's", restaurantAddress: "1 Main St", dinnerFrom: "19:00", dinnerTo: "21:00", occasion: "Anniversary", contact: person, passengers: 2 };
  let db = mk(), r = await post(db, dn);
  ok(r.statusCode === 200 && db.t.noir_bookings.length === 1, "a date night saves one booking: " + r.body.slice(0, 100));
  let b0 = db.t.noir_bookings[0] || {};
  ok(N.packageOf(b0.notes) === "date_night" && /Drop-off at Cheddar's/.test(b0.notes) && /Dinner 7:00 PM to 9:00 PM/.test(b0.notes) && /Pickup after at 9:00 PM/.test(b0.notes), "notes carry pickup, restaurant, dinner window, pickup after");
  ok(b0.dropoff.indexOf("Cheddar's") === 0 && b0.pickup === "12 Oak St, Conyers", "pickup address = home, drop-off = the restaurant");
  ok((new Date(b0.ends_at) - new Date(b0.starts_at)) / 3600000 >= 4, "the car is held for the whole evening (pickup to an hour after pickup-after)");
  ok(sent.length === 1 && /DATE NIGHT/.test(sent[0].subject) && /Dinner window/.test(sent[0].html) && /Not set yet/.test(sent[0].html) && /ƏLEVATE/.test(sent[0].html) && sent[0].to === "potentlogistics@proton.me", "owner email: date night details, price 'not set yet', Proton, full design");
  r = await post(mk(), Object.assign({}, dn, { dinnerFrom: "18:00" })); ok(r.statusCode === 422 && /10 minutes/.test(j(r).errors.join(" ")), "dinner must start after pickup");
  r = await post(mk(), Object.assign({}, dn, { restaurant: "" })); ok(r.statusCode === 422, "restaurant required");
  r = await post(mk(), Object.assign({}, dn, { dinnerTo: "19:10" })); ok(r.statusCode === 422 && /30 minutes/.test(j(r).errors.join(" ")), "dinner window at least 30 min");
  r = await post(mk(), Object.assign({}, dn, { dinnerFrom: "22:00", dinnerTo: "23:30", pickupAfter: "00:30", time: "21:30" })); ok(r.statusCode === 200, "pickup after midnight rolls to the next day: " + r.body.slice(0, 120));
  // ---- full day
  const fd = { action: "fullday", date: "2026-12-20", time: "09:00", hours: 10, pickup: "Conyers", itinerary: "Six Flags, dinner, home", occasion: "Excursion", contact: { name: "Fam", phone: "4045550123" }, passengers: 5 };
  db = mk(); sent.length = 0; r = await post(db, fd);
  b0 = db.t.noir_bookings[0] || {};
  ok(r.statusCode === 200 && N.packageOf(b0.notes) === "full_day" && (new Date(b0.ends_at) - new Date(b0.starts_at)) / 3600000 === 10, "full day holds the car for the whole 10 hours");
  ok(/confirmed with you/.test(j(r).message), "no numbers set: the rider is told the price/miles/overage are confirmed first (nothing invented)");
  ok(sent.length === 1 && /FULL DAY/.test(sent[0].subject) && /Six Flags/.test(sent[0].html) && /Daily price/.test(sent[0].html) && /Past the cap/.test(sent[0].html), "owner email: full-day details + price rows");
  const set = mk([{ key: "day_price", answer: "450" }, { key: "day_included_miles", answer: "150" }, { key: "day_overage_per_mile", answer: "1.75" }, { key: "day_max_hours", answer: "10" }, { key: "date_night_price", answer: "250" }]);
  sent.length = 0; r = await post(set, fd); ok(/\$450/.test(j(r).message) && /150 miles/.test(j(r).message) && /\$1.75 per mile/.test(j(r).message), "with Tony's numbers set, the cap and overage are stated to the rider");
  ok(/\$450 per day/.test(sent[0].html) && /150 miles/.test(sent[0].html) && /\$1.75 per mile/.test(sent[0].html), "and in the owner email");
  r = await post(set, Object.assign({}, fd, { hours: 11, date: "2026-12-21" })); ok(r.statusCode === 422 && /4 to 10/.test(j(r).errors.join(" ")), "Tony's longest-day setting is enforced");
  r = await post(mk(), Object.assign({}, fd, { hours: 3 })); ok(r.statusCode === 422, "a day is at least 4 hours");
  r = await post(mk(), Object.assign({}, fd, { itinerary: "" })); ok(r.statusCode === 422, "the plan is required");
  let g = j(await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb: set.sb }));
  ok(g.packages.dayPrice === 450 && g.packages.dayMiles === 150 && g.packages.dateNightPrice === 250, "public GET shows only the numbers Tony set");
  g = j(await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb: mk().sb })); ok(g.packages.dayPrice === null, "nothing shown when unset");
  // conflict: a second booking at the same time for the same rider is refused
  db = mk(); await post(db, fd); r = await post(db, Object.assign({}, fd, { itinerary: "Other" })); ok(r.statusCode === 409, "the same rider cannot double-book a day");
  // ---- owner calculator
  let c = N.dayCalc({ goal: 250, miles: 150, mpg: 25, gasPrice: 3.2, wearPerMile: 0.1, platformPct: 20 });
  ok(c.ok && c.gasForIncludedMiles === 19.2 && c.costPerMile === 0.23 && c.suggestedDayPrice === Math.ceil((250 + 0.228 * 150) / 0.8) && c.suggestedOveragePerMile === Math.ceil(0.228 / 0.8 * 100) / 100, "calculator: gas + wear for the included miles on top of the driver's goal, grossed up for NOIR's share");
  ok(!N.dayCalc({ goal: 250 }).ok, "calculator needs the real inputs, invents none");
  // ---- admin: calculator is owner-only; decisions for the new prices are listed and can be created
  const sec = require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex"); process.env.WORLD_CODE_HASHES = "owner:" + sec; process.env.WORLD_SESSION_SECRET = "s3cret-test";
  const enter = await W.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify({ code: "OWNER-TEST-1" }) }); const pass_ = j(enter).pass;
  const adm = (body, method) => A.handler({ httpMethod: method || "POST", headers: { authorization: "Bearer " + pass_ }, body: JSON.stringify(body || {}) }, {}, { sb: db2.sb });
  const db2 = mk();
  let a = await A.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "daycalc" }) }, {}, { sb: db2.sb }); ok(a.statusCode === 403, "calculator is owner only");
  a = await adm({ action: "daycalc", goal: 250, miles: 150, mpg: 25, gasPrice: 3.2 }); ok(a.statusCode === 200 && j(a).ok && j(a).suggestedDayPrice > 250, "owner gets a suggestion");
  a = await adm({}, "GET"); ok(j(a).decisions.some(d => d.key === "day_price") && j(a).decisions.some(d => d.key === "date_night_price"), "the new package decisions show up in his list even before any database row exists");
  a = await adm({ action: "decision", key: "day_price", answer: "450" }); ok(a.statusCode === 200 && db2.t.noir_open_decisions.some(d => d.key === "day_price" && d.answer === "450"), "answering a new decision creates its row (data only, no schema change)");
  a = await adm({ action: "decision", key: "day_price", answer: "475" }); ok(db2.t.noir_open_decisions.filter(d => d.key === "day_price").length === 1 && db2.t.noir_open_decisions[0].answer === "475", "answering again updates it, no duplicate");
  console.log(fail ? "FAILED " + fail : "PASS: " + pass + " assertions"); process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FAIL", e); process.exit(1); });
