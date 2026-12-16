/* ƏLEVATE · Elevate Aegis: lane guidance engine (v1). Pure functions, no network, runs in the browser and in tests.
   WHAT IT DOES: from the route's own geometry (maneuvers with their position and lane layout) and the car's position and speed, it says which lanes to be in
   for what is ahead, WHEN to start moving, and how far away it is. Calm and early, never last-second.
   HONEST LIMIT (locked in the Aegis spec, printed on the screen): a phone's GPS cannot tell which lane the car is in. This guidance is route-based
   ("be in the left two lanes by ...") and never claims lane-level sensing. When the car's own sensors arrive (the in-dash phase) it upgrades.
   INSIDE OF A HARD CURVE (Tony): position toward the inside of the curve, about 5 to 6 metres. */
(function (root, factory) { if (typeof module === "object" && module.exports) module.exports = factory(); else root.AegisLanes = factory(); })(this, function () {
  "use strict";
  var HONEST_LIMIT = "Your phone's GPS cannot tell which lane you are in. This guidance comes from your route: it tells you which lanes to be in, never which lane you are in. When the car's own sensors arrive, it upgrades.";
  var INSIDE_CURVE_M = [5, 6];
  var M_PER_MI = 1609.344, M_PER_FT = 0.3048, HARD_CURVE_RADIUS_M = 150;
  function rad(d) { return d * Math.PI / 180; }
  function haversine(a, b) { var dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng), s = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2); return 2 * 6371000 * Math.asin(Math.sqrt(s)); }
  function distText(m) { if (m >= 0.2 * M_PER_MI) return (Math.round(m / M_PER_MI * 10) / 10).toFixed(1) + " mi"; return (Math.round(m / M_PER_FT / 50) * 50) + " ft"; }
  function mphToMs(mph) { return Math.max(0, +mph || 0) * 0.44704; }
  // When to speak, by time ahead at the current speed (with floors so slow driving is still warned early):
  //   EARLY about 60 s ahead (at least 0.3 mi), PREPARE about 30 s (at least 0.15 mi), NOW about 12 s (at least 150 ft).
  function stages(speedMph) { var v = mphToMs(speedMph); return { early: Math.max(60 * v, 0.3 * M_PER_MI), prepare: Math.max(30 * v, 0.15 * M_PER_MI), now: Math.max(12 * v, 150 * M_PER_FT) }; }
  function lanesPhrase(side, n, total) {
    if (!n || !total || n >= total) return "any lane";
    var word = { 1: "one", 2: "two", 3: "three" }[n] || String(n); return "the " + side + " " + (n === 1 ? "lane" : word + " lanes");
  }
  // m: { kind: exit|turn|merge|fork|curve, side: left|right, lanesTotal?, lanesUse?, label?, curveRadiusM? }
  function messageFor(m, dist, stage) {
    var d = distText(dist), side = m.side === "left" ? "left" : "right", what = m.label ? " (" + m.label + ")" : "", lanes = lanesPhrase(side, m.lanesUse || 2, m.lanesTotal);
    if (m.kind === "curve") {
      var hard = (m.curveRadiusM || 0) > 0 && m.curveRadiusM <= HARD_CURVE_RADIUS_M, ins = side;
      if (!hard) return { text: "Easy " + ins + " curve in " + d + ". Hold your lane.", level: "info" };
      return { text: "Hard " + ins + " curve in " + d + ". Ease off early and position toward the inside of the curve, about " + INSIDE_CURVE_M[0] + " to " + INSIDE_CURVE_M[1] + " metres.", level: stage === "now" ? "act" : "prepare" };
    }
    var verb = { exit: "Exit", turn: "Turn", merge: "Merge", fork: "Take the fork" }[m.kind] || "Maneuver", dir = (m.kind === "merge" ? "" : " " + side);
    if (stage === "early") return { text: verb + dir + " in " + d + what + ". Start working over to " + lanes + " when it is calm.", level: "early" };
    if (stage === "prepare") return { text: "Be in " + lanes + " now. " + verb + dir + " in " + d + what + ".", level: "prepare" };
    return { text: verb + dir + " in " + d + what + ". Stay in " + lanes + ".", level: "act" };
  }
  function stageFor(dist, speedMph) { var s = stages(speedMph); if (dist <= s.now) return "now"; if (dist <= s.prepare) return "prepare"; if (dist <= s.early) return "early"; return "none"; }
  // state: { lat, lng, speedMph }, route: { maneuvers: [...] with lat/lng }, idx: index of the next maneuver. Returns { idx, dist, stage, text, level, limit, next }.
  function guide(state, route, idx) {
    var ms = (route && route.maneuvers) || []; idx = idx || 0;
    while (idx < ms.length && haversine(state, ms[idx]) < 30) idx++;       // passed it
    if (idx >= ms.length) return { idx: idx, done: true, stage: "none", text: ms.length ? "Route complete." : "No route loaded.", level: "info", limit: HONEST_LIMIT, dist: null, next: null };
    var m = ms[idx], dist = haversine(state, m), stage = stageFor(dist, state.speedMph), out = { idx: idx, dist: dist, distText: distText(dist), stage: stage, next: m, limit: HONEST_LIMIT, done: false };
    if (stage === "none") { out.text = "Next: " + (m.kind === "curve" ? "curve" : m.kind) + " " + m.side + " in " + distText(dist) + ". Nothing to do yet."; out.level = "calm"; return out; }
    var msg = messageFor(m, dist, stage); out.text = msg.text; out.level = msg.level; return out;
  }
  return { HONEST_LIMIT: HONEST_LIMIT, INSIDE_CURVE_M: INSIDE_CURVE_M, haversine: haversine, distText: distText, stages: stages, stageFor: stageFor, messageFor: messageFor, guide: guide };
});
