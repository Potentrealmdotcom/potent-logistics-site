// BILLS for the owner. OWNER PASS ONLY: nobody else gets anything, not even the card names.
//   GET          -> { ok, title, month, saved, cards:[{id,name,dueDay,approx,note,amountCents,paidMonth,waiting,logo,paid}] }
//   POST         -> { cards:[...] }  replaces the whole list (add, edit, remove, flip paid all go through this); the server cleans every field
// Stored in owner_profile (owner_key "owner") under data.bills. Until the first save, the six dictated cards are shown (saved:false).
const B = require("./lib/bodega");
const W = require("./world-enter");
const L = require("./lib/bills");
const KEY = "owner";
exports.handler = async function (event, ctx, deps) {
  const sb = (deps && deps.sb) || B.sb;
  const h = event.headers || {}, tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (!pass || pass.t !== "owner") return B.J(403, { ok: false });
  const cur = await sb("owner_profile?owner_key=eq." + KEY + "&select=owner_key,data&limit=1");
  if (!cur.ok || !Array.isArray(cur.data)) return B.J(502, { ok: false, error: "could not reach the profile store" });
  const row = cur.data[0], data = row && row.data && typeof row.data === "object" ? row.data : {};
  if (event.httpMethod === "GET") {
    const saved = Array.isArray(data.bills);
    return B.J(200, { ok: true, title: L.TITLE, month: L.monthOf(), saved, cards: L.pub(saved ? data.bills : L.SEED) });
  }
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false }); }
  const c = L.clean(b.cards); if (c.error) return B.J(400, { ok: false, error: c.error });
  const next = Object.assign({}, data, { bills: c.cards });
  const w = row ? await sb("owner_profile?owner_key=eq." + KEY, { method: "PATCH", prefer: "return=minimal", body: { data: next, updated_at: new Date().toISOString() } })
    : await sb("owner_profile", { method: "POST", prefer: "return=minimal", body: { owner_key: KEY, data: next } });
  if (!w.ok) return B.J(502, { ok: false, error: "save failed" });
  return B.J(200, { ok: true, saved: true, month: L.monthOf(), cards: L.pub(c.cards) });
};
