/* NOIR accounts: sign in with an emailed code (no password), then show the rider's or driver's own view. Everything shown is that person's own data. */
(function () {
  "use strict";
  var API = "/.netlify/functions/noir-account", role = "rider", tok = "", email = "";
  function $(s) { return document.querySelector(s); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  function call(m, b) { return fetch(API, { method: m, headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }).catch(function () { return { ok: false, _s: r.status }; }); }); }
  function say(t) { $("#sm").textContent = t || ""; }
  try { tok = sessionStorage.getItem("noirTok") || ""; } catch (e) { }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-role]"); if (c) { role = c.dataset.role; [].slice.call(document.querySelectorAll("[data-role]")).forEach(function (b) { b.setAttribute("aria-pressed", String(b === c)); }); }
    if (e.target.closest("#send")) { email = $("#em").value.trim(); call("POST", { action: "code", role: role, email: email }).then(function (j) { if (j.ok) { $("#codeBox").hidden = false; say(j.message); } else say(j.error || "Could not send that."); }); }
    if (e.target.closest("#go")) call("POST", { action: "login", role: role, email: email || $("#em").value.trim(), code: $("#cd").value.trim() }).then(function (j) { if (j.ok) { tok = j.token; try { sessionStorage.setItem("noirTok", tok); } catch (x) { } show(); } else say(j.error || "That did not work."); });
    if (e.target.closest("#out")) { tok = ""; try { sessionStorage.removeItem("noirTok"); } catch (x) { } location.reload(); }
    var r = e.target.closest("[data-r]"); if (r) call("POST", { action: "respond", assignmentId: r.dataset.a, to: r.dataset.r }).then(function (j) { if (j.ok) show(); else alert(j.error || "Could not do that."); });
  });
  function ride(x) { return '<div class="bk"><span class="s">' + esc((x.status || "").toUpperCase()) + (x.lane ? " · " + esc(x.lane.toUpperCase()) : "") + "</span> " + esc(fmt.format(new Date(x.startsAt))) + "<br>" + esc(x.pickup) + " → " + esc(x.dropoff) + (x.cabin ? '<br><span class="sub">Cabin: ' + esc(x.cabin) + "</span>" : "") + "</div>"; }
  function show() {
    call("GET").then(function (j) {
      if (!j.ok) { tok = ""; try { sessionStorage.removeItem("noirTok"); } catch (x) { } $("#signin").hidden = false; $("#view").hidden = true; return; }
      $("#signin").hidden = true; var v = $("#view"); v.hidden = false; var h = '<section class="panel"><h2>Hello, ' + esc(j.name || j.email) + '</h2><p class="sub">' + esc(j.email) + ' · <a href="#" id="out">Sign out</a></p></section>';
      if (j.role === "rider") {
        h += '<section class="panel"><h2>My rides</h2>' + (j.rides.length ? j.rides.map(ride).join("") : '<p class="sub">No rides yet. <a href="index.html">Book one</a>.</p>') + "</section>";
        h += '<section class="panel"><h2>My standing routes</h2>' + (j.routes.length ? j.routes.map(function (r) { var u = r.rule || {}; return '<div class="bk"><span class="s">' + esc((r.status || "").toUpperCase()) + " · " + esc(u.frequency) + " " + esc(u.time) + "</span><br>" + esc(r.pickup) + " → " + esc(r.dropoff) + "</div>"; }).join("") : '<p class="sub">None yet.</p>') + "</section>";
        h += '<section class="panel"><h2>Prepaid wallet</h2><p class="sub">' + esc(j.wallet.note) + '</p></section><section class="panel"><h2>Passenger Mode</h2><p class="sub">Set your cabin when you book, and open Passenger Mode in the back seat.</p><a class="btn" href="cabin.html">OPEN PASSENGER MODE</a> <a class="btn ghost" href="index.html">BOOK A RIDE</a></section>';
      } else {
        h += '<section class="panel"><h2>Your status: ' + esc(j.status.toUpperCase()) + '</h2><p class="sub">' + esc(j.next) + "</p>" + (j.todo.length ? "<ul>" + j.todo.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") + "</section>";
        h += '<section class="panel"><h2>Your car</h2>' + (j.cars.length ? j.cars.map(function (c) { return '<div class="k"><span>' + esc([c.year, c.make, c.model, c.color].filter(Boolean).join(" ")) + "</span><b>" + esc(c.status) + "</b></div>"; }).join("") : '<p class="sub">No car on file yet.</p>') + '<p class="sub">' + esc(j.fleetStandard) + "</p></section>";
        h += '<section class="panel"><h2>Rides</h2>' + (j.rides.length ? j.rides.map(function (a) { return (a.ride ? ride(a.ride) : '<div class="bk">Ride</div>') + '<div class="sub">Offer: ' + esc(a.state) + (a.driverPay != null ? " · your pay $" + Number(a.driverPay).toFixed(2) : " · pay not set yet") + (a.riderPrice != null ? " · rider price $" + Number(a.riderPrice).toFixed(2) : "") + "</div>" + (a.state === "offered" ? '<button class="mini" data-a="' + esc(a.id) + '" data-r="accepted">ACCEPT</button> <button class="mini" data-a="' + esc(a.id) + '" data-r="declined">DECLINE (no penalty)</button>' : ""); }).join("") : '<p class="sub">No rides offered yet.</p>') + "</section>";
        h += '<section class="panel"><h2>Earnings</h2><div class="k"><span>Completed trips</span><b>' + j.earnings.trips + '</b></div><div class="k"><span>Your pay</span><b>$' + j.earnings.driverPay.toFixed(2) + '</b></div><div class="k"><span>Tips (100% yours)</span><b>$' + j.earnings.tips.toFixed(2) + '</b></div>' + ((j.earnings.lines || []).length ? '<h3>Where every dollar went</h3>' + j.earnings.lines.map(function (l) { return '<p class="sub">' + esc(l) + '</p>'; }).join("") : "") + '<p class="sub">' + esc(j.earnings.note) + "</p></section>";
      }
      v.innerHTML = h;
    });
  }
  if (tok) show();
})();
