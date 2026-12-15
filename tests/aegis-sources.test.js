const assert = require("assert"); const A = require("../netlify/functions/lib/aegis-sources");
["private_police_system", "officer_tracking", "checkpoint", "flock"].forEach(function (k) { const r = A.screenSource({ kind: k, use: "hazard_ahead" }); assert.strictEqual(r.allow, false); assert.strictEqual(r.reason, "OUT_OF_BOUNDS_SOURCE"); });
assert.strictEqual(A.screenSource({ kind: "public_scanner_broadcast", use: "crash" }).allow, true);
assert.strictEqual(A.screenSource({ kind: "public_traffic_broadcast", use: "road_closure" }).allow, true);
assert.strictEqual(A.screenSource({ kind: "public_scanner_broadcast", use: "find_officers" }).reason, "NOT_A_SAFETY_USE");
assert.strictEqual(A.screenSource({ kind: "mystery" }).reason, "UNKNOWN_SOURCE"); assert.strictEqual(A.screenSource().allow, false);
assert.strictEqual(A.screenWarning({ source: { kind: "public_scanner_broadcast", use: "hazard_ahead" }, text: "Speed trap ahead on I-20" }).reason, "ENFORCEMENT_CONTENT");
assert.strictEqual(A.screenWarning({ source: { kind: "public_scanner_broadcast", use: "crash" }, text: "Crash blocking right lane" }).allow, true);
console.log("aegis-sources: PASS");
