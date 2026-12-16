// Passenger Mode: voluntary, anonymous passenger survey (the tip check).
// Collects NOTHING that can identify a passenger: no name, phone, email, IP, device id, or booking link. Only the answers, a time, the shift day, and a random per-ride token the screen makes up on the spot.
const METHODS = { app: "In the app", cash: "Cash", both: "Both", notyet: "Not yet", rather_not: "Rather not say" };
const BANDS = { under2: { label: "Under $2", min: 0 }, "2to5": { label: "$2 to $5", min: 2 }, "5to10": { label: "$5 to $10", min: 5 }, "10plus": { label: "$10 or more", min: 10 } };
// Rotating ride question (NOIR research). One is shown per ride. Answers are taps only: no free text, so nothing personal can slip in.
const QUESTIONS = [
  { id: "advance", text: "What would make you book a ride in advance instead?", options: { locked_price: "A locked price", same_car: "The same driver and car", prepaid: "Paying ahead, nothing at the door", recurring: "A route I set up once", nothing: "Nothing, I would not" } },
  { id: "cabin", text: "What would make a ride feel better?", options: { quiet: "Quiet", music: "Music I pick", scent: "Scent and fresh air", water: "Water on board", lights: "Mood lighting" } },
  { id: "recurring", text: "Do you take the same trip every week?", options: { daily: "Most days", weekly: "Every week", sometimes: "Sometimes", no: "No" } }
];
const TZ = "America/New_York";
function shiftDay(iso) { const d = new Date(iso); const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); return p; }
function catalogue() { return { methods: METHODS, bands: Object.keys(BANDS).reduce(function (o, k) { o[k] = BANDS[k].label; return o; }, {}), questions: QUESTIONS, intro: "Answer only if you want to. Skip anything. Nothing is promised for answering, and we never ask who you are." }; }
const amt = function (v) { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 500 ? Math.round(n * 100) / 100 : undefined; };
// validate(body) -> { ok, row } ; only these fields are ever read, everything else in the request is ignored
function validate(b, nowIso) {
  b = b || {}; const row = { shift_day: shiftDay(nowIso), ride_token: null, tip_method: null, app_band: null, app_amount: null, cash_band: null, cash_amount: null, q_id: null, q_answer: null };
  const tok = String(b.ride || ""); if (!/^[a-z0-9]{8,32}$/.test(tok)) return { ok: false, error: "Bad ride token." }; row.ride_token = tok;
  if (b.method != null && b.method !== "") { if (!METHODS[b.method]) return { ok: false, error: "Unknown answer." }; row.tip_method = b.method; }
  [["app", "app_band", "app_amount"], ["cash", "cash_band", "cash_amount"]].forEach(function (x) {
    const band = b[x[1].replace("_band", "") + "Band"], a = amt(b[x[1].replace("_band", "") + "Amount"]);
    if (band != null && band !== "") { if (!BANDS[band]) { row.__bad = true; } else row[x[1]] = band; }
    if (a === undefined) row.__bad = true; else row[x[2]] = a;
  });
  if (row.__bad) return { ok: false, error: "That amount is not valid." };
  // an app/cash amount only counts when the passenger said they tipped that way
  if (row.tip_method === "cash" || row.tip_method === "notyet" || row.tip_method === "rather_not") { row.app_band = null; row.app_amount = null; }
  if (row.tip_method === "app" || row.tip_method === "notyet" || row.tip_method === "rather_not") { row.cash_band = null; row.cash_amount = null; }
  if (b.q && b.qa) { const q = QUESTIONS.find(function (z) { return z.id === b.q; }); if (!q || !q.options[b.qa]) return { ok: false, error: "Unknown answer." }; row.q_id = q.id; row.q_answer = b.qa; }
  if (!row.tip_method && !row.q_id) return { ok: false, error: "Nothing to save." };
  delete row.__bad; return { ok: true, row: row };
}
// tally(rows, uberByDay) -> per day: answered, in-app reported (exact + band lower bounds), cash reported, Uber's total, gap
function tally(rows, uber) {
  const days = {}; (rows || []).forEach(function (r) {
    const d = days[r.shift_day] = days[r.shift_day] || { day: r.shift_day, rides: {}, answered: 0, methods: {}, appExact: 0, appBandOnly: 0, appBandMin: 0, cashExact: 0, cashBandOnly: 0, cashBandMin: 0 };
    d.rides[r.ride_token] = 1; if (r.tip_method) { d.answered++; d.methods[r.tip_method] = (d.methods[r.tip_method] || 0) + 1; }
    [["app", r.app_amount, r.app_band], ["cash", r.cash_amount, r.cash_band]].forEach(function (x) {
      const k = x[0] === "app" ? "app" : "cash";
      if (x[1] != null) d[k + "Exact"] += +x[1]; else if (x[2] && BANDS[x[2]]) { d[k + "BandOnly"]++; d[k + "BandMin"] += BANDS[x[2]].min; }
    });
  });
  const u = {}; (uber || []).forEach(function (r) { u[r.shift_day] = r.uber_tip_total; if (!days[r.shift_day]) days[r.shift_day] = { day: r.shift_day, rides: {}, answered: 0, methods: {}, appExact: 0, appBandOnly: 0, appBandMin: 0, cashExact: 0, cashBandOnly: 0, cashBandMin: 0 }; });
  return Object.keys(days).sort().reverse().map(function (k) {
    const d = days[k]; d.rides = Object.keys(d.rides).length; const lo = Math.round((d.appExact + d.appBandMin) * 100) / 100;
    d.appReportedAtLeast = lo; d.appExact = Math.round(d.appExact * 100) / 100; d.cashExact = Math.round(d.cashExact * 100) / 100;
    d.cashReportedAtLeast = Math.round((d.cashExact + d.cashBandMin) * 100) / 100;
    d.uberTotal = u[k] != null ? +u[k] : null; d.gap = d.uberTotal != null ? Math.round((lo - d.uberTotal) * 100) / 100 : null; return d;
  });
}
module.exports = { METHODS, BANDS, QUESTIONS, catalogue, validate, tally, shiftDay };
