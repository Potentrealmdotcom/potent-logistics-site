// GET: a daily traffic check that NEVER touches Supabase's logs or dashboard (those scans are what ran the Log Queries meter up).
// It only counts rows in our own tables, with count-only requests (no rows come back): last 24 hours and last 60 minutes.
// Auth: the owner World pass, or the header x-report-key matching the TRAFFIC_REPORT_KEY setting (for the daily agent job). Bare 401 otherwise.
const B = require("./lib/bodega");
const W = require("./world-enter");
const crypto = require("crypto");
const TABLES = ["voice_events", "voice_provider_health", "voice_sessions", "voice_transcripts", "voice_bookings", "ui_pack_log"];

function same(a, b) { a = Buffer.from(String(a || "")); b = Buffer.from(String(b || "")); return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b); }

async function countSince(table, iso, f) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await f(B.SB + "/rest/v1/" + table + "?select=created_at&created_at=gte." + encodeURIComponent(iso) + "&limit=0", { headers: { apikey: key, Authorization: "Bearer " + key, Prefer: "count=exact" } });
  if (!r.ok) return null;
  const m = /\/(\d+)\s*$/.exec((r.headers && r.headers.get && r.headers.get("content-range")) || "");
  return m ? Number(m[1]) : null;
}

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  const h = event.headers || {};
  const tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  const byKey = process.env.TRAFFIC_REPORT_KEY && same(h["x-report-key"] || h["X-Report-Key"], process.env.TRAFFIC_REPORT_KEY);
  if (!(pass && pass.t === "owner") && !byKey) return B.J(401, { ok: false });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return B.J(503, { ok: false });
  const f = deps.fetchImpl || fetch, now = deps.now || new Date();
  const d24 = new Date(now.getTime() - 24 * 3600e3).toISOString(), d1 = new Date(now.getTime() - 3600e3).toISOString();
  const rows = await Promise.all(TABLES.map(async function (t) {
    try { return { table: t, last_24h: await countSince(t, d24, f), last_60min: await countSince(t, d1, f) }; } catch (e) { return { table: t, last_24h: null, last_60min: null }; }
  }));
  return B.J(200, { ok: true, as_of: now.toISOString(), note: "Counts of rows written to our own tables. Reads no Supabase logs and opens no dashboard page.", tables: rows });
};
