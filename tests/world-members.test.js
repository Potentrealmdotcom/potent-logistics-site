process.env.WORLD_CODE_HASHES = "owner:" + require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",member:" + require("crypto").createHash("sha256").update("MEMBER-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const fs = require("fs"), path = require("path"), W = require("../netlify/functions/world-enter"), F = require("../netlify/functions/world-members"), M = require("../netlify/functions/lib/world-members");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } }; const rd = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const ROWS = [
  { member_no: 1, display_name: "Alpha", started_at: "2026-01-05T00:00:00Z", invited_by: null, rank: "FOUNDER", collector_email: "a@x.com" },
  { member_no: 2, display_name: "Bravo", started_at: "2026-02-01T00:00:00Z", invited_by: 1, rank: null, collector_email: "b@x.com" },
  { member_no: 3, display_name: "Cleo", started_at: "2026-03-01T00:00:00Z", invited_by: 2, rank: null, collector_email: null },
  { member_no: 4, display_name: "Dane", started_at: "2026-03-09T00:00:00Z", invited_by: 1, rank: null, collector_email: null }
];
const OWN = [{ product_handle: "hoodie-x", edition_label: "7/33", purchased_at: "2026-02-10T00:00:00Z", original_buyer_email: "b@x.com", purchase_price_cents: 99900 }];
const LST = [{ id: "L1", seller_email: "b@x.com" }, { id: "L2", seller_email: "z@x.com" }];
const SAL = [{ listing_id: "L1", product_handle: "cap-y", buyer_email: "q@x.com", sold_at: "2026-03-02T00:00:00Z", price_cents: 5000 }, { listing_id: "L2", product_handle: "tee-z", buyer_email: "b@x.com", sold_at: "2026-03-05T00:00:00Z", price_cents: 4000 }];
const calls = []; let registryUp = true;
const fake = async (p, o) => { calls.push(p); o = o || {};
  if (p.startsWith("world_members?on_conflict")) { ROWS.push(o.body); return { ok: true, data: null }; }
  if (p.startsWith("world_members?member_no=eq.")) { const n = +p.match(/eq\.(\d+)/)[1]; return { ok: true, data: [{ collector_email: (ROWS.find(r => r.member_no === n) || {}).collector_email || null }] }; }
  if (p.startsWith("world_members")) return registryUp ? { ok: true, data: ROWS.map(r => { const c = Object.assign({}, r); delete c.collector_email; return c; }) } : { ok: false, status: 404, data: null };
  if (p.startsWith("bodega_ownership")) return { ok: true, data: OWN };
  if (p.startsWith("bodega_listings")) return { ok: true, data: LST.filter(l => l.seller_email === "b@x.com") };
  if (p.startsWith("bodega_sales?buyer_email")) return { ok: true, data: SAL.filter(s => s.buyer_email === "b@x.com") };
  if (p.startsWith("bodega_sales?listing_id")) return { ok: true, data: SAL.filter(s => s.listing_id === "L1") };
  return { ok: true, data: [] }; };
(async () => {
  const tk = async (c, ip) => JSON.parse((await W.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: c }) })).body).pass;
  const owner = await tk("OWNER-TEST-1", "9.9.7.1"), mem = await tk("MEMBER-TEST-1", "9.9.7.2");
  const go = (t, q, m, b) => F.handler({ httpMethod: m || "GET", headers: t ? { authorization: "Bearer " + t } : {}, queryStringParameters: q || {}, body: b ? JSON.stringify(b) : undefined }, {}, { sb: fake });
  ok((await go()).statusCode === 403 && (await go("junk")).statusCode === 403, "no pass: refused");
  let r = await go(mem), j = JSON.parse(r.body);
  ok(r.statusCode === 200 && j.registry && j.members.length === 4, "a member pass sees the roster (every member visible)");
  ok(!/@|collector_email|price/.test(r.body), "roster: no emails, no prices");
  r = await go(mem, { no: "2" }); j = JSON.parse(r.body);
  ok(j.ok && j.member.name === "Bravo" && j.member.no_label === "002/333" && j.member.started_at.startsWith("2026-02-01"), "profile: name, number, start date");
  ok(j.purchases.length === 1 && j.purchases[0].what === "hoodie-x" && j.purchases[0].edition === "7/33", "profile: purchases");
  ok(j.trades.length === 2 && j.trades.some(t => t.kind === "BOUGHT" && t.what === "tee-z") && j.trades.some(t => t.kind === "SOLD" && t.what === "cap-y"), "profile: trades (bought + sold)");
  ok(j.tree.above.length === 1 && j.tree.above[0].no === 1 && j.tree.below.length === 1 && j.tree.below[0].no === 3 && j.tree.descendants === 1, "profile: family tree above and below");
  ok(j.missing.some(x => /rank/.test(x)), "rank not set is flagged, not invented");
  ok(!/@|price|purchase_price/.test(r.body), "profile: no emails, no prices");
  j = JSON.parse((await go(mem, { no: "1" })).body); ok(j.member.rank === "FOUNDER" && j.tree.descendants === 3, "rank shown when set; descendants counted");
  j = JSON.parse((await go(mem, { no: "3" })).body); ok(j.purchases.length === 0 && j.missing.some(x => /Bodega account/.test(x)), "unlinked member: flagged, no invented purchases");
  ok((await go(mem, { no: "99" })).statusCode === 404, "unknown member: 404");
  // registry not set up
  registryUp = false; j = JSON.parse((await go(mem)).body); ok(j.ok && j.registry === false && j.members.length === 0, "registry table absent: says so, shows nobody"); registryUp = true;
  // writes: owner only
  ok((await go(mem, {}, "POST", { action: "upsert", member_no: 5, display_name: "E", started_at: "2026-04-01" })).statusCode === 403, "member pass cannot write");
  ok((await go(owner, {}, "POST", { action: "upsert", member_no: 0, display_name: "E", started_at: "2026-04-01" })).statusCode === 400, "bad member number refused");
  ok((await go(owner, {}, "POST", { action: "upsert", member_no: 5, display_name: "Eli", started_at: "2026-04-01", invited_by: 5 })).statusCode === 400, "cannot invite yourself");
  ok((await go(owner, {}, "POST", { action: "upsert", member_no: 5, display_name: "Eli", started_at: "2026-04-01", invited_by: 1 })).statusCode === 200, "owner can add a member");
  ok(M.tree([{ member_no: 1, display_name: "a", invited_by: 2 }, { member_no: 2, display_name: "b", invited_by: 1 }], 1).above.length <= 2, "tree survives a loop in the data");
  // schema held; surface
  const sql = rd("world-members-schema.sql"); ok(/create table if not exists world_members/.test(sql) && /enable row level security/.test(sql) && /HELD/.test(sql), "schema written, locked, marked HELD");
  const wj = rd("world/world.js"); ok(/membersButton\(s\.tier === "owner"\)/.test(wj) && /\/world\/members\.html/.test(wj), "MEMBERS button for every tier");
  const pg = rd("world/members.html") + rd("world/members.js"); ok(!/Alpha|Bravo|@/.test(pg) && /noindex/.test(pg), "no member data in page files; noindex");
  ok(!/POTENT/.test(rd("world/members.html")), "no POTENT wordmark on the page");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
