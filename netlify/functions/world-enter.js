// POST { code } — the POTENT WORLD door. Codes are checked HERE, on the server, and never ship inside any page.
// WORLD_CODE_HASHES = comma list of  tier:sha256hex  (tier = owner | preview | member). The hash is sha256 of the code, trimmed and upper-cased.
// WORLD_SESSION_SECRET signs the short-lived pass we hand back. If either env var is missing the door simply stays shut.
// A wrong code is a SILENT refusal: always the same bare 401, no hint, no error text.
const crypto = require("crypto");
const B = require("./lib/bodega");

const hits = {};
const WINDOW_MS = 10 * 60 * 1000, MAX_TRIES = 8;

function sha(s) { return crypto.createHash("sha256").update(String(s)).digest("hex"); }
function b64u(b) { return Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function safeEq(a, b) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); }
function tiers() {
  const out = [];
  String(process.env.WORLD_CODE_HASHES || "").split(",").forEach(function (p) {
    const m = /^\s*(owner|preview|member)\s*:\s*([0-9a-f]{64})\s*$/i.exec(p); if (m) out.push({ tier: m[1].toLowerCase(), hash: m[2].toLowerCase() });
  });
  return out;
}
function pass(tier) {
  const body = b64u(JSON.stringify({ t: tier, exp: Date.now() + 12 * 3600 * 1000 }));
  return body + "." + b64u(crypto.createHmac("sha256", process.env.WORLD_SESSION_SECRET).update(body).digest());
}
function verifyPass(tok) {
  try {
    const p = String(tok || "").split("."); if (p.length !== 2 || !process.env.WORLD_SESSION_SECRET) return null;
    const want = b64u(crypto.createHmac("sha256", process.env.WORLD_SESSION_SECRET).update(p[0]).digest());
    if (!safeEq(p[1], want)) return null;
    const d = JSON.parse(Buffer.from(p[0].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    return d.exp > Date.now() ? d : null;
  } catch (e) { return null; }
}

const refuse = function () { return B.J(401, { ok: false }); };

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return refuse();
  const list = tiers();
  if (!list.length || !process.env.WORLD_SESSION_SECRET) return refuse();
  let body; try { body = JSON.parse(event.body || "{}"); } catch (e) { return refuse(); }
  const h = event.headers || {};
  const ip = String(h["x-nf-client-connection-ip"] || h["x-forwarded-for"] || "anon").split(",")[0].trim();
  const now = Date.now(); hits[ip] = (hits[ip] || []).filter(function (t) { return now - t < WINDOW_MS; });
  if (hits[ip].length >= MAX_TRIES) return refuse();
  hits[ip].push(now);
  const code = String(body.code || "").trim().toUpperCase();
  if (code.length < 4 || code.length > 64) return refuse();
  const got = sha(code);
  let found = null; list.forEach(function (e) { if (safeEq(got, e.hash)) found = e; });
  if (!found) return refuse();
  hits[ip] = [];
  // owner = platinum key, unnumbered. preview = test key shown as 000/333 and marked preview. member = number comes from the member record later.
  return B.J(200, { ok: true, tier: found.tier, key: found.tier === "preview" ? "000/333" : null, pass: pass(found.tier) });
};
exports.verifyPass = verifyPass;
exports._hits = hits;
