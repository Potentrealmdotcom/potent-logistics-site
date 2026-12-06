const crypto = require("crypto");
process.env.WORLD_CODE_HASHES = "owner:" + crypto.createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",preview:" + crypto.createHash("sha256").update("PREVIEW-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test"; process.env.STRIPE_SECRET_KEY = "sk_test_x";
const E = require("../netlify/functions/world-enter"), M = require("../netlify/functions/world-money");
let pass = 0, fail = 0; const ok = function (c, m) { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const ev = function (tok, m) { return { httpMethod: m || "GET", headers: { authorization: "Bearer " + tok } }; };
(async function () {
  const tokOf = async function (code, ip) { return JSON.parse((await E.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: code }) })).body).pass; };
  const owner = await tokOf("OWNER-TEST-1", "1.1.1.1"), prev = await tokOf("PREVIEW-TEST-1", "1.1.1.2");
  // Dec 5 2026 21:00 UTC = 16:00 EST (UTC-5). ET midnight = 05:00 UTC.
  const now = new Date("2026-12-05T21:00:00Z"); const d = M._etDayStart(now);
  ok(d.startMs === Date.parse("2026-12-05T05:00:00Z") && d.day === "2026-12-05", "ET day start in winter");
  ok(M._etDayStart(new Date("2026-07-05T03:00:00Z")).startMs === Date.parse("2026-07-04T04:00:00Z"), "ET day start in summer (EDT), 03:00Z is still the 4th");
  const base = Date.parse("2026-12-05T05:00:00Z") / 1000;
  const rows = [{ paid: true, status: "succeeded", amount: 10000, amount_refunded: 0, created: base + 60 }, { paid: true, status: "succeeded", amount: 5000, amount_refunded: 2000, created: base + 3600 * 15 },
    { paid: false, status: "failed", amount: 99999, amount_refunded: 0, created: base + 5 }, { paid: true, status: "succeeded", amount: 700, amount_refunded: 700, created: base + 9 }];
  let seen = null;
  const stripe = { charges: { list: function (q) { seen = q; return { autoPagingEach: async function (fn) { for (const r of rows) { if (fn(r) === false) break; } } }; } } };
  const r = await M.handler(ev(owner), {}, { stripe: stripe, now: now }); const j = JSON.parse(r.body);
  ok(r.statusCode === 200 && j.cents === 13000 && j.count === 2, "sums paid charges net of refunds, skips failed + fully refunded (got " + j.cents + ")");
  ok(j.hours[0] === 10000 && j.hours[15] === 3000, "hourly buckets");
  ok(seen.created.gte === base, "asks Stripe from ET midnight");
  ok((await M.handler(ev(prev), {}, { stripe: stripe, now: now })).statusCode === 401, "preview pass cannot see the money");
  ok((await M.handler(ev("bad"), {}, {})).statusCode === 401, "no pass refused");
  ok((await M.handler(ev(owner, "POST"), {}, {})).statusCode === 405, "GET only");
  ok((await M.handler(ev(owner), {}, { stripe: { charges: { list: function () { throw new Error("x"); } } }, now: now })).statusCode === 503, "stripe error -> bare 503");
  delete process.env.STRIPE_SECRET_KEY; ok((await M.handler(ev(owner), {}, {})).statusCode === 503, "no key -> 503 (empty state)");
  console.log(fail ? "FAILED " + fail : "world-money: all " + pass + " passed"); process.exit(fail ? 1 : 0);
})();
