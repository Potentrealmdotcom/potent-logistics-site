process.env.WORLD_CODE_HASHES = "owner:" + require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex"); process.env.WORLD_SESSION_SECRET = "s3cret-test";
const P = require("../netlify/functions/noir-public"), A = require("../netlify/functions/noir-admin"), SV = require("../netlify/functions/lib/noir-survey"), W = require("../netlify/functions/world-enter");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const NOW = "2026-12-16T15:00:00Z", t = { noir_tip_survey: [], noir_tip_uber: [] };
const sb = async (path, o) => { o = o || {}; const m = o.method || "GET", tb = path.split("?")[0]; if (!t[tb]) return { ok: false, status: 404 };
  if (m === "GET") return { ok: true, data: t[tb] }; if (m === "POST") { t[tb].push(o.body); return { ok: true }; }
  if (m === "PATCH") { const d = /shift_day=eq\.([^&]+)/.exec(path)[1], r = t[tb].filter(x => x.shift_day === d); r.forEach(x => Object.assign(x, o.body)); return { ok: true, data: r }; } };
const post = (b) => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(b) }, {}, { sb, now: NOW, noLimit: true });
(async () => {
  const g = JSON.parse((await P.handler({ httpMethod: "GET", headers: {} }, {}, { sb })).body);
  ok(g.survey && /Answer only if you want to/.test(g.survey.intro) && g.survey.questions.length >= 3, "catalogue carries the voluntary first line and the rotating questions");
  ok(!/potent|jarvis/i.test(JSON.stringify(g.survey)), "no Potent / Jarvis wording on the passenger side");
  let r = await post({ action: "survey", ride: "abcd1234", method: "app", appAmount: 5, name: "Sam", phone: "404", email: "a@b.c", contact: { name: "x" } });
  ok(r.statusCode === 200, "an in-app answer saves");
  const row = t.noir_tip_survey[0]; const keys = Object.keys(row).sort().join(",");
  ok(keys === "app_amount,app_band,cash_amount,cash_band,q_answer,q_id,ride_token,shift_day,tip_method", "only the whitelisted anonymous columns are stored; keys: " + keys);
  ok(!/Sam|404|a@b/.test(JSON.stringify(row)), "name / phone / email sent in the request are never stored");
  ok(row.shift_day === "2026-12-16", "shift day is the Eastern calendar day");
  ok((await post({ action: "survey", ride: "x" })).statusCode === 422 && (await post({ action: "survey", ride: "abcd1234", method: "bogus" })).statusCode === 422 && (await post({ action: "survey", ride: "abcd1234", method: "app", appAmount: 9999 })).statusCode === 422, "bad token / unknown answer / silly amount are refused");
  await post({ action: "survey", ride: "efgh5678", method: "both", appBand: "5to10", cashAmount: 3, q: "advance", qa: "prepaid" });
  await post({ action: "survey", ride: "ijkl9012", method: "cash", appAmount: 20, cashBand: "2to5" });
  ok(t.noir_tip_survey[2].app_amount === null, "a cash-only answer drops any in-app amount");
  await post({ action: "survey", ride: "mnop3456", method: "rather_not" });
  const tl = SV.tally(t.noir_tip_survey, [{ shift_day: "2026-12-16", uber_tip_total: 4 }])[0];
  ok(tl.rides === 4 && tl.answered === 4 && tl.appExact === 5 && tl.appReportedAtLeast === 10 && tl.cashExact === 3 && tl.uberTotal === 4 && tl.gap === 6, "tally: exact + range floors, Uber total beside it, gap = 6: " + JSON.stringify(tl));
  const off = await P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify({ action: "survey", ride: "abcd1234", method: "app" }) }, {}, { sb: async () => ({ ok: false }), now: NOW, noLimit: true });
  ok(off.statusCode === 503 && JSON.parse(off.body).stored === false, "tables not applied: says plainly nothing was stored");
  // admin
  const tokn = W.issuePass ? null : null;
  const ownerPass = require("../netlify/functions/world-enter").handler; const e = await ownerPass({ httpMethod: "POST", headers: {}, body: JSON.stringify({ code: "OWNER-TEST-1" }) }); const tk = JSON.parse(e.body).pass;
  const ad = (m, b) => A.handler({ httpMethod: m, headers: { authorization: "Bearer " + tk }, body: b ? JSON.stringify(b) : undefined }, {}, { sb });
  let a = JSON.parse((await ad("GET")).body); ok(a.tipSurvey && a.tipSurvey.days[0].day === "2026-12-16", "admin GET returns the survey tally");
  ok((await ad("POST", { action: "uberTips", day: "2026-12-16", total: 2.5 })).statusCode === 200 && t.noir_tip_uber.find(x => x.shift_day === "2026-12-16").uber_tip_total === 2.5, "Tony's Uber total updates the day");
  ok((await ad("POST", { action: "uberTips", day: "nope", total: 1 })).statusCode === 422, "bad day refused");
  ok((await A.handler({ httpMethod: "GET", headers: {} }, {}, { sb })).statusCode === 403, "admin tally is owner only");
  console.log("noir-survey: " + (fail ? "FAIL" : "PASS") + " (" + pass + ")"); process.exit(fail ? 1 : 0);
})();
