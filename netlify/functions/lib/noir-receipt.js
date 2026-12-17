// NOIR Passenger Mode: RECEIPT CHECK (pure logic). A passenger may upload their OWN ride-receipt screenshot, confirm the three numbers, and see them against a NOIR estimate.
// Rules built in: voluntary; nothing pulled from any rider app; no invented figures (a number exists only if the passenger typed/confirmed it or Tony typed it from the driver statement);
// the original file is kept byte-for-byte (sha256 recorded); dispute-evidence consent and marketing consent are separate; only a REDACTED copy may be shared.
const crypto = require("crypto");
const TZ = "America/New_York", MAX_BYTES = 4 * 1024 * 1024;
const TRIP = /^[a-z0-9]{8,32}$/;
const MIMES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const ADJ_KINDS = { tip_adjustment: "Tip adjustment", fare_adjustment: "Fare adjustment", refund: "Refund", promo: "Promotion", other: "Other" };
const DECISIONS = [      // Tony decides; the structure waits for his answers and never invents them
  { key: "receipt_pricing_source", label: "Receipt Check: the approved NOIR pricing source for the comparison" },
  { key: "receipt_retention", label: "Receipt Check: how long evidence is kept" },
  { key: "receipt_privacy", label: "Receipt Check: the privacy notice text shown before upload" }
];
// Tony's retention ruling (Dec 17): no fixed period. Held while needed, deletable when the purpose ends, and the passenger can delete their own upload at any time.
const RETENTION_LINE = "NOIR keeps your upload only while it is needed, for example an open dispute or a comparison still in use, and removes it when that ends. You can delete it yourself at any time.";
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const day = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const money = (v) => { if (v == null || v === "") return null; const n = Number(String(v).replace(/[$,\s]/g, "")); return Number.isFinite(n) && n >= 0 && n <= 2000 ? Math.round(n * 100) / 100 : undefined; };
const r2 = (n) => Math.round(n * 100) / 100;
function sniff(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}
// decode + check an uploaded image. Returns the ORIGINAL bytes untouched.
function validateUpload(b) {
  b = b || {}; if (!TRIP.test(String(b.trip || ""))) return { ok: false, error: "This QR is not valid. Scan the one on the tablet again." };
  let buf; try { buf = Buffer.from(String(b.data || ""), "base64"); } catch (e) { return { ok: false, error: "That file could not be read." }; }
  if (!buf.length) return { ok: false, error: "Choose a screenshot first." };
  if (buf.length > MAX_BYTES) return { ok: false, error: "That file is over 4 MB. Choose the screenshot itself, not a video or a large photo." };
  const mime = sniff(buf); if (!mime || (b.mime && MIMES[b.mime] == null)) return { ok: false, error: "Use a PNG, JPEG or WebP screenshot." };
  return { ok: true, buf: buf, mime: mime, ext: MIMES[mime], sha: sha256(buf), bytes: buf.length };
}
function newKey() { return crypto.randomBytes(16).toString("hex"); }
const keyHash = (k) => sha256(Buffer.from(String(k || ""), "utf8"));
// the passenger's confirmation: three numbers as the screenshot shows them, plus the two SEPARATE consents
function validateConfirm(b, nowIso) {
  b = b || {}; const f = money(b.fare), t = money(b.tip), tt = money(b.total), wk = money(b.weekly);
  if (f === undefined || t === undefined || tt === undefined || wk === undefined || (wk != null && wk > 5000)) return { ok: false, error: "Check the amounts. Type them as the receipt shows, for example 18.40." };
  if (f == null && t == null && tt == null) return { ok: false, error: "Type at least the total from your receipt." };
  const patch = { rider_fare: f, rider_tip: t, rider_total: tt, rider_weekly: wk, confirmed_at: nowIso };
  if (b.consentDispute === true) patch.consent_dispute_at = nowIso; if (b.consentMarketing === true) patch.consent_marketing_at = nowIso;
  return { ok: true, patch: patch };
}
// Tony's ruling (Dec 17): the comparison is built from the passenger's OWN actuals (this receipt and the weekly spend they typed). There is no NOIR fare table.
// A NOIR-side figure is shown only if one is passed in, and the only source ever wired is the same trip's actuals; nothing is estimated or invented here.
function compare(rider, estimate) {
  const mine = { fare: rider.fare, tip: rider.tip, total: rider.total, weekly: rider.weekly == null ? null : rider.weekly };
  const out = { state: "actuals", you: mine, perYearAtThatPace: mine.weekly == null ? null : r2(mine.weekly * 52), message: "This is built from what you actually paid. NOIR does not show a made-up price: a person quotes your route." };
  if (estimate != null && Number.isFinite(+estimate)) { out.noirEstimate = r2(+estimate); out.difference = rider.total != null ? r2(rider.total - out.noirEstimate) : null; out.state = "set"; }
  return out;
}
const sum = (adj, kinds) => r2((adj || []).filter((a) => kinds.indexOf(a.kind) >= 0).reduce((s, a) => s + Number(a.amount), 0));
// one trip: rider side, driver side, adjustments, the tip survey row for the same trip (if any). Differences are computed ONLY when both sides were actually entered.
function reconcile(trip, rider, driver, adj, survey) {
  const out = { trip: trip, rider: rider ? { fare: rider.rider_fare, tip: rider.rider_tip, total: rider.rider_total, confirmed: !!rider.confirmed_at } : null, driver: driver ? { fare: driver.fare, tip: driver.tip, total: driver.total, note: driver.note || null } : null, adjustments: adj || [], survey: survey || null };
  const both = (a, b) => a != null && b != null;
  out.tipDiff = out.rider && out.driver && both(out.rider.tip, out.driver.tip) ? r2(out.rider.tip - out.driver.tip) : null;
  out.fareToEarningsDiff = out.rider && out.driver && both(out.rider.fare, out.driver.fare) ? r2(out.rider.fare - out.driver.fare) : null;
  out.totalDiff = out.rider && out.driver && both(out.rider.total, out.driver.total) ? r2(out.rider.total - out.driver.total) : null;
  out.tipAdjusted = sum(adj, ["tip_adjustment"]); out.fareAdjusted = sum(adj, ["fare_adjustment", "refund", "promo"]);
  out.unresolvedTip = out.tipDiff == null ? null : r2(out.tipDiff - out.tipAdjusted);
  out.unresolvedFare = out.fareToEarningsDiff == null ? null : r2(out.fareToEarningsDiff - out.fareAdjusted);
  out.status = !out.rider || !out.rider.confirmed ? "waiting_rider_confirm" : !out.driver ? "waiting_driver_statement" : (out.unresolvedTip == null && out.unresolvedFare == null) ? "not_comparable" : (out.unresolvedTip === 0 && out.unresolvedFare === 0) ? "matched" : "difference";
  return out;
}
// group raw rows into trips (newest first). consent flags travel with each trip so exports can respect them.
function reconcileAll(receipts, drivers, adjs, surveys) {
  const D = {}, A = {}, S = {}, T = {}; (drivers || []).forEach((d) => { D[d.trip_token] = d; }); (adjs || []).forEach((a) => { (A[a.trip_token] = A[a.trip_token] || []).push(a); }); (surveys || []).forEach((s) => { S[s.ride_token] = s; });
  (receipts || []).forEach((r) => { (T[r.trip_token] = T[r.trip_token] || []).push(r); });
  Object.keys(D).forEach((k) => { T[k] = T[k] || []; });
  return Object.keys(T).map((k) => {
    const rs = T[k].slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), r = rs[0] || null, sv = S[k] ? { tipMethod: S[k].tip_method, appAmount: S[k].app_amount, appBand: S[k].app_band, cashAmount: S[k].cash_amount, cashBand: S[k].cash_band } : null;
    const x = reconcile(k, r, D[k] || null, A[k] || [], sv);
    x.receiptId = r ? r.id : null; x.day = r ? r.shift_day : null; x.uploads = rs.length; x.consentDispute = !!(r && r.consent_dispute_at); x.consentMarketing = !!(r && r.consent_marketing_at);
    x.hasRiderShot = !!r; x.hasDriverShot = !!(D[k] && D[k].shot_path); x.redacted = !!(r && r.redacted_path);
    x.purposeEnded = !!(r && r.purpose_ended_at); x.weekly = r ? r.rider_weekly : null;
    x.shareable = x.consentDispute && x.redacted;      // only a consented, redacted copy may leave the admin screen
    return x;
  }).sort((a, b) => String(b.day || "").localeCompare(String(a.day || "")));
}
module.exports = { RETENTION_LINE, TZ, MAX_BYTES, TRIP, MIMES, ADJ_KINDS, DECISIONS, sha256, day, money, sniff, validateUpload, newKey, keyHash, validateConfirm, compare, reconcile, reconcileAll };
