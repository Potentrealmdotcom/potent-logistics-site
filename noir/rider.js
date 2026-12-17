/* NOIR rider page. No framework. Talks only to /.netlify/functions/noir-public. All times are Eastern; the server turns them into real instants.
   Structure (Chat, Dec 17): home = brand, one line, JOIN, BOOK, SIGN-IN, six visual tiles, standing-route shortcut, memberships, business & fleet, help.
   Join = mobile, name, code. Booking = five steps; conditional fields only; preferences come after booking. */
(function () {
  "use strict";
  var API = "/.netlify/functions/noir-public", $ = function (s) { return document.querySelector(s); };
  var TZ = "America/New_York", MONTHS = ["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"], DOW = ["S","M","T","W","T","F","S"];
  var HOUSE_RULE = "420-friendly service. NOIR is a 420-friendly ride service, and these cars can carry the smell of marijuana. That is disclosed here, up front, before you book. There are no refunds for marijuana smell.";   // same locked words the server sends; used only until the server answers
  var cfg = { limits: { maxAdvanceDays: 365, minLeadMin: 60, maxPassengers: 6 }, luxuryArrives: null, pk: {}, house: HOUSE_RULE };
  var TYPES = {
    onetime: { label: "One-Time Ride", icon: '<path d="M12 36V24l6-10h16l6 10v12M10 36h32M18 36v4M34 36v4"/><circle cx="18" cy="30" r="2"/><circle cx="34" cy="30" r="2"/>' },
    route:   { label: "Standing Route", icon: '<path d="M10 16h28l-6-6M38 36H10l6 6"/><path d="M38 16v10M10 36V26"/>' },
    airport: { label: "Airport", icon: '<path d="M8 28l36-10-4-4-14 4-10-10-4 2 6 12-10 4z"/>' },
    datenight: { label: "Date Night", icon: '<path d="M26 40S10 30 10 19a8 8 0 0 1 16-3 8 8 0 0 1 16 3c0 11-16 21-16 21z"/>' },
    fullday: { label: "Full Day", icon: '<circle cx="26" cy="26" r="9"/><path d="M26 6v6M26 40v6M6 26h6M40 26h6M12 12l4 4M36 36l4 4M12 40l4-4M36 16l4-4"/>' },
    assisted: { label: "Assisted Ride", icon: '<circle cx="26" cy="12" r="5"/><path d="M26 18v14M16 26l10-4 10 4M20 46l6-14 6 14"/>' }
  };
  var ORDER = ["onetime", "route", "airport", "datenight", "fullday", "assisted"];
  var st = { type: null, date: null, step: 1, hist: [] };

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function nice(d) { var p = d.split("-"); return MONTHS[+p[1] - 1].charAt(0) + MONTHS[+p[1] - 1].slice(1).toLowerCase() + " " + (+p[2]) + ", " + p[0]; }
  function todayET() { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
  function post(body) { return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return { ok: false, errors: ["Something went wrong. Try again."] }; }); }).catch(function () { return { ok: false, errors: ["No connection. Try again."] }; }); }
  function show(el, kind, lines) { el.innerHTML = '<div class="msg ' + kind + '"><ul>' + [].concat(lines).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>"; }
  function contactOf(name, raw) { raw = String(raw || "").trim(); var o = { name: name }; if (raw.indexOf("@") >= 0) o.email = raw; else o.phone = raw; return o; }
  function times(sel, from, to) { var h = ""; for (var m = from * 60; m <= to * 60; m += 15) { var H = Math.floor(m / 60), M = m % 60, ap = H % 24 >= 12 ? "PM" : "AM", h12 = (H % 24) % 12 || 12; h += '<option value="' + pad(H % 24) + ":" + pad(M) + '">' + h12 + ":" + pad(M) + " " + ap + "</option>"; } sel.innerHTML = h; }
  function minDate() { var t = todayET(), a = cfg.luxuryArrives; if ($("#bClass").value === "luxury" && a && a > t) return a; return t; }

  /* ---- screens ---- */
  var SCREENS = ["home", "join", "book", "memberships", "fleet", "help"];
  function screen(name, push) {
    if (push !== false) st.hist.push(cur);
    SCREENS.forEach(function (n) { $("#s-" + n).hidden = n !== name; }); cur = name; window.scrollTo(0, 0);
    try { history.replaceState(null, "", name === "home" ? location.pathname : "#" + name); } catch (e) { }
  }
  var cur = "home";
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-go]"); if (g) { screen(g.dataset.go); return; }
    if (e.target.closest("[data-back]") && !e.target.closest("#bookBack")) { var p = st.hist.pop(); screen(p || "home", false); }
  });

  /* ---- tiles (visual only, no descriptions) ---- */
  function tileHtml() { return ORDER.map(function (k) { return '<button type="button" class="tile" data-type="' + k + '"><svg viewBox="0 0 52 52" aria-hidden="true">' + TYPES[k].icon + "</svg><span>" + TYPES[k].label + "</span></button>"; }).join(""); }
  $("#tiles").innerHTML = tileHtml(); $("#tiles1").innerHTML = tileHtml();
  document.addEventListener("click", function (e) { var t = e.target.closest(".tile"); if (t) startBook(t.dataset.type); });
  $("#goBook").addEventListener("click", function () { startBook(null); });
  $("#goRoute").addEventListener("click", function () { startBook("route"); });
  $("#goJoin").addEventListener("click", function () { screen("join"); });

  /* ---- JOIN: mobile, name, code ---- */
  function jstep(n) { [1, 2, 3].forEach(function (i) { $("#j" + i).hidden = i !== n; }); [].slice.call(document.querySelectorAll("#s-join .dots li")).forEach(function (li, i) { li.className = i < n ? "on" : ""; }); }
  $("#jNext1").addEventListener("click", function () { if (String($("#jMobile").value).replace(/\D/g, "").length < 10) { $("#jMobile").focus(); return; } jstep(2); });
  $("#jNext2").addEventListener("click", function () { if (!String($("#jName").value).trim()) { $("#jName").focus(); return; } jstep(3); });
  $("#jGo").addEventListener("click", function () {
    var b = $("#jGo"), out = $("#jMsg"); b.disabled = true; out.innerHTML = "";
    post({ action: "interest", website: $("#jHp").value, contact: contactOf($("#jName").value, $("#jMobile").value) }).then(function (j) { b.disabled = false; if (j.ok) show(out, "good", j.message); else show(out, "bad", j.errors || [j.error || "Could not save that. Try again."]); });
  });

  /* ---- calendar ---- */
  function calendar(host, onPick) {
    var t = todayET().split("-"), view = { y: +t[0], m: +t[1] - 1 };
    function draw() {
      var first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay(), days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate(), today = minDate(), maxS = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() + cfg.limits.maxAdvanceDays * 864e5));
      var h = '<div class="cal-h"><button type="button" data-n="-1" aria-label="Previous month">&lsaquo;</button><b>' + MONTHS[view.m] + " " + view.y + '</b><button type="button" data-n="1" aria-label="Next month">&rsaquo;</button></div><div class="grid">';
      DOW.forEach(function (d) { h += '<div class="dow">' + d + "</div>"; });
      for (var i = 0; i < first; i++) h += "<div></div>";
      for (var d = 1; d <= days; d++) { var ds = view.y + "-" + pad(view.m + 1) + "-" + pad(d), off = ds < today || ds > maxS; h += '<button type="button" class="day' + (st.date === ds ? " sel" : "") + '" data-d="' + ds + '"' + (off ? " disabled" : "") + ">" + d + "</button>"; }
      host.innerHTML = h + "</div>";
    }
    host.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.n) { view.m += +b.dataset.n; if (view.m < 0) { view.m = 11; view.y--; } if (view.m > 11) { view.m = 0; view.y++; } draw(); }
      else if (b.dataset.d) { st.date = b.dataset.d; draw(); if (onPick) onPick(); }
    });
    draw(); return { redraw: draw };
  }

  /* ---- booking flow ---- */
  var pax = ""; for (var i = 1; i <= 6; i++) pax += "<option>" + i + "</option>"; $("#bPax").innerHTML = pax;
  times($("#bTime"), 0, 23.75); $("#bTime").value = "09:00";
  times($("#dDinFrom"), 12, 23); $("#dDinFrom").value = "19:00"; times($("#dDinTo"), 12, 26.5); $("#dDinTo").value = "21:00";
  function hoursList(max) { var h = ""; for (var n = 4; n <= max; n++) h += '<option value="' + n + '">' + n + " hours</option>"; $("#fHours").innerHTML = h; $("#fHours").value = String(Math.min(8, max)); }
  hoursList(12);
  var cal = calendar($("#calBook"));
  var chips = ""; for (var di = 0; di < 7; di++) chips += '<button type="button" class="chip" aria-pressed="false" data-i="' + di + '">' + ["SUN","MON","TUE","WED","THU","FRI","SAT"][di] + "</button>"; $("#rDays").innerHTML = chips;
  var HELP = [["door", "Help in and out at the door"], ["bags", "Carry bags or groceries"], ["wait", "Wait at the stop"], ["arm", "An arm to hold"], ["lowvision", "Low vision"]];
  $("#hOpts").innerHTML = HELP.map(function (h) { return '<button type="button" class="chip" aria-pressed="false" data-k="' + h[0] + '">' + esc(h[1]) + "</button>"; }).join("");
  $("#hOpts").addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); });
  $("#rDays").addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (!c) return; if ($("#rFreq").value === "weekly") document.querySelectorAll("#rDays .chip").forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); });
  $("#rFreq").addEventListener("change", function () { var f = $("#rFreq").value; $("#rDaysWrap").hidden = !(f === "weekly" || f === "custom"); });
  $("#bClass").addEventListener("change", function () { var m = minDate(); if (st.date && st.date < m) st.date = null; cal.redraw(); $("#bClassNote").textContent = $("#bClass").value === "luxury" && cfg.luxuryArrives ? "Luxury arrives " + nice(cfg.luxuryArrives) + ". Pick any day on or after it; your request is held until then." : ""; });

  function bstep(n) {
    st.step = n; [1, 2, 3, 4, 5].forEach(function (i) { $("#b" + i).hidden = i !== n; });
    [].slice.call(document.querySelectorAll("#bookDots li")).forEach(function (li, i) { li.className = i < n ? "on" : ""; }); window.scrollTo(0, 0);
  }
  function startBook(type) {
    st.type = type; st.date = null; st.skip1 = !!type; st.hist = ["home"]; screen("book", false);
    ["#m2", "#m3", "#cMsg"].forEach(function (s) { $(s).innerHTML = ""; }); $("#after").hidden = true; $("#cGo").disabled = false;
    if (type) pick(type); else { $("#bookTitle").textContent = "Book a ride"; bstep(1); }
  }
  function pick(type) {
    st.type = type; $("#bookTitle").textContent = TYPES[type].label;
    $("#bToLabel").textContent = type === "datenight" ? "Restaurant" : type === "airport" ? "Airport (or where you are flying from or to)" : "Destination";
    ["route", "airport", "datenight", "fullday", "assisted"].forEach(function (k) { $("#c-" + k).hidden = k !== type; });
    $("#timeRow").hidden = false; cal.redraw(); bstep(2);
  }
  $("#bookBack").addEventListener("click", function () { if (st.step === 1 || (st.step === 2 && st.skip1)) screen("home", false); else bstep(st.step - 1); });
  $("#next2").addEventListener("click", function () { var o = $("#m2"); if (!$("#bFrom").value.trim() || !$("#bTo").value.trim()) return show(o, "bad", "Add your pickup and where you are going."); o.innerHTML = ""; bstep(3); });

  function fields() {
    var t = st.type, o = {};
    if (t === "airport") { o.lane = "airport"; o.direction = $("#aDir").value; o.bags = 2; o.flight = $("#aFlight").value; }
    if (t === "assisted") { o.lane = "help"; o.help = [].slice.call(document.querySelectorAll("#hOpts .chip[aria-pressed=true]")).map(function (c) { return c.dataset.k; }); o.forContact = { name: $("#hName").value, phone: "" }; }
    return o;
  }
  function rule() {
    var f = $("#rFreq").value, days = [].slice.call(document.querySelectorAll("#rDays .chip[aria-pressed=true]")).map(function (c) { return +c.dataset.i; });
    var r = { frequency: f, time: $("#bTime").value, startDate: st.date, endDate: $("#rEnd").value || null, durationMin: +$("#rLen").value };
    if (f === "weekly" || f === "custom") r.days = days; return r;
  }
  $("#next3").addEventListener("click", function () {
    var o = $("#m3"), t = st.type, errs = [];
    if (!st.date) errs.push("Pick a day on the calendar first.");
    if (t === "fullday" && !$("#fPlan").value.trim()) errs.push("Add your stops for the day.");
    if (t === "route") { var f = $("#rFreq").value; if ((f === "weekly" || f === "custom") && !document.querySelector("#rDays .chip[aria-pressed=true]")) errs.push("Pick the days."); }
    if (errs.length) return show(o, "bad", errs); o.innerHTML = "";
    var rows = [["RIDE", TYPES[t].label], ["PICKUP", $("#bFrom").value], [t === "datenight" ? "RESTAURANT" : "TO", $("#bTo").value], ["WHEN", nice(st.date) + ", " + $("#bTime").selectedOptions[0].textContent + " (Eastern)"], ["PASSENGERS", $("#bPax").value]];
    if (t === "route") rows.push(["REPEATS", $("#rFreq").selectedOptions[0].textContent]);
    if (t === "fullday") rows.push(["LENGTH", $("#fHours").value + " hours"]);
    if (t === "datenight") rows.push(["DINNER", $("#dDinFrom").selectedOptions[0].textContent + " to " + $("#dDinTo").selectedOptions[0].textContent]);
    $("#sum").innerHTML = rows.map(function (r) { return "<li><b>" + r[0] + "</b><span>" + esc(r[1]) + "</span></li>"; }).join("");
    $("#priceLine").textContent = (t === "datenight" && cfg.pk.dateNightPrice ? "Date night package: $" + cfg.pk.dateNightPrice + ". " : "") + (t === "fullday" && cfg.pk.dayTerms ? cfg.pk.dayTerms + " " : "") + "Your price is confirmed with you by a person before anything is charged.";
    $("#houseRule").textContent = cfg.house; $("#rPreview").innerHTML = "";
    if (t === "route") post({ action: "preview", klass: $("#bClass").value, rule: rule() }).then(function (j) { if (!j.ok) return; var fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); $("#rPreview").innerHTML = "<li><b>" + j.count + " trips in the next " + j.horizonDays + " days. First ones:</b></li>" + (j.occurrences || []).map(function (x) { return "<li>" + esc(fmt.format(new Date(x.startsAt))) + "</li>"; }).join(""); });
    bstep(4);
  });
  $("#next4").addEventListener("click", function () { bstep(5); });

  function body() {
    var t = st.type, base = { website: $("#cHp").value, klass: $("#bClass").value, pickup: $("#bFrom").value, contact: contactOf($("#cName").value, $("#cContact").value), passengers: +$("#bPax").value };
    if (t === "route") return Object.assign(base, { action: "route", dropoff: $("#bTo").value, rule: rule() });
    if (t === "datenight") return Object.assign(base, { action: "datenight", date: st.date, time: $("#bTime").value, restaurant: $("#bTo").value, dinnerFrom: $("#dDinFrom").value, dinnerTo: $("#dDinTo").value, notes: $("#dPlan").value });
    if (t === "fullday") return Object.assign(base, { action: "fullday", date: st.date, time: $("#bTime").value, hours: +$("#fHours").value, itinerary: $("#fPlan").value, endAt: $("#bTo").value });
    return Object.assign(base, fields(), { action: "book", date: st.date, time: $("#bTime").value, durationMin: 60, dropoff: $("#bTo").value });
  }
  $("#cGo").addEventListener("click", function () {
    var b = $("#cGo"), out = $("#cMsg"); if (!$("#cAgree").checked) return show(out, "bad", "Tick the box to confirm you read the terms and the notice.");
    b.disabled = true; out.innerHTML = "";
    post(body()).then(function (j) { if (j.ok) { show(out, "good", j.message || "Request received."); $("#after").hidden = false; } else { b.disabled = false; show(out, "bad", j.errors || [j.error || "Could not send that. Try again."]); } });
  });

  /* ---- FLEET / BUSINESS ---- */
  $("#iGo").addEventListener("click", function () {
    var b = $("#iGo"), out = $("#iMsg"); b.disabled = true; out.innerHTML = "";
    post({ action: "interest", website: $("#iHp").value, vehicleId: $("#iGo").dataset.v || undefined, contact: contactOf($("#iName").value, $("#iContact").value) }).then(function (j) { b.disabled = false; if (j.ok) show(out, "good", j.message); else show(out, "bad", j.errors || [j.error || "Could not save that. Try again."]); });
  });
  fetch(API).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok) return; cfg.limits = j.limits || cfg.limits; cfg.pk = j.packages || {};
    if (j.cabin && j.cabin.disclosure420) cfg.house = j.cabin.disclosure420;
    if (cfg.pk.dayMaxHours) hoursList(cfg.pk.dayMaxHours);
    if (j.brand) { $("#brandName").textContent = j.brand.name; $("#brandCredit").textContent = j.brand.credit; }
    $("#fleetList").innerHTML = j.fleet.map(function (v) {
      return '<div class="car">' + (v.hero ? '<img class="hero" src="' + esc(v.hero) + '" alt="' + esc(v.name) + (v.color ? ", " + esc(v.color) : "") + '" loading="lazy" />' : "") + '<h3>' + esc(v.name) + (v.year ? " · " + v.year : "") + (v.color ? " · " + esc(v.color) : "") + "</h3><p>" + esc(v.blurb) + '</p><span class="badge' + (v.comingSoon ? " soon" : "") + '">' + (v.comingSoon ? "Coming soon" + (v.arrives ? " · arrives " + nice(v.arrives) : "") : (v.klass === "luxury" ? "Luxury" : "Standard")) + '</span> <a class="vlink" href="car.html?car=' + esc(v.id) + '">WALK AROUND &rsaquo;</a></div>';
    }).join("");
    var lux = j.fleet.filter(function (v) { return v.klass === "luxury" && v.arrives; })[0]; if (lux) { cfg.luxuryArrives = lux.arrives; cal.redraw(); }
    var soon = j.fleet.filter(function (v) { return v.comingSoon; })[0]; if (soon) { $("#fleetInterest").hidden = false; $("#iGo").dataset.v = soon.id; }
  }).catch(function () { });

  var h = (location.hash || "").slice(1), ALIAS = { book: "onetime", route: "route", dn: "datenight", fd: "fullday" };
  if (ALIAS[h]) startBook(ALIAS[h]); else if (h === "join" || h === "fleet" || h === "memberships" || h === "help") screen(h);
})();
