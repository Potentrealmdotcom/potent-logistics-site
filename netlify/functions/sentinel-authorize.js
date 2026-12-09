// POST /.netlify/functions/sentinel-authorize  (Phase 1: policy-only simulation)
// Behind SENTINEL_MODE (off | audit | on), DEFAULT OFF. Off = this endpoint does not exist (bare 404) and nothing else in the site changes.
// Session in Phase 1 = the owner World pass (Tony). Step-up assertions are not verified yet (that is Phase 2), so any step-up sent is ignored
// and an owner unlock request always answers "step_up". Nothing here touches the door, a device, a camera or a biometric.
const B = require("./lib/bodega");
const W = require("./world-enter");
const S = require("./lib/sentinel");

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  const mode = deps.mode || S.modeFrom();
  if (mode === "off") return B.J(404, { ok: false });
  if (event.httpMethod !== "POST") return B.J(405, { ok: false });
  const h = event.headers || {};
  const tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  let b = {}; try { b = JSON.parse(event.body || "{}"); } catch (e) { return B.J(422, S.body({ decision: "invalid", reasonCode: "INVALID_INTENT", correlationId: "none" })); }
  const sink = deps.auditSink || async function (ev) {
    const r = await B.sb("audit_log_real", { method: "POST", prefer: "return=minimal", body: { action: "sentinel:" + ev.decision + ":" + ev.reasonCode, role: "sentinel", field: ev.intent, after_value: ev.correlationId } });
    if (!r.ok) throw new Error("audit write failed");
  };
  const session = pass ? { valid: true, expired: false, revoked: false, subject: "owner", role: pass.t === "owner" ? "owner" : "member" } : null;
  const r = S.decide({ mode: mode, session: session, intent: b.intent, stepUp: null, audit: { available: deps.auditAvailable !== undefined ? deps.auditAvailable : !!process.env.SUPABASE_SERVICE_ROLE_KEY }, provider: { status: "ok" } });
  const wrote = await S.audit(sink, { type: (b.intent && b.intent.type) || "unknown", decision: r, mode: mode });
  if (!wrote && S.HIGH_IMPACT[b.intent && b.intent.type] && r.decision === "allow" && r.reasonCode !== "OWNER_CODE_FULL_PASS") { const u = Object.assign({}, r, { decision: "unavailable", reasonCode: "AUDIT_UNAVAILABLE", requiresConfirmation: false }); return B.J(503, S.body(u)); }
  const res = S.body(r); res.enforced = mode === "on";          // in audit mode the answer is a simulation: callers must not act on it
  return B.J(S.httpStatus(r), res);
};
