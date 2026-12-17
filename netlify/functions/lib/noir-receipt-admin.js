// Owner side of Receipt Check ("Receipt & Tip Reconciliation"). Called from noir-admin after the owner pass is verified.
// Nothing is invented: driver-side numbers exist only because Tony typed them from his own driver statement.
const B = require("./bodega");
const R = require("./noir-receipt");
const skey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
async function put(path, buf, mime) { const r = await fetch(B.SB + "/storage/v1/object/noir-receipts/" + path, { method: "POST", headers: { apikey: skey(), Authorization: "Bearer " + skey(), "Content-Type": mime, "x-upsert": "false" }, body: buf }); return r.ok; }
async function del(path) { try { const r = await fetch(B.SB + "/storage/v1/object/noir-receipts/" + path, { method: "DELETE", headers: { apikey: skey(), Authorization: "Bearer " + skey() } }); return r.ok; } catch (e) { return false; } }
async function sign(path) { try { const r = await fetch(B.SB + "/storage/v1/object/sign/noir-receipts/" + path, { method: "POST", headers: { apikey: skey(), Authorization: "Bearer " + skey(), "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 300 }) }); const j = await r.json().catch(() => ({})); return r.ok && j.signedURL ? B.SB + "/storage/v1" + j.signedURL : null; } catch (e) { return null; } }
async function view(sb) {
  const q = async (p) => { try { const r = await sb(p); return r.ok && Array.isArray(r.data) ? r.data : null; } catch (e) { return null; } };
  const rc = await q("noir_receipts?select=id,created_at,shift_day,trip_token,file_sha256,mime,bytes,rider_fare,rider_tip,rider_total,rider_weekly,confirmed_at,purpose_ended_at,consent_dispute_at,consent_marketing_at,redacted_path,redacted_at&order=created_at.desc&limit=2000");
  if (rc == null) return { applied: false, trips: [] };
  const dr = (await q("noir_receipt_driver?select=*&limit=2000")) || [], aj = (await q("noir_receipt_adjustments?select=*&order=created_at.asc&limit=5000")) || [], sv = (await q("noir_tip_survey?select=ride_token,tip_method,app_band,app_amount,cash_band,cash_amount&limit=5000")) || [];
  return { applied: true, trips: R.reconcileAll(rc, dr, aj, sv), kinds: R.ADJ_KINDS };
}
// returns a response object (statusCode/body via B.J) or null when the action is not a receipt action
async function act(b, sb, deps) {
  deps = deps || {}; const P = deps.put || put, D = deps.del || del, S = deps.sign || sign;
  if (["receiptEnd", "receiptPurge", "receiptDriver", "receiptAdjust", "receiptShot", "receiptDriverShot", "receiptRedacted", "receiptDelete"].indexOf(b.action) < 0) return null;
  if (b.action === "receiptPurge") {      // delete every trip whose purpose has ended (permanent; the UI asks first). Nothing is deleted on a timer.
    const er = await sb("noir_receipts?purpose_ended_at=not.is.null&select=trip_token,file_path,redacted_path"), rows = er.ok && Array.isArray(er.data) ? er.data : [];
    for (const x of rows) { await D(x.file_path); if (x.redacted_path) await D(x.redacted_path); }
    const trips = Array.from(new Set(rows.map((x) => x.trip_token)));
    for (const t of trips) { await sb("noir_receipts?trip_token=eq." + encodeURIComponent(t), { method: "DELETE", prefer: "return=minimal" }); }
    return B.J(200, { ok: true, removed: rows.length });
  }
  const trip = String(b.trip || ""); if (!R.TRIP.test(trip)) return B.J(422, { ok: false, error: "Bad trip." });
  const T = encodeURIComponent(trip), now = deps.now || new Date().toISOString();
  if (b.action === "receiptEnd") {        // the purpose is over (dispute closed / comparison no longer used): evidence becomes deletable. Reversible until deleted.
    const u = await sb("noir_receipts?trip_token=eq." + T, { method: "PATCH", prefer: "return=minimal", body: { purpose_ended_at: b.ended === false ? null : now } });
    return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (b.action === "receiptDriver") {      // the numbers on Tony's own driver statement for this trip
    const f = R.money(b.fare), t = R.money(b.tip), tt = R.money(b.total); if (f === undefined || t === undefined || tt === undefined) return B.J(422, { ok: false, error: "Check the amounts." });
    const u = await sb("noir_receipt_driver?on_conflict=trip_token", { method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: { trip_token: trip, fare: f, tip: t, total: tt, note: String(b.note || "").slice(0, 300) || null, updated_at: now } });
    return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (b.action === "receiptAdjust") {
    const amt = Number(b.amount); if (!R.ADJ_KINDS[b.kind] || !Number.isFinite(amt) || Math.abs(amt) > 2000) return B.J(422, { ok: false, error: "Pick a kind and a valid amount (negative for money taken off)." });
    const u = await sb("noir_receipt_adjustments", { method: "POST", prefer: "return=minimal", body: { trip_token: trip, kind: b.kind, amount: Math.round(amt * 100) / 100, note: String(b.note || "").slice(0, 300) || null } });
    return u.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (b.action === "receiptShot") {        // short-lived private links: the passenger's original, the driver statement, and the redacted copy (if any)
    const rr = await sb("noir_receipts?trip_token=eq." + T + "&select=file_path,redacted_path&order=created_at.desc&limit=1"), r0 = rr.ok && Array.isArray(rr.data) && rr.data[0];
    const dd = await sb("noir_receipt_driver?trip_token=eq." + T + "&select=shot_path"), d0 = dd.ok && Array.isArray(dd.data) && dd.data[0];
    return B.J(200, { ok: true, rider: r0 ? await S(r0.file_path) : null, driver: d0 && d0.shot_path ? await S(d0.shot_path) : null, redacted: r0 && r0.redacted_path ? await S(r0.redacted_path) : null });
  }
  if (b.action === "receiptDriverShot" || b.action === "receiptRedacted") {       // an ADDITIONAL file: the original passenger upload is never replaced or edited
    const v = R.validateUpload({ trip: trip, data: b.data, mime: b.mime }); if (!v.ok) return B.J(422, { ok: false, error: v.error });
    const id = deps.id || require("crypto").randomUUID(), path = trip + "/" + (b.action === "receiptRedacted" ? "redacted-" : "driver-") + id + "." + v.ext;
    if (!(await P(path, v.buf, v.mime))) return B.J(503, { ok: false, error: "Could not save the file." });
    let u;
    if (b.action === "receiptDriverShot") u = await sb("noir_receipt_driver?on_conflict=trip_token", { method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: { trip_token: trip, shot_path: path, shot_sha256: v.sha, updated_at: now } });
    else u = await sb("noir_receipts?trip_token=eq." + T, { method: "PATCH", prefer: "return=minimal", body: { redacted_path: path, redacted_at: now } });
    if (!u.ok) { await D(path); return B.J(502, { ok: false }); } return B.J(200, { ok: true, sha256: v.sha });
  }
  if (b.action === "receiptDelete") {      // permanent: the UI asks first. Removes the passenger's files and rows for the trip.
    const rr = await sb("noir_receipts?trip_token=eq." + T + "&select=file_path,redacted_path"), rows = rr.ok && Array.isArray(rr.data) ? rr.data : [];
    for (const x of rows) { await D(x.file_path); if (x.redacted_path) await D(x.redacted_path); }
    await sb("noir_receipts?trip_token=eq." + T, { method: "DELETE", prefer: "return=minimal" }); return B.J(200, { ok: true, removed: rows.length });
  }
  return null;
}
module.exports = { view, act };
