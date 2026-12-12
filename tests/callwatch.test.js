// Run: node tests/callwatch.test.js
// CALLER SAFETY NET (Dec 10 2026): 10 minutes after a call to the Əlevate line ends with no response from Tony, Əlevate phones him.
process.env.TWILIO_ACCOUNT_SID = "ACtest"; process.env.TWILIO_AUTH_TOKEN = "tok"; process.env.CALLWATCH_WEBHOOK_URL = "https://hooks.test/cw";
const assert = require("assert"); let n = 0; const ok = (c, m) => { assert(c, m); console.log("ok -", m); n++; };
const W = require("../netlify/functions/lib/callwatch.js");
const TW = require("../netlify/functions/lib/voice/adapters/twilio");
const H = require("../netlify/functions/elevate-callwatch.js");
const T0 = Date.parse("2026-12-10T21:00:00Z"), MIN = 60000;
const sess = (o) => Object.assign({ id: "11111111-1111-4111-8111-111111111111", org_id: "o1", direction: "inbound", to_number: "+19129142166", from_number: "+17705550100", state: "ended", seconds: 90, started_at: new Date(T0).toISOString(), ended_at: new Date(T0 + 90000).toISOString(), outcome: "callback", summary: null, intake: { customer_name: "Dana Ortiz", company: "Ortiz Tile" } }, o || {});

// describe + her words
const d1 = W.describe(sess(), [{ name: "Dana Ortiz", phone: "+17705550100", reason: "Needs 40 pallets moved to Savannah Friday", status: "open" }]);
ok(d1.name === "Dana Ortiz" && d1.what.indexOf("40 pallets") > 0 && d1.number === "+17705550100", "describe: who, what, number from the stored call");
ok(W.describe(sess({ intake: {} }), []).what === "the call ended as: callback", "describe: falls back to the outcome, never invents");
ok(W.describe(sess({ intake: {}, outcome: "info_only" }), []).what === "", "describe: nothing known = empty, said as missing");
const sp = W.speech(d1);
ok(/Hi Tony, it's Əlevate/.test(sp) && /Dana Ortiz from Ortiz Tile/.test(sp) && /10 minutes/.test(sp) && /press 1/.test(sp), "her words: warm, names the caller, says 10 minutes, offers press 1");
ok(/didn't leave me any details/.test(W.speech(W.describe(sess({ intake: {}, outcome: "info_only" }), []))), "her words: says plainly when there were no details");
const tw = W.twimlAlert(Object.assign({}, d1, { what: "<script>x</script> & more" }), "https://hooks.test/cw?a=key&s=1");
ok(tw.indexOf("<script>") < 0 && /&lt;script&gt;/.test(tw) && /say-as interpret-as="telephone">770 555 0100/.test(tw) && /<Gather input="dtmf" numDigits="1"/.test(tw) && /<Redirect/.test(tw), "twiml: caller words are escaped, number is read as a phone number, Gather then Redirect");
ok(/Dana Ortiz/.test(W.smsBody(d1)) && /\(770\) 555-0100/.test(W.smsBody(d1)) && W.smsBody(d1).length < 320, "text: who, what, number, short");

// which calls are watched
const own = W.last10; const OWN = ["4704531616", "9129142166"];
ok(W.watchable(sess(), "+19129142166", OWN), "a normal inbound call to the Əlevate line is watched");
ok(!W.watchable(sess({ from_number: "+14704531616" }), "+19129142166", OWN), "Tony calling his own line is not a waiting caller");
ok(!W.watchable(sess({ to_number: "+17705550999" }), "+19129142166", OWN), "calls to any other number are not watched");
ok(!W.watchable(sess({ direction: "outbound" }), "+19129142166", OWN) && !W.watchable(sess({ state: "rejected" }), "+19129142166", OWN) && !W.watchable(sess({ seconds: 0 }), "+19129142166", OWN) && !W.watchable(sess({ ended_at: null }), "+19129142166", OWN), "outbound, rejected, zero-second and unfinished calls are not watched");
ok(W.isDue(sess(), T0 + 90000 + 10 * MIN, 10) && !W.isDue(sess(), T0 + 90000 + 10 * MIN - 1, 10), "due exactly 10 minutes after the call ENDS");

// the sweep, with a pretend world
function world(o) {
  o = o || {}; const w = { now: T0, sessions: [sess()], ev: new Set(), items: {}, cbs: [], contacted: false, booking: false, calls: [], texts: [], dropped: [], callOk: true, floor: T0 - 3600e3, claimLost: false, askedIgnoreTexts: null };
  Object.assign(w, o);
  w.d = {
    now: () => w.now, floor: async () => w.floor, sessions: async (since) => w.sessions.filter((x) => new Date(x.ended_at) >= new Date(since)), events: async () => new Set(w.ev), callbacks: async () => w.cbs,
    hasBooking: async () => w.booking, claim: async (s, k) => { if (w.claimLost && /:try/.test(k)) return false; if (w.ev.has(k)) return false; w.ev.add(k); return true; },
    addItem: async (x) => { w.items[x.id] = x; return { ok: true }; }, item: async (id) => w.items[id] || null, dropItem: async (id) => { delete w.items[id]; w.dropped.push(id); },
    contacted: async (s, to, ign) => { w.askedIgnoreTexts = ign; return w.contacted; }, call: async () => { w.calls.push(1); return w.callOk ? { ok: true, sid: "CA1" } : { ok: false }; }, text: async (to, b) => { w.texts.push([to, b]); }
  };
  return w;
}
(async () => {
  let w = world(); w.now = T0 + 90000 + 5 * MIN; let r = await W.sweep(w.d);
  ok(r.listed === 1 && w.items["call-11111111"] && /^Call back Dana Ortiz/.test(w.items["call-11111111"].text) && w.calls.length === 0, "5 minutes in: a callback item is on Tony's list, no call yet");
  w.now = T0 + 90000 + 10 * MIN; r = await W.sweep(w.d);
  ok(r.called === 1 && w.calls.length === 1, "10 minutes after the call ended with no response: Əlevate calls Tony");
  r = await W.sweep(w.d); await W.sweep(w.d);
  ok(w.calls.length === 1, "once per call: later sweeps never call again");

  w = world(); w.now = T0 + 90000 + 4 * MIN; await W.sweep(w.d); delete w.items["call-11111111"]; w.now = T0 + 90000 + 11 * MIN; r = await W.sweep(w.d);
  ok(w.calls.length === 0 && r.handled === 1, "he marked it handled in his list (item deleted): no call");

  w = world({ cbs: [{ name: "Dana", phone: "+17705550100", reason: "x", status: "done" }] }); w.now = T0 + 90000 + 11 * MIN; r = await W.sweep(w.d);
  ok(w.calls.length === 0 && r.handled === 1 && w.dropped.length === 1, "the saved callback was marked done: no call, and the list item is cleaned up");

  w = world({ contacted: true }); w.now = T0 + 90000 + 11 * MIN; r = await W.sweep(w.d);
  ok(w.calls.length === 0 && r.handled === 1, "he called or texted the caller back from our numbers: no call");
  w = world({ booking: true }); w.now = T0 + 90000 + 11 * MIN; await W.sweep(w.d);
  ok(w.askedIgnoreTexts === true, "on a booked call, automatic confirmation texts are not counted as Tony responding");

  w = world({ floor: T0 + 3600e3 }); w.now = T0 + 90000 + 30 * MIN; r = await W.sweep(w.d);
  ok(r.checked === 0 && w.calls.length === 0, "calls that ended before the rule went live are ignored");
  w = world({ sessions: [] }); w.now = T0 + 90000 + 30 * MIN; r = await W.sweep(w.d);
  ok(r.checked === 0 && w.calls.length === 0, "no calls to watch: nothing happens");

  w = world({ sessions: [sess({ from_number: "+14704531616" })] }); w.now = T0 + 90000 + 30 * MIN; await W.sweep(w.d);
  ok(w.calls.length === 0 && Object.keys(w.items).length === 0, "Tony's own calls never trigger the net or touch his list");

  w = world({ claimLost: true }); w.now = T0 + 90000 + 11 * MIN; await W.sweep(w.d);
  ok(w.calls.length === 0, "two runs at once: only the one that wins the claim places the call");

  w = world({ callOk: false }); w.now = T0 + 90000 + 11 * MIN;
  await W.sweep(w.d); await W.sweep(w.d); await W.sweep(w.d); ok(w.calls.length === 3 && w.texts.length === 0, "the call fails: it tries again next minute, up to 3 times");
  await W.sweep(w.d); await W.sweep(w.d); ok(w.calls.length === 3 && w.texts.length === 1 && w.texts[0][0] === "+14704531616", "after 3 failed tries it texts Tony once and stops");

  // the webhook (Twilio signed requests only)
  const URL = "https://hooks.test/cw";
  const sid = sess().id, form = (o) => Object.keys(o || {}).map((k) => k + "=" + encodeURIComponent(o[k])).join("&");
  const sign = (qs, params) => TW.signature("tok", URL + "?" + qs, params);
  const mk = (qsObj, params, headers) => { const qs = Object.keys(qsObj).map((k) => k + "=" + encodeURIComponent(qsObj[k])).join("&"); return { httpMethod: "POST", queryStringParameters: qsObj, body: form(params), headers: headers || { "x-twilio-signature": sign(qs, params || {}) } }; };
  let sbCalls = []; const sb = async (p, o) => { sbCalls.push(p + (o && o.method ? " " + o.method : "")); if (/^voice_sessions/.test(p)) return { ok: true, data: [sess()] }; if (/^voice_callbacks/.test(p)) return { ok: true, data: [] }; return { ok: true, data: [] }; };
  let claims = [], texts = []; const deps = { sb, claim: async (s, k) => { if (claims.indexOf(k) >= 0) return false; claims.push(k); return true; }, text: async (to, b) => { texts.push([to, b]); } };
  let res = await H.handler(mk({ a: "twiml", s: sid }, {}), {}, deps);
  ok(res.statusCode === 200 && /Hi Tony, it(&apos;|')s Əlevate/.test(res.body) && /action="https:\/\/hooks.test\/cw\?a=key&amp;s=/.test(res.body), "answered: she tells him who called and what they wanted");
  res = await H.handler({ httpMethod: "POST", queryStringParameters: { a: "twiml", s: sid }, body: "", headers: { "x-twilio-signature": "forged" } }, {}, deps);
  ok(res.statusCode === 403, "a request without a real Twilio signature is refused");
  res = await H.handler(mk({ a: "twiml", s: "not-a-uuid" }, {}), {}, deps); ok(res.body === "<Response/>", "a bad call id gets nothing");
  res = await H.handler({ httpMethod: "GET", queryStringParameters: {}, headers: {} }, {}, deps); ok(res.statusCode === 405, "only POST");
  res = await H.handler(mk({ a: "key", s: sid }, { Digits: "1" }), {}, deps);
  ok(/marked it handled/.test(res.body) && claims.indexOf("callwatch:" + sid + ":handled") >= 0 && sbCalls.some((c) => /owner_list_items.*DELETE/.test(c)) && texts.length === 0, "press 1: handled, list item removed, no text");
  res = await H.handler(mk({ a: "key", s: sid }, {}), {}, deps);
  ok(/texting you the details/.test(res.body) && texts.length === 1 && texts[0][0] === "+14704531616", "no key press: she texts him the details");
  await H.handler(mk({ a: "status", s: sid }, { CallStatus: "no-answer" }), {}, deps);
  ok(texts.length === 1, "status after a text already went: no second text");
  claims = []; texts = []; await H.handler(mk({ a: "status", s: sid }, { CallStatus: "no-answer" }), {}, deps);
  ok(texts.length === 1, "he never picked up: she texts him instead");
  await H.handler(mk({ a: "status", s: sid }, { CallStatus: "completed" }), {}, deps);
  ok(texts.length === 1, "he picked up and the call completed: no extra text");
  const sbOther = async (p) => ({ ok: true, data: [] });
  res = await H.handler(mk({ a: "twiml", s: sid }, {}), {}, Object.assign({}, deps, { sb: sbOther })); ok(res.body === "<Response/>", "a session that is not on the Əlevate line is never read out");
  console.log("\nPASS: " + n + " assertions");
})().catch((e) => { console.log("FAIL:", e.message); process.exit(1); });
