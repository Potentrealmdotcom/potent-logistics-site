const crypto = require("crypto"), fs = require("fs"), path = require("path");
process.env.WORLD_CODE_HASHES = "owner:" + crypto.createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",member:" + crypto.createHash("sha256").update("MEMBER-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const W = require("../netlify/functions/world-enter"), F = require("../netlify/functions/owner-bills"), L = require("../netlify/functions/lib/bills");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } }; const rd = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
let ROW = { owner_key: "owner", data: {} }, writes = [];
const fake = async (p, o) => { o = o || {};
  if (o.method === "PATCH") { ROW.data = o.body.data; writes.push("PATCH"); return { ok: true, data: null }; }
  if (o.method === "POST") { ROW = o.body; writes.push("POST"); return { ok: true, data: null }; }
  return { ok: true, data: ROW ? [ROW] : [] }; };
(async () => {
  const tk = async (c, ip) => JSON.parse((await W.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: c }) })).body).pass;
  const own = await tk("OWNER-TEST-1", "1.1.1.1"), mem = await tk("MEMBER-TEST-1", "1.1.1.2");
  const call = (m, t, body) => F.handler({ httpMethod: m, headers: t ? { authorization: "Bearer " + t } : {}, body: body && JSON.stringify(body) }, {}, { sb: fake });
  // owner only
  ok((await call("GET", "")).statusCode === 403, "no pass refused");
  ok((await call("GET", mem)).statusCode === 403, "member pass refused");
  ok((await call("POST", mem, { cards: [] })).statusCode === 403, "member cannot write");
  const r = await call("GET", own), d = JSON.parse(r.body);
  ok(r.statusCode === 200 && d.title === "Bills \u2014 Laura's cards" && d.saved === false, "title + seed shown before first save");
  // exactly Tony's six
  const c = d.cards; ok(c.length === 6, "six cards");
  const by = n => c.find(x => x.name === n) || {};
  ok(by("Children's Place").amountCents === 1293 && by("Children's Place").dueDay === 20 && by("Children's Place").approx, "Children's Place $12.93 around 20th");
  ok(by("Quicksilver").amountCents === 15000 && by("Quicksilver").dueDay === 9 && by("Quicksilver").approx, "Quicksilver $150 around 9th");
  ok(by("Apple Card").amountCents === 20300 && by("Apple Card").dueDay === 31 && /last day/.test(by("Apple Card").note), "Apple Card $203 last day (31)");
  ok(by("Hilton Honors").amountCents === 4000 && by("Hilton Honors").dueDay === 1 && by("Hilton Honors").approx, "Hilton $40 around 1st");
  ok(by("Discover").amountCents === 10900 && by("Discover").dueDay === 24 && /December 24th/.test(by("Discover").note), "Discover $109 Dec 24th");
  const bo = by("Bank of America"); ok(bo.amountCents === null && bo.dueDay === null && bo.nothingDue && !bo.waiting && bo.lastDay === 27 && bo.lastCents === 8800 && !bo.paid, "BofA: nothing due, last payment 27th $88");
  ok(by("Quicksilver").paidMonth === "2026-12", "Quicksilver seeded PAID for December");
  ok(L.pub(L.SEED, new Date("2026-12-17T12:00:00Z")).find(x => x.id === "quicksilver").paid === true, "paid in December");
  ok(L.pub(L.SEED, new Date("2027-01-17T12:00:00Z")).find(x => x.id === "quicksilver").paid === false, "PAID clears itself in January");
  ok(c.every(x => /^\/world\/bills-logos\/[a-z-]+\.png$/.test(x.logo)), "every seed card has a logo slot");
  // add / edit / flip / remove all go through save
  let list = JSON.parse(JSON.stringify(d.cards)); list.push({ name: "Target Card", dueDay: 15, amountCents: 2500, logo: "" });
  let s = JSON.parse((await call("POST", own, { cards: list })).body); ok(s.ok && s.cards.length === 7 && writes[0] === "PATCH", "add a card");
  const keep = ROW; ROW = null; const s0 = JSON.parse((await call("POST", own, { cards: [{ name: "Solo" }] })).body); ok(s0.ok && writes[1] === "POST" && ROW.owner_key === "owner", "creates the profile row if missing"); ROW = keep; writes.splice(1, 1);
  list = s.cards; list[0].amountCents = 2000; s = JSON.parse((await call("POST", own, { cards: list })).body); ok(s.cards[0].amountCents === 2000 && writes[1] === "PATCH", "edit an amount");
  list = s.cards; list[3].paidMonth = L.monthOf(); s = JSON.parse((await call("POST", own, { cards: list })).body); ok(s.cards[3].paid === true, "flip to PAID");
  list = s.cards; list[3].paidMonth = ""; s = JSON.parse((await call("POST", own, { cards: list })).body); ok(s.cards[3].paid === false, "flip back to NOT PAID");
  list = s.cards.filter(x => x.name !== "Target Card"); s = JSON.parse((await call("POST", own, { cards: list })).body); ok(s.cards.length === 6, "remove a card");
  const g = JSON.parse((await call("GET", own)).body); ok(g.saved === true && g.cards.length === 6, "saved list is what comes back");
  ok(Object.keys(ROW.data).includes("bills"), "stored under data.bills");
  // existing owner_profile data is kept
  ROW.data = { other: 1, bills: ROW.data.bills }; await call("POST", own, { cards: list }); ok(ROW.data.other === 1, "other profile data untouched");
  // bad input
  for (const bad of [[{ name: "" }], [{ name: "x", dueDay: 40 }], [{ name: "x", amountCents: -5 }], [{ name: "x", amountCents: 1.5 }], [{ name: "x", logo: "javascript:alert(1)" }], "no"]) ok((await call("POST", own, { cards: bad })).statusCode === 400, "rejects " + JSON.stringify(bad).slice(0, 40));
  ok(L.clean([{ name: "A" }, { name: "A" }]).cards[1].id === "a-2", "duplicate names get unique ids");
  ok(L.clean([{ name: "<b>x</b>" }]).cards[0].name === "bx/b", "angle brackets stripped from text");
  // wiring: owner-only button, page holds no bill data
  const wj = rd("world/world.js"); ok(/billsButton\(\); nexusButton\(\); wall\.tok/.test(wj) && !/membersButton\([^)]*\)[^;]*billsButton/.test(wj), "BILLS button only in the owner branch");
  const files = rd("world/bills.html") + rd("world/bills.js") + rd("world/bills.css");
  ok(!/Children|Quicksilver|Apple Card|Hilton|Discover|Bank of America|12\.93/.test(files), "no bill content in page files");
  ok(/noindex/.test(rd("world/bills.html")) && /Bills — Laura's cards/.test(rd("world/bills.html")), "noindex + section title");
  const css = rd("world/bills.css").toLowerCase(), hex = new Set((css.match(/#[0-9a-f]{3,6}\b/g) || []));
  ok([...hex].every(h => ["#ffff00", "#fff", "#000", "#070707", "#0a0a0a"].includes(h)), "palette: yellow/black/white (+ near-black fills) only: " + [...hex].join(","));
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
