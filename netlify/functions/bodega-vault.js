// POST { action: "check", ticket? } with an optional owner World pass in Authorization: Bearer.
// Answers whether the way behind the vending machine is open for this visitor. Opens for the owner pass, or for a valid vault ticket. Never moves money.
const B = require("./lib/bodega");
const W = require("./world-enter");
const V = require("./lib/bodega-vault");
exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  let b = {}; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { ok: false }); }
  if (b.action !== "check") return B.J(400, { ok: false });
  const h = event.headers || {}, tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (pass && pass.t === "owner") return B.J(200, { ok: true, open: true, via: "owner" });
  if (b.ticket && V.verifyTicket(String(b.ticket))) return B.J(200, { ok: true, open: true, via: "ticket" });
  return B.J(200, { ok: true, open: false, gateDollars: V.GATE_CENTS / 100 });
};
