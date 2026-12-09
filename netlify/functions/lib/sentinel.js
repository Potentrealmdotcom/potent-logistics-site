"use strict";
// ELEMENT SENTINEL: the policy engine (Phase 1: policy-only simulation). Pure decisions + an audit hook; no devices, no biometrics here.
// Built strictly from the kit's 15 required policy cases and the API contract. Rules it keeps:
//   - the flag is off by default; when off the engine says "not_applicable" and every existing flow runs exactly as before
//   - nothing is allowed on doubt: a missing/expired/revoked session, an unavailable provider or audit trail, an unclear intent -> never allow
//   - distress and sensor trouble only ever lead to a check-in offer or no action; they never lock, unlock or identify anyone
//   - OWNER CODE = FULL PASS (Tony, Dec 9: "my code skips everything, face included"): a valid owner session skips every Sentinel layer below. No face step-up, no audit/provider gate.
//   - the face step-up and the no-face-no-wallet rule bind EVERYONE ELSE; a guest acts only through a host-issued, scoped, expiring, counted invitation and has no face, so never reaches a wallet
const crypto = require("crypto");

const MODES = ["off", "audit", "on"];
function modeFrom(env) { const m = String((env || process.env).SENTINEL_MODE || "off").trim().toLowerCase(); return MODES.indexOf(m) >= 0 ? m : "off"; }
const STEP_UP_MAX_AGE_MS = 2 * 60 * 1000;                  // a step-up counts for two minutes, then it must be fresh again
const FACE_GATED = { wallet: 1, payment: 1 };                  // money moves only with a fresh face step-up (never for guests)
const HIGH_IMPACT = { unlock: 1, lock: 1, device_action: 1 };   // actions that change something in the world: they need the audit trail to be writable

function cid() { return crypto.randomBytes(12).toString("hex"); }
function out(decision, reasonCode, extra) { return Object.assign({ decision: decision, reasonCode: reasonCode, requiresConfirmation: false, correlationId: cid() }, extra || {}); }

// input: { mode, session:{valid,expired,revoked,subject,role}, intent:{type,resource,permission,signal,sensor}, stepUp:{verifiedAt,subject},
//          invitation:{status,expiresAt,revokedAt,guestId,scope,maxUses,uses}, actor:{id}, provider:{status}, audit:{available}, now }
function decide(input) {
  input = input || {}; const mode = MODES.indexOf(input.mode) >= 0 ? input.mode : "off";
  if (mode === "off") return out("not_applicable", "SENTINEL_OFF", { enforced: false, passthrough: true });   // case 15: nothing changes
  const r = evaluate(input), now = input.now ? new Date(input.now).getTime() : Date.now(); void now;
  r.enforced = mode === "on"; return r;
}
function evaluate(input) {
  const s = input.session, i = input.intent, now = input.now ? new Date(input.now).getTime() : Date.now();
  if (!s || s.valid !== true || s.expired === true || s.revoked === true) return out("deny", "SESSION_INVALID");            // case 1
  if (!i || typeof i !== "object" || !i.type || typeof i.type !== "string") return out("invalid", "INVALID_INTENT");
  const type = i.type;
  // a distress or sensor signal never reaches a lock, a door, or an identity decision (cases 11, 12)
  if (type === "distress_signal") return out("offer_checkin", "DISTRESS_CHECKIN_ONLY", { physicalAction: false, action: null });
  if (type === "sensor_read") { if (!i.sensor || i.sensor.status !== "ok") return out("no_action", "SENSOR_UNAVAILABLE", { identityInferred: false, action: null }); return out("no_action", "SENSOR_READ_ONLY", { identityInferred: false, action: null }); }
  if (s.role === "owner") return out("allow", "OWNER_CODE_FULL_PASS");    // the owner code skips every layer below (Tony, Dec 9)
  if (input.provider && input.provider.status && input.provider.status !== "ok") return out("unavailable", "PROVIDER_UNAVAILABLE");   // case 13
  if (HIGH_IMPACT[type] && !(input.audit && input.audit.available === true)) return out("unavailable", "AUDIT_UNAVAILABLE");       // case 14
  if (s.role === "guest") return guest(input, now);
  // any other member: the face step-up binds them. Consequential actions and wallet need a FRESH face step-up by that same person.
  if (HIGH_IMPACT[type] || FACE_GATED[type]) {
    const su = input.stepUp, t = su && su.verifiedAt ? now - new Date(su.verifiedAt).getTime() : NaN;
    const fresh = su && su.subject === s.subject && t <= STEP_UP_MAX_AGE_MS && t >= -5000;
    if (fresh) return out("allow", "STEP_UP_OK_CONFIRM", { requiresConfirmation: true });
    return FACE_GATED[type] ? out("deny", "NO_FACE_NO_WALLET") : out("step_up", "STEP_UP_REQUIRED", { requiresConfirmation: true });
  }
  return out("deny", "NOT_OWNER");
}
function guest(input, now) {
  const v = input.invitation, i = input.intent;
  if (!v) return out("deny", "NO_INVITATION");
  if (v.status === "revoked" || v.revokedAt) return out("deny", "INVITE_REVOKED");                                                // case 6
  if (v.expiresAt && new Date(v.expiresAt).getTime() <= now) return out("deny", "INVITE_EXPIRED");                                 // case 5
  if (v.status !== "accepted") return out("deny", "INVITE_PENDING");                                                               // case 4
  if (!input.actor || !v.guestId || input.actor.id !== v.guestId) return out("deny", "GUEST_MISMATCH");                            // case 7
  if (typeof v.maxUses === "number" && (v.uses || 0) >= v.maxUses) return out("deny", "INVITE_USES_EXCEEDED");                     // case 10
  if (i.permission === "manage") return out("deny", "MANAGE_FORBIDDEN");                                                           // case 9
  if (FACE_GATED[i.type]) return out("deny", "NO_FACE_NO_WALLET");                                                               // a guest has no face, so never a wallet
  if (!Array.isArray(v.scope) || v.scope.indexOf(i.resource) < 0) return out("deny", "OUT_OF_SCOPE");                              // case 8
  if (HIGH_IMPACT[i.type]) return out("step_up", "GUEST_ACTION_NEEDS_HOST", { requiresConfirmation: true });                       // a guest never unlocks on their own
  return out("allow", "GUEST_IN_SCOPE");
}
// the API contract's HTTP meanings: 401 no/invalid session, 403 policy denied, 409 expired/replayed/revoked/used-up invitation, 422 bad intent, 503 unavailable
const CONFLICT = { INVITE_EXPIRED: 1, INVITE_REVOKED: 1, INVITE_USES_EXCEEDED: 1 };
function httpStatus(r) {
  if (r.decision === "not_applicable") return 404;
  if (r.reasonCode === "SESSION_INVALID") return 401;
  if (r.decision === "invalid") return 422;
  if (r.decision === "unavailable") return 503;
  if (r.decision === "deny") return CONFLICT[r.reasonCode] ? 409 : 403;
  return 200;
}
// the standard response body from the contract (no extra detail leaks)
function body(r) { return { decision: r.decision, reasonCode: r.reasonCode, requiresConfirmation: !!r.requiresConfirmation, correlationId: r.correlationId }; }

// ---- invitation store: consumption is ATOMIC. The check and the use-count increment happen in one step, so two parallel consumes can never both pass the last use.
// A database store does the same in one statement:  update invitations set uses = uses + 1 where id = $1 and status = 'accepted' and revoked_at is null
//   and expires_at > now() and uses < max_uses and guest_id = $2 returning *   (zero rows back = refused).
function memoryInviteStore(seed) {
  const m = {}; (seed || []).forEach(function (v) { m[v.id] = Object.assign({ uses: 0 }, v); });
  return {
    get: async function (id) { return m[id] ? Object.assign({}, m[id]) : null; },
    atomicConsume: async function (id, guestId, now) {            // no await between the check and the increment
      const v = m[id]; if (!v) return null;
      if (v.status !== "accepted" || v.revokedAt || v.guestId !== guestId || (v.expiresAt && new Date(v.expiresAt).getTime() <= now) || (typeof v.maxUses === "number" && v.uses >= v.maxUses)) return null;
      v.uses += 1; return Object.assign({}, v);
    }
  };
}
// consume = decide on the current record, then take the use atomically; a loser of a race gets INVITE_USES_EXCEEDED. The audit write is part of the action.
async function consumeInvitation(store, args, deps) {
  deps = deps || {}; const now = args.now ? new Date(args.now).getTime() : Date.now();
  const v = await store.get(args.invitationId); if (!v) return out("deny", "NO_INVITATION");
  const pre = decide({ mode: args.mode || "on", session: { valid: true, role: "guest", subject: args.guestId }, actor: { id: args.guestId }, intent: { type: "access", resource: args.resource, permission: args.permission || "view" }, invitation: v, now: now });
  if (pre.decision !== "allow") return pre;
  const taken = await store.atomicConsume(args.invitationId, args.guestId, now);
  if (!taken) return out("deny", "INVITE_USES_EXCEEDED");
  const r = out("allow", "GUEST_IN_SCOPE"); r.usesLeft = typeof taken.maxUses === "number" ? taken.maxUses - taken.uses : null;
  if (deps.audit) await audit(deps.audit, { type: "invite_consume", decision: r, mode: args.mode || "on" });
  return r;
}
// audit event: no names, numbers, faces or raw signals, only what was decided and why
async function audit(sink, ev) {
  try { await sink({ at: new Date().toISOString(), mode: ev.mode, intent: ev.type, decision: ev.decision.decision, reasonCode: ev.decision.reasonCode, correlationId: ev.decision.correlationId }); return true; } catch (e) { return false; }
}
module.exports = { modeFrom, decide, httpStatus, body, memoryInviteStore, consumeInvitation, audit, STEP_UP_MAX_AGE_MS, HIGH_IMPACT };
