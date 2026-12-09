// ELEMENT SENTINEL, Phase 1: the kit's 15 required policy cases, the concurrency case, the API contract's HTTP meanings, and the flag.
const crypto = require("crypto");
process.env.WORLD_CODE_HASHES = "owner:" + crypto.createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",preview:" + crypto.createHash("sha256").update("PREVIEW-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const S = require("../netlify/functions/lib/sentinel"), A = require("../netlify/functions/sentinel-authorize"), E = require("../netlify/functions/world-enter");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-09T17:00:00Z", base = (o) => Object.assign({ mode: "on", now: NOW, session: { valid: true, subject: "tony", role: "owner" }, intent: { type: "access", resource: "front-door", permission: "view" }, audit: { available: true }, provider: { status: "ok" } }, o);
const inv = (o) => Object.assign({ id: "i1", status: "accepted", guestId: "g1", scope: ["guest-room"], maxUses: 2, uses: 0, expiresAt: "2026-12-10T00:00:00Z" }, o);
const guest = (o) => base(Object.assign({ session: { valid: true, subject: "g1", role: "guest" }, actor: { id: "g1" }, intent: { type: "access", resource: "guest-room", permission: "view" }, invitation: inv() }, o));
const d = (x) => S.decide(x);
(async () => {
  // 1
  ok(d(base({ session: null })).decision === "deny", "1a null session denies"); ok(d(base({ session: { valid: true, expired: true } })).decision === "deny", "1b expired denies"); ok(d(base({ session: { valid: true, revoked: true } })).decision === "deny", "1c revoked denies");
  // 2, 3
  const unlock = { type: "unlock", resource: "front-door" };
  const M = (o) => base(Object.assign({ session: { valid: true, subject: "m1", role: "member" } }, o)), FRESH = { subject: "m1", verifiedAt: "2026-12-09T16:59:30Z" };
  ok(d(base({ intent: unlock })).decision === "allow" && d(base({ intent: unlock })).reasonCode === "OWNER_CODE_FULL_PASS" && !d(base({ intent: unlock })).requiresConfirmation, "2/3 owner code is a FULL PASS: unlock allowed with no face step-up (Tony, Dec 9)");
  ok(d(base({ intent: { type: "wallet", resource: "wallet" } })).decision === "allow" && d(base({ intent: unlock, audit: { available: false }, provider: { status: "down" } })).decision === "allow", "owner skips every layer: wallet, and even audit/provider trouble, never block him");
  ok(d(M({ intent: unlock })).decision === "step_up", "2 another member's unlock without a face step-up -> step_up");
  ok(d(M({ intent: unlock, stepUp: FRESH })).decision === "allow" && d(M({ intent: unlock, stepUp: FRESH })).requiresConfirmation === true, "3 member with a fresh face step-up -> allow + final confirmation");
  ok(d(M({ intent: unlock, stepUp: { subject: "m1", verifiedAt: "2026-12-09T16:50:00Z" } })).decision === "step_up", "3b a stale step-up (10 min old) is not fresh");
  ok(d(M({ intent: unlock, stepUp: { subject: "someone-else", verifiedAt: "2026-12-09T16:59:30Z" } })).decision === "step_up", "3c step-up by a different person does not count");
  ok(d(M({ intent: { type: "wallet" } })).reasonCode === "NO_FACE_NO_WALLET" && d(M({ intent: { type: "wallet" } })).decision === "deny", "no face, no wallet: a member without a fresh face step-up is denied");
  ok(d(M({ intent: { type: "wallet" }, stepUp: FRESH })).decision === "allow", "a member with a fresh face step-up may use the wallet (with confirmation)");
  ok(d(guest({ intent: { type: "wallet", resource: "guest-room" } })).reasonCode === "NO_FACE_NO_WALLET", "a guest has no face: never a wallet");
  // 4-7
  ok(d(guest({ invitation: inv({ status: "pending" }) })).decision === "deny" && d(guest({ invitation: inv({ status: "pending" }) })).reasonCode === "INVITE_PENDING", "4 pending invitation denies");
  ok(d(guest({ invitation: inv({ expiresAt: "2026-12-09T16:00:00Z" }) })).reasonCode === "INVITE_EXPIRED", "5 expired invitation denies");
  ok(d(guest({ invitation: inv({ status: "revoked" }) })).reasonCode === "INVITE_REVOKED" && d(guest({ invitation: inv({ revokedAt: "2026-12-09T15:00:00Z" }) })).decision === "deny", "6 revoked invitation denies");
  ok(d(guest({ actor: { id: "someone-else" } })).reasonCode === "GUEST_MISMATCH", "7 guest id differs from the invited guest -> deny");
  // 8-10
  ok(d(guest({ intent: { type: "access", resource: "master-bedroom", permission: "view" } })).reasonCode === "OUT_OF_SCOPE", "8 resource outside scope denies");
  ok(d(guest({ intent: { type: "access", resource: "guest-room", permission: "manage" } })).reasonCode === "MANAGE_FORBIDDEN", "9 manage permission denies, even in scope");
  ok(d(guest({ invitation: inv({ uses: 2, maxUses: 2 }) })).reasonCode === "INVITE_USES_EXCEEDED", "10 uses at max denies");
  ok(d(guest()).decision === "allow", "10b a valid in-scope guest request is allowed");
  ok(d(guest({ intent: { type: "unlock", resource: "guest-room" } })).decision === "step_up", "10c a guest can never unlock on their own");
  // 11
  const dist = d(base({ intent: { type: "distress_signal", signal: "possible_distress" } })); ok(dist.decision === "offer_checkin" && dist.physicalAction === false && dist.action === null, "11 possible_distress offers a check-in only, no physical action");
  ok(d(base({ session: { valid: true, subject: "tony", role: "owner" }, intent: { type: "distress_signal", signal: "possible_distress" }, stepUp: { subject: "tony", verifiedAt: NOW } })).decision === "offer_checkin", "11b distress never unlocks or locks, even with a fresh step-up");
  // 12
  const sens = d(base({ intent: { type: "sensor_read", sensor: { status: "unavailable" } } })); ok(sens.decision === "no_action" && sens.identityInferred === false && sens.action === null, "12 sensor unavailable -> no action, no identity inference");
  // 13
  ok(d(M({ intent: unlock, provider: { status: "timeout" }, stepUp: { subject: "m1", verifiedAt: NOW } })).decision === "unavailable", "13 provider timeout -> unavailable, never allow");
  ok(["timeout", "error", "down"].every(s => d(M({ provider: { status: s } })).decision === "unavailable"), "13b any provider trouble is unavailable");
  // 14
  ok(d(M({ intent: unlock, audit: { available: false }, stepUp: { subject: "m1", verifiedAt: NOW } })).decision === "unavailable" && d(M({ intent: unlock, audit: null })).reasonCode === "AUDIT_UNAVAILABLE", "14 audit writer unavailable -> a high-impact action does not execute");
  ok(d(base({ audit: { available: false } })).decision === "allow", "14b a low-impact request does not need the audit writer");
  // 15
  const off = d(base({ mode: "off", intent: unlock })); ok(off.decision === "not_applicable" && off.passthrough === true && off.enforced === false, "15 flag off -> not_applicable, existing flows untouched");
  ok(d({}).decision === "not_applicable" && d(null).decision === "not_applicable" && d(base({ mode: "banana" })).decision === "not_applicable", "15b a missing or unknown mode counts as off");
  ok(S.modeFrom({}) === "off" && S.modeFrom({ SENTINEL_MODE: "audit" }) === "audit" && S.modeFrom({ SENTINEL_MODE: "ON " }) === "on" && S.modeFrom({ SENTINEL_MODE: "x" }) === "off", "flag parsing: default off, junk is off");
  ok(d(base({ mode: "audit" })).enforced === false && d(base({ mode: "on" })).enforced === true, "audit mode is a simulation (not enforced), on enforces");
  // other safe defaults
  ok(d(base({ intent: null })).decision === "invalid" && d(base({ intent: { } })).decision === "invalid", "an unclear intent is invalid, not allowed");
  ok(d(M({ intent: { type: "access", resource: "front-door" } })).reasonCode === "NOT_OWNER", "a member with no grant for an ordinary request is still denied");
  ok(d(guest({ invitation: null })).reasonCode === "NO_INVITATION", "a guest with no invitation is denied");
  // HTTP meanings from the contract
  const code = (x) => S.httpStatus(d(x));
  ok(code(base({ session: null })) === 401 && code(guest({ invitation: inv({ status: "pending" }) })) === 403 && code(guest({ invitation: inv({ status: "revoked" }) })) === 409 && code(guest({ invitation: inv({ expiresAt: "2026-12-09T16:00:00Z" }) })) === 409 && code(guest({ invitation: inv({ uses: 2 }) })) === 409 && code(base({ intent: {} })) === 422 && code(M({ provider: { status: "timeout" } })) === 503 && code(base({ intent: unlock })) === 200, "HTTP: 401 / 403 / 409 / 422 / 503 / 200 as the contract says");
  ok(Object.keys(S.body(d(base()))).sort().join() === "correlationId,decision,reasonCode,requiresConfirmation", "the response body is exactly the contract's four fields");
  ok(new Set(Array.from({ length: 50 }, () => d(base()).correlationId)).size === 50, "correlation ids are unique");
  // CONCURRENCY: invitation consumption is atomic, never usable twice in parallel
  const store = S.memoryInviteStore([inv({ maxUses: 1 })]); const audits = [];
  const rs = await Promise.all(Array.from({ length: 25 }, () => S.consumeInvitation(store, { invitationId: "i1", guestId: "g1", resource: "guest-room", now: NOW }, { audit: async (e) => { await new Promise(r => setTimeout(r, 1)); audits.push(e); } })));
  ok(rs.filter(r => r.decision === "allow").length === 1 && rs.filter(r => r.reasonCode === "INVITE_USES_EXCEEDED").length === 24, "25 parallel consumes of a 1-use invitation: exactly one wins");
  ok((await store.get("i1")).uses === 1, "the use count ends at 1, never more");
  const s3 = S.memoryInviteStore([inv({ maxUses: 3 })]); const r3 = await Promise.all(Array.from({ length: 10 }, () => S.consumeInvitation(s3, { invitationId: "i1", guestId: "g1", resource: "guest-room", now: NOW })));
  ok(r3.filter(r => r.decision === "allow").length === 3 && (await s3.get("i1")).uses === 3, "10 parallel on a 3-use invitation: exactly three win");
  const sw = S.memoryInviteStore([inv({ maxUses: 5 })]); ok((await S.consumeInvitation(sw, { invitationId: "i1", guestId: "intruder", resource: "guest-room", now: NOW })).decision === "deny" && (await sw.get("i1")).uses === 0, "a forwarded invitation (wrong guest) is refused and uses nothing");
  const sr = S.memoryInviteStore([inv({ maxUses: 5, status: "revoked" })]); ok((await S.consumeInvitation(sr, { invitationId: "i1", guestId: "g1", resource: "guest-room", now: NOW })).reasonCode === "INVITE_REVOKED", "a revoked invitation cannot be consumed");
  ok(audits.length === 1 && Object.keys(audits[0]).sort().join() === "at,correlationId,decision,intent,mode,reasonCode", "one audit event, and it carries only what was decided and why");
  // THE ENDPOINT: flag off = it does not exist; audit mode simulates; owner pass is the Phase 1 session
  const tokOf = async (code, ip) => JSON.parse((await E.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code }) })).body).pass;
  const owner = await tokOf("OWNER-TEST-1", "4.4.4.1"), prev = await tokOf("PREVIEW-TEST-1", "4.4.4.2");
  const post = (tok, intent, deps) => A.handler({ httpMethod: "POST", headers: tok ? { authorization: "Bearer " + tok } : {}, body: JSON.stringify({ intent: intent }) }, {}, deps);
  const logged = []; const sink = async (e) => logged.push(e);
  ok((await post(owner, unlock, { mode: "off", auditSink: sink })).statusCode === 404 && logged.length === 0, "endpoint, flag off: bare 404, nothing audited");
  const a1 = await post(owner, unlock, { mode: "audit", auditSink: sink, auditAvailable: true }); const j1 = JSON.parse(a1.body);
  ok(a1.statusCode === 200 && j1.decision === "allow" && j1.reasonCode === "OWNER_CODE_FULL_PASS" && j1.enforced === false && logged.length === 1, "endpoint, audit mode: owner unlock is a full pass (no face), simulation only, one audit row");
  ok((await post(owner, { type: "access", resource: "front-door" }, { mode: "on", auditSink: sink, auditAvailable: true })).statusCode === 200, "owner low-impact request allowed");
  ok((await post(null, unlock, { mode: "on", auditSink: sink, auditAvailable: true })).statusCode === 401, "no session: 401");
  ok(JSON.parse((await post(prev, unlock, { mode: "on", auditSink: sink, auditAvailable: true })).body).decision === "step_up", "a preview-key member cannot unlock without a face step-up (the endpoint has no face yet, so never allowed)");
  ok((await post(owner, null, { mode: "on", auditSink: sink, auditAvailable: true })).statusCode === 422, "no intent: 422");
  ok((await post(prev, unlock, { mode: "on", auditSink: sink, auditAvailable: false })).statusCode === 503, "audit unavailable on a high-impact request from a non-owner: 503, not executed");
  ok((await A.handler({ httpMethod: "POST", headers: { authorization: "Bearer " + owner }, body: "{{" }, {}, { mode: "on", auditSink: sink })).statusCode === 422, "malformed body: 422");
  ok((await A.handler({ httpMethod: "GET", headers: {} }, {}, { mode: "on" })).statusCode === 405, "POST only");
  const bad = await post(owner, { type: "access", resource: "front-door" }, { mode: "on", auditSink: async () => { throw new Error("x"); }, auditAvailable: true }); ok(bad.statusCode === 200, "a failed audit write on a low-impact request does not block it");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
