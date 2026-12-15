/* NOIR front end. No framework. Talks only to /.netlify/functions/noir-public. All times are Eastern; the server turns them into real instants. */
(function () {
  "use strict";
  var API = "/.netlify/functions/noir-public", $ = function (s) { return document.querySelector(s); };
  var TZ = "America/New_York", MONTHS = ["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"], DOW = ["S","M","T","W","T","F","S"];
  var cfg = { limits: { maxAdvanceDays: 365, minLeadMin: 60, maxPassengers: 6 }, bookingsOpen: true, luxuryArrives: null }, picked = { book: null, route: null, dn: null, fd: null }, CLS = { book: "#bClass", route: "#rClass", dn: "#dClass", fd: "#fClass" };
  function minDate(key) { var t = todayET(), a = cfg.luxuryArrives; if (CLS[key] && $(CLS[key]).value === "luxury" && a && a > t) return a; return t; }
  function nice(d) { var p = d.split("-"); return MONTHS[+p[1] - 1].charAt(0) + MONTHS[+p[1] - 1].slice(1).toLowerCase() + " " + (+p[2]) + ", " + p[0]; }

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayET() { var p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); return p; }
  function post(body) { return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return { ok: false, errors: ["Something went wrong. Try again."] }; }).then(function (j) { j._s = r.status; return j; }); }).catch(function () { return { ok: false, errors: ["No connection. Try again."] }; }); }
  function show(el, kind, lines) { el.innerHTML = '<div class="msg ' + kind + '"><ul>' + [].concat(lines).map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul></div>"; }
  function contactOf(name, raw) { raw = String(raw || "").trim(); var o = { name: name }; if (raw.indexOf("@") >= 0) o.email = raw; else o.phone = raw; return o; }
  function times(sel, from, to) { var h = ""; for (var m = from * 60; m <= to * 60; m += 15) { var H = Math.floor(m / 60), M = m % 60, ap = H >= 12 ? "PM" : "AM", h12 = H % 12 || 12; h += '<option value="' + pad(H) + ":" + pad(M) + '">' + h12 + ":" + pad(M) + " " + ap + "</option>"; } sel.innerHTML = h; }

  /* ---- calendar ---- */
  function calendar(host, key, onPick) {
    var t = todayET().split("-"), view = { y: +t[0], m: +t[1] - 1 };
    function draw() {
      var first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay(), days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate(), today = minDate(key), max = new Date(Date.now() + cfg.limits.maxAdvanceDays * 864e5), maxS = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(max);
      var h = '<div class="cal-h"><button type="button" data-n="-1" aria-label="Previous month">&lsaquo;</button><b>' + MONTHS[view.m] + " " + view.y + '</b><button type="button" data-n="1" aria-label="Next month">&rsaquo;</button></div><div class="grid">';
      DOW.forEach(function (d) { h += '<div class="dow">' + d + "</div>"; });
      for (var i = 0; i < first; i++) h += "<div></div>";
      for (var d = 1; d <= days; d++) { var ds = view.y + "-" + pad(view.m + 1) + "-" + pad(d), off = ds < today || ds > maxS; h += '<button type="button" class="day' + (picked[key] === ds ? " sel" : "") + '" data-d="' + ds + '"' + (off ? " disabled" : "") + ">" + d + "</button>"; }
      host.innerHTML = h + "</div>";
    }
    host.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.n) { view.m += +b.dataset.n; if (view.m < 0) { view.m = 11; view.y--; } if (view.m > 11) { view.m = 0; view.y++; } draw(); }
      else if (b.dataset.d) { picked[key] = b.dataset.d; draw(); if (onPick) onPick(b.dataset.d); }
    });
    draw(); return { redraw: draw };
  }

  /* ---- tabs ---- */
  function tab(name) {
    ["book", "route", "dn", "fd", "fleet", "join"].forEach(function (n) { var on = n === name; $("#p-" + n).hidden = !on; $("#t-" + n).setAttribute("aria-selected", on ? "true" : "false"); });
    $("#commuteBanner").hidden = name === "route";   // the banner points at the route tab, so it steps aside once you are there
    try { history.replaceState(null, "", "#" + name); } catch (e) { }
  }
  document.querySelector(".tabs").addEventListener("click", function (e) { var b = e.target.closest(".tab"); if (b) tab(b.dataset.tab); });
  document.addEventListener("click", function (e) { var a = e.target.closest("a[data-tab]"); if (a) { e.preventDefault(); tab(a.dataset.tab); window.scrollTo(0, 0); } });   // the commute banner and the "make it a standing route" link

  /* ---- LANES (ranked by the rider research) ---- */
  var LANES = [
    { key: "airport", title: "AIRPORT & EARLY MORNING", line: "A named driver rostered for your flight. Meets you, helps with bags. No lot, no gamble at 4am.", tab: "book" },
    { key: "standing", title: "STANDING ROUTE", line: "Commute, dialysis, school, church. Same driver, a named backup told to you in advance, one price kept.", tab: "route" },
    { key: "help", title: "HELP AT THE DOOR", line: "Door to door for older riders and riders with low vision. A family member can book it for them.", tab: "book" },
    { key: "errands", title: "ERRANDS & FULL DAY", line: "A driver who waits: pharmacy, clinic, shops. Or the whole day. Date night too.", tab: "fd" }
  ];
  function setLane(l) {
    $("#bLane").value = l === "airport" || l === "help" || l === "sanctuary" ? l : ""; $("#laneAirport").hidden = $("#bLane").value !== "airport"; $("#laneHelp").hidden = $("#bLane").value !== "help"; $("#laneSanct").hidden = $("#bLane").value !== "sanctuary";
  }
  $("#laneGrid").innerHTML = LANES.map(function (l, i) { return '<a class="lane" href="#' + l.tab + '" data-lane="' + l.key + '" data-tab="' + l.tab + '"><i>' + (i + 1) + "</i><b>" + esc(l.title) + "</b><span>" + esc(l.line) + "</span></a>"; }).join("");
  $("#laneGrid").addEventListener("click", function (e) { var a = e.target.closest("a[data-lane]"); if (a) setLane(a.dataset.lane); });   // the delegated tab handler below does the switch
  $("#bundleLine").textContent = "Also here: airport run, daily needs ride, care ride for older riders, sanctuary ride (the calm ride home).";
  $("#bLane").addEventListener("change", function () { setLane($("#bLane").value); });
  var HELP = [["door", "Help in and out at the door"], ["bags", "Carry bags or groceries"], ["wait", "Wait at the stop"], ["arm", "An arm to hold"], ["lowvision", "Low vision"]];
  $("#hOpts").innerHTML = HELP.map(function (h) { return '<button type="button" class="chip" aria-pressed="false" data-k="' + h[0] + '">' + esc(h[1]) + "</button>"; }).join("");
  $("#hOpts").addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); });
  function laneFields() {
    var l = $("#bLane").value; if (!l) return {};
    if (l === "airport") return { lane: "airport", direction: $("#bDir").value, bags: +$("#bBags").value, flight: $("#bFlight").value, airline: $("#bAirline").value };
    if (l === "sanctuary") return { lane: "sanctuary", talk: $("#sTalk").value, music: $("#sMusic").value, temp: $("#sTemp").value, stop: $("#sStop").value };
    return { lane: "help", help: [].slice.call(document.querySelectorAll("#hOpts .chip[aria-pressed=true]")).map(function (c) { return c.dataset.k; }), forContact: { name: $("#hName").value, phone: $("#hPhone").value } };
  }


  /* ---- CABIN SETUP (Passenger Mode, captured at booking so the cabin is set before the door opens) ---- */
  function cabinSel(id, label, table, blank) { var o = '<option value="">' + blank + "</option>"; Object.keys(table).forEach(function (k) { o += '<option value="' + k + '">' + esc(table[k]) + "</option>"; }); return "<label>" + label + '</label><select data-c="' + id + '">' + o + "</select>"; }
  function buildCabin(cat) {
    [].slice.call(document.querySelectorAll("details.cabin")).forEach(function (d) {
      var h = '<p class="note">Everything here is optional. Water, fragrance, a fresh-air stop and occasion setup are confirmed with you by a person; nothing is charged here.</p><div class="row"><div>' + cabinSel("mood", "Mood lighting", cat.moods, "No preference") + "</div><div>" + cabinSel("scent", "Scent", cat.scents, "No preference") + '</div></div><div class="row"><div>' + cabinSel("talk", "Talk", cat.talk, "No preference") + "</div><div>" + cabinSel("music", "Music", cat.music, "No preference") + "</div></div>" + cabinSel("air", "Cabin air", cat.air, "No preference") + '<label>Add-ons</label><div class="chips">';
      Object.keys(cat.addons).forEach(function (k) { h += '<button type="button" class="chip" aria-pressed="false" data-a="' + k + '">' + esc(cat.addons[k].label) + " $" + cat.addons[k].price + "</button>"; });
      h += '</div><div data-occ hidden><label>What is the occasion?</label><input data-c="occasion" maxlength="80" /></div><p class="note" data-tot></p><p class="note disc420">' + esc(cat.disclosure420) + "</p>";
      var body = d.querySelector(".cabinBody"); body.innerHTML = h;
      body.addEventListener("click", function (e) { var b = e.target.closest(".chip"); if (!b) return; b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"); var on = [].slice.call(body.querySelectorAll(".chip[aria-pressed=true]")).map(function (c) { return c.dataset.a; }), t = on.reduce(function (s, k) { return s + cat.addons[k].price; }, 0); body.querySelector("[data-occ]").hidden = on.indexOf("occasion") < 0; body.querySelector("[data-tot]").textContent = on.length ? "Add-ons total: $" + t : ""; });
    });
  }
  function cabinOf(key) {
    var d = document.querySelector('details.cabin[data-cabin="' + key + '"]'); if (!d || !d.querySelector("select")) return undefined;
    var c = {}; [].slice.call(d.querySelectorAll("select[data-c]")).forEach(function (s) { if (s.value) c[s.dataset.c] = s.value; });
    var a = [].slice.call(d.querySelectorAll(".chip[aria-pressed=true]")).map(function (x) { return x.dataset.a; }); if (a.length) { c.addons = a; var o = d.querySelector("input[data-c=occasion]").value; if (o) c.occasion = o; }
    return Object.keys(c).length ? c : undefined;
  }

  /* ---- BOOK ---- */
  var pax = ""; for (var i = 1; i <= 6; i++) pax += "<option>" + i + "</option>"; $("#bPax").innerHTML = pax;
  times($("#bTime"), 0, 23.75); $("#bTime").value = "09:00";
  var calBook = calendar($("#calBook"), "book");
  $("#bClass").addEventListener("change", function () {
    var m = minDate("book"); if (picked.book && picked.book < m) picked.book = null; calBook.redraw();
    $("#bClassNote").textContent = $("#bClass").value === "luxury" && cfg.luxuryArrives ? "The Stelvio Quadrifoglio arrives " + nice(cfg.luxuryArrives) + ". Pre-book any day on or after it; your request is held until then." : "";
  });
  $("#bGo").addEventListener("click", function () {
    var b = $("#bGo"), out = $("#bMsg"); if (!picked.book) return show(out, "bad", "Pick a day on the calendar first.");
    b.disabled = true; out.innerHTML = "";
    post(Object.assign(laneFields(), { cabin: cabinOf("book"), action: "book", website: $("#bHp").value, date: picked.book, time: $("#bTime").value, durationMin: +$("#bLen").value, pickup: $("#bFrom").value, dropoff: $("#bTo").value, klass: $("#bClass").value, passengers: +$("#bPax").value, notes: $("#bNotes").value, contact: contactOf($("#bName").value, $("#bContact").value) })).then(function (j) {
      b.disabled = false;
      if (j.ok) show(out, "good", j.message || "Request received."); else show(out, "bad", j.errors || [j.error || "Could not send that. Try again."]);
    });
  });

  /* ---- STANDING ROUTE ---- */
  times($("#rTime"), 0, 23.75); $("#rTime").value = "07:30";
  var chips = ""; ["S","M","T","W","T","F","S"].forEach(function (d, i) { chips += '<button type="button" class="chip" aria-pressed="false" data-i="' + i + '">' + ["SUN","MON","TUE","WED","THU","FRI","SAT"][i] + "</button>"; }); $("#rDays").innerHTML = chips;
  $("#rStart").value = todayET(); $("#rStart").min = todayET();
  $("#rClass").addEventListener("change", function () { var m = minDate("route"); $("#rStart").min = m; if ($("#rStart").value < m) $("#rStart").value = m; $("#rClassNote").textContent = $("#rClass").value === "luxury" && cfg.luxuryArrives ? "Luxury standing routes start " + nice(cfg.luxuryArrives) + " or later." : ""; preview(); });
  function rule() {
    var f = $("#rFreq").value, days = [].slice.call(document.querySelectorAll("#rDays .chip[aria-pressed=true]")).map(function (c) { return +c.dataset.i; });
    var r = { frequency: f, time: $("#rTime").value, startDate: $("#rStart").value, endDate: $("#rEnd").value || null, durationMin: +$("#rLen").value };
    if (f === "weekly" || f === "custom") r.days = days; return r;
  }
  var pvTimer;
  function preview() {
    clearTimeout(pvTimer); pvTimer = setTimeout(function () {
      var f = $("#rFreq").value; $("#rDaysWrap").hidden = !(f === "weekly" || f === "custom");
      post({ action: "preview", klass: $("#rClass").value, rule: rule() }).then(function (j) {
        var el = $("#rPreview"); if (!j.ok) { el.innerHTML = ""; return; }
        var fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
        el.innerHTML = '<li><b>' + j.count + " trips in the next " + j.horizonDays + " days. First ones:</b></li>" + (j.occurrences || []).map(function (o) { return "<li>" + esc(fmt.format(new Date(o.startsAt))) + "</li>"; }).join("");
      });
    }, 250);
  }
  ["rFreq", "rTime", "rLen", "rStart", "rEnd"].forEach(function (id) { $("#" + id).addEventListener("change", preview); });
  $("#rDays").addEventListener("click", function (e) { var c = e.target.closest(".chip"); if (!c) return; if ($("#rFreq").value === "weekly") document.querySelectorAll("#rDays .chip").forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true"); preview(); });
  $("#rGo").addEventListener("click", function () {
    var b = $("#rGo"), out = $("#rMsg"); b.disabled = true; out.innerHTML = "";
    post({ action: "route", website: $("#rHp").value, klass: $("#rClass").value, rule: rule(), pickup: $("#rFrom").value, dropoff: $("#rTo").value, contact: contactOf($("#rName").value, $("#rContact").value) }).then(function (j) {
      b.disabled = false; if (j.ok) show(out, "good", j.message); else show(out, "bad", j.errors || [j.error || "Could not save that. Try again."]);
    });
  });

  /* ---- DATE NIGHT ---- */
  var dp = ""; for (var di = 1; di <= 4; di++) dp += "<option>" + di + "</option>"; $("#dPax").innerHTML = dp; $("#dPax").value = "2";
  times($("#dTime"), 12, 22); $("#dTime").value = "18:00"; times($("#dDinFrom"), 12, 23); $("#dDinFrom").value = "19:00"; times($("#dDinTo"), 12, 26.5); $("#dDinTo").value = "21:00";
  $("#dAfter").innerHTML = '<option value="">When dinner ends</option>' + $("#dDinTo").innerHTML; $("#dAfter").value = "";
  var calDn = calendar($("#calDn"), "dn");
  $("#dClass").addEventListener("change", function () { var m = minDate("dn"); if (picked.dn && picked.dn < m) picked.dn = null; calDn.redraw(); });
  $("#dGo").addEventListener("click", function () {
    var b = $("#dGo"), out = $("#dMsg"); if (!picked.dn) return show(out, "bad", "Pick your date on the calendar first.");
    b.disabled = true; out.innerHTML = "";
    post({ cabin: cabinOf("dn"), action: "datenight", website: $("#dHp").value, date: picked.dn, time: $("#dTime").value, pickup: $("#dFrom").value, restaurant: $("#dRest").value, restaurantAddress: $("#dRestAddr").value, dinnerFrom: $("#dDinFrom").value, dinnerTo: $("#dDinTo").value, pickupAfter: $("#dAfter").value || undefined, returnTo: $("#dRet").value, occasion: $("#dOcc").value, klass: $("#dClass").value, passengers: +$("#dPax").value, notes: $("#dNotes").value, contact: contactOf($("#dName").value, $("#dContact").value) }).then(function (j) {
      b.disabled = false; if (j.ok) show(out, "good", j.message || "Request received."); else show(out, "bad", j.errors || [j.error || "Could not send that. Try again."]);
    });
  });

  /* ---- FULL DAY ---- */
  var fp = ""; for (var fi = 1; fi <= 6; fi++) fp += "<option>" + fi + "</option>"; $("#fPax").innerHTML = fp;
  times($("#fTime"), 5, 14); $("#fTime").value = "09:00";
  function hoursList(max) { var h = ""; for (var n = 4; n <= max; n++) h += '<option value="' + n + '">' + n + " hours</option>"; $("#fHours").innerHTML = h; $("#fHours").value = String(Math.min(8, max)); }
  hoursList(12);
  var calFd = calendar($("#calFd"), "fd");
  $("#fClass").addEventListener("change", function () { var m = minDate("fd"); if (picked.fd && picked.fd < m) picked.fd = null; calFd.redraw(); });
  $("#fGo").addEventListener("click", function () {
    var b = $("#fGo"), out = $("#fMsg"); if (!picked.fd) return show(out, "bad", "Pick your day on the calendar first.");
    b.disabled = true; out.innerHTML = "";
    post({ cabin: cabinOf("fd"), action: "fullday", website: $("#fHp").value, date: picked.fd, time: $("#fTime").value, hours: +$("#fHours").value, pickup: $("#fFrom").value, itinerary: $("#fPlan").value, endAt: $("#fEnd").value, occasion: $("#fOcc").value, klass: $("#fClass").value, passengers: +$("#fPax").value, notes: $("#fNotes").value, contact: contactOf($("#fName").value, $("#fContact").value) }).then(function (j) {
      b.disabled = false; if (j.ok) show(out, "good", j.message || "Request received."); else show(out, "bad", j.errors || [j.error || "Could not send that. Try again."]);
    });
  });

  /* ---- FLEET / JOIN ---- */
  function interest(ids, extra) {
    var b = $(ids.go), out = $(ids.msg); b.disabled = true; out.innerHTML = "";
    post(Object.assign({ action: "interest", website: $(ids.hp).value, contact: contactOf($(ids.name).value, $(ids.contact).value) }, extra || {})).then(function (j) { b.disabled = false; if (j.ok) show(out, "good", j.message); else show(out, "bad", j.errors || [j.error || "Could not save that. Try again."]); });
  }
  $("#iGo").addEventListener("click", function () { interest({ go: "#iGo", msg: "#iMsg", hp: "#iHp", name: "#iName", contact: "#iContact" }, { vehicleId: $("#iGo").dataset.v || undefined }); });
  $("#jGo").addEventListener("click", function () { interest({ go: "#jGo", msg: "#jMsg", hp: "#jHp", name: "#jName", contact: "#jContact" }, { kind: "driver" }); });

  fetch(API).then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.ok) return; cfg.limits = j.limits || cfg.limits; if (j.cabin) { buildCabin(j.cabin); [].slice.call(document.querySelectorAll("details.cabin")).forEach(function (d) { d.hidden = false; }); } cfg.bookingsOpen = j.bookingsOpen;
    var pk = j.packages || {};   // Tony's package numbers, shown only once he has set them
    if (pk.dateNightPrice) $("#dPrice").textContent = "Date night package: $" + pk.dateNightPrice + ".";
    if (pk.dayTerms) $("#fTerms").textContent = pk.dayTerms;
    if (pk.dayMaxHours) { hoursList(pk.dayMaxHours); }
    if (j.brand) { $("#brandName").textContent = j.brand.name; $("#brandCredit").textContent = j.brand.credit; }
    $("#fleetList").innerHTML = j.fleet.map(function (v) {
      return '<div class="car">' + (v.hero ? '<img class="hero" src="' + esc(v.hero) + '" alt="' + esc(v.name) + (v.color ? ", " + esc(v.color) : "") + '" loading="lazy" />' : "") + '<h3>' + esc(v.name) + (v.year ? " · " + v.year : "") + (v.color ? " · " + esc(v.color) : "") + "</h3><p>" + esc(v.blurb) + '</p><span class="badge' + (v.comingSoon ? " soon" : "") + '">' + (v.comingSoon ? "Coming soon" + (v.arrives ? " · arrives " + nice(v.arrives) : "") : (v.klass === "luxury" ? "Luxury" : "Standard")) + '</span> <a class="vlink" href="car.html?car=' + esc(v.id) + '">WALK AROUND &rsaquo;</a></div>';
    }).join("");
    var lux = j.fleet.filter(function (v) { return v.klass === "luxury" && v.arrives; })[0]; if (lux) { cfg.luxuryArrives = lux.arrives; calBook.redraw(); }
    var soon = j.fleet.filter(function (v) { return v.comingSoon; })[0]; if (soon) { $("#fleetInterest").hidden = false; $("#iGo").dataset.v = soon.id; }
  }).catch(function () { });
  var h = (location.hash || "").slice(1); if (["book", "route", "dn", "fd", "fleet", "join"].indexOf(h) >= 0) tab(h);
  preview();
})();
