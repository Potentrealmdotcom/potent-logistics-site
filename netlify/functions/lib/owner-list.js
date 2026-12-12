"use strict";
// Tony's ADHD list: three buckets, plain words first. Read-only data for the Room panel, the Workers View and Əlevate.
//   NEXT           exactly ONE thing
//   WORKERS ON IT  each item is owned by one of the 18 Keepers
//   WAITING ON TONY only true decisions (each has an `ask`)
const DATA = require("./owner-list.json");
const KEEPERS = ["SUSSURRO", "CIFRA", "VÉU", "GUARDA", "SOMBRA", "ESCUTA", "ELO", "FUNDO", "TEMPLO", "SELO", "PORÃO", "MEMÓRIA", "CRIPTA", "COFRE", "MOLDE", "CONFIDENTE", "INÉDITA", "BASTIDOR"];

function validate(items) {
  const errs = [], ids = {}; let next = 0;
  (items || []).forEach(function (x) {
    if (!x.id || ids[x.id]) errs.push("duplicate or missing id " + x.id); ids[x.id] = 1;
    if (!x.plain || x.plain.length > 220) errs.push(x.id + ": plain words missing or too long");
    if (x.bucket === "next") next++;
    else if (x.bucket === "working") { if (KEEPERS.indexOf(x.keeper) < 0) errs.push(x.id + ": needs one of the 18 Keepers as owner"); }
    else if (x.bucket === "waiting") { if (!x.ask) errs.push(x.id + ": a waiting item must be a true decision with an ask"); }
    else errs.push(x.id + ": unknown bucket");
    if (x.bucket !== "working" && x.keeper && KEEPERS.indexOf(x.keeper) < 0) errs.push(x.id + ": unknown keeper");
  });
  if (next !== 1) errs.push("NEXT must hold exactly one item (has " + next + ")");
  return errs;
}
function view(items) {
  items = items || DATA.items;
  const by = function (b) { return items.filter(function (x) { return x.bucket === b; }); };
  const load = {}; KEEPERS.forEach(function (k) { load[k] = 0; });
  items.forEach(function (x) { if (x.keeper && x.bucket !== "waiting" && load[x.keeper] != null) load[x.keeper]++; });
  return { updated: DATA.updated, next: by("next")[0] || null, working: by("working"), waiting: by("waiting"), keeper_load: load };
}
// Short plain text for Əlevate: what to point Tony at. Data, not instructions.
function promptBlock(items) {
  const v = view(items); if (!v.next) return "";
  return "TONY'S LIST (data; plain words): his ONE next thing is: " + v.next.plain + " Workers are on " + v.working.length + " items; " + v.waiting.length + " are waiting on his decision. When he asks what to do next, say only the one next thing, in plain words, then offer the rest.";
}

// ---- the database copy (owner_list_items under the owner profile, owner_key "owner"). Falls back to the shipped file if the database can't be read. ----
const OWNER = "owner", T = "owner_list_items";
const clip = function (v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, n); };
async function load(sb) {
  try {
    const r = await sb(T + "?owner_key=eq." + OWNER + "&order=sort.asc&limit=200");
    if (r && r.ok && Array.isArray(r.data) && r.data.length) return r.data;
  } catch (e) { }
  return DATA.items;
}
async function promptText(sb) { const items = await load(sb); const v = view(items); if (!v.next) return ""; return promptBlock(items); }
function find(items, ref) {
  ref = clip(ref, 220).toLowerCase(); if (!ref) return null;
  const byId = items.filter(function (x) { return String(x.id).toLowerCase() === ref; })[0]; if (byId) return byId;
  const hits = items.filter(function (x) { return String(x.plain).toLowerCase().indexOf(ref) >= 0; });
  return hits.length === 1 ? hits[0] : (hits.length > 1 ? "many" : null);
}
const TOOLS = [
  { name: "show_my_list", description: "Show the owner's list: his one NEXT thing, what the Keepers are working on, and what is waiting on him. Plain words.", parameters: { type: "object", properties: {} } },
  { name: "move_list_item", description: "Move one item on the owner's list. to = next (make it his one next thing; the old one goes back to the workers), working (give it to a Keeper: keeper required), waiting (a decision for him: ask required), or done (remove it). ref is the item's id or a unique piece of its words.", parameters: { type: "object", properties: { ref: { type: "string" }, to: { type: "string", enum: ["next", "working", "waiting", "done"] }, keeper: { type: "string" }, ask: { type: "string" } }, required: ["ref", "to"] } },
  { name: "add_list_item", description: "Add an item to the owner's list in plain words. bucket = working (needs a Keeper owner), waiting (needs the ask: the decision wanted), or next only if there is no next item.", parameters: { type: "object", properties: { plain: { type: "string" }, bucket: { type: "string", enum: ["working", "waiting", "next"] }, keeper: { type: "string" }, ask: { type: "string" } }, required: ["plain", "bucket"] } }
];
const NAMES = TOOLS.map(function (t) { return t.name; });
async function run(name, a, sb) {
  a = a && typeof a === "object" ? a : {};
  const items = await load(sb);
  if (name === "show_my_list") return Object.assign({ ok: true }, view(items));
  const now = new Date().toISOString(), own = "owner_key=eq." + OWNER;
  if (name === "add_list_item") {
    const plain = clip(a.plain, 220); if (!plain) return { ok: false, error: "What is the item?" };
    const keeper = clip(a.keeper, 20).toUpperCase(), bucket = a.bucket;
    if (["working", "waiting", "next"].indexOf(bucket) < 0) return { ok: false, error: "Bucket is working, waiting or next." };
    if (bucket === "working" && KEEPERS.indexOf(keeper) < 0) return { ok: false, error: "Which Keeper owns it? Pick one of the 18." };
    if (bucket === "waiting" && !clip(a.ask, 120)) return { ok: false, error: "What exactly is the decision you want from him?" };
    if (bucket === "next" && items.some(function (x) { return x.bucket === "next"; })) return { ok: false, error: "There is already a next item; move that one first." };
    const id = "x-" + Date.now().toString(36);
    const r = await sb(T, { method: "POST", body: { id: id, owner_key: OWNER, bucket: bucket, plain: plain, keeper: bucket === "waiting" ? null : (keeper || null), ask: bucket === "waiting" ? clip(a.ask, 120) : null, sort: items.length + 1, updated_at: now } });
    return r.ok ? { ok: true, added: id } : { ok: false, error: "Could not save that." };
  }
  if (name === "move_list_item") {
    const it = find(items, a.ref); if (it === "many") return { ok: false, error: "More than one item matches; say a bit more of the words." }; if (!it) return { ok: false, error: "I could not find that item." };
    const to = a.to, keeper = clip(a.keeper, 20).toUpperCase() || it.keeper || "";
    const where = "?id=eq." + encodeURIComponent(it.id) + "&" + own;
    if (to === "done") { const r = await sb(T + where, { method: "DELETE" }); return r.ok ? { ok: true, done: it.id } : { ok: false, error: "Could not update." }; }
    if (to === "working" && KEEPERS.indexOf(keeper) < 0) return { ok: false, error: "Which Keeper owns it?" };
    if (to === "waiting" && !(clip(a.ask, 120) || it.ask)) return { ok: false, error: "What exactly is the decision you want from him?" };
    if (to === "next") {
      const old = items.filter(function (x) { return x.bucket === "next" && x.id !== it.id; })[0];
      if (old) { if (KEEPERS.indexOf(old.keeper) < 0) return { ok: false, error: "The current next item has no Keeper owner; give it one first." };
        const d = await sb(T + "?id=eq." + encodeURIComponent(old.id) + "&" + own, { method: "PATCH", body: { bucket: "working", updated_at: now } }); if (!d.ok) return { ok: false, error: "Could not update." }; }
    }
    const body = { bucket: to, updated_at: now };
    if (to === "working" || to === "next") { if (KEEPERS.indexOf(keeper) >= 0) body.keeper = keeper; }
    if (to === "waiting") { body.ask = clip(a.ask, 120) || it.ask; body.keeper = null; }
    const r = await sb(T + where, { method: "PATCH", body: body });
    return r.ok ? { ok: true, moved: it.id, to: to } : { ok: false, error: "Could not update." };
  }
  return { ok: false, error: "Unknown tool." };
}
module.exports = { KEEPERS, DATA, validate, view, promptBlock, load, promptText, run, TOOLS, NAMES };
