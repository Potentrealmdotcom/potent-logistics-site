// Run: node tests/roadready.test.js
// ROAD-READY checklist (Tony, Dec 11 2026): six plain steps for a new truck owner, saved per company.
process.env.AUTH_SECRET = "test-secret"; process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
const assert = require("assert"), fs = require("fs"), vm = require("vm"), crypto = require("crypto"); let n = 0; const ok = (c, m) => { assert(c, m); console.log("ok -", m); n++; };
const RR = require("../netlify/functions/lib/roadready.js");
const src = fs.readFileSync(__dirname + "/../app.js", "utf8");
const m = src.match(/var ROAD_READY_ITEMS = \[[\s\S]*?\n\];/); ok(!!m, "the checklist is in the app");
const ctx = {}; vm.createContext(ctx); vm.runInContext(m[0], ctx); const ITEMS = ctx.ROAD_READY_ITEMS;

ok(ITEMS.length === 6, "exactly Tony's six items");
const order = ["state", "insurance", "storage", "eld", "logbook", "registration"];
ok(ITEMS.map((x) => x.id).join() === order.map((k) => "rr_" + k).join(), "in Tony's order: GA vs out-of-state, insurance, storage, ELD, paper log book, registration/GVWR");
ok(ITEMS.map((x) => x.id).join() === RR.KEYS.join(), "the words and the server save keys are the same list");
ok(ITEMS.every((x) => x.title && x.plain && x.steps.length >= 2 && x.steps.length <= 3 && x.steps.every((s) => s.length < 330)), "each item is short: a title, one plain line, 2-3 short steps (not a lecture)");
const all = JSON.stringify(ITEMS);
ok(/GIMC/.test(all) && /MC number/.test(all) && /USDOT/.test(all), "item 1 names GIMC (in-state) and the MC number (out of state)");
ok(/150 air-miles/.test(all) && /ELD/.test(all), "the ELD item uses the 150 mile line");
ok(/10,001/.test(all) && /door/.test(all), "registration item: GVWR from the door sticker, 10,001 lbs line");
ok(ITEMS.every((x) => x.links.every((l) => /^https:\/\/(www\.gamccd\.net|www\.fmcsa\.dot\.gov|eld\.fmcsa\.dot\.gov)\//.test(l[1]))), "every outside link is an official GA or FMCSA address");
ok(!/blessed/i.test(all), "house wording rule holds");

// the tab is wired for company owners, not blocked like the POTENT-only course
ok(/tab === "roadready" && React\.createElement\(RoadReady/.test(src) && /\["roadready", "[^"]*Road-Ready"\]/.test(src), "tab is registered and renders the component");
const block = src.match(/var BLOCK = \[([^\]]*)\]/)[1]; ok(!/"roadready"/.test(block) && /"carriercourse"/.test(block), "company owners get Road-Ready (the POTENT-only course stays blocked)");
const tpl = src.match(/\{ id: "potent", name: "POTENT"[^\n]*/)[0]; ok(/"roadready"/.test(tpl), "the owner template carries it, so every company owner inherits it");

// the save path: owner ticks save per company, anything else is refused
const org = { id: "org-1", name: "My Trucking Company (change me)", setup_done: {} };
global.fetch = async (url, o) => {
  const u = String(url), body = o && o.body ? JSON.parse(o.body) : null;
  if (/\/organizations\?id=eq\.org-1/.test(u) && (!o || !o.method || o.method === "GET")) return { ok: true, status: 200, text: async () => JSON.stringify([org]), json: async () => [org] };
  if (/\/organizations\?id=eq\.org-1/.test(u) && o.method === "PATCH") { Object.assign(org, body); return { ok: true, status: 204, text: async () => "", json: async () => ({}) }; }
  const empty = []; return { ok: true, status: 200, text: async () => JSON.stringify(empty), json: async () => empty };
};
const A = require("../netlify/functions/auth.js");
const sign = (p) => { const b = Buffer.from(JSON.stringify(p)).toString("base64url"); return b + "." + crypto.createHmac("sha256", "test-secret").update(b).digest("base64url"); };
const call = async (role, action, extra) => { const r = await A.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(Object.assign({ action, token: sign({ role, orgId: "org-1", id: "u1", exp: Date.now() + 3600e3 }) }, extra || {})) }); return { s: r.statusCode, b: JSON.parse(r.body) }; };
(async () => {
  let r = await call("owner", "setupmark", { key: "rr_eld", done: true });
  ok(r.s === 200 && r.b.ok && org.setup_done.rr_eld === true, "the owner ticks a Road-Ready step and it is saved on that company");
  r = await call("owner", "setupstatus"); ok(r.s === 200 && r.b.manual && r.b.manual.rr_eld === true, "the status read-back returns the saved ticks");
  r = await call("owner", "setupmark", { key: "rr_eld", done: false }); ok(r.b.ok && org.setup_done.rr_eld === false, "unticking saves too");
  r = await call("owner", "setupmark", { key: "rr_made_up", done: true }); ok(r.s === 400, "a made-up step is refused");
  r = await call("driver", "setupmark", { key: "rr_eld", done: true }); ok(r.s === 403 && org.setup_done.rr_eld === false, "only the company owner can tick (a driver is refused)");
  console.log("\nPASS: " + n + " assertions");
})().catch((e) => { console.log("FAIL:", e.message); process.exit(1); });
