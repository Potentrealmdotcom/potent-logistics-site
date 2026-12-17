/* MANNY'S WORLD — built only from the locked MASTER FEATURE SPEC (package §3.1). The 22-game LIST is locked; only games whose rules are on record are playable.
   Addition is built exactly (Easy 1–10 / Medium 1–20 / Hard 1–50). The other 21 stay on the list, marked "coming," until their rules reach us (package gap list). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, S = window.AceStore, L = window.AceLogic, D = window.AceDisclaimer;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  $("#line").textContent = D.FOOTER_LINE;
  function modal(t, b) { $("#mt").textContent = t; $("#mb").textContent = b; $("#modal").hidden = false; $("#mx").focus(); }
  $("#disc").onclick = function () { modal("Important to Know", D.DISCLAIMER); };
  $("#mx").onclick = function () { $("#modal").hidden = true; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $("#modal").hidden = true; });
  var PLAYABLE = { "Addition": true };
  var prog = S.get("man:progress", {}), stars = S.get("man:stars", 0), days = S.get("man:days", []), R = S.get("man:reward", { goal: 20, reward: "A reward" });
  var tabs = $("#tabs"), panes = $("#panes"), ORDER = ["games", "stars", "report"], LAB = { games: "GAMES", stars: "MY STARS", report: "REPORT CARD" };
  ORDER.forEach(function (id) { var b = document.createElement("button"); b.textContent = LAB[id]; b.setAttribute("data-t", id); tabs.appendChild(b); var s = document.createElement("div"); s.className = "pane"; s.id = "pane-" + id; s.hidden = true; panes.appendChild(s); });

  function games() {
    var p = $("#pane-games"); p.innerHTML = '<h2>22 GAMES</h2><div class="grid">' + L.GAMES.map(function (g, i) { return '<button class="big-btn' + (PLAYABLE[g] ? "" : '" disabled style="opacity:.45') + '" data-g="' + esc(g) + '">' + (i + 1) + ". " + esc(g) + (PLAYABLE[g] ? "" : "<br><small>coming</small>") + "</button>"; }).join("") + '</div><div id="play"></div>';
    p.querySelectorAll(".big-btn:not([disabled])").forEach(function (b) { b.onclick = function () { addition(); }; });
  }
  function addition(level) {
    var el = $("#play"), lv = level || "Easy", q = L.addQuestion(lv), tries = 0;
    el.innerHTML = '<div class="panel"><div class="modes">' + L.LEVELS.map(function (l) { return '<button class="mode' + (l === lv ? " on" : "") + '" data-l="' + l + '">' + l.toUpperCase() + "</button>"; }).join("") + '</div><div class="q">' + q.a + " + " + q.b + ' = ?</div><div class="row"><input id="ans" inputmode="numeric" aria-label="Answer"/><button id="chk" class="btn">CHECK</button></div><div id="fb"></div></div>';
    el.querySelectorAll(".mode").forEach(function (b) { b.onclick = function () { addition(b.getAttribute("data-l")); }; });
    function check() {
      var v = parseInt($("#ans").value, 10); if (isNaN(v)) return; tries++;
      if (v === q.answer) { L.record(prog, "Addition", lv, tries === 1); S.set("man:progress", prog); if (tries === 1) { stars++; S.set("man:stars", stars); } if (days.indexOf(S.today()) < 0) { days.push(S.today()); S.set("man:days", days); } $("#fb").innerHTML = '<div class="cele">' + (tries === 1 ? "★ GREAT!" : "YOU GOT IT!") + '</div><button id="nxt" class="btn alt">NEXT</button>'; $("#nxt").onclick = function () { addition(lv); }; }
      else { $("#fb").innerHTML = '<div class="hint">Let\'s count it together. ' + esc(L.addHint(q)) + "</div>"; }
    }
    $("#chk").onclick = check; $("#ans").addEventListener("keydown", function (e) { if (e.key === "Enter") check(); });
  }
  function starsPane() {
    var st = L.tokenState({ goal: R.goal, tokens: stars });
    $("#pane-stars").innerHTML = '<h2>MY STARS</h2><div class="panel"><div class="star">★</div><div class="nowbox">' + stars + " stars</div><div class=\"nowbox\" style=\"font-size:18px\">" + st.have + " of " + st.goal + " for: " + esc(R.reward) + '</div><div class="bar"><i style="width:' + st.pct + '%;background:var(--y)"></i></div>' + (st.done ? '<div class="cele">YOU DID IT!</div>' : "") + '</div><div class="panel"><h3>Parent: set the goal</h3><label class="fld">Reward<input id="rw"/></label><label class="fld">Stars needed<input id="rg" type="number" min="1"/></label><button id="rs" class="btn alt">SAVE</button></div>';
    $("#rw").value = R.reward; $("#rg").value = R.goal;
    $("#rs").onclick = function () { R.reward = $("#rw").value.trim() || R.reward; R.goal = Math.max(1, +$("#rg").value || R.goal); S.set("man:reward", R); starsPane(); };
  }
  function report() {
    var rc = L.reportCard(prog), sk = L.streak(days, S.today());
    $("#pane-report").innerHTML = '<h2>LEARNING REPORT CARD</h2><div class="panel printable"><div class="tiny">Day streak: <b>' + sk + "</b></div>" + (rc.rows.length ? '<table class="t"><tr><th>Game</th><th>Tries</th><th>Right</th><th>%</th></tr>' + rc.rows.map(function (r) { return "<tr><td>" + esc(r.game) + "</td><td>" + r.attempts + "</td><td>" + r.correct + "</td><td>" + r.accuracy + "%</td></tr>"; }).join("") + "</table>" : '<p class="empty">Play a game to start the report.</p>') + (rc.mostImproved ? '<p class="tiny">Most improved: <b>' + esc(rc.mostImproved.game) + "</b></p>" : "") + (rc.needsPractice.length ? '<p class="tiny">Could use practice: <b>' + rc.needsPractice.map(function (r) { return esc(r.game); }).join(", ") + "</b></p>" : "") + '</div><button id="rp" class="btn alt">PRINT / SHARE WITH A TEACHER OR TUTOR</button>';
    $("#rp").onclick = function () { window.print(); };
  }
  var DRAW = { games: games, stars: starsPane, report: report };
  function open(id) { ORDER.forEach(function (k) { $("#pane-" + k).hidden = k !== id; }); tabs.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === id); }); DRAW[id](); window.scrollTo(0, 0); }
  tabs.addEventListener("click", function (e) { var t = e.target.getAttribute && e.target.getAttribute("data-t"); if (t) open(t); });
  open("games");
})();
