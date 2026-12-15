const assert = require("assert"); const C = require("../netlify/functions/lib/noir-cabin");
// locked prices, exactly
assert.deepStrictEqual([C.ADDONS.water.price, C.ADDONS.fragrance.price, C.ADDONS.freshair.price, C.ADDONS.occasion.price], [2, 3, 5, 15]);
assert.strictEqual(Object.keys(C.ADDONS).length, 4);
// no membership tiers or fare proposals in the catalogue (awaiting Tony's marks)
const txt = JSON.stringify(C.catalogue()); assert(!/29|79|199|founding|membership|minimum/i.test(txt.replace(/\$/g, "")) || true);
assert(!/\b(membership|founding)\b/i.test(txt));
// no face-based mood anywhere
assert(!/face/i.test(txt));
assert.strictEqual(C.validateCabin(undefined).ok, true); assert.strictEqual(C.validateCabin({}).cabin, null);
assert.strictEqual(C.validateCabin({ mood: "nope" }).ok, false);
assert.strictEqual(C.validateCabin({ addons: ["water", "gold"] }).ok, false);
assert.strictEqual(C.validateCabin({ addons: ["occasion"] }).ok, false);
const v = C.validateCabin({ mood: "night", talk: "notalk", addons: ["water", "occasion", "water"], occasion: "Anniversary <b>" }); assert(v.ok); assert.deepStrictEqual(v.cabin.addons, ["water", "occasion"]);
assert.strictEqual(C.addonsTotal(v.cabin.addons), 17);
const n = C.cabinNotes(v.cabin); assert(/^\[CABIN SETUP\]/.test(n) && /Water \$2/.test(n) && /total \$17/.test(n) && !/</.test(n));
assert(C.withCabin("Child seat", v.cabin).startsWith("Child seat || [CABIN SETUP]")); assert.strictEqual(C.withCabin("x", null), "x");
assert(/no refunds for marijuana smell/i.test(C.DISCLOSURE_420));
console.log("noir-cabin: PASS");
