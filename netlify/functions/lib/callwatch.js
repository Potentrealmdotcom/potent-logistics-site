"use strict";
// CALLER SAFETY NET (Tony, Dec 10 2026): when someone calls Əlevate (912-914-2166) and Tony has not responded
// within 10 minutes of the call ending, Əlevate phones Tony on his direct line (470-453-1616) and tells him who
// called and what they wanted, in her warm voice. OWNER ONLY: the number it calls comes from settings, never from
// a request; the webhook only answers Twilio's signed requests; nothing here is reachable by a customer.
//
// "Responded" means any one of:
//   - the callback item this puts on Tony's list is marked done (deleted), by him or by Əlevate when he asks
//   - the callback saved on the call is marked done or cancelled in the dashboard
//   - a call (or text, when the call had no booking) went from our Twilio numbers to the caller after the call ended
//   - Tony pressed 1 on the alert call
// A call or text from Tony's own personal phone does not touch Twilio, so it cannot be seen: he marks it handled
// (list item, or press 1 on the alert call).
//
// Once per inbound call. The timer starts at the call's end. Calls that ended before the rule went live are ignored.
const B = require("./beats");
const TW = require("./voice/adapters/twilio");

const LINE = function () { return process.env.CALLWATCH_LINE || "+19129142166"; };
const TONY = function () { return process.env.CALLWATCH_TONY_PHONE || "+14704531616"; };
const FROM = function () { return process.env.CALLWATCH_FROM || LINE(); };
const MINUTES = function () { const n = Number(process.env.CALLWATCH_MINUTES); return n >= 1 && n <= 120 ? n : 10; };
const MAX_TRIES = 3, LOOKBACK_MS = 3 * 3600e3;
const E164 = /^\+[1-9]\d{7,14}$/;
const rows = function (r) { return r && r.ok && Array.isArray(r.data) ? r.data : []; };
const clip = function (v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, n); };
const last10 = function (n) { const d = String(n || "").replace(/\D/g, ""); return d.slice(-10); };
const sid8 = function (id) { return String(id || "").replace(/-/g, "").slice(0, 8); };
const itemId = function (id) { return "call-" + sid8(id); };
const ownNumbers = function () { return [TONY(), LINE()].concat(String(process.env.ELEVATE_OWNER_PHONES || "").split(/[,\s]+/)).map(last10).filter(Boolean); };

// ── pure pieces (tested) ─────────────────────────────────────────────────────────────────────────
function phoneSay(n) { const d = last10(n); return d.length === 10 ? d.slice(0, 3) + " " + d.slice(3, 6) + " " + d.slice(6) : ""; }
function phoneShow(n) { const d = last10(n); return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : ""; }
function timeET(iso) { const d = new Date(iso || ""); return isNaN(d) ? "" : new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d); }

// Who and what, from the finished session and its saved callback. Plain words, never invented: missing pieces are said as missing.
function describe(ses, callbacks) {
  const i = (ses && ses.intake) || {}, cb = (callbacks || []).filter(Boolean);
  const name = clip(i.customer_name || (cb.find(function (c) { return c.name; }) || {}).name, 60);
  const company = clip(i.company, 60);
  const number = ses && E164.test(String(ses.from_number || "")) ? ses.from_number : ((cb.find(function (c) { return c.phone; }) || {}).phone || "");
  let what = clip((cb.find(function (c) { return c.reason; }) || {}).reason, 200);
  if (!what) what = clip(ses && ses.summary, 200);
  if (!what) {
    const bits = [];
    if (i.freight_description) bits.push(clip(i.freight_description, 70));
    if (i.pickup_address || i.delivery_address) bits.push("a trip from " + clip(i.pickup_address || "somewhere", 50) + " to " + clip(i.delivery_address || "somewhere", 50));
    if (bits.length) what = "asking about " + bits.join(", ");
  }
  if (!what && ses && ses.outcome && ses.outcome !== "info_only") what = "the call ended as: " + String(ses.outcome).replace(/_/g, " ");
  return { name: name, company: company, number: number, what: what, minutes: MINUTES(), at: timeET(ses && (ses.started_at || ses.ended_at)) };
}
function whoLine(d) { return d.name ? d.name + (d.company ? " from " + d.company : "") : (d.company || "someone"); }

// Her words on the phone. Warm, short, ends with a clear way out.
function speech(d) {
  const num = phoneSay(d.number);
  return "Hi Tony, it's Əlevate. I'm sorry to ring you, I just don't want anyone waiting on you. " +
    "At " + (d.at || "a little while ago") + ", " + whoLine(d) + " called the main line, and it's been about " + d.minutes + " minutes with no callback. " +
    (d.what ? "Here's what they wanted: " + d.what + ". " : "They didn't leave me any details. ") +
    (num ? "Their number is " + "[[N]]" + ". " : "Their number didn't come through. ") +
    "If you've got it, press 1 and I'll mark it handled. Otherwise, I'll text you everything so it's in front of you. You've got this.";
}
function twimlAlert(d, actionUrl) {
  const x = TW.esc, num = phoneSay(d.number);
  const parts = speech(d).split("[[N]]");
  const say = x(parts[0]) + (num ? '<say-as interpret-as="telephone">' + x(num) + "</say-as>" + x(parts[1] || "") : "");
  const a = x(actionUrl);
  return '<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="dtmf" numDigits="1" timeout="8" method="POST" action="' + a + '"><Say voice="Polly.Joanna-Neural">' + say + "</Say></Gather><Redirect method=\"POST\">" + a + "</Redirect></Response>";
}
const twimlSay = function (t) { return '<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna-Neural">' + TW.esc(t) + "</Say><Hangup/></Response>"; };
function smsBody(d) {
  return "Əlevate: " + whoLine(d) + " called the main line at " + (d.at || "earlier") + " and nobody has called back (" + d.minutes + "+ min). " +
    (d.what ? "They wanted: " + d.what + ". " : "No details left. ") + (d.number ? "Number: " + phoneShow(d.number) + ". " : "") + "Delete the item on your list when it's handled.";
}
function listText(d) { return clip("Call back " + (d.name || phoneShow(d.number) || "the caller") + (d.name && d.number ? " " + phoneShow(d.number) : "") + (d.what ? ": " + d.what : ""), 220); }

// Should this finished call be watched at all?
function watchable(ses, line, own) {
  if (!ses || ses.direction === "outbound" || !ses.ended_at) return false;
  if (String(ses.to_number || "") !== line) return false;
  if (ses.state === "rejected") return false;
  if (!(Number(ses.seconds) > 0)) return false;
  if (own.indexOf(last10(ses.from_number)) >= 0 && last10(ses.from_number)) return false;   // Tony calling his own line is not a caller waiting
  return true;
}
const isDue = function (ses, now, minutes) { return new Date(ses.ended_at).getTime() + minutes * 60000 <= now; };

// ── the sweep: runs every minute. All outside effects come through `d` so the tests can drive it. ──
async function sweep(d) {
  const now = d.now(), out = { checked: 0, listed: 0, called: 0, texted: 0, handled: 0 };
  const floor = Math.max(await d.floor(), now - LOOKBACK_MS), line = LINE(), own = ownNumbers();
  const list = await d.sessions(new Date(floor).toISOString());
  for (const ses of list) {
    if (!watchable(ses, line, own)) continue;
    out.checked++;
    const ev = await d.events(ses);                       // Set of event keys already written for this call
    const K = function (s) { return "callwatch:" + ses.id + ":" + s; };
    if (ev.has(K("handled")) || ev.has(K("placed")) || ev.has(K("gaveup"))) continue;
    const cbs = await d.callbacks(ses);
    const info = describe(ses, cbs), id = itemId(ses.id);
    if (!ev.has(K("listed"))) {                           // one entry on Tony's list the moment the call is over
      if ((await d.addItem({ id: id, text: listText(info), ref: "call:" + sid8(ses.id) })).ok) { await d.claim(ses, K("listed"), "callwatch_listed", {}); ev.add(K("listed")); out.listed++; }
    }
    if (!isDue(ses, now, MINUTES())) continue;
    let by = null;
    if (ev.has(K("listed")) && !(await d.item(id))) by = "list";
    else if (cbs.some(function (c) { return c.status === "done" || c.status === "cancelled"; })) by = "callback_done";
    else if (E164.test(String(ses.from_number || "")) && await d.contacted(ses, ses.from_number, !!(await d.hasBooking(ses)))) by = "contacted";
    if (by) { await d.claim(ses, K("handled"), "callwatch_handled", { by: by }); await d.dropItem(id); out.handled++; continue; }
    let n = 0; for (let t = 1; t <= MAX_TRIES; t++) if (ev.has(K("try" + t))) n = t;
    if (n >= MAX_TRIES) { if (await d.claim(ses, K("gaveup"), "callwatch_gaveup", {})) { await d.text(TONY(), smsBody(info)); out.texted++; } continue; }
    if (!(await d.claim(ses, K("try" + (n + 1)), "callwatch_try", { n: n + 1 }))) continue;     // another run has this one
    const r = await d.call(ses, info);
    if (r && r.ok) { await d.claim(ses, K("placed"), "callwatch_placed", { call: r.sid || null }); out.called++; }
  }
  return out;
}

// ── live wiring ──────────────────────────────────────────────────────────────────────────────────
let _org = null, _floor = null;
async function orgId() { if (_org) return _org; const r = rows(await B.sb("organizations?slug=eq." + encodeURIComponent(process.env.POTENT_ORG_SLUG || "potent-logistics") + "&select=id&limit=1"))[0]; return (_org = r ? String(r.id) : null); }
const hook = function () { return process.env.CALLWATCH_WEBHOOK_URL || ((process.env.URL || B.SITE) + "/.netlify/functions/elevate-callwatch"); };
async function claim(ses, key, kind, detail) {
  const r = await B.sb("voice_events", { method: "POST", prefer: "resolution=ignore-duplicates,return=representation", body: { org_id: ses.org_id, session_id: ses.id, event_key: key, kind: kind, detail: detail || {} } });
  return r.ok && Array.isArray(r.data) && r.data.length > 0;
}
async function textTo(to, body) {
  if (!E164.test(to)) return { ok: false };
  return TW.api("/Messages.json", { To: to, From: process.env.TWILIO_SMS_FROM || FROM(), Body: String(body).slice(0, 600) });
}
function live() {
  return {
    now: function () { return Date.now(); },
    floor: async function () {            // the rule only covers calls that end after it went live
      if (_floor) return _floor;
      const o = await orgId(); if (!o) return Date.now();
      const q = "voice_events?org_id=eq." + o + "&event_key=eq.callwatch%3Astart&select=created_at&limit=1";
      let r = rows(await B.sb(q))[0];
      if (!r) { await B.sb("voice_events", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: { org_id: o, session_id: null, event_key: "callwatch:start", kind: "callwatch_start", detail: {} } }); r = rows(await B.sb(q))[0]; }
      return r ? (_floor = new Date(r.created_at).getTime()) : Date.now();
    },
    sessions: async function (sinceIso) { return rows(await B.sb("voice_sessions?direction=eq.inbound&to_number=eq." + encodeURIComponent(LINE()) + "&ended_at=gte." + encodeURIComponent(sinceIso) + "&select=id,org_id,from_number,to_number,state,seconds,started_at,ended_at,outcome,summary,intake&order=ended_at.asc&limit=40")); },
    events: async function (ses) { return new Set(rows(await B.sb("voice_events?org_id=eq." + ses.org_id + "&session_id=eq." + ses.id + "&event_key=like.callwatch%3A*&select=event_key&limit=30")).map(function (e) { return e.event_key; })); },
    callbacks: async function (ses) { return rows(await B.sb("voice_callbacks?org_id=eq." + ses.org_id + "&session_id=eq." + ses.id + "&select=name,phone,reason,status&limit=5")); },
    hasBooking: async function (ses) { return rows(await B.sb("voice_bookings?org_id=eq." + ses.org_id + "&session_id=eq." + ses.id + "&select=id&limit=1")).length > 0; },
    claim: claim,
    addItem: async function (x) { return B.sb("owner_list_items", { method: "POST", prefer: "resolution=ignore-duplicates,return=minimal", body: { id: x.id, owner_key: "owner", bucket: "waiting", plain: x.text, ask: "Call or text them back, then mark it handled", ref: x.ref, sort: 90, updated_at: new Date().toISOString() } }); },
    item: async function (id) { return rows(await B.sb("owner_list_items?owner_key=eq.owner&id=eq." + encodeURIComponent(id) + "&select=id&limit=1"))[0] || null; },
    dropItem: async function (id) { return B.sb("owner_list_items?owner_key=eq.owner&id=eq." + encodeURIComponent(id), { method: "DELETE", prefer: "return=minimal" }); },
    contacted: async function (ses, to, ignoreTexts) {      // a call or text from our numbers to the caller after their call ended
      const endMs = new Date(ses.ended_at).getTime(), day = new Date(endMs).toISOString().slice(0, 10), q = encodeURIComponent(to);
      const c = await TW.apiGet("/Calls.json?To=" + q + "&StartTime%3E=" + day + "&PageSize=20");
      if (c.ok && (c.data.calls || []).some(function (x) { return /^outbound/.test(String(x.direction)) && new Date(x.date_created).getTime() >= endMs; })) return true;
      if (ignoreTexts) return false;       // a booked call gets automatic confirmation texts; those are not Tony
      const m = await TW.apiGet("/Messages.json?To=" + q + "&DateSent%3E=" + day + "&PageSize=20");
      return !!(m.ok && (m.data.messages || []).some(function (x) { return /^outbound/.test(String(x.direction)) && new Date(x.date_created).getTime() >= endMs; }));
    },
    call: async function (ses, info) {
      const u = hook() + "?a=twiml&s=" + ses.id, st = hook() + "?a=status&s=" + ses.id;
      const r = await TW.api("/Calls.json", { To: TONY(), From: FROM(), Url: u, Method: "POST", StatusCallback: st, StatusCallbackMethod: "POST", StatusCallbackEvent: "completed", Timeout: "30" });
      return r.ok ? { ok: true, sid: r.data && r.data.sid } : { ok: false };
    },
    text: textTo
  };
}
async function run() { if (!TW.configured()) return { skipped: "twilio_not_configured" }; return sweep(live()); }

module.exports = { describe, speech, twimlAlert, twimlSay, smsBody, listText, watchable, isDue, sweep, run, live, claim, textTo, hook, itemId, sid8, last10, E164, MINUTES, TONY, LINE };
