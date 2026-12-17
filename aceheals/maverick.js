/* MAVERICK'S WORLD — built only from the locked MASTER FEATURE SPEC (package §3.1). Gaps are NOT filled: see the report to Quill. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, S = window.AceStore, L = window.AceLogic, D = window.AceDisclaimer, C = window.AceContent;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  $("#line").textContent = D.FOOTER_LINE;
  function modal(t, b) { $("#mt").textContent = t; $("#mb").textContent = b; $("#modal").hidden = false; $("#mx").focus(); }
  $("#disc").onclick = function () { modal("Important to Know", D.DISCLAIMER); };
  $("#mx").onclick = function () { $("#modal").hidden = true; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $("#modal").hidden = true; });

  var P = {}; // pane id -> { label, html(), init() }
  var ORDER = ["calm", "timer", "tokens", "schedule", "aac", "stories", "hiphop", "meltdown", "sensory", "speech", "asl"];

  // ---- Calm Down Corner ----
  var breathT = null;
  P.calm = { label: "CALM DOWN", html: function () {
    return '<h2>CALM DOWN CORNER</h2><div class="panel"><h3>Breathing</h3><div id="bub" class="bubble">Ready</div><button id="bgo" class="btn alt">START</button><p class="tiny">In 4 · Hold 4 · Out 4</p></div>' +
      '<div class="panel"><h3>5-4-3-2-1 Grounding</h3><div id="gr" class="nowbox"></div><button id="gnx" class="btn alt">NEXT</button></div>' +
      '<div class="panel"><h3>Sensory Menu</h3><div class="grid" id="sm">' + L.SENSORY_MENU.map(function (m) { return '<button class="big-btn" data-m="' + esc(m) + '">' + esc(m) + "</button>"; }).join("") + '</div></div>' +
      '<div class="panel"><h3>My Calm Down Kit</h3><div class="row"><input id="kit" placeholder="Add something that helps" aria-label="Add to kit"/><button id="kadd" class="btn">ADD</button></div><div class="grid" id="kl"></div></div>';
  }, init: function () {
    var sec = 0, bub = $("#bub");
    function stop() { clearInterval(breathT); breathT = null; bub.className = "bubble"; bub.textContent = "Ready"; $("#bgo").textContent = "START"; }
    $("#bgo").onclick = function () { if (breathT) { stop(); return; } sec = 0; $("#bgo").textContent = "STOP"; var tick = function () { var p = L.breathPhaseAt(sec); bub.className = "bubble " + p.phase; bub.textContent = p.phase === "inhale" ? "In" : p.phase === "hold" ? "Hold" : "Out"; sec++; }; tick(); breathT = setInterval(tick, 1000); };
    var gi = 0, gr = function () { var g = L.GROUNDING[gi]; $("#gr").textContent = g[0] + " things you can " + g[1]; }; gr();
    $("#gnx").onclick = function () { gi = (gi + 1) % L.GROUNDING.length; gr(); };
    document.querySelectorAll("#sm .big-btn").forEach(function (b) { b.onclick = function () { b.classList.toggle("on"); }; });
    var kit = S.get("mav:kit", []), paint = function () { $("#kl").innerHTML = kit.map(function (k, i) { return '<button class="big-btn" data-i="' + i + '">' + esc(k) + "</button>"; }).join("") || '<p class="empty">Your kit is empty. A parent can add items.</p>'; document.querySelectorAll("#kl .big-btn").forEach(function (b) { b.onclick = function () { kit.splice(+b.getAttribute("data-i"), 1); S.set("mav:kit", kit); paint(); }; }); }; paint();
    $("#kadd").onclick = function () { var v = $("#kit").value.trim(); if (!v) return; kit.push(v); S.set("mav:kit", kit); $("#kit").value = ""; paint(); };
  } };

  // ---- Visual Timer (no numbers) ----
  var timerT = null;
  P.timer = { label: "TIMER", html: function () { return '<h2>VISUAL TIMER</h2><div class="grid" id="tp">' + L.TIMER_PRESETS.map(function (m) { return '<button class="big-btn" data-m="' + m + '">' + m + " min</button>"; }).join("") + '</div><div id="tf" class="tfill" style="margin-top:14px"><i id="ti"></i></div><button id="tx" class="btn alt" style="margin-top:10px">STOP</button>'; },
    init: function () {
      function stop() { clearInterval(timerT); timerT = null; }
      document.querySelectorAll("#tp .big-btn").forEach(function (b) { b.onclick = function () { stop(); var mins = +b.getAttribute("data-m"), t0 = Date.now(); $("#tf").classList.remove("end"); $("#ti").style.height = "0%"; timerT = setInterval(function () { var f = L.timerFill((Date.now() - t0) / 1000, mins); $("#ti").style.height = Math.round(f * 100) + "%"; if (f >= 1) { stop(); $("#tf").classList.add("end"); } }, 1000); }; });
      $("#tx").onclick = function () { stop(); $("#ti").style.height = "0%"; $("#tf").classList.remove("end"); };
    } };

  // ---- Token Board ----
  P.tokens = { label: "TOKENS", html: function () { return '<h2>TOKEN BOARD</h2><div class="panel"><div id="tb"></div></div><div class="panel"><h3>Parent: set the goal</h3><label class="fld">Reward<input id="trw" placeholder="iPad time"/></label><label class="fld">Tokens needed<input id="tgl" type="number" min="1" value="5"/></label><button id="tset" class="btn alt">SAVE GOAL</button><button id="tnew" class="btn alt" style="margin-top:8px">START A NEW BOARD</button></div><div class="panel"><h3>Token history</h3><div id="th"></div></div>'; },
    init: function () {
      var B = S.get("mav:tokens", { goal: 5, reward: "iPad time", tokens: 0, history: [] });
      function paint() { var st = L.tokenState(B); $("#tb").innerHTML = '<div class="star">' + (st.done ? "★" : "☆") + '</div><div class="nowbox">' + st.have + " of " + st.goal + " tokens = " + esc(B.reward) + '</div><div class="bar"><i style="width:' + st.pct + '%;background:var(--y)"></i></div>' + (st.done ? '<div class="cele">YOU DID IT! ' + esc(B.reward).toUpperCase() + "</div>" : '<button id="tadd" class="btn alt" style="margin-top:12px">ADD A TOKEN ★</button>'); var a = $("#tadd"); if (a) a.onclick = function () { B.tokens++; B.history.unshift(S.today()); S.set("mav:tokens", B); paint(); }; $("#th").innerHTML = B.history.length ? B.history.slice(0, 30).map(function (d) { return "<div class=\"tiny\">★ " + esc(d) + "</div>"; }).join("") : '<p class="empty">No tokens yet.</p>'; }
      $("#tset").onclick = function () { B.reward = $("#trw").value.trim() || B.reward; B.goal = Math.max(1, +$("#tgl").value || B.goal); S.set("mav:tokens", B); paint(); };
      $("#tnew").onclick = function () { B.tokens = 0; S.set("mav:tokens", B); paint(); };
      $("#trw").value = B.reward; $("#tgl").value = B.goal; paint();
    } };

  // ---- Visual Daily Schedule ----
  P.schedule = { label: "SCHEDULE", html: function () { return '<h2>MY DAY</h2><div class="panel"><h3>What\'s Next?</h3><div id="nx" class="nowbox"></div></div><div id="sch"></div><div class="panel"><h3>Add a task</h3><label class="fld">When<select id="sp">' + L.PERIODS.map(function (p) { return "<option>" + p + "</option>"; }).join("") + '</select></label><div class="row"><input id="st" placeholder="Task" aria-label="Task"/><button id="sa" class="btn">ADD</button></div></div>'; },
    init: function () {
      var T = S.get("mav:schedule", []);
      function paint() { var n = L.nextTask(T); $("#nx").textContent = n ? n.text : (T.length ? "All done!" : "Add a task to begin"); $("#sch").innerHTML = L.PERIODS.map(function (p) { var items = T.map(function (t, i) { return { t: t, i: i }; }).filter(function (x) { return x.t.period === p; }); return items.length ? "<h3>" + p.toUpperCase() + "</h3>" + items.map(function (x) { return '<div class="task' + (x.t.done ? " done" : "") + '" data-i="' + x.i + '"><span class="ck">' + (x.t.done ? "✓" : "") + "</span>" + esc(x.t.text) + "</div>"; }).join("") : ""; }).join(""); document.querySelectorAll("#sch .task").forEach(function (e) { e.onclick = function () { var t = T[+e.getAttribute("data-i")]; t.done = !t.done; S.set("mav:schedule", T); paint(); }; }); }
      $("#sa").onclick = function () { var v = $("#st").value.trim(); if (!v) return; T.push({ period: $("#sp").value, text: v, done: false }); S.set("mav:schedule", T); $("#st").value = ""; paint(); }; paint();
    } };

  // ---- AAC (Reading Cards + sentence strip + custom words) ----
  P.aac = { label: "TALK", html: function () { return '<h2>TALK BOARD</h2><div class="panel"><div id="strip" class="pillrow"></div><div class="row"><button id="sall" class="btn">SPEAK ALL</button><button id="sclr" class="btn alt">CLEAR</button></div></div><div class="panel"><div class="row"><button id="hc" class="btn alt">HIGH CONTRAST</button><button id="lg" class="btn alt">LARGE BUTTONS</button></div></div><h3>READING CARDS</h3><div class="grid" id="rc"></div><h3>MY WORDS</h3><div class="grid" id="mw"></div><div class="panel"><div class="row"><input id="nw" placeholder="Add a word or phrase" aria-label="New word"/><button id="nwa" class="btn">ADD</button></div></div><h3>RECENTLY USED</h3><div class="grid" id="ru"></div>'; },
    init: function () {
      var words = [], mine = S.get("mav:words", []), recent = S.get("mav:recent", []), fav = S.get("mav:fav", []);
      function say(w) { S.speak(w, 0.85); words = L.sentenceStrip(words, w); recent = [w].concat(recent.filter(function (x) { return x !== w; })).slice(0, 8); S.set("mav:recent", recent); paint(); }
      function btn(w, k) { return '<button class="big-btn' + (fav.indexOf(w) >= 0 ? " on" : "") + '" data-k="' + k + '" data-w="' + esc(w) + '">' + esc(w) + "</button>"; }
      function paint() {
        var all = L.READING_CARDS.concat(mine), pinned = all.filter(function (w) { return fav.indexOf(w) >= 0; }), rest = all.filter(function (w) { return fav.indexOf(w) < 0; });
        $("#rc").innerHTML = pinned.concat(rest).filter(function (w) { return L.READING_CARDS.indexOf(w) >= 0; }).map(function (w) { return btn(w, "r"); }).join("");
        $("#mw").innerHTML = mine.map(function (w) { return btn(w, "m"); }).join("") || '<p class="empty">A parent can add words here.</p>';
        $("#ru").innerHTML = recent.map(function (w) { return btn(w, "u"); }).join("") || '<p class="empty">Nothing yet.</p>';
        $("#strip").innerHTML = words.map(function (w) { return '<span class="wpill">' + esc(w) + "</span>"; }).join("");
        document.querySelectorAll("#rc .big-btn,#mw .big-btn,#ru .big-btn").forEach(function (b) { var w = b.getAttribute("data-w"), pt; b.onclick = function () { say(w); }; b.oncontextmenu = function (e) { e.preventDefault(); fav = fav.indexOf(w) >= 0 ? fav.filter(function (x) { return x !== w; }) : fav.concat([w]); S.set("mav:fav", fav); paint(); }; b.ontouchstart = function () { pt = setTimeout(function () { fav = fav.indexOf(w) >= 0 ? fav.filter(function (x) { return x !== w; }) : fav.concat([w]); S.set("mav:fav", fav); paint(); }, 700); }; b.ontouchend = function () { clearTimeout(pt); }; });
      }
      $("#sall").onclick = function () { if (words.length) S.speak(words.join(" "), 0.85); };
      $("#sclr").onclick = function () { words = []; paint(); };
      $("#nwa").onclick = function () { var v = $("#nw").value.trim(); if (!v) return; mine.push(v); S.set("mav:words", mine); $("#nw").value = ""; paint(); };
      $("#hc").onclick = function () { document.body.classList.toggle("hc"); }; $("#lg").onclick = function () { document.body.classList.toggle("lg"); };
      paint();
    } };

  // ---- Social Stories (8 pre-built, panel text from the old app's content.js) ----
  P.stories = { label: "STORIES", html: function () { return '<h2>SOCIAL STORIES</h2><div class="grid" id="sl"></div><div id="sv"></div><div class="panel"><h3>Make my own story</h3><label class="fld">Title<input id="cst"/></label><label class="fld">Panels, one line each<textarea id="csp" rows="4"></textarea></label><button id="csa" class="btn alt">SAVE STORY</button></div>'; },
    init: function () {
      var mine = S.get("mav:stories", []), fav = S.get("mav:storyfav", []), all = function () { return C.SOCIAL_STORIES.concat(mine.map(function (m, i) { return { id: "my" + i, title: m.title, emoji: "★", panels: m.panels.map(function (t) { return ["★", t]; }) }; })); };
      function list() { $("#sl").innerHTML = all().sort(function (a, b) { return (fav.indexOf(b.id) >= 0) - (fav.indexOf(a.id) >= 0); }).map(function (s) { return '<button class="big-btn' + (fav.indexOf(s.id) >= 0 ? " on" : "") + '" data-id="' + esc(s.id) + '"><span style="font-size:30px">' + s.emoji + "</span><br>" + esc(s.title) + "</button>"; }).join(""); document.querySelectorAll("#sl .big-btn").forEach(function (b) { b.onclick = function () { read(b.getAttribute("data-id"), 0); }; }); }
      function read(id, i) { var st = all().filter(function (s) { return s.id === id; })[0], pn = st.panels[i]; $("#sv").innerHTML = '<div class="panel"><h3>' + esc(st.title) + " · " + (i + 1) + " of " + st.panels.length + '</h3><div class="star" style="font-size:90px">' + pn[0] + '</div><div class="nowbox" style="font-size:20px">' + esc(pn[1]) + '</div><div class="row"><button id="sb" class="btn alt">‹ BACK</button><button id="ss" class="btn alt">READ ALOUD</button><button id="sn" class="btn alt">' + (i + 1 < st.panels.length ? "NEXT ›" : "THE END") + '</button></div><button id="sf" class="btn alt" style="margin-top:8px">' + (fav.indexOf(id) >= 0 ? "★ FAVORITE" : "☆ MAKE FAVORITE") + "</button></div>";
        $("#sb").onclick = function () { if (i > 0) read(id, i - 1); }; $("#ss").onclick = function () { S.speak(pn[1], 0.85); }; $("#sn").onclick = function () { if (i + 1 < st.panels.length) read(id, i + 1); else $("#sv").innerHTML = ""; };
        $("#sf").onclick = function () { fav = fav.indexOf(id) >= 0 ? fav.filter(function (x) { return x !== id; }) : fav.concat([id]); S.set("mav:storyfav", fav); list(); read(id, i); }; $("#sv").scrollIntoView({ behavior: "smooth" }); }
      $("#csa").onclick = function () { var t = $("#cst").value.trim(), ps = $("#csp").value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean); if (!t || !ps.length) return; mine.push({ title: t, panels: ps }); S.set("mav:stories", mine); $("#cst").value = ""; $("#csp").value = ""; list(); };
      list();
    } };

  // ---- Hip Hop Therapy Sessions (5 guided sessions, cues from content.js; 3/5/10 min) ----
  var hhT = null;
  P.hiphop = { label: "MOVE", html: function () { return '<h2>HIP HOP SESSIONS</h2><div class="modes" id="hm">' + [3, 5, 10].map(function (m, i) { return '<button class="mode' + (i === 1 ? " on" : "") + '" data-m="' + m + '">' + m + " MIN</button>"; }).join("") + '</div><div class="grid" id="hs">' + C.HIP_HOP_SESSIONS.map(function (h) { return '<button class="big-btn" data-id="' + h.id + '"><span style="font-size:30px">' + h.emoji + "</span><br>" + esc(h.name) + "</button>"; }).join("") + '</div><div id="hv"></div>'; },
    init: function () {
      var mins = 5; document.querySelectorAll("#hm .mode").forEach(function (b) { b.onclick = function () { mins = +b.getAttribute("data-m"); document.querySelectorAll("#hm .mode").forEach(function (x) { x.classList.toggle("on", x === b); }); }; });
      document.querySelectorAll("#hs .big-btn").forEach(function (b) { b.onclick = function () { clearInterval(hhT); var h = C.HIP_HOP_SESSIONS.filter(function (x) { return x.id === b.getAttribute("data-id"); })[0], n = 0, end = Date.now() + mins * 60000; function tick() { if (Date.now() >= end) { clearInterval(hhT); $("#hv").innerHTML = '<div class="panel"><div class="cele">ALL DONE ★</div></div>'; return; } var cue = h.cues[n++ % h.cues.length]; $("#hv").innerHTML = '<div class="panel"><h3>' + esc(h.name) + '</h3><div class="nowbox">' + esc(cue) + '</div><button id="hx" class="btn alt">STOP</button></div>'; $("#hx").onclick = function () { clearInterval(hhT); $("#hv").innerHTML = ""; }; } tick(); hhT = setInterval(tick, 10000); }; });
    } };

  // ---- Meltdown & Behavior Tracker ----
  P.meltdown = { label: "TRACKER", html: function () { return '<h2>MELTDOWN &amp; BEHAVIOR TRACKER</h2><div class="panel"><label class="fld">Location<input id="ml"/></label><label class="fld">Trigger<select id="mt2">' + L.TRIGGERS.map(function (t) { return "<option>" + t + "</option>"; }).join("") + '</select></label><label class="fld">How big (1–5)<select id="mi">' + [1, 2, 3, 4, 5].map(function (n) { return "<option>" + n + "</option>"; }).join("") + '</select></label><label class="fld">What helped<textarea id="mh" rows="2"></textarea></label><button id="msv" class="btn alt">SAVE ENTRY</button></div><div class="panel printable"><h3>Patterns</h3><div id="mp"></div><h3>Log</h3><div id="mlg"></div></div><button id="mpr" class="btn alt">PRINT / SAVE AS PDF FOR THE DOCTOR OR THERAPIST</button>'; },
    init: function () {
      var Lg = S.get("mav:meltdowns", []);
      function paint() { var c = L.patternCounts(Lg); $("#mp").innerHTML = L.TRIGGERS.map(function (t) { return '<div class="tiny">' + t + ": <b>" + c[t] + "</b></div>"; }).join(""); $("#mlg").innerHTML = Lg.length ? '<table class="t"><tr><th>When</th><th>Where</th><th>Trigger</th><th>1–5</th><th>Helped</th></tr>' + Lg.map(function (e) { return "<tr><td>" + esc(e.date + " " + e.time) + "</td><td>" + esc(e.location) + "</td><td>" + esc(e.trigger) + "</td><td>" + e.intensity + "</td><td>" + esc(e.helped) + "</td></tr>"; }).join("") + "</table>" : '<p class="empty">No entries yet.</p>'; }
      $("#msv").onclick = function () { var d = new Date(); Lg.unshift({ date: S.today(), time: ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2), location: $("#ml").value.trim(), trigger: $("#mt2").value, intensity: +$("#mi").value, helped: $("#mh").value.trim() }); S.set("mav:meltdowns", Lg); $("#ml").value = ""; $("#mh").value = ""; paint(); };
      $("#mpr").onclick = function () { window.print(); }; paint();
    } };

  // ---- Sensory Diet Tracker ----
  P.sensory = { label: "SENSORY", html: function () { return '<h2>SENSORY DIET</h2><div class="panel"><p class="tiny">Morning check-in. Tap what helped or what was too much.</p><div id="sd"></div></div><div class="panel"><h3>This week</h3><div id="sw"></div></div>'; },
    init: function () {
      var R = S.get("mav:sensory", []);
      function paint() { var td = S.today(), cur = R.filter(function (r) { return r.date === td; });
        $("#sd").innerHTML = L.SENSORY_CHECKIN.map(function (c) { var m = cur.filter(function (r) { return r.kind === c; }).pop(); return '<div class="row"><b style="flex:1;align-self:center">' + c + '</b><button class="big-btn' + (m && m.v === "helped" ? " on" : "") + '" data-k="' + c + '" data-v="helped">Helped</button><button class="big-btn' + (m && m.v === "overwhelmed" ? " on" : "") + '" data-k="' + c + '" data-v="overwhelmed">Too much</button></div>'; }).join("");
        document.querySelectorAll("#sd .big-btn").forEach(function (b) { b.onclick = function () { R = R.filter(function (r) { return !(r.date === td && r.kind === b.getAttribute("data-k")); }); R.push({ date: td, kind: b.getAttribute("data-k"), v: b.getAttribute("data-v") }); S.set("mav:sensory", R); paint(); }; });
        var wk = Date.now() - 7 * 864e5, recent = R.filter(function (r) { return new Date(r.date + "T12:00:00").getTime() >= wk; });
        $("#sw").innerHTML = L.SENSORY_CHECKIN.map(function (c) { var h = recent.filter(function (r) { return r.kind === c && r.v === "helped"; }).length, o = recent.filter(function (r) { return r.kind === c && r.v === "overwhelmed"; }).length; return '<div class="tiny">' + c + ": helped <b>" + h + "</b> · too much <b>" + o + "</b></div>"; }).join(""); }
      paint();
    } };

  // ---- Speech Milestone Tracker ----
  P.speech = { label: "SPEECH", html: function () { return '<h2>SPEECH MILESTONES</h2><div id="sm2"></div>'; },
    init: function () {
      var M = S.get("mav:milestones", {});
      function paint() { $("#sm2").innerHTML = L.MILESTONES.map(function (m, i) { var d = M[i]; return '<div class="task' + (d ? " done" : "") + '" data-i="' + i + '"><span class="ck">' + (d ? "✓" : "") + "</span><span style=\"flex:1\">" + esc(m) + "</span><small>" + (d ? esc(d) : "") + "</small></div>"; }).join(""); document.querySelectorAll("#sm2 .task").forEach(function (e) { e.onclick = function () { var i = e.getAttribute("data-i"); if (M[i]) delete M[i]; else M[i] = S.today(); S.set("mav:milestones", M); paint(); }; }); }
      paint();
    } };

  // ---- ASL Easy Mode (Maverick's World, per Tony's Oct 13 ruling) ----
  P.asl = { label: "ASL", html: function () { return '<h2>ASL EASY MODE · 15 SIGNS</h2><div class="dots" id="ad"></div><div class="panel"><div class="nowbox" id="ac"></div><div class="row"><button id="ak" class="btn alt">I KNOW IT ✓</button><button id="an" class="btn alt">NEXT</button></div></div><div class="grid" id="al"></div>'; },
    init: function () {
      var K = S.get("mav:asl", {}), cur = 0;
      function paint() { $("#ac").textContent = L.ASL[cur]; $("#ad").innerHTML = L.ASL.map(function (a, i) { return '<i class="' + (K[a] ? "on" : "") + '" title="' + esc(a) + '"></i>'; }).join(""); $("#al").innerHTML = L.ASL.map(function (a, i) { return '<button class="big-btn' + (K[a] ? " on" : "") + '" data-i="' + i + '">' + esc(a) + "</button>"; }).join(""); document.querySelectorAll("#al .big-btn").forEach(function (b) { b.onclick = function () { cur = +b.getAttribute("data-i"); paint(); }; }); }
      $("#ak").onclick = function () { K[L.ASL[cur]] = 1; S.set("mav:asl", K); paint(); };
      $("#an").onclick = function () { cur = (cur + 1) % L.ASL.length; paint(); }; paint();
    } };

  // ---- shell ----
  var tabs = $("#tabs"), panes = $("#panes");
  ORDER.forEach(function (id) { var b = document.createElement("button"); b.textContent = P[id].label; b.setAttribute("data-t", id); tabs.appendChild(b); var s = document.createElement("div"); s.className = "pane"; s.id = "pane-" + id; s.hidden = true; panes.appendChild(s); });
  var inited = {};
  function open(id) { clearInterval(hhT); clearInterval(breathT); breathT = null; clearInterval(timerT); timerT = null; ORDER.forEach(function (k) { $("#pane-" + k).hidden = k !== id; }); tabs.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === id); }); var pn = $("#pane-" + id); pn.innerHTML = P[id].html(); P[id].init(); window.scrollTo(0, 0); }
  tabs.addEventListener("click", function (e) { var t = e.target.getAttribute && e.target.getAttribute("data-t"); if (t) open(t); });
  $("#brk").onclick = function () { open("calm"); };   // big red "I NEED A BREAK" — visible from any screen
  open("calm");
})();
