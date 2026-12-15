// ELEVATE AEGIS: the hazard-source line. SETTLED by Tony on Dec 12.
//   IN : public scanner and traffic broadcasts may inform SAFETY warnings (hazard ahead, crash, road closure, stopped vehicle).
//   OUT: private police systems, officer tracking, checkpoints, and Flock. Nothing is built on the OUT list, and an OUT source is refused, never "downgraded".
// Every source a hazard feed wants to use passes through screenSource() first. Unknown sources are refused (nothing is allowed on doubt).
"use strict";
const IN_KINDS = { public_scanner_broadcast: "Public scanner broadcast", public_traffic_broadcast: "Public traffic broadcast", public_dot_feed: "Public road-agency (DOT) traffic feed" };
const OUT_KINDS = { private_police_system: "Private police systems", officer_tracking: "Officer tracking", checkpoint: "Checkpoints", flock: "Flock" };
const SAFETY_USES = { hazard_ahead: 1, crash: 1, road_closure: 1, stopped_vehicle: 1, weather_hazard: 1 };
const OUT_WORDS = /\b(flock|checkpoint|check[- ]point|officer|cop|police (?:locat|track|trap)|speed trap|dui (?:stop|trap)|patrol (?:locat|track))/i;
function screenSource(src) {
  src = src || {}; const kind = String(src.kind || "");
  if (OUT_KINDS[kind]) return { allow: false, reason: "OUT_OF_BOUNDS_SOURCE", detail: OUT_KINDS[kind] + " are out. Nothing is built on them." };
  if (!IN_KINDS[kind]) return { allow: false, reason: "UNKNOWN_SOURCE", detail: "Only public scanner, public traffic and public road-agency broadcasts are allowed." };
  if (!SAFETY_USES[src.use]) return { allow: false, reason: "NOT_A_SAFETY_USE", detail: "Public broadcasts may only inform safety warnings." };
  return { allow: true, reason: "PUBLIC_SAFETY_SOURCE", detail: IN_KINDS[kind] };
}
// A warning built from a broadcast is dropped if its text is about tracking people or enforcement, even when the source kind looks public.
function screenWarning(w) {
  const s = screenSource(w && w.source); if (!s.allow) return s;
  if (OUT_WORDS.test(String((w && (w.text || w.title)) || ""))) return { allow: false, reason: "ENFORCEMENT_CONTENT", detail: "Warnings about police or enforcement locations are out." };
  return s;
}
module.exports = { IN_KINDS, OUT_KINDS, SAFETY_USES, screenSource, screenWarning };
