// Low-minute reminder + per-person cost report (C21). No network.
process.env.AUTH_SECRET = "t"; process.env.SUPABASE_SERVICE_ROLE_KEY = "k"; process.env.ELEVATE_OWNER_EMAILS = "boss@gmail.com";
const assert = require("assert"); let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const make = require("./_mock.js");
const T = { elevate_usage: [] }; make(T, { unique: {}, defaults: {} });
const Bill = require("../netlify/functions/lib/elevate-billing.js");
delete process.env.ELEVATE_LOW_MINUTES;
ok(Bill.lowThreshold() === 10, "default threshold is 10 minutes");
ok(Bill.lowMinutes({ comped: true, total_left_s: null }).low === false, "owner / comped are never warned");
let l = Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 9 * 60, credits_left_s: 0 }); ok(l.low && l.left_minutes === 9 && /9 voice minutes left/.test(l.message), "9 minutes left -> warned");
ok(!Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 11 * 60, credits_left_s: 0 }).low, "11 left -> quiet");
l = Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 0, credits_left_s: 0 }); ok(l.low && l.out && /out of voice minutes/.test(l.message), "zero left -> out message");
l = Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 60, credits_left_s: 60 }); ok(/1 voice minute left/.test(l.message), "singular wording");
process.env.ELEVATE_LOW_MINUTES = "3"; ok(!Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 5 * 60, credits_left_s: 0 }).low && Bill.lowMinutes({ comped: false, subscribed: true, total_left_s: 3 * 60, credits_left_s: 0 }).low, "threshold is a setting"); delete process.env.ELEVATE_LOW_MINUTES;
(async () => {
  const now = Date.parse("2026-12-17T15:00:00Z"), iso = d => new Date(d).toISOString();
  T.elevate_usage.push({ ref: "a", owner_key: "a@x.com", state: "closed", started_at: iso(now - 3600e3), seconds: 61, from_included: 61, from_credit: 0 }, { ref: "b", owner_key: "a@x.com", state: "closed", started_at: iso(now - 40 * 86400e3), seconds: 600, from_included: 0, from_credit: 600 }, { ref: "c", owner_key: "b@x.com", state: "closed", started_at: iso(now - 7200e3), seconds: 120, from_included: 0, from_credit: 120 });
  let r = await Bill.costReport(now); ok(r.ok && r.people.length === 2 && r.cost_per_minute_cents === null && /not set/.test(r.cost_note), "cost is NOT guessed when no real rate is set");
  const a = r.people.find(p => p.owner === "a@x.com"); ok(a.month_minutes === 2 && a.total_minutes === 12 && a.from_plan_minutes === 2 && a.from_credit_minutes === 10 && a.month_cost_cents === null, "61s counts as 2 minutes; old call is not in this month");
  process.env.ELEVATE_COST_PER_MIN_CENTS = "4"; r = await Bill.costReport(now); ok(r.people.find(p => p.owner === "a@x.com").month_cost_cents === 8 && r.total_month_minutes === 4, "cost shown only from the owner's real rate");
  ok(/low: Bill\.lowMinutes\(st\)/.test(require("fs").readFileSync(__dirname + "/../netlify/functions/elevate-api.js", "utf8")) && /o_cost_report/.test(require("fs").readFileSync(__dirname + "/../netlify/functions/elevate-api.js", "utf8")), "wired into the billing status and owner-only action");
  console.log("elevate-low-cost:", n, "passed");
})();
