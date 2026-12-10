// Twilio inbound-SMS webhook for the RIDE launch list (the NOIR launch audience), on the Elevate number (912) 914-2166.
// OPT-IN RULE: a number is added ONLY when that person texts the keyword RIDE; the time of their text is the consent record. Nobody is added any other way.
//   RIDE            -> add (or confirm already on the list), ONE confirmation reply
//   STOP & friends  -> opted_out = true, and they are never texted again by this list
//   HELP            -> one plain help reply
//   anything else   -> handed to the existing inbound handler untouched, so nothing already on this number breaks
// Twilio setup (needs a person with Twilio access): Phone Numbers -> (912) 914-2166 -> Messaging -> "A message comes in" -> Webhook (POST):
//   https://potentoperations.netlify.app/.netlify/functions/ride-inbound-sms
// Replies and the later broadcast are NOIR-branded. No "Potent" appears in anything a rider is sent.
const crypto = require("crypto");
const B = require("./lib/bodega");
const URL_SELF = B.SITE + "/.netlify/functions/ride-inbound-sms";
const STOPS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "QUIT", "END", "REVOKE", "OPTOUT"];
const STARTS = ["START", "UNSTOP", "YES"];
const MSG = {
  joined: "You're on the NOIR launch list. We'll text you when we launch. Msg & data rates may apply. Reply STOP to opt out, HELP for help.",
  already: "You're already on the NOIR launch list. Reply STOP anytime to opt out.",
  help: "NOIR launch list: a few texts about our launch. Msg & data rates may apply. Reply STOP to opt out.",
  stopped: "You're unsubscribed from the NOIR launch list. No more texts. Reply RIDE to rejoin.",
  rejoined: "Welcome back. You're on the NOIR launch list. Reply STOP to opt out."
};
function twiml(m) { return { statusCode: 200, headers: { "Content-Type": "text/xml" }, body: m ? "<Response><Message>" + m.replace(/[<>&]/g, "") + "</Message></Response>" : "<Response></Response>" }; }
// Twilio's signature: base64 HMAC-SHA1 of (full URL + each POST field name and value, sorted by name) with the account auth token.
function signatureOk(url, params, token, header) {
  if (!token || !header) return false;
  let data = url; Array.from(params.keys()).sort().forEach(function (k) { data += k + params.get(k); });
  const mine = Buffer.from(crypto.createHmac("sha1", token).update(data).digest("base64")), theirs = Buffer.from(String(header));
  return mine.length === theirs.length && crypto.timingSafeEqual(mine, theirs);
}
// TEXT TO TONY (Dec 9): when a RIDE text adds (or re-adds) a number, Elevate texts Tony's phone: new signup, the number, the time.
// Sent FROM the same Elevate number the rider texted (the "To" on the inbound), so it always comes from Elevate. Best effort: if it fails the rider's signup and confirmation are never affected.
const ALERT_PHONE = process.env.RIDE_ALERT_PHONE || "+14704531616";
function whenET(d) { return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d || new Date()) + " ET"; }
async function alertTony(from, to, rejoin, deps) {
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID, tok = process.env.TWILIO_AUTH_TOKEN; if (deps.alert) return await deps.alert({ to: ALERT_PHONE, from: to, body: alertBody(from, rejoin) });
    if (!sid || !tok || !/^\+[1-9]\d{7,14}$/.test(to || "")) return { ok: false };
    const ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 4000);
    const r = await fetch("https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json", { method: "POST", signal: ctl.signal, headers: { Authorization: "Basic " + Buffer.from(sid + ":" + tok).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ To: ALERT_PHONE, From: to, Body: alertBody(from, rejoin) }).toString() });
    clearTimeout(timer); return { ok: r.ok };
  } catch (e) { return { ok: false }; }
}
function alertBody(from, rejoin) { return "NOIR " + (rejoin ? "re-signup" : "new signup") + ": " + from + " texted RIDE and joined the launch list. " + whenET(); }
const E164 = /^\+[1-9]\d{7,14}$/;
const word = function (t) { return String(t || "").trim().replace(/[^A-Za-z]/g, " ").trim().split(/\s+/)[0].toUpperCase(); };

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "" };
  const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString() : (event.body || "");
  const params = new URLSearchParams(raw);
  if (!deps.skipSignature) {
    const h = event.headers || {};
    if (!signatureOk(URL_SELF, params, process.env.TWILIO_AUTH_TOKEN, h["x-twilio-signature"] || h["X-Twilio-Signature"])) return { statusCode: 403, body: "" };
  }
  const from = (params.get("From") || "").trim(), body = params.get("Body") || "";
  if (!E164.test(from)) return twiml(null);
  const sb = deps.sb || B.sb, w = word(body), own = "owner_key=eq.owner&phone=eq." + encodeURIComponent(from);
  try {
    if (STOPS.indexOf(w) >= 0) {
      await sb("owner_sms_list?" + own, { method: "PATCH", prefer: "return=minimal", body: { opted_out: true } });
      return twiml(MSG.stopped);
    }
    if (w === "HELP" || w === "INFO") return twiml(MSG.help);
    const cur = await sb("owner_sms_list?" + own + "&select=id,opted_out&limit=1");
    const row = cur.ok && Array.isArray(cur.data) ? cur.data[0] : null;
    if (w === "RIDE") {
      if (row && !row.opted_out) return twiml(MSG.already);
      const now = new Date().toISOString();
      if (row) { await sb("owner_sms_list?" + own, { method: "PATCH", prefer: "return=minimal", body: { opted_out: false, consent_at: now } }); await alertTony(from, params.get("To"), true, deps); return twiml(MSG.rejoined); }   // they texted the keyword again: a fresh consent
      const ins = await sb("owner_sms_list", { method: "POST", prefer: "return=minimal", body: { owner_key: "owner", phone: from, source: "dot_scan", consent_at: now } });
      if (!ins.ok) return twiml(null);
      await alertTony(from, params.get("To"), false, deps);
      return twiml(MSG.joined);     // if it did not save, say nothing: never confirm a signup that was not recorded
    }
    if (STARTS.indexOf(w) >= 0 && row && row.opted_out) {     // only someone already on the list can come back with START; it never adds a stranger
      await sb("owner_sms_list?" + own, { method: "PATCH", prefer: "return=minimal", body: { opted_out: false, consent_at: new Date().toISOString() } });
      return twiml(MSG.rejoined);
    }
  } catch (e) { return twiml(null); }
  // not ours: pass it to whatever handled this number before, unchanged
  if (deps.fallback) return deps.fallback(event);
  try { return await require("./aemnireach-inbound-sms").handler(event); } catch (e) { return twiml(null); }
};
exports._alertBody = alertBody; exports._signatureOk = signatureOk; exports._word = word;
