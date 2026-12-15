// BODEGA secret-room gate (G113). LOCKED (Tony, Nov 14 + Nov 20): spend $50 or more in the vending machine and the way behind it opens.
// The owner code is a full pass (Dec 9): it opens the gate without a spend.
// A member passes with a signed VAULT TICKET. Tickets are minted only by the server, only when a recorded vending spend reaches the gate.
// Nothing here moves money. The step that records a vending spend (wallet-coin checkout) is a separate piece that waits on Tony's rulings.
"use strict";
const crypto = require("crypto");
const GATE_CENTS = 5000, TICKET_MS = 30 * 24 * 3600 * 1000;
function b64u(b) { return Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"); }
function key() { return String(process.env.AUTH_SECRET || "") + "|vault"; }
function gateOpen(spentCents) { return Number.isFinite(+spentCents) && +spentCents >= GATE_CENTS; }
function sign(body) { return b64u(crypto.createHmac("sha256", key()).update(body).digest()); }
function issueTicket(email, spentCents, now) {
  if (!process.env.AUTH_SECRET || !gateOpen(spentCents)) return null;
  const e = crypto.createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex").slice(0, 16);
  const body = b64u(JSON.stringify({ e: e, exp: (now || Date.now()) + TICKET_MS })); return body + "." + sign(body);
}
function verifyTicket(tok, now) {
  try {
    if (!process.env.AUTH_SECRET || typeof tok !== "string") return false; const p = tok.split("."); if (p.length !== 2) return false;
    const x = Buffer.from(p[1]), y = Buffer.from(sign(p[0])); if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return false;
    return JSON.parse(Buffer.from(p[0].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()).exp > (now || Date.now());
  } catch (e) { return false; }
}
module.exports = { GATE_CENTS, gateOpen, issueTicket, verifyTicket };
