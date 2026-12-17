// NOIR Passenger Mode RECEIPT CHECK: the passenger-side API. Voluntary; the passenger uploads their OWN screenshot from their own phone. Nothing is read from any rider app.
//   GET  ?t=<trip>                      -> is Receipt Check open, the consent wording, the privacy notice (Tony's text only)
//   POST {action:"upload"}              -> original screenshot kept byte-for-byte; returns a one-time secret so only this phone can confirm or delete it
//   POST {action:"confirm"}             -> the passenger's own three numbers + the two SEPARATE consents; returns the comparison
//   POST {action:"delete"}              -> the passenger removes their own upload (file and row)
// Closed (and says so) until the tables exist AND Tony has published the privacy notice. No payment, no account, no personal details here.
const B = require("./lib/bodega");
const R = require("./lib/noir-receipt");
const hits = {};
function limited(ip) { const k = ip + ":" + Math.floor(Date.now() / 600000); hits[k] = (hits[k] || 0) + 1; return hits[k] > 12; }
const skey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
async function putObject(path, buf, mime) {
  const r = await fetch(B.SB + "/storage/v1/object/noir-receipts/" + path, { method: "POST", headers: { apikey: skey(), Authorization: "Bearer " + skey(), "Content-Type": mime, "x-upsert": "false" }, body: buf });
  return r.ok;
}
async function delObject(path) { try { const r = await fetch(B.SB + "/storage/v1/object/noir-receipts/" + path, { method: "DELETE", headers: { apikey: skey(), Authorization: "Bearer " + skey() } }); return r.ok; } catch (e) { return false; } }
async function settings(sb) { try { const r = await sb("noir_open_decisions?select=key,answer&key=in.(receipt_privacy,receipt_retention,receipt_pricing_source)"); const o = {}; (r.ok && Array.isArray(r.data) ? r.data : []).forEach((x) => { if (x.answer) o[x.key] = x.answer; }); return o; } catch (e) { return {}; } }
async function tablesUp(sb) { try { const r = await sb("noir_receipts?select=id&limit=1"); return !!r.ok; } catch (e) { return false; } }
const CONSENT = {
  dispute: "NOIR may keep my screenshot and use it as evidence if there is a dispute with a ride company.",
  marketing: "NOIR may use my receipt numbers, with no personal details, in its marketing."
};
exports.handler = async function (event, ctx, deps) {
  deps = deps || {}; const sb = deps.sb || B.sb, now = deps.now || new Date().toISOString(), put = deps.put || putObject, del = deps.del || delObject;
  const st = await settings(sb), up = await tablesUp(sb), open = !!(up && st.receipt_privacy);
  if (event.httpMethod === "GET") return B.J(200, { ok: true, open: open, privacy: st.receipt_privacy || null, consent: CONSENT, retention: R.RETENTION_LINE, maxMb: 4, note: open ? null : "Receipt Check opens soon." });
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  const ip = String((event.headers || {})["x-nf-client-connection-ip"] || (event.headers || {})["x-forwarded-for"] || "x").split(",")[0].trim();
  if (!deps.noLimit && limited(ip)) return B.J(429, { ok: false, error: "Slow down a moment and try again." });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false, error: "Bad request." }); }
  if (b.website) return B.J(200, { ok: true });
  if (!open) return B.J(503, { ok: false, error: "Receipt Check opens soon. Nothing was saved." });
  if (b.action === "upload") {
    const v = R.validateUpload(b); if (!v.ok) return B.J(422, { ok: false, error: v.error });
    const cnt = await sb("noir_receipts?trip_token=eq." + encodeURIComponent(b.trip) + "&select=id"); if (cnt.ok && Array.isArray(cnt.data) && cnt.data.length >= 3) return B.J(429, { ok: false, error: "That ride already has its uploads." });
    const id = deps.id || require("crypto").randomUUID(), path = b.trip + "/" + id + "." + v.ext, key = R.newKey();
    if (!(await put(path, v.buf, v.mime))) return B.J(503, { ok: false, error: "Could not save the file. Nothing was kept. Try again." });
    const r = await sb("noir_receipts", { method: "POST", prefer: "return=minimal", body: { id: id, shift_day: R.day(now), trip_token: b.trip, key_hash: R.keyHash(key), file_path: path, file_sha256: v.sha, mime: v.mime, bytes: v.bytes } });
    if (!r.ok) { await del(path); return B.J(503, { ok: false, error: "Could not save. Nothing was kept. Try again." }); }
    return B.J(200, { ok: true, id: id, key: key, sha256: v.sha, detected: null });      // detected: no reader is approved, so nothing is guessed from the picture
  }
  const id = String(b.id || ""); if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{32}$/.test(String(b.key || ""))) return B.J(422, { ok: false, error: "Upload again." });
  const g = await sb("noir_receipts?id=eq." + id + "&select=id,key_hash,file_path,redacted_path"), row = g.ok && Array.isArray(g.data) && g.data[0];
  if (!row || row.key_hash !== R.keyHash(b.key)) return B.J(403, { ok: false, error: "That upload belongs to another phone." });
  if (b.action === "confirm") {
    const v = R.validateConfirm(b, now); if (!v.ok) return B.J(422, { ok: false, error: v.error });
    const u = await sb("noir_receipts?id=eq." + id, { method: "PATCH", prefer: "return=minimal", body: v.patch }); if (!u.ok) return B.J(503, { ok: false, error: "Could not save. Try again." });
    return B.J(200, { ok: true, comparison: R.compare({ fare: v.patch.rider_fare, tip: v.patch.rider_tip, total: v.patch.rider_total, weekly: v.patch.rider_weekly }, null), consentDispute: !!v.patch.consent_dispute_at, consentMarketing: !!v.patch.consent_marketing_at });
  }
  if (b.action === "delete") {
    await del(row.file_path); if (row.redacted_path) await del(row.redacted_path);
    const d = await sb("noir_receipts?id=eq." + id, { method: "DELETE", prefer: "return=minimal" }); return d.ok ? B.J(200, { ok: true }) : B.J(503, { ok: false });
  }
  return B.J(422, { ok: false, error: "Unknown request." });
};
