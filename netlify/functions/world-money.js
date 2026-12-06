// GET (Authorization: Bearer <world pass>) — the GODMODE wall's one live number: today's money across POTENT's single Stripe account.
// "Today" = the current day in America/New_York. Owner pass only. No tables are read — Stripe is the source (every product checkout and Connect run through it).
// If the Stripe key isn't wired (or Stripe errors) the answer is a bare 503 and the wall shows its empty state.
const B = require("./lib/bodega");
const W = require("./world-enter");
const TZ = "America/New_York";

function etDayStart(now) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = {}; f.formatToParts(now).forEach(function (x) { p[x.type] = Number(x.value); });
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offset = asUTC - Math.floor(now.getTime() / 1000) * 1000;                 // ET wall clock minus real UTC
  return { startMs: Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0) - offset, offset: offset, day: p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(p.day).padStart(2, "0") };
}

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  const h = event.headers || {};
  const tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = W.verifyPass(tok);
  if (!pass || pass.t !== "owner") return B.J(401, { ok: false });
  if (!process.env.STRIPE_SECRET_KEY) return B.J(503, { ok: false });
  const now = deps.now || new Date(), d = etDayStart(now);
  try {
    const stripe = deps.stripe || require("stripe")(process.env.STRIPE_SECRET_KEY);
    const hours = new Array(24).fill(0); let cents = 0, count = 0, n = 0;
    await stripe.charges.list({ created: { gte: Math.floor(d.startMs / 1000) }, limit: 100 }).autoPagingEach(function (c) {
      if (++n > 5000) return false;
      if (!c.paid || c.status !== "succeeded") return;
      const net = (c.amount || 0) - (c.amount_refunded || 0); if (net <= 0) return;
      cents += net; count++;
      const hr = Math.min(23, Math.max(0, Math.floor((c.created * 1000 - d.startMs) / 3600000))); hours[hr] += net;
    });
    return B.J(200, { ok: true, cents: cents, count: count, hours: hours, day: d.day, asOf: now.toISOString() });
  } catch (e) { return B.J(503, { ok: false }); }
};
exports._etDayStart = etDayStart;
