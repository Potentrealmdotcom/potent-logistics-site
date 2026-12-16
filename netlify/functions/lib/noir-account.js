// NOIR accounts (riders and drivers). Passwordless: an emailed 6-digit code, then a signed session token. No password is ever stored or asked for.
// The code is derived (HMAC of role + email + a 10-minute window), so nothing about a login attempt is stored. A code works for 20 minutes.
// A rider "account" is their own bookings and routes, found by the email they booked with. A driver account exists only for a driver Tony has approved.
"use strict";
const crypto = require("crypto");
const CODE_WINDOW_MS = 10 * 60 * 1000, SESSION_MS = 14 * 24 * 3600 * 1000, ROLES = { rider: 1, driver: 1 };
function secret() { return String(process.env.AUTH_SECRET || "") + "|noir-account"; }
function b64u(b) { return Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function hmac(s) { return crypto.createHmac("sha256", secret()).update(s).digest(); }
function normEmail(e) { e = String(e || "").trim().toLowerCase(); return /^[^\s,()*%_\\<>]+@[^\s,()*%_\\<>]+\.[^\s,()*%_\\<>]+$/.test(e) && e.length <= 200 ? e : ""; }
function codeFor(role, email, win) { const h = hmac("code|" + role + "|" + email + "|" + win); return String(h.readUInt32BE(0) % 1000000).padStart(6, "0"); }
function issueCode(role, email, now) { if (!process.env.AUTH_SECRET || !ROLES[role] || !normEmail(email)) return null; return codeFor(role, normEmail(email), Math.floor((now || Date.now()) / CODE_WINDOW_MS)); }
function checkCode(role, email, code, now) {
  email = normEmail(email); if (!process.env.AUTH_SECRET || !ROLES[role] || !email || !/^\d{6}$/.test(String(code || ""))) return false;
  const w = Math.floor((now || Date.now()) / CODE_WINDOW_MS); let ok = false;
  [w, w - 1].forEach(function (x) { const a = Buffer.from(codeFor(role, email, x)), b = Buffer.from(String(code)); if (a.length === b.length && crypto.timingSafeEqual(a, b)) ok = true; });
  return ok;
}
function sign(body) { return b64u(hmac("sess|" + body)); }
function issueSession(role, email, now) { if (!process.env.AUTH_SECRET || !ROLES[role] || !normEmail(email)) return null; const body = b64u(JSON.stringify({ r: role, e: normEmail(email), exp: (now || Date.now()) + SESSION_MS })); return body + "." + sign(body); }
function verifySession(tok, now) {
  try {
    if (!process.env.AUTH_SECRET || typeof tok !== "string") return null; const p = tok.split("."); if (p.length !== 2) return null;
    const x = Buffer.from(p[1]), y = Buffer.from(sign(p[0])); if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return null;
    const o = JSON.parse(Buffer.from(p[0].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()); return o.exp > (now || Date.now()) && ROLES[o.r] ? { role: o.r, email: o.e } : null;
  } catch (e) { return null; }
}
// best-effort throttle (in memory; each function instance keeps its own count)
const seen = {};
function throttle(key, max, windowMs, now) { now = now || Date.now(); const a = (seen[key] || []).filter(function (t) { return now - t < windowMs; }); if (a.length >= max) { seen[key] = a; return false; } a.push(now); seen[key] = a; return true; }
// What a driver may do next, in plain words, from the status and what is still missing.
function driverNext(status, reasons) {
  if (status === "applied") return "Your application is in. Tony approves each driver himself. You will hear from him.";
  if (status === "approved") return "You are approved. Paid rides open once every item below is done and NOIR is licensed.";
  if (status === "authorized") return "You are cleared for paid rides.";
  if (status === "suspended") return "Your account is paused. Contact NOIR.";
  if (status === "rejected") return "This application was not approved.";
  return "";
}
module.exports = { normEmail, issueCode, checkCode, issueSession, verifySession, throttle, driverNext };
