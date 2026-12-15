// NOIR Passenger Mode: the cabin catalogue, the locked concierge prices, and the pre-arrival setup that rides with a booking.
// Choices ride in the booking notes behind a [CABIN SETUP] tag (same pattern as the ride lanes), so no schema change is needed.
// LOCKED by Tony: water $2, fragrance $3, fresh-air stop $5, occasion setup $15. Membership tiers and fares are NOT here: they await his marks (C-7).
// LOCKED rule: a face is used for recognising a new or returning passenger ONLY. Mood is chosen by the passenger by tap. Nothing reads a mood from a face.
"use strict";
const ADDONS = { water: { label: "Water", price: 2 }, fragrance: { label: "Fragrance", price: 3 }, freshair: { label: "Fresh-air stop", price: 5 }, occasion: { label: "Occasion setup", price: 15 } };
const MOODS = { calm: "Calm", warm: "Warm", night: "Night out", focus: "Focus", celebrate: "Celebrate", dark: "Dark and low" };
const SCENTS = { none: "No scent", clean: "Clean linen", wood: "Warm wood", citrus: "Citrus", floral: "Soft floral" };
const TALK = { notalk: "NO-TALK: quiet, driver speaks only if you do", topics: "Talk topics welcome", chat: "Conversation welcome" };
const MUSIC = { none: "No music", soft: "Soft music", passenger: "I will pick (Spotify join by QR, driver keeps master volume)" };
const AIR = { cool: "Cool", warm: "Warm", neutral: "No preference" };
const DISCLOSURE_420 = "420-friendly service. NOIR is a 420-friendly ride service, and these cars can carry the smell of marijuana. That is disclosed here, up front, before you book. There are no refunds for marijuana smell.";
function cl(t, n) { return String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 120); }
function catalogue() { return { addons: ADDONS, moods: MOODS, scents: SCENTS, talk: TALK, music: MUSIC, air: AIR, disclosure420: DISCLOSURE_420 }; }
// Returns { ok, cabin (clean), errors }. Unknown keys are refused, never guessed.
function validateCabin(c) {
  if (c == null || (typeof c === "object" && !Object.keys(c).length)) return { ok: true, cabin: null, errors: [] };
  if (typeof c !== "object" || Array.isArray(c)) return { ok: false, cabin: null, errors: ["Cabin setup is not readable."] };
  const errs = [], out = {};
  function pick(key, table, label) { if (c[key] == null || c[key] === "") return; if (!Object.prototype.hasOwnProperty.call(table, c[key])) errs.push(label + ": pick one from the list."); else out[key] = c[key]; }
  pick("mood", MOODS, "Mood"); pick("scent", SCENTS, "Scent"); pick("talk", TALK, "Talk"); pick("music", MUSIC, "Music"); pick("air", AIR, "Cabin air");
  if (c.addons != null) {
    if (!Array.isArray(c.addons)) errs.push("Add-ons are not readable."); else {
      const seen = {}; c.addons.forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(ADDONS, k)) errs.push("Unknown add-on."); else seen[k] = 1; });
      out.addons = Object.keys(seen);
    }
  }
  if (c.occasion != null && cl(c.occasion, 80)) out.occasion = cl(c.occasion, 80);
  if (out.addons && out.addons.indexOf("occasion") >= 0 && !out.occasion) errs.push("Tell us the occasion for the occasion setup.");
  if (errs.length) return { ok: false, cabin: null, errors: errs };
  return { ok: true, cabin: Object.keys(out).length ? out : null, errors: [] };
}
function addonsTotal(list) { return (list || []).reduce(function (s, k) { return s + (ADDONS[k] ? ADDONS[k].price : 0); }, 0); }
function cabinNotes(cabin) {
  if (!cabin) return "";
  const o = ["[CABIN SETUP] Set before the door opens"];
  if (cabin.mood) o.push("Mood: " + MOODS[cabin.mood]); if (cabin.scent) o.push("Scent: " + SCENTS[cabin.scent]);
  if (cabin.air) o.push("Air: " + AIR[cabin.air]); if (cabin.talk) o.push(TALK[cabin.talk]); if (cabin.music) o.push(MUSIC[cabin.music]);
  if (cabin.addons && cabin.addons.length) o.push("Add-ons: " + cabin.addons.map(function (k) { return ADDONS[k].label + " $" + ADDONS[k].price; }).join(", ") + " (total $" + addonsTotal(cabin.addons) + ", settled with a person, not charged here)");
  if (cabin.occasion) o.push("Occasion: " + cabin.occasion);
  return o.join(" | ");
}
// Joins ride notes and cabin lines, never exceeding the stored length.
function withCabin(notes, cabin) { const c = cabinNotes(cabin); return c ? ((notes ? notes + " || " : "") + c).slice(0, 900) : (notes || ""); }
module.exports = { ADDONS, MOODS, SCENTS, TALK, MUSIC, AIR, DISCLOSURE_420, catalogue, validateCabin, addonsTotal, cabinNotes, withCabin };
