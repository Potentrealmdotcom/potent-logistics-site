// THE LIST — Tony's daily board inside the World. OWNER PASS ONLY (same owner-code pass as the rest of the World); never a public or member surface.
//   GET -> { ok, updated, summary:{total, counts}, items:[{id,part,group,groupName,name,plain,detail?,source,status}] }
// Statuses live in lib/the-list.json (one "status" per item). Quill reports a completion, Claude flips that one field and ships; the bar moves.
const B = require("./lib/bodega");
const W = require("./world-enter");
const DATA = require("./lib/the-list.json");
function summarize(items) { const counts = {}; DATA.statuses.forEach(function (s) { counts[s] = 0; }); items.forEach(function (i) { counts[i.status] = (counts[i.status] || 0) + 1; }); return { total: items.length, counts: counts, done: counts.DONE || 0 }; }
exports.summarize = summarize;
exports.handler = async function (event, ctx, deps) {
  const h = event.headers || {}, tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (!pass || pass.t !== "owner") return B.J(403, { ok: false });
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  return B.J(200, { ok: true, updated: DATA.updated, statuses: DATA.statuses, summary: summarize(DATA.items), items: DATA.items });
};
