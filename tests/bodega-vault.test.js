const assert = require("assert"); process.env.AUTH_SECRET = "test-secret"; process.env.WORLD_SESSION_SECRET = "ws";
const V = require("../netlify/functions/lib/bodega-vault");
assert.strictEqual(V.GATE_CENTS, 5000);
assert.strictEqual(V.gateOpen(4999), false); assert.strictEqual(V.gateOpen(5000), true); assert.strictEqual(V.gateOpen(null), false); assert.strictEqual(V.gateOpen("abc"), false);
assert.strictEqual(V.issueTicket("a@b.co", 4999), null);
const t = V.issueTicket("A@B.co", 5000); assert(t && V.verifyTicket(t));
assert.strictEqual(V.verifyTicket(t + "x"), false); assert.strictEqual(V.verifyTicket("junk"), false);
assert.strictEqual(V.verifyTicket(t, Date.now() + 31 * 24 * 3600 * 1000), false);
const H = require("../netlify/functions/bodega-vault"); const crypto = require("crypto");
(async () => {
  const call = (body, auth) => H.handler({ httpMethod: "POST", body: JSON.stringify(body), headers: auth ? { authorization: "Bearer " + auth } : {} });
  assert.strictEqual(JSON.parse((await call({ action: "check" })).body).open, false);
  assert.strictEqual(JSON.parse((await call({ action: "check", ticket: t })).body).via, "ticket");
  assert.strictEqual(JSON.parse((await call({ action: "check", ticket: "bad" })).body).open, false);
  process.env.WORLD_CODE_HASHES = "owner:" + crypto.createHash("sha256").update("OWNER-TEST-1").digest("hex");
  const W = require("../netlify/functions/world-enter"); const r = await W.handler({ httpMethod: "POST", body: JSON.stringify({ code: "OWNER-TEST-1" }), headers: {} }); const pass = JSON.parse(r.body).pass;
  assert.strictEqual(JSON.parse((await call({ action: "check" }, pass)).body).via, "owner");
  console.log("bodega-vault: PASS");
})().catch(e => { console.error(e); process.exit(1); });
