// Twilio webhooks for the caller safety net (see lib/callwatch.js). OWNER ONLY: every request must carry a valid Twilio signature,
// the only number ever called or texted is Tony's from settings, and the words spoken come from the stored call, never from the request.
//   a=twiml   Tony answered the alert call: ƏLEVATE tells him who called and what they wanted
//   a=key     he pressed 1 (handled) or did not (she texts him everything)
//   a=status  the alert call ended; if he never picked up, she texts him instead
const B = require("./lib/beats");
const TW = require("./lib/voice/adapters/twilio");
const W = require("./lib/callwatch");
const S = require("./lib/voice/store");
const rows = S.rows;
const xml = function (x, s) { return { statusCode: s || 200, headers: { "Content-Type": "text/xml", "Cache-Control": "no-store" }, body: x }; };

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  if (event.httpMethod !== "POST") return xml(W.twimlSay("This number is not set up for web requests."), 405);
  const token = process.env.TWILIO_AUTH_TOKEN; if (!token) return xml("<Response/>", 503);
  const params = TW.parseForm(event.body, event.isBase64Encoded), q = event.queryStringParameters || {};
  const qs = Object.keys(q).map(function (k) { return k + "=" + encodeURIComponent(q[k]); }).join("&");
  const url = W.hook() + (qs ? "?" + qs : "");
  const h = event.headers || {};
  if (!deps.skipSignature && !TW.validate(token, url, params, h["x-twilio-signature"] || h["X-Twilio-Signature"])) return xml("<Response/>", 403);
  const a = q.a, id = String(q.s || "");
  if (!S.UUID.test(id)) return xml("<Response/>");
  const sb = deps.sb || B.sb;
  const ses = rows(await sb("voice_sessions?id=eq." + id + "&to_number=eq." + encodeURIComponent(W.LINE()) + "&select=id,org_id,from_number,to_number,started_at,ended_at,outcome,summary,intake&limit=1"))[0];
  if (!ses) return xml("<Response/>");
  const cbs = rows(await sb("voice_callbacks?org_id=eq." + ses.org_id + "&session_id=eq." + ses.id + "&select=name,phone,reason,status&limit=5"));
  const info = W.describe(ses, cbs), K = function (s) { return "callwatch:" + ses.id + ":" + s; };
  const claim = deps.claim || W.claim, text = deps.text || W.textTo;
  const textOnce = async function () { if (await claim(ses, K("sms"), "callwatch_sms", {})) await text(W.TONY(), W.smsBody(info)); };
  try {
    if (a === "twiml") return xml(W.twimlAlert(info, W.hook() + "?a=key&s=" + ses.id));
    if (a === "key") {
      if (String(params.Digits || "") === "1") {
        await claim(ses, K("handled"), "callwatch_handled", { by: "pressed_1" });
        await sb("owner_list_items?owner_key=eq.owner&id=eq." + encodeURIComponent(W.itemId(ses.id)), { method: "DELETE", prefer: "return=minimal" });
        return xml(W.twimlSay("Perfect. I've marked it handled. Thank you, Tony."));
      }
      await textOnce();
      return xml(W.twimlSay("No problem. I'm texting you the details now. Talk soon."));
    }
    if (a === "status") {
      const st = String(params.CallStatus || "");
      if (["no-answer", "busy", "failed", "canceled"].indexOf(st) >= 0) await textOnce();
      return xml("<Response/>");
    }
  } catch (e) { /* a failure here must never loop Twilio */ }
  return xml("<Response/>");
};
