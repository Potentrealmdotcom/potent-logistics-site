const assert = require("assert"); const L = require("../aegis/lanes");
assert(/cannot tell which lane you are in/.test(L.HONEST_LIMIT)); assert.deepStrictEqual(L.INSIDE_CURVE_M, [5, 6]);
assert.strictEqual(L.distText(1609.344 * .4), "0.4 mi"); assert.strictEqual(L.distText(300), "1000 ft".replace("1000", String(Math.round(300 / .3048 / 50) * 50)));
// stages are early: at 65 mph, EARLY is over a mile out; at 10 mph it still warns by 0.3 mi
assert(L.stages(65).early > 1609); assert(Math.abs(L.stages(10).early - 0.3 * 1609.344) < 1); assert(L.stages(65).prepare > L.stages(65).now);
// a place on a road, with an exit 1.0 mi ahead (due north), driving at 65 mph
const origin = { lat: 33.7, lng: -84.4 }, mi = (m) => ({ lat: origin.lat + m * 1609.344 / 111320, lng: origin.lng });
const route = { maneuvers: [{ kind: "exit", side: "right", lanesTotal: 4, lanesUse: 2, label: "Exit 21", lat: mi(1.0).lat, lng: origin.lng }, { kind: "curve", side: "left", curveRadiusM: 90, lat: mi(2.0).lat, lng: origin.lng }] };
let g = L.guide({ lat: origin.lat, lng: origin.lng, speedMph: 65 }, route, 0);
assert.strictEqual(g.stage, "early"); assert(/Exit right in 1\.0 mi/.test(g.text) && /right two lanes/.test(g.text)); assert(/when it is calm/.test(g.text));
g = L.guide({ lat: mi(.65).lat, lng: origin.lng, speedMph: 65 }, route, 0); assert.strictEqual(g.stage, "prepare"); assert(/^Be in the right two lanes now\./.test(g.text) && /0\.[34] mi/.test(g.text));
g = L.guide({ lat: mi(.93).lat, lng: origin.lng, speedMph: 65 }, route, 0); assert.strictEqual(g.stage, "now");
// slow city driving still warns well ahead, never at the last second
g = L.guide({ lat: mi(.7).lat, lng: origin.lng, speedMph: 20 }, route, 0); assert.notStrictEqual(g.stage, "none");
// far away: calm, nothing to do
g = L.guide({ lat: origin.lat - .05, lng: origin.lng, speedMph: 65 }, route, 0); assert.strictEqual(g.stage, "none"); assert.strictEqual(g.level, "calm");
// passing the exit moves to the next maneuver (the hard curve: inside-of-curve line, 5 to 6 metres)
g = L.guide({ lat: mi(1.0).lat, lng: origin.lng, speedMph: 55 }, route, 0); assert.strictEqual(g.idx, 1);
g = L.guide({ lat: mi(1.7).lat, lng: origin.lng, speedMph: 55 }, route, 1); assert(/Hard left curve/.test(g.text) && /inside of the curve, about 5 to 6 metres/.test(g.text));
// the engine never claims lane-level sensing
assert(!/you are in the (left|right|center|middle) lane/i.test(JSON.stringify([L.guide({ lat: mi(.65).lat, lng: origin.lng, speedMph: 65 }, route, 0)])));
assert.strictEqual(L.guide(origin, { maneuvers: [] }, 0).text, "No route loaded.");
console.log("aegis-lanes: PASS");
