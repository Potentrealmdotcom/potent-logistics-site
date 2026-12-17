"use strict";
// BILLS: Tony's own list of Laura's cards. Each card is a monthly recurring bill.
// Stored in the existing owner_profile row (owner_key "owner"), inside data.bills. No schema change.
const TITLE = "Bills \u2014 Laura's cards";
const LOGO_DIR = "/world/bills-logos/";
// Exactly the six Tony dictated (Dec 17 2026). paidMonth marks which month a card was paid, so PAID clears itself next month.
const SEED = [
  { id: "childrens-place", name: "Children's Place", dueDay: 20, approx: true, note: "", amountCents: 1293, paidMonth: "", waiting: false, logo: LOGO_DIR + "childrens-place.svg" },
  { id: "quicksilver", name: "Quicksilver", dueDay: 9, approx: true, note: "", amountCents: 15000, paidMonth: "2026-12", waiting: false, logo: LOGO_DIR + "quicksilver.svg" },
  { id: "apple-card", name: "Apple Card", dueDay: 31, approx: false, note: "last day of the month", amountCents: 20300, paidMonth: "", waiting: false, logo: LOGO_DIR + "apple-card.svg" },
  { id: "hilton-honors", name: "Hilton Honors", dueDay: 1, approx: true, note: "", amountCents: 4000, paidMonth: "", waiting: false, logo: LOGO_DIR + "hilton-honors.svg" },
  { id: "discover", name: "Discover", dueDay: 24, approx: false, note: "due December 24th", amountCents: 10900, paidMonth: "", waiting: false, logo: LOGO_DIR + "discover.svg" },
  { id: "bank-of-america", name: "Bank of America", dueDay: null, approx: false, note: "", amountCents: null, paidMonth: "", waiting: false, nothingDue: true, lastDay: 27, lastCents: 8800, logo: LOGO_DIR + "bank-of-america.svg" }
];
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001F<>"]/g, "").trim().slice(0, n);
function monthOf(now) { // Tony's wall-clock month, America/New_York
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).formatToParts(now || new Date());
  const g = t => p.find(x => x.type === t).value; return g("year") + "-" + g("month");
}
// Returns { cards } or { error }. Whole list is replaced on save; the server cleans every field.
function clean(list) {
  if (!Array.isArray(list) || list.length > 60) return { error: "cards must be a list of 60 or fewer" };
  const out = [], seen = {};
  for (const c of list) {
    if (!c || typeof c !== "object") return { error: "bad card" };
    const name = clip(c.name, 60); if (!name) return { error: "every card needs a name" };
    let id = clip(c.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, ""); if (!id) id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "card";
    let base = id, n = 2; while (seen[id]) id = base + "-" + (n++); seen[id] = 1;
    let day = c.dueDay === null || c.dueDay === "" || c.dueDay === undefined ? null : parseInt(c.dueDay, 10);
    if (day !== null && !(day >= 1 && day <= 31)) return { error: "due day must be 1 to 31" };
    let amt = c.amountCents === null || c.amountCents === "" || c.amountCents === undefined ? null : Number(c.amountCents);
    if (amt !== null && !(Number.isInteger(amt) && amt >= 0 && amt <= 100000000)) return { error: "bad amount" };
    const pm = clip(c.paidMonth, 7); if (pm && !/^\d{4}-\d{2}$/.test(pm)) return { error: "bad paid month" };
    let logo = clip(c.logo, 300); if (logo && !(new RegExp("^" + LOGO_DIR.replace(/\//g, "\\/") + "[a-z0-9._-]+$").test(logo) || /^https:\/\/[^\s'"<>]+$/.test(logo))) return { error: "logo must be a file in bills-logos or an https link" };
    let ld = c.lastDay === null || c.lastDay === "" || c.lastDay === undefined ? null : parseInt(c.lastDay, 10);
    if (ld !== null && !(ld >= 1 && ld <= 31)) return { error: "last payment day must be 1 to 31" };
    let lc = c.lastCents === null || c.lastCents === "" || c.lastCents === undefined ? null : Number(c.lastCents);
    if (lc !== null && !(Number.isInteger(lc) && lc >= 0 && lc <= 100000000)) return { error: "bad last payment amount" };
    out.push({ id, name, dueDay: day, approx: !!c.approx, note: clip(c.note, 60), amountCents: amt, paidMonth: pm, waiting: !!c.waiting && !c.nothingDue, nothingDue: !!c.nothingDue, lastDay: ld, lastCents: lc, logo });
  }
  return { cards: out };
}
// What the page gets: paid is true only for the current month.
function pub(cards, now) {
  const m = monthOf(now);
  return cards.map(c => Object.assign({}, c, { paid: !c.waiting && !c.nothingDue && !!c.paidMonth && c.paidMonth === m }));
}
module.exports = { TITLE, SEED, LOGO_DIR, clean, pub, monthOf };
