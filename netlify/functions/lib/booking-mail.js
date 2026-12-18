// OWNER BOOKING EMAILS: every booking made anywhere in the World that does not already have its own owner
// email (NOIR one-time rides, NOIR standing routes, NOIR waitlist/pre-booking interest) is sent to Tony here,
// in the SAME locked ƏLEVATE HTML design as the call report and the owner alerts (black header, yellow rule,
// coin banner, summary card, full details, next step, dashboard button, footer). Tony, Nov 1-2 and Dec 14, 2026:
// never a plain one-line stub.
// Voice bookings are NOT sent from here: the end-of-call report (voice/owner-report.js) is already their owner
// email, and the OS-demo alert (voice/tools.js notifyOwner) covers demo requests. Sending them here too would
// double up.
// The design assets and helpers are copied from voice/alert-mail.js on purpose (same reason that file gives:
// no require cycle with the voice tools). If the design assets move, move them in all three places.
// Recipient: Tony's Proton Mail, potentlogistics@proton.me (the same address on the owner record that the voice
// reports already use). Never throws; a failed email must never break a rider's booking.
const SITE = function () { return process.env.URL || "https://potentoperations.netlify.app"; };
const IMG = function (f) { return SITE() + "/voice/img/elevate-mail/" + f; };
const TZ = "America/New_York";
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
// Tony, Dec 14, 2026: booking notifications go to his Proton Mail. Pinned here; only a deliberate BOOKING_ALERT_EMAIL can change it.
function ownerEmail() { return process.env.BOOKING_ALERT_EMAIL || "potentlogistics@" + "proton.me"; }

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function when(iso) {
  if (!iso) return null; const d = new Date(iso); if (isNaN(d)) return null;
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d).replace(",", "") + " ET";
}
function clock12(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ""); if (!m) return hhmm || ""; let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + m[2] + " " + ap; }
function dateLong(ymd) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ""); if (!m) return ymd || ""; return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))); }
function scheduleText(rule) {
  rule = rule || {}; let f;
  if (rule.frequency === "daily") f = "Every day";
  else if (rule.frequency === "weekdays") f = "Every weekday (Mon to Fri)";
  else if (rule.frequency === "weekly") f = "Every " + (DAY[(rule.days || [])[0]] || "week");
  else f = "Every " + (rule.days || []).slice().sort().map(function (d) { return DAY[d]; }).join(", ");
  return f + " at " + clock12(rule.time) + " ET, starting " + dateLong(rule.startDate) + (rule.endDate ? ", until " + dateLong(rule.endDate) : ", until cancelled");
}
function phoneShow(p) { const d = String(p || "").replace(/\D/g, ""); return d.length === 11 && d[0] === "1" ? "(" + d.slice(1, 4) + ") " + d.slice(4, 7) + "-" + d.slice(7) : (p || null); }

// model: { badge, title, headline, sub, details:[[label,value],...], next, footer, link, linkLabel }
function render(m) {
  const rows = (m.details || []).filter(function (r) { return r && r[1] != null && r[1] !== ""; });
  const text = [m.title, "", m.headline].concat(m.sub ? [m.sub] : []).concat([""]).concat(rows.map(function (r) { return r[0] + ": " + r[1]; })).concat(["", "NEXT STEP: " + m.next, "", m.footer || ""]).join("\n");
  const trs = rows.map(function (r, i) { return '<tr><td style="padding:9px 16px;font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#555555;width:34%;vertical-align:top;' + (i ? "border-top:1px solid #dddddd;" : "") + '">' + esc(r[0]) + '</td><td style="padding:9px 16px;font-size:15.5px;color:#161616;line-height:1.45;' + (i ? "border-top:1px solid #dddddd;" : "") + '">' + esc(r[1]).replace(/\n/g, "<br>") + "</td></tr>"; }).join("");
  const html = "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head>"
    + '<body style="margin:0;padding:0;background:#e8e8e8;font-family:Arial,Helvetica,sans-serif;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e8e8e8;"><tr><td align="center">'
    + '<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:100%;background:#ffffff;">'
    + '<tr><td align="center" style="background:#000000;padding:30px 40px 24px;"><div style="color:#ffffff;font-size:40px;font-weight:bold;letter-spacing:8px;">ƏLEVATE</div><div style="color:#FFFF00;font-size:12.5px;letter-spacing:3.5px;margin-top:8px;text-transform:uppercase;">She answers. She books. She follows up.</div></td></tr>'
    + '<tr><td style="background:#FFFF00;height:5px;font-size:0;line-height:0;">&nbsp;</td></tr>'
    + '<tr><td><img src="' + IMG("coin-banner-email.gif") + '" width="640" height="250" alt="Potent Coin" style="display:block;width:100%;max-width:640px;height:auto;"></td></tr>'
    + '<tr><td style="padding:30px 42px 8px;">'
    + '<div style="font-size:13px;letter-spacing:3px;text-transform:uppercase;color:#777777;font-weight:bold;">' + esc(m.badge) + "</div>"
    + '<div style="font-size:25px;font-weight:bold;color:#000000;line-height:1.3;margin-top:6px;">' + esc(m.title) + "</div>"
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid #000000;margin-top:24px;">'
    + '<tr><td style="background:#000000;color:#FFFF00;font-size:13px;font-weight:bold;letter-spacing:2.5px;padding:10px 16px;text-transform:uppercase;">Summary</td></tr>'
    + '<tr><td style="padding:16px;font-size:19px;font-weight:bold;line-height:1.4;color:#000000;">' + esc(m.headline) + (m.sub ? '<div style="font-size:15px;font-weight:normal;color:#333333;margin-top:6px;">' + esc(m.sub) + "</div>" : "") + "</td></tr></table>"
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid #000000;margin-top:18px;">'
    + '<tr><td colspan="2" style="background:#000000;color:#FFFF00;font-size:13px;font-weight:bold;letter-spacing:2.5px;padding:10px 16px;text-transform:uppercase;">Full details</td></tr>' + trs + "</table>"
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFF00;border:2px solid #000000;margin-top:18px;"><tr><td style="padding:14px 16px;font-size:15.5px;line-height:1.5;color:#000000;"><b style="letter-spacing:2px;text-transform:uppercase;font-size:13px;">Next step</b><br>' + esc(m.next) + "</td></tr></table>"
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:30px 0 6px;"><a href="' + esc(SITE() + (m.link || "/noir/admin.html")) + '" style="display:inline-block;background:#000000;color:#FFFF00;font-size:16.5px;font-weight:bold;letter-spacing:1px;text-decoration:none;padding:15px 38px;border:2px solid #000000;">' + esc(m.linkLabel || "OPEN YOUR BOOKINGS") + "</a></td></tr></table>"
    + "</td></tr>"
    + '<tr><td align="center" style="background:#000000;padding:24px 40px 28px;"><img src="' + IMG("globe.png") + '" width="64" height="61" alt="" style="display:block;width:64px;height:61px;margin:0 auto;"><div style="color:#ffffff;font-size:13px;letter-spacing:3px;margin-top:9px;">POTENT</div><div style="color:#999999;font-size:11.5px;margin-top:7px;line-height:1.6;">ƏLEVATE by POTENT &middot; Owner booking alert &mdash; no marketing, just the booking.<br>' + esc(m.footer || "") + "</div></td></tr>"
    + "</table></td></tr></table></body></html>";
  return { subject: String(m.subject || m.title).slice(0, 150), text: text, html: html };
}

// Send one. deps.send(to, subject, text, link, from, html) is injectable for tests. Never throws.
async function send(m, deps) {
  try {
    const r = render(m), fn = (deps && deps.send) || require("./mail").send;
    return await fn(ownerEmail(), r.subject, r.text, m.link || "/noir/admin.html", undefined, r.html);
  } catch (e) { return { error: true }; }
}

// ---- NOIR models -------------------------------------------------------------------------------------------
const NEXT = {
  luxury_coming_soon: "Luxury line is not in service yet. Reach out to the rider first as promised, and keep the request on the calendar for the arrival date.",
  vehicle_held: "Held on the calendar. Reach out to the rider to confirm. No driver is promised until the release gates pass.",
  default: "Held on the calendar. Reach out to the rider to confirm once the date is in service. No payment was taken and no driver was promised."
};
function klassLabel(klass, veh) { return (klass === "luxury" ? "Luxury" : "Standard") + (veh && veh.name ? " (" + veh.name + ")" : ""); }
function contactLines(c) { c = c || {}; return [["Booked by", c.name], ["Phone", phoneShow(c.phone)], ["Email", c.email]]; }

function noirRide(bk, ctx) {
  ctx = ctx || {}; const c = bk.contact || {}, veh = ctx.vehicle;
  return {
    badge: "NOIR · " + (/^\[AIRPORT RUN\]/.test(bk.notes || "") ? "Airport run" : (/^\[HELP AT THE DOOR\]/.test(bk.notes || "") ? "Help at the door" : (/^\[SANCTUARY RIDE\]/.test(bk.notes || "") ? "Sanctuary ride" : "One-time ride"))), subject: "NOIR booking: " + (c.name || "new rider") + " — " + (when(bk.startsAt) || "date TBD"),
    title: "New NOIR ride booking", headline: (bk.pickup || "?") + "  →  " + (bk.dropoff || "?"), sub: (when(bk.startsAt) || "") + " · " + klassLabel(bk.klass, veh),
    details: contactLines(c).concat([["Pickup", bk.pickup], ["Destination", bk.dropoff], ["Date and time", when(bk.startsAt)], ["Trip ends (est.)", when(bk.endsAt)], ["Car class", klassLabel(bk.klass, veh)], ["Passengers", bk.passengers], ["Rider notes", bk.notes],
      ["Total", "Not priced yet (NOIR pricing is still an open decision)"], ["Payment", "None taken. Requests only until every release gate passes."], ["Status", String(ctx.status || "requested") + (ctx.note ? " (" + String(ctx.note).replace(/_/g, " ") + ")" : "")], ["Reference", ctx.id || null]]),
    next: NEXT[ctx.note] || NEXT.default, footer: "NOIR booking" + (ctx.id ? " · " + String(ctx.id).slice(0, 8) : ""), link: "/noir/admin.html", linkLabel: "OPEN NOIR BOOKINGS"
  };
}
function noirRoute(rt, ctx) {
  ctx = ctx || {}; const c = rt.contact || {}, veh = null;
  return {
    badge: "NOIR · Standing route (recurring)", subject: "NOIR STANDING ROUTE: " + (c.name || "new rider") + " — " + (rt.rule && rt.rule.frequency === "weekdays" ? "weekdays" : (rt.rule && rt.rule.frequency) || "recurring"),
    title: "New NOIR standing route", headline: (rt.pickup || "?") + "  →  " + (rt.dropoff || "?"), sub: scheduleText(rt.rule) + " · " + klassLabel(rt.klass, veh),
    details: contactLines(c).concat([["Pickup", rt.pickup], ["Destination", rt.dropoff], ["Schedule", scheduleText(rt.rule)], ["Pickup time", clock12(rt.rule && rt.rule.time) + " ET"], ["Car class", klassLabel(rt.klass, veh)], ["Passengers", ctx.passengers],
      ["Trips on the calendar now", ctx.occurrences != null ? ctx.occurrences + " (more are added as the weeks come)" : null], ["First trip", when(ctx.first)], ["Left off (clashes)", ctx.skipped && ctx.skipped.length ? ctx.skipped.length + ": " + ctx.skipped.slice(0, 6).join(", ") : null],
      ["Total", "Not priced yet (NOIR pricing is still an open decision)"], ["Payment", "None taken. Requests only until every release gate passes."], ["Route reference", ctx.routeId || null]]),
    next: "Standing route saved: every trip is its own booking on the calendar. Reach out to the rider to confirm the schedule and pin a driver. No payment was taken and no driver was promised.", footer: "NOIR standing route" + (ctx.routeId ? " · " + String(ctx.routeId).slice(0, 8) : ""), link: "/noir/admin.html", linkLabel: "OPEN NOIR BOOKINGS"
  };
}
function noirInterest(c, ctx) {
  ctx = ctx || {}; const what = ctx.vehicle ? "pre-booking interest in the " + ctx.vehicle.name : (ctx.kind === "driver" ? "wants to drive for NOIR" : "NOIR launch list");
  return {
    badge: "NOIR · Waitlist", subject: "NOIR " + (ctx.kind === "driver" ? "driver" : "waitlist") + ": " + (c.name || "new signup"),
    title: "New NOIR signup", headline: (c.name || "Someone") + " — " + what, sub: ctx.consentAt ? "Consent recorded " + when(ctx.consentAt) : null,
    details: contactLines(c).concat([["Interested in", what], ["Consent to be contacted", ctx.consentAt ? "Yes, " + when(ctx.consentAt) : null]]).concat(ctx.network ? [["Who", ctx.network.source], ["Came from", ctx.network.entry], ["Restaurant", ctx.network.business], ["Neighborhood", ctx.network.neighborhood], ["Wants an ƏLEVATE demo", ctx.network.demo ? "Yes" : null], ["Best way to reach", ctx.network.pref], ["Sent by", ctx.network.referredBy]] : []),
    next: "Reach out first, as promised on the signup page.", footer: "NOIR waitlist", link: "/noir/admin.html", linkLabel: "OPEN NOIR BOOKINGS"
  };
}
// A rider's review (from the Receipt Check page). Goes to Tony's inbox only; nothing is stored in a table.
function noirReview(r) {
  r = r || {}; const stars = "\u2605".repeat(r.rating) + "\u2606".repeat(5 - r.rating);
  return {
    badge: "NOIR \u00b7 Review", subject: "NOIR review: " + r.rating + " of 5" + (r.name ? " from " + r.name : ""),
    title: "New NOIR review", headline: stars + "  " + r.rating + " of 5", sub: r.name || "A rider",
    details: [["Rating", r.rating + " of 5"], ["Review", r.comment || "(no comment)"], ["Name", r.name], ["How to reach them", r.contact]],
    next: "Read it. If they left a way to reach them, the reply is yours to make.", footer: "NOIR review", link: "/noir/admin.html", linkLabel: "OPEN NOIR"
  };
}
function noirDriverApplication(a, ctx) {
  ctx = ctx || {}; const v = a.vehicle || {}, c = { name: a.name, phone: a.phone, email: a.email };
  return {
    badge: "NOIR · Driver application", subject: "NOIR driver application: " + (a.name || "new applicant") + " (" + [v.year, v.make, v.model].filter(Boolean).join(" ") + ")",
    title: "New NOIR driver application", headline: (a.name || "Someone") + " wants to drive", sub: [v.year, v.make, v.model].filter(Boolean).join(" ") + " · " + [a.city, a.zip].filter(Boolean).join(" "),
    details: contactLines(c).concat([["City / ZIP", [a.city, a.zip].filter(Boolean).join(" ")], ["Licence state", a.licenseState], ["Years driving", a.yearsDriving], ["Years professional", a.yearsProfessional],
      ["Car", [v.year, v.make, v.model, v.trim, v.color].filter(Boolean).join(" ")], ["Car check", "Needs your review: luxury / exotic / foreign, 2018 or newer, and your approved-make list"],
      ["Days available", (a.days || []).join(", ")], ["Hours", a.hours], ["Standing routes", a.recurringInterest ? "Interested" : null], ["Airport runs", a.airportInterest ? "Interested" : null],
      ["Late night", a.lateNight ? "Yes" : null], ["Senior / door-to-door help", a.seniorHelp ? "Interested" : null], ["Heard about NOIR from", a.referral],
      ["Consents", "18+, contact, accuracy and contractor acknowledgement given " + (ctx.consentAt ? when(ctx.consentAt) : "")],
      ["Gate", "APPLIED only. Not approved. Not authorized for paid bookings."], ["Saved to", ctx.stored ? "Driver list (id " + String(ctx.id || "").slice(0, 8) + ")" : "NOT in the database yet: the driver tables are waiting for your word to apply. This email is the record."]]),
    next: "Review the application. Nothing is promised to the applicant. Approving a driver and approving the car are two separate yeses from you; paid bookings stay closed until Georgia licensing and for-hire insurance are in place.",
    footer: "NOIR driver application", link: "/noir/admin.html", linkLabel: "OPEN NOIR ADMIN"
  };
}
function priceRow(st, which) {
  st = st || {};
  if (which === "date") return st.dateNightPrice ? "$" + st.dateNightPrice + " (package price you set)" : "Not set yet. Set it in your NOIR open decisions (Date night price).";
  return st.dayPrice ? "$" + st.dayPrice + " per day" : "Not set yet. Set it in your NOIR open decisions (Full day price). The owner calculator suggests one.";
}
function noirDateNight(bk, ctx) {
  ctx = ctx || {}; const c = bk.contact || {}, veh = ctx.vehicle, p = bk.package || {};
  return {
    badge: "NOIR · Date night package", subject: "NOIR DATE NIGHT: " + (c.name || "new rider") + " — " + (when(bk.startsAt) || "date TBD"),
    title: "New NOIR date night package", headline: (bk.pickup || "?") + "  →  " + (p.restaurant || bk.dropoff || "?"), sub: (when(bk.startsAt) || "") + " · dinner " + clock12(p.dinnerFrom) + " to " + clock12(p.dinnerTo) + " · pickup after " + clock12(p.pickupAfter),
    details: contactLines(c).concat([["Pickup time", clock12(p.pickupTime) + " ET on " + (when(bk.startsAt) || "").split(" ").slice(0, 3).join(" ")], ["Pickup address", bk.pickup], ["Drop-off (restaurant)", bk.dropoff], ["Dinner window", clock12(p.dinnerFrom) + " to " + clock12(p.dinnerTo)], ["Pickup after dinner", clock12(p.pickupAfter) + " from the restaurant"], ["Then home to", p.returnTo], ["Occasion", p.occasion], ["Car class", klassLabel(bk.klass, veh)], ["Guests", bk.passengers], ["Rider notes", p.extra],
      ["Total", priceRow(ctx.settings, "date")], ["Payment", "None taken. Requests only until every release gate passes."], ["Status", String(ctx.status || "requested") + (ctx.note ? " (" + String(ctx.note).replace(/_/g, " ") + ")" : "")], ["Calendar block", when(bk.startsAt) + " to " + when(bk.endsAt)], ["Reference", ctx.id || null]]),
    next: "A date package holds the car and driver for the whole evening. Reach out to confirm the restaurant time and pickup-after plan. No payment was taken and no driver was promised.", footer: "NOIR date night" + (ctx.id ? " · " + String(ctx.id).slice(0, 8) : ""), link: "/noir/admin.html", linkLabel: "OPEN NOIR BOOKINGS"
  };
}
function noirFullDay(bk, ctx) {
  ctx = ctx || {}; const c = bk.contact || {}, veh = ctx.vehicle, p = bk.package || {}, st = ctx.settings || {};
  return {
    badge: "NOIR · Full day booking", subject: "NOIR FULL DAY: " + (c.name || "new rider") + " — " + (when(bk.startsAt) || "date TBD"),
    title: "New NOIR full-day booking", headline: p.hours + " hours · " + (when(bk.startsAt) || ""), sub: (p.occasion ? p.occasion + " · " : "") + "Starts at " + (bk.pickup || "?") + " · " + klassLabel(bk.klass, veh),
    details: contactLines(c).concat([["Start", when(bk.startsAt)], ["Day length", p.hours + " hours (ends about " + when(bk.endsAt) + ")"], ["Start location", bk.pickup], ["The plan", p.itinerary], ["Ends at", p.endAt], ["Occasion", p.occasion], ["Car class", klassLabel(bk.klass, veh)], ["Passengers", bk.passengers], ["Rider notes", p.extra],
      ["Daily price", priceRow(st, "day")], ["Included miles", st.dayMiles ? st.dayMiles + " miles" : "Not set yet"], ["Past the cap", st.dayOverPerMile ? "$" + st.dayOverPerMile + " per mile" : "Not set yet"], ["Payment", "None taken. Requests only until every release gate passes."], ["Status", String(ctx.status || "requested") + (ctx.note ? " (" + String(ctx.note).replace(/_/g, " ") + ")" : "")], ["Reference", ctx.id || null]]),
    next: "A full day holds the car and driver for the whole window. Confirm the plan, the daily price and the mileage cap with the rider. Overage is charged by the mile past the cap. No payment was taken and no driver was promised.", footer: "NOIR full day" + (ctx.id ? " · " + String(ctx.id).slice(0, 8) : ""), link: "/noir/admin.html", linkLabel: "OPEN NOIR BOOKINGS"
  };
}
module.exports = { noirDriverApplication, noirDateNight, noirFullDay, ownerEmail, render, send, noirRide, noirRoute, noirInterest, noirReview, scheduleText, when };
