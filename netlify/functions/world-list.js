// GET (Authorization: Bearer <world pass>): Tony's ADHD list for the Room panel. Owner pass only; bare 401 otherwise.
const B = require("./lib/bodega");
const W = require("./world-enter");
const L = require("./lib/owner-list");
exports.handler = async function (event, ctx, deps) {
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  const h = event.headers || {};
  const tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = W.verifyPass(tok);
  if (!pass || pass.t !== "owner") return B.J(401, { ok: false });
  const items = await L.load((deps && deps.sb) || B.sb);
  return B.J(200, Object.assign({ ok: true }, L.view(items)));
};
