"use strict";
// Pure helpers for the member display. No database, no network here.
const pad = n => String(n).padStart(3, "0");
const iso = d => { const t = new Date(d); return isNaN(t) ? null : t.toISOString(); };
// Public shape of a member row: the email is NEVER included.
function pub(m) { return { no: m.member_no, no_label: pad(m.member_no) + "/333", name: m.display_name, started_at: iso(m.started_at), invited_by: m.invited_by == null ? null : m.invited_by, rank: m.rank || null }; }
// Family tree around one member: the line above them (up to the root) and everyone below them.
function tree(members, no) {
  const by = {}; members.forEach(m => { by[m.member_no] = m; });
  const kids = {}; members.forEach(m => { if (m.invited_by != null) (kids[m.invited_by] = kids[m.invited_by] || []).push(m.member_no); });
  const up = []; const seen = {}; let cur = by[no] && by[no].invited_by;
  while (cur != null && by[cur] && !seen[cur]) { seen[cur] = 1; up.unshift({ no: cur, name: by[cur].display_name }); cur = by[cur].invited_by; }
  function down(n, depth) { return (kids[n] || []).sort((a, b) => a - b).map(k => ({ no: k, name: by[k].display_name, kids: depth < 8 ? down(k, depth + 1) : [] })); }
  let count = 0; (function c(l) { l.forEach(x => { count++; c(x.kids); }); })(down(no, 0));
  return { above: up, below: down(no, 0), descendants: count };
}
// Purchases and trades from the Bodega's own records. Prices are never returned (the Bodega's V1 privacy rule).
function activity(email, ownership, sales, listings, titleOf) {
  const e = String(email || "").toLowerCase(); titleOf = titleOf || (h => h);
  const own = (ownership || []).filter(o => String(o.original_buyer_email).toLowerCase() === e).map(o => ({ what: titleOf(o.product_handle), edition: o.edition_label || null, when: iso(o.purchased_at) }));
  const bySeller = {}; (listings || []).forEach(l => { bySeller[l.id] = String(l.seller_email || "").toLowerCase(); });
  const trades = [];
  (sales || []).forEach(s => {
    if (String(s.buyer_email || "").toLowerCase() === e) trades.push({ kind: "BOUGHT", what: titleOf(s.product_handle), when: iso(s.sold_at) });
    if (bySeller[s.listing_id] === e) trades.push({ kind: "SOLD", what: titleOf(s.product_handle), when: iso(s.sold_at) });
  });
  const byWhen = (a, b) => String(b.when).localeCompare(String(a.when));
  return { purchases: own.sort(byWhen), trades: trades.sort(byWhen) };
}
module.exports = { pub, tree, activity, pad };
