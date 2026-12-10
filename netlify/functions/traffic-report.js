// GET: a daily traffic check that NEVER touches Supabase's logs or dashboard (those scans are what ran the Log Queries meter up).
// It only counts rows in our own tables, with count-only requests (no rows come back): last 24 hours and last 60 minutes.
// Auth: the owner World pass, or the daily job's key, sent as x-report-key, x-traffic-key, or Authorization: Bearer <key>, matching the TRAFFIC_REPORT_KEY setting (for the daily agent job). Bare 401 otherwise.
const B = require("./lib/bodega");
const W = require("./world-enter");
const crypto = require("crypto");
// [table, its time column]; ui_pack_log stamps rows in "at", the rest in "created_at"
const TABLES = [["voice_events", "created_at"], ["voice_provider_health", "created_at"], ["voice_sessions", "created_at"], ["voice_transcripts", "created_at"], ["voice_bookings", "created_at"], ["ui_pack_log", "at"]];

function same(a, b) { a = Buffer.from(String(a || "")); b = Buffer.from(String(b || "")); return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b); }

async function countSince(table, col, iso, f) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await f(B.SB + "/rest/v1/" + table + "?select=" + col + "&" + col + "=gte." + encodeURIComponent(iso) + "&limit=0", { headers: { apikey: key, Authorization: "Bearer " + key, Prefer: "count=exact" } });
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
  const K = process.env.TRAFFIC_REPORT_KEY, byKey = !!K && (same(h["x-report-key"] || h["X-Report-Key"], K) || same(h["x-traffic-key"] || h["X-Traffic-Key"], K) || same(tok, K));
  if (!(pass && pass.t === "owner") && !byKey) return B.J(401, { ok: false });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return B.J(503, { ok: false });
  const f = deps.fetchImpl || fetch, now = deps.now || new Date();
  const d24 = new Date(now.getTime() - 24 * 3600e3).toISOString(), d1 = new Date(now.getTime() - 3600e3).toISOString();
  const rows = await Promise.all(TABLES.map(async function (t) {
    try { return { table: t[0], last_24h: await countSince(t[0], t[1], d24, f), last_60min: await countSince(t[0], t[1], d1, f) }; } catch (e) { return { table: t[0], last_24h: null, last_60min: null }; }
  }));
  return B.J(200, { ok: true, as_of: now.toISOString(), note: "Counts of rows written to our own tables. Reads no Supabase logs and opens no dashboard page.", tables: rows });
};
