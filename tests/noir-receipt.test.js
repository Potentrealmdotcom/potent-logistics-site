// NOIR Receipt Check: logic, passenger API, admin API, and the page structure (Chat's design, Dec 17).
const fs = require("fs"), crypto = require("crypto"); let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const R = require("../netlify/functions/lib/noir-receipt"), RA = require("../netlify/functions/lib/noir-receipt-admin"), F = require("../netlify/functions/noir-receipt"), N = require("../netlify/functions/lib/noir");
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), crypto.randomBytes(64)]), b64 = PNG.toString("base64"), TRIP = "k3j9x2ab";
// ---- upload validation
let v = R.validateUpload({ trip: TRIP, data: b64 }); ok(v.ok && v.mime === "image/png" && v.sha === crypto.createHash("sha256").update(PNG).digest("hex") && v.buf.equals(PNG), "original bytes + sha256 kept unaltered");
ok(!R.validateUpload({ trip: "x", data: b64 }).ok, "bad trip token refused");
ok(!R.validateUpload({ trip: TRIP, data: Buffer.from("not an image at all").toString("base64") }).ok, "non-image refused");
ok(!R.validateUpload({ trip: TRIP, data: Buffer.concat([PNG, Buffer.alloc(R.MAX_BYTES)]).toString("base64") }).ok, "over 4 MB refused");
// ---- confirm: only what the passenger typed; two separate consents
let c = R.validateConfirm({ fare: "$18.40", tip: "3", total: "21.40", consentDispute: true }, "2026-12-17T20:00:00Z");
ok(c.ok && c.patch.rider_fare === 18.4 && c.patch.rider_tip === 3 && c.patch.rider_total === 21.4 && c.patch.consent_dispute_at && !c.patch.consent_marketing_at, "consents are separate; marketing stays off unless ticked");
ok(!R.validateConfirm({}, "x").ok && !R.validateConfirm({ total: "abc" }, "x").ok && !R.validateConfirm({ total: "99999" }, "x").ok, "empty or invalid amounts refused");
// ---- comparison: no invented NOIR price
const cm = R.compare({ fare: 18.4, tip: 3, total: 21.4, weekly: 85 }, null); ok(cm.state === "actuals" && cm.noirEstimate === undefined && cm.perYearAtThatPace === 4420 && cm.you.weekly === 85 && /actually paid/.test(cm.message), "comparison = the passenger's own actuals; no NOIR fare table, no invented NOIR figure");
ok(R.compare({ total: 20 }, null).perYearAtThatPace === null, "no weekly figure, no yearly projection");
ok(!R.validateConfirm({ total: "10", weekly: "99999" }, "x").ok && R.validateConfirm({ total: "10", weekly: "85" }, "x").patch.rider_weekly === 85, "weekly spend is the passenger's own optional figure, bounded");
ok(/while it is needed/.test(R.RETENTION_LINE) && /delete it yourself/.test(R.RETENTION_LINE) && !/\d+ (days|months|years)/.test(R.RETENTION_LINE), "retention: held while needed, no fixed period, self-delete");
// ---- reconciliation maths, only from entered numbers
const rec = { rider_fare: 18.4, rider_tip: 3, rider_total: 21.4, confirmed_at: "x" };
let x = R.reconcile(TRIP, rec, null, [], null); ok(x.status === "waiting_driver_statement" && x.tipDiff === null && x.unresolvedTip === null, "no difference without the driver side");
x = R.reconcile(TRIP, rec, { fare: 14, tip: 1, total: 15 }, [], null); ok(x.tipDiff === 2 && x.fareToEarningsDiff === 4.4 && x.totalDiff === 6.4 && x.unresolvedTip === 2 && x.status === "difference", "diffs computed from both sides");
x = R.reconcile(TRIP, rec, { fare: 14, tip: 1, total: 15 }, [{ kind: "tip_adjustment", amount: 2 }, { kind: "promo", amount: 4.4 }], null); ok(x.unresolvedTip === 0 && x.unresolvedFare === 0 && x.status === "matched", "adjustments resolve the differences");
x = R.reconcile(TRIP, rec, { fare: null, tip: null, total: 15 }, [], null); ok(x.status === "not_comparable" && x.tipDiff === null, "a blank driver field is never treated as zero");
const all = R.reconcileAll([{ id: "1", trip_token: TRIP, shift_day: "2026-12-17", created_at: "2", rider_fare: 18.4, rider_tip: 3, rider_total: 21.4, confirmed_at: "x", consent_dispute_at: "y", redacted_path: null }], [], [], [{ ride_token: TRIP, tip_method: "app", app_amount: 3 }]);
ok(all[0].survey && all[0].survey.appAmount === 3 && all[0].shareable === false, "survey linked by the shared trip token; consented but unredacted is NOT shareable");
ok(R.reconcileAll([{ id: "1", trip_token: TRIP, shift_day: "d", created_at: "2", consent_dispute_at: "y", redacted_path: "p" }], [], [], [])[0].shareable === true, "consented + redacted = shareable");
ok(R.reconcileAll([{ id: "1", trip_token: TRIP, shift_day: "d", created_at: "2", redacted_path: "p" }], [], [], [])[0].shareable === false, "no dispute consent = never shareable");
// ---- passenger API with a fake database + storage
function world(settings, tables) {
  const db = { noir_receipts: [], noir_open_decisions: settings || [] }, files = {};
  const sb = async (p, o) => { o = o || {}; const t = p.split("?")[0], q = p.split("?")[1] || "";
    if (t === "noir_open_decisions") return { ok: true, data: db.noir_open_decisions };
    if (t === "noir_receipts") { if (tables === false) return { ok: false };
      if (o.method === "POST") { db.noir_receipts.push(o.body); return { ok: true }; }
      const id = (q.match(/id=eq\.([0-9a-f-]+)/) || [])[1], trip = (q.match(/trip_token=eq\.(\w+)/) || [])[1];
      if (o.method === "PATCH") { const r = db.noir_receipts.find(z => z.id === id); Object.assign(r, o.body); return { ok: true }; }
      if (o.method === "DELETE") { db.noir_receipts = db.noir_receipts.filter(z => z.id !== id); return { ok: true }; }
      return { ok: true, data: db.noir_receipts.filter(z => (id ? z.id === id : trip ? z.trip_token === trip : true)) }; }
    return { ok: true, data: [] }; };
  return { db, files, deps: { sb, noLimit: true, now: "2026-12-17T20:00:00Z", put: async (p, buf) => { files[p] = buf; return true; }, del: async (p) => { delete files[p]; return true; } } };
}
const call = async (w, m, body, q) => { const r = await F.handler({ httpMethod: m, body: body ? JSON.stringify(body) : undefined, headers: {} }, {}, Object.assign({}, w.deps)); return { s: r.statusCode, j: JSON.parse(r.body) }; };
(async () => {
  let w = world([]); let r = await call(w, "GET"); ok(r.j.open === false, "closed until Tony publishes the privacy notice");
  r = await call(w, "POST", { action: "upload", trip: TRIP, data: b64 }); ok(r.s === 503 && Object.keys(w.files).length === 0, "closed: nothing saved");
  w = world([{ key: "receipt_privacy", answer: "Tony's privacy notice." }], false); r = await call(w, "GET"); ok(r.j.open === false, "closed while tables are not applied");
  w = world([{ key: "receipt_privacy", answer: "Tony's privacy notice." }]); r = await call(w, "GET"); ok(r.j.retention === R.RETENTION_LINE, "passenger sees the retention line"); ok(r.j.open === true && r.j.privacy === "Tony's privacy notice." && r.j.consent.dispute && r.j.consent.marketing && r.j.consent.dispute !== r.j.consent.marketing, "open with Tony's text only; two different consent lines");
  r = await call(w, "POST", { action: "upload", trip: TRIP, data: b64 }); ok(r.s === 200 && r.j.id && r.j.key && r.j.detected === null, "upload ok, nothing guessed from the picture");
  const id = r.j.id, key = r.j.key, path = Object.keys(w.files)[0]; ok(w.files[path].equals(PNG) && w.db.noir_receipts[0].file_sha256 === v.sha && w.db.noir_receipts[0].key_hash !== key, "stored bytes identical; the secret itself is not stored");
  r = await call(w, "POST", { action: "confirm", id: id, key: "0".repeat(32), total: "10" }); ok(r.s === 403, "another phone cannot confirm");
  r = await call(w, "POST", { action: "confirm", id: id, key: key, fare: "18.40", tip: "3", total: "21.40", consentMarketing: true }); ok(r.s === 200 && r.j.consentMarketing === true && r.j.consentDispute === false && r.j.comparison.state === "actuals", "confirm: marketing yes, dispute no, no invented estimate");
  ok(w.db.noir_receipts[0].consent_marketing_at && !w.db.noir_receipts[0].consent_dispute_at && w.db.noir_receipts[0].rider_total === 21.4, "consents stored separately");
  r = await call(w, "POST", { action: "delete", id: id, key: key }); ok(r.s === 200 && w.db.noir_receipts.length === 0 && Object.keys(w.files).length === 0, "passenger can delete file and row");
  r = await call(w, "POST", { action: "upload", trip: TRIP, data: b64, website: "bot" }); ok(r.j.ok && Object.keys(w.files).length === 0, "honeypot saves nothing");
  // ---- admin actions
  const tab = { noir_receipt_driver: [], noir_receipt_adjustments: [], noir_receipts: [{ id: "i", trip_token: TRIP, file_path: TRIP + "/a.png", redacted_path: null }] }, calls = [];
  const asb = async (p, o) => { calls.push([p, o && o.method, o && o.body]); return { ok: true, data: tab[p.split("?")[0]] || [] }; }, ad = { put: async () => true, del: async () => true, sign: async (p) => "https://signed/" + p };
  let a = await RA.act({ action: "receiptDriver", trip: TRIP, fare: "14", tip: "1", total: "15" }, asb, ad); ok(a.statusCode === 200 && calls.pop()[2].tip === 1, "driver statement saved as typed");
  a = await RA.act({ action: "receiptDriver", trip: TRIP, fare: "abc" }, asb, ad); ok(a.statusCode === 422, "bad driver amount refused");
  a = await RA.act({ action: "receiptAdjust", trip: TRIP, kind: "tip_adjustment", amount: "-2" }, asb, ad); ok(a.statusCode === 200, "adjustment saved"); a = await RA.act({ action: "receiptAdjust", trip: TRIP, kind: "bogus", amount: 1 }, asb, ad); ok(a.statusCode === 422, "unknown adjustment kind refused");
  a = await RA.act({ action: "receiptShot", trip: TRIP }, asb, ad); ok(JSON.parse(a.body).rider === "https://signed/" + TRIP + "/a.png", "owner gets short-lived private links");
  calls.length = 0; a = await RA.act({ action: "receiptRedacted", trip: TRIP, data: b64 }, asb, ad); ok(a.statusCode === 200 && /redacted_path/.test(JSON.stringify(calls[0][2])) && !/file_path/.test(JSON.stringify(calls[0][2])), "redacted copy is an extra file; the original path is never rewritten");
  calls.length = 0; a = await RA.act({ action: "receiptEnd", trip: TRIP }, asb, ad); ok(a.statusCode === 200 && calls[0][2].purpose_ended_at, "purpose can be marked ended (deletable)");
  tab.noir_receipts = [{ trip_token: TRIP, file_path: "p1", redacted_path: "p2" }]; calls.length = 0; a = await RA.act({ action: "receiptPurge" }, asb, ad); ok(JSON.parse(a.body).removed === 1 && calls.some(c => c[1] === "DELETE"), "delete-all-ended removes only on the owner's command, never on a timer");
  ok(await RA.act({ action: "nothing", trip: TRIP }, asb, ad) === null, "non-receipt actions pass through");
  // ---- the three open decisions exist and nothing is invented for them
  ["receipt_pricing_source", "receipt_retention", "receipt_privacy"].forEach(k => ok(N.OPEN_DECISIONS.some(d => d.key === k), "open decision " + k));
  // ---- structure
  const rd = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), cab = rd("noir/cabin.html"), rj = rd("noir/receipt-tile.js"), page = rd("noir/receipt.html"), pj = rd("noir/receipt.js"), sql = rd("noir-receipt-schema.sql"), adm = rd("noir/admin.html");
  ok(cab.indexOf("receiptTile") > -1 && cab.indexOf("receiptTile") < cab.indexOf('id="endcard"') && /qr-dot\.svg/.test(cab) && /receipt\.html\?t=/.test(rj), "receipt QR is its own tile, separate from the Dot profile QR");
  ok(fs.existsSync(__dirname + "/../noir/vendor/qrcode.js") && /sessionStorage.getItem\("noirRide"\)/.test(rj), "QR drawn on the tablet from the survey's trip token");
  ok(/Voluntary/.test(rj) && /See what this ride could cost with NOIR/.test(rj), "tablet words from Chat's design");
  ok(page.indexOf('id="rc1"') < page.indexOf('id="rc2"') && page.indexOf('id="rc2"') < page.indexOf('id="rc3"') && /cDispute/.test(page) && /cMarketing/.test(page) && /JOIN THE NOIR LIST/.test(page) && /DELETE MY UPLOAD/.test(page), "passenger flow: upload, confirm, compare, optional join, delete; two consent boxes");
  ok(!/crossOrigin|canvas|toDataURL|resize/i.test(pj), "the picture is uploaded as it is, never re-encoded");
  ok(!/uber\.com|oauth|login|password/i.test(pj + page + rj), "no access to any rider app or account");
  ok(/enable row level security/.test(sql) && /public\s*,\s*false|'noir-receipts', 'noir-receipts', false/.test(sql) && /NOT APPLIED/.test(sql) && /consent_dispute_at/.test(sql) && /consent_marketing_at/.test(sql) && /file_sha256/.test(sql), "schema: private bucket, RLS, sha256, separate consents, marked NOT APPLIED");
  ok(/Receipt &amp; Tip Reconciliation/.test(adm) && /admin-receipts\.js/.test(adm) && /SHOW SCREENSHOTS SIDE BY SIDE/.test(rd("noir/admin-receipts.js")), "admin: Receipt & Tip Reconciliation view with side-by-side screenshots");
  ok(!/potent/i.test(page + pj + rj + rd("noir/receipt.css")), "no Potent on the NOIR brand");
  console.log("noir-receipt: " + (fail ? "FAIL" : "PASS") + " (" + pass + ")"); process.exit(fail ? 1 : 0);
})();
