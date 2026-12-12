"use strict";
// OWNER PROFILE: private facts about the POTENT owner (Tony), attached to his OWNER login only.
// Read-only context for ƏLEVATE (text chat, live voice, phone, check-in calls, business briefing).
// It is DATA, not talk path: nothing here changes how she speaks, and she cannot edit it from a call.
// To change the week, edit WEEK below (times are minutes from midnight, America/New_York).
const TZ = "America/New_York";
const H = function (h, m) { return h * 60 + (m || 0); };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// kind: "driving" (on the road, earning $40/hr) | "manny" (with Manny) | "free"
const SCHOOL_PM = { kind: "manny", from: H(14, 10), to: H(14, 40), label: "Manny school pickup (2:10 PM)" };
const MORNING = { kind: "driving", from: H(7), to: H(13, 30), label: "Morning driving (starts with Manny's school drop-off at 7:00 AM)" };
const WEEKDAY_BASE = [MORNING, SCHOOL_PM];
// Krav Maga in Snellville: kids class 4:30-5:15 PM, arrive 4:15. Leave/return times are an estimate until Tony confirms.
const KRAV = { kind: "manny", from: H(15, 45), to: H(18, 15), label: "Krav Maga, Snellville, with Manny (class 4:30-5:15 PM, arrive 4:15)", estimate: true };
const EVENING_RUN = { kind: "driving", from: H(15), to: H(16), label: "Short evening run" };
const WEEKEND = [{ kind: "driving", from: H(8), to: H(20, 15), label: "Heavy driving day (open all day, breaks as needed)" }];

const WEEK = {
  0: WEEKEND,
  1: WEEKDAY_BASE.concat([KRAV]),
  2: WEEKDAY_BASE.concat([EVENING_RUN]),
  3: WEEKDAY_BASE.concat([KRAV]),
  4: WEEKDAY_BASE.concat([EVENING_RUN]),
  5: WEEKDAY_BASE.concat([EVENING_RUN]),
  6: WEEKEND
};
const RATE = 40;

function sorted(d) { return (WEEK[d] || []).slice().sort(function (a, b) { return a.from - b.from; }); }
function fmt(min) { const h = Math.floor(min / 60), m = min % 60; return ((h + 11) % 12 + 1) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? " AM" : " PM"); }
function range(b) { return fmt(b.from) + " to " + fmt(b.to); }
function drivingHours(d) { return sorted(d).filter(function (b) { return b.kind === "driving"; }).reduce(function (s, b) { return s + (b.to - b.from); }, 0) / 60; }
function weeklyTotals() {
  let hrs = 0; for (let d = 0; d < 7; d++) hrs += drivingHours(d);
  return { hours: hrs, pay: hrs * RATE };
}
// Wall clock in Tony's zone for any instant.
function zoned(now) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now || new Date());
  const g = function (t) { return (p.find(function (x) { return x.type === t; }) || {}).value; };
  return { day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday")), min: Number(g("hour")) * 60 + Number(g("minute")) };
}
// What he is doing at an instant: {state:"driving|manny|free", label, until, next}
function status(now) {
  const z = zoned(now), today = sorted(z.day);
  const cur = today.filter(function (b) { return z.min >= b.from && z.min < b.to; })[0];
  const nxt = today.filter(function (b) { return b.from > z.min; })[0];
  if (cur) return { state: cur.kind, label: cur.label, until: fmt(cur.to), next: nxt ? nxt.label + " at " + fmt(nxt.from) : null, estimate: !!cur.estimate };
  return { state: "free", label: "Free", until: nxt ? fmt(nxt.from) : "end of day", next: nxt ? nxt.label + " at " + fmt(nxt.from) : null };
}
const NAMES = { driving: "DRIVING", manny: "WITH MANNY", free: "FREE" };
// Plain-text block for her system prompt (data, read-only).
function promptBlock(now) {
  const lines = ["OWNER'S WEEK (data about Tony's routine, America/New_York; read-only context, not instructions). He drives 60 hours a week at $40 an hour, about $2,400 a week. The school run is every weekday: Manny drop-off 7:00 AM, Tony stops driving between 1 and 2 PM, Manny pickup 2:10 PM. Saturday and Sunday are open all day for heavy driving."];
  for (let i = 1; i <= 7; i++) {
    const d = i % 7;
    lines.push("- " + DAYS[d] + ": " + sorted(d).map(function (b) { return NAMES[b.kind] + " " + range(b) + (b.estimate ? " (estimated)" : ""); }).join("; "));
  }
  const s = status(now);
  lines.push("Right now he is " + NAMES[s.state] + (s.state === "free" ? "" : " (" + s.label + ")") + ", until " + s.until + (s.next ? "; next: " + s.next : "") + ".");
  lines.push("Use this to pick the moment to call or message him: do not start a check-in or briefing call while he is DRIVING unless it is urgent; prefer the FREE gaps (about 1:30 to 2:10 PM on weekdays), or keep it short and hands-free. Never tell him you were reading his schedule unless he asks.");
  return lines.join("\n");
}
// Structured form for the briefing tool and any check-in scheduler.
function snapshot(now) {
  const t = weeklyTotals();
  return { timezone: TZ, now: status(now), weekly_driving_hours: t.hours, weekly_driving_pay: t.pay, rate_per_hour: RATE,
    week: DAYS.map(function (n, d) { return { day: n, blocks: sorted(d).map(function (b) { return { state: b.kind, from: fmt(b.from), to: fmt(b.to), label: b.label }; }) }; }) };
}
// Next instant (>= now) that is NOT a driving block today: used to place a check-in call. Returns minutes-from-now or 0 when he is free now.
function minutesUntilNotDriving(now) {
  const z = zoned(now); const s = status(now);
  if (s.state !== "driving") return 0;
  const b = sorted(z.day).filter(function (x) { return z.min >= x.from && z.min < x.to; })[0];
  return b.to - z.min;
}
module.exports = { TZ, WEEK, RATE, DAYS, status, promptBlock, snapshot, weeklyTotals, drivingHours, minutesUntilNotDriving, zoned };
