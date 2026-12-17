// POTENT WORLD members. ANY valid World pass (owner / member / preview) may read: Tony's ruling is that every member is shown, all of it visible.
//   GET            -> { ok, registry, members:[{no,no_label,name,started_at,rank,invited_by}] }
//   GET ?no=N      -> { ok, member, purchases, trades, tree:{above,below,descendants}, missing:[...] }
//   POST (owner)   -> { action:"upsert", member_no, display_name, started_at, collector_email?, invited_by?, rank? }
// Never returned: emails, prices. If the registry table is not there yet (schema held), the answer says so instead of inventing members.
const B = require("./lib/bodega");
const W = require("./world-enter");
const M = require("./lib/world-members");
let CAT = null; try { CAT = require("./lib/bodega-catalog"); } catch (e) { }
const titleOf = h => { try { const c = CAT && CAT.CATALOG && CAT.CATALOG[h]; return (c && c.title) || h; } catch (e) { return h; } };
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001F]/g, "").trim().slice(0, n);

exports.handler = async function (event, ctx, deps) {
  const sb = (deps && deps.sb) || B.sb;
  const h = event.headers || {}, tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (!pass) return B.J(403, { ok: false });

  if (event.httpMethod === "POST") {
    if (pass.t !== "owner") return B.J(403, { ok: false });
    let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false }); }
    const no = parseInt(b.member_no, 10), name = clip(b.display_name, 80), started = new Date(b.started_at);
    if (b.action !== "upsert" || !(no >= 1 && no <= 333) || !name || isNaN(started)) return B.J(400, { ok: false, error: "member_no 1-333, display_name and started_at are required" });
    const row = { member_no: no, display_name: name, started_at: started.toISOString(), rank: clip(b.rank, 60) || null };
    if (b.collector_email) { const em = B.safeEmail(b.collector_email); if (!em) return B.J(400, { ok: false, error: "bad collector_email" }); row.collector_email = em; }
    if (b.invited_by != null && b.invited_by !== "") { const p = parseInt(b.invited_by, 10); if (!(p >= 1 && p <= 333) || p === no) return B.J(400, { ok: false, error: "bad invited_by" }); row.invited_by = p; }
    const r = await sb("world_members?on_conflict=member_no", { method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: row });
    return r.ok ? B.J(200, { ok: true }) : B.J(502, { ok: false });
  }
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });

  const all = await sb("world_members?select=member_no,display_name,started_at,invited_by,rank&order=member_no.asc&limit=400");
  if (!all.ok || !Array.isArray(all.data)) return B.J(200, { ok: true, registry: false, members: [], note: "The member registry is not set up yet. Nothing is shown rather than anything invented." });
  const rows = all.data, qs = event.queryStringParameters || {};
  if (qs.no == null) return B.J(200, { ok: true, registry: true, members: rows.map(M.pub) });

  const no = parseInt(qs.no, 10), m = rows.find(r => r.member_no === no);
  if (!m) return B.J(404, { ok: false });
  const full = await sb("world_members?member_no=eq." + no + "&select=collector_email&limit=1");
  const email = full.ok && full.data && full.data[0] && full.data[0].collector_email || "";
  let act = { purchases: [], trades: [] }; const missing = [];
  if (!email) missing.push("purchases and trades: this member is not linked to a Bodega account yet");
  else {
    const e = encodeURIComponent(email);
    const [o, bought, lst] = await Promise.all([
      sb("bodega_ownership?original_buyer_email=ilike." + e + "&select=product_handle,edition_label,purchased_at,original_buyer_email&order=purchased_at.desc&limit=200"),
      sb("bodega_sales?buyer_email=ilike." + e + "&select=listing_id,product_handle,buyer_email,sold_at&order=sold_at.desc&limit=200"),
      sb("bodega_listings?seller_email=ilike." + e + "&select=id,seller_email&limit=500")
    ]);
    const L = lst.ok && Array.isArray(lst.data) ? lst.data : [];
    let sold = []; if (L.length) { const q = await sb("bodega_sales?listing_id=in.(" + L.map(x => x.id).join(",") + ")&select=listing_id,product_handle,buyer_email,sold_at&order=sold_at.desc&limit=200"); sold = q.ok && Array.isArray(q.data) ? q.data : []; }
    const seen = {}, S = (bought.ok && Array.isArray(bought.data) ? bought.data : []).concat(sold).filter(x => { const k = x.listing_id + "|" + x.sold_at; return seen[k] ? false : (seen[k] = 1); });
    act = M.activity(email, o.ok && Array.isArray(o.data) ? o.data : [], S, L, titleOf);
  }
  if (!m.rank) missing.push("rank: not set for this member");
  return B.J(200, { ok: true, registry: true, member: M.pub(m), purchases: act.purchases, trades: act.trades, tree: M.tree(rows, no), missing });
};
