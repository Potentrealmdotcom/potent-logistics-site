const crypto = require("crypto");
process.env.TWILIO_AUTH_TOKEN = "tok_test";
const R = require("../netlify/functions/ride-inbound-sms");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const URL_ = "https://potentoperations.netlify.app/.netlify/functions/ride-inbound-sms";
const sign = (p) => { let d = URL_; Object.keys(p).sort().forEach(k => d += k + p[k]); return crypto.createHmac("sha1", "tok_test").update(d).digest("base64"); };
const mk = () => { const rows = []; const sb = async (path, o) => { o = o || {}; const m = o.method || "GET"; const ph = decodeURIComponent((/phone=eq\.([^&]+)/.exec(path) || [])[1] || "");
    if (m === "GET") return { ok: true, data: rows.filter(r => r.phone === ph).slice(0, 1) }; if (m === "POST") { rows.push(Object.assign({ opted_out: false }, o.body)); return { ok: true }; }
    if (m === "PATCH") { rows.filter(r => r.phone === ph).forEach(r => Object.assign(r, o.body)); return { ok: true }; } }; return { rows, sb }; };
const call = (from, body, deps, signed) => { const p = { From: from, Body: body, To: "+19129142166" }; return R.handler({ httpMethod: "POST", headers: signed === false ? {} : { "x-twilio-signature": sign(p) }, body: new URLSearchParams(p).toString() }, {}, deps); };
const text = (r) => (/<Message>(.*)<\/Message>/.exec(r.body) || [])[1] || "";
(async () => {
  const s = mk(); const fb = []; const deps = { sb: s.sb, fallback: async (e) => { fb.push(e); return { statusCode: 200, body: "<Response></Response>" }; } };
  ok(R._signatureOk(URL_, new URLSearchParams({ A: "1", B: "2" }), "tok_test", sign({ A: "1", B: "2" })), "signature check matches Twilio's method");
  ok((await call("+14045550101", "RIDE", {}, false)).statusCode === 403, "unsigned request refused (403)");
  ok((await R.handler({ httpMethod: "POST", headers: { "x-twilio-signature": "bad" }, body: "From=%2B14045550101&Body=RIDE" }, {}, {})).statusCode === 403, "wrong signature refused");
  let r = await call("+14045550101", "RIDE", deps); ok(/NOIR launch list/.test(text(r)) && s.rows.length === 1 && s.rows[0].source === "dot_scan" && !!s.rows[0].consent_at, "RIDE adds the number with a consent timestamp and one confirmation");
  ok(!/potent/i.test(text(r)), "no 'Potent' in anything sent to a rider");
  r = await call("+14045550101", "ride", deps); ok(/already/.test(text(r)) && s.rows.length === 1, "texting RIDE again does not duplicate; says already on");
  r = await call("+14045550102", "Ride - add me to the launch list", deps); ok(s.rows.length === 2, "the Dot pre-written text (starts with RIDE) works");
  r = await call("+14045550103", "hello there", deps); ok(s.rows.length === 2 && fb.length === 1, "a stranger who does not say RIDE is NOT added, and the message goes to the old handler");
  r = await call("+14045550104", "START", deps); ok(s.rows.length === 2, "START never adds a stranger");
  r = await call("+14045550101", "STOP", deps); ok(s.rows[0].opted_out === true && /unsubscribed/.test(text(r)), "STOP opts out and confirms once");
  r = await call("+14045550101", "ride", deps); ok(s.rows[0].opted_out === false && /Welcome back/.test(text(r)), "texting RIDE after STOP is a fresh opt-in");
  for (const w of ["unsubscribe", "CANCEL", "Quit", "END", "stopall"]) { await call("+14045550102", "RIDE", deps); await call("+14045550102", w, deps); ok(s.rows[1].opted_out === true, w + " opts out"); s.rows[1].opted_out = false; }
  r = await call("+14045550101", "HELP", deps); ok(/STOP/.test(text(r)) && !/potent/i.test(text(r)), "HELP answers once, mentions STOP");
  r = await call("+14045550102", "START", deps); s.rows[1].opted_out = true; r = await call("+14045550102", "START", deps); ok(s.rows[1].opted_out === false, "START brings back someone already on the list");
  const bad = await call("+14045550105", "RIDE", { sb: async () => ({ ok: false }), fallback: async () => ({ statusCode: 200, body: "" }) }); ok(text(bad) === "", "if the save fails she says nothing: never confirms a signup that was not recorded");
  ok((await call("not-a-number", "RIDE", deps)).statusCode === 200 && s.rows.length === 2, "a malformed sender is ignored");
  ok((await R.handler({ httpMethod: "GET", headers: {} }, {}, deps)).statusCode === 405, "POST only");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
